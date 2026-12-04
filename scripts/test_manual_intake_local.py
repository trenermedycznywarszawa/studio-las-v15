"""Exercise the candidate on a disposable clone of the existing empty local PG lab."""
import json
import os
from pathlib import Path
import socket
import subprocess
import time
import uuid

repo = Path(__file__).resolve().parents[1]
lab = repo.parents[1] / 'output/qa-unblock-approved-20261130/local-sql-f9bfec58ba/data'
pg = Path(os.environ['LOCALAPPDATA']) / 'Programs/PostgreSQL/17.10/pgsql/bin'
out = repo / 'output/intake-closure-20261203'
out.mkdir(parents=True, exist_ok=True)
db = 'intake_test_' + uuid.uuid4().hex
env = {k:v for k,v in os.environ.items() if not k.startswith('PG')}
env['PGCLIENTENCODING'] = 'UTF8'
assert not (lab / 'postmaster.pid').exists()
with socket.socket() as sock:
    sock.bind(('127.0.0.1', 0))
    port = str(sock.getsockname()[1])

def run(args, sql=None):
    return subprocess.run(args, input=sql, capture_output=True, env=env, encoding='utf-8',
                          errors='replace', timeout=60, check=True).stdout.strip()

def psql(database):
    return [pg/'psql.exe','-X','-qAt','-h','127.0.0.1','-p',port,'-U','postgres','-d',database,'-v','ON_ERROR_STOP=1']

def query(sql, database=db):
    return run(psql(database), sql)

ctl = [pg/'pg_ctl.exe','-D',lab,'-w']
result = {}
created = False
with (out/'pg-ctl.log').open('a', encoding='utf-8') as stream:
    subprocess.run(ctl + ['-l',out/'local-server.log','-o','-h 127.0.0.1 -p '+port,'start'],
                   stdin=subprocess.DEVNULL, stdout=stream, stderr=stream, env=env, check=True, timeout=60)
try:
    assert query('select (select count(*) from auth.users)+(select count(*) from public.clients);','postgres') == '0'
    query('create database '+db+' template postgres;', 'postgres')
    created = True
    for suffix in ('guidance_training_t1_candidate','guidance_training_t2_owner_corrections','client_intake_closure_candidate'):
        query(next((repo/'supabase/migrations').glob('*_'+suffix+'.sql')).read_text(encoding='utf-8-sig'))
    query("""insert into auth.users(id,email) values
    ('10000000-0000-4000-8000-000000000001','alpha@example.invalid'),
    ('10000000-0000-4000-8000-000000000002','beta@example.invalid');
    insert into public.profiles(id,auth_user_id,role) select id,id,'trainer' from auth.users;""")
    query((repo/'supabase/tests/manual_intake_closure.sql').read_text(encoding='utf-8'))
    result['contract'] = 'PASS'
    for suite in ('20260901_stage2_production_runtime_security','20260904_public_inquiry_ingress_security'):
        query((repo/'supabase/tests'/(suite+'.sql')).read_text(encoding='utf-8-sig'))
        result[suite] = 'PASS'
    query("create or replace function private.manual_intake_ready() returns boolean language sql stable set search_path=pg_catalog as $$select true$$;")
    actor = """set role authenticated;
    set request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';"""
    call = """select public.create_trainer_inquiry('00000000-0000-4000-8000-000000000005',
    '{"name":"Test","origin":"phone","phone":"000001234","reason":"Ruch"}')->>'inquiryId';"""
    with subprocess.Popen(psql(db), stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                          text=True, encoding='utf-8',env=env) as first:
        first.stdin.write('begin;'+actor+call+'\n')
        first.stdin.flush()
        original = first.stdout.readline().strip()
        assert uuid.UUID(original)
        with subprocess.Popen(psql(db), stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,
                              text=True,encoding='utf-8',env=env) as second:
            second.stdin.write(actor+"set application_name='intake_concurrent_retry';"+call+'\n')
            second.stdin.close()
            try:
                for _ in range(60):
                    if query("select count(*) from pg_stat_activity where datname=current_database() and application_name='intake_concurrent_retry' and wait_event_type='Lock' and wait_event='advisory';")=='1':
                        break
                    time.sleep(.05)
                else:
                    raise RuntimeError('Second session did not wait for advisory lock')
            finally:
                first.stdin.write('commit;\n')
                first.stdin.close()
            assert first.wait(10)==0 and second.wait(10)==0
            assert second.stdout.read().strip()==original
    assert query('select count(*) from public.inquiries;')=='1'
    result['concurrentSessionsWaitedAndReturnedSameRow']='PASS'
except subprocess.CalledProcessError as error:
    print(error.stderr)
    raise
finally:
    try:
        if created:
            query('drop database '+db,'postgres')
            result['disposableCloneRemoved']=True
    finally:
        run(ctl+['-m','fast','stop'])
        result['ownServerStopped']=True
        (out/'sql-result.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
print(json.dumps(result))
