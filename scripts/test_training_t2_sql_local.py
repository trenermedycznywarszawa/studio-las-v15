"""Run only T1 candidate/tests in one rollback on the already-existing local lab."""
from pathlib import Path
import hashlib,json,os,re,socket,subprocess,uuid
from datetime import datetime,timezone

REPO=Path(__file__).resolve().parents[1]
WORKSPACE=REPO.parents[1]
DATA=WORKSPACE/'output/qa-unblock-approved-20261130/local-sql-f9bfec58ba/data'
PG=Path('C:/Users/Damian/AppData/Local/Programs/PostgreSQL/17.10/pgsql/bin')
OUT=REPO/'output/training-t2-sql'/('run-'+datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')+'-'+uuid.uuid4().hex[:6]);OUT.mkdir(parents=True,exist_ok=True)
assert DATA.resolve()==WORKSPACE/'output/qa-unblock-approved-20261130/local-sql-f9bfec58ba/data'
assert (DATA/'PG_VERSION').read_text().strip()=='17'
assert not (DATA/'postmaster.pid').exists(),'Existing server is running; reconcile without taking it over'
ENV={k:v for k,v in os.environ.items() if not k.startswith('PG')}
FLAGS=0x08000000 if os.name=='nt' else 0
with socket.socket() as sock:
    sock.bind(('127.0.0.1',0));PORT=sock.getsockname()[1]
PSQL=[str(PG/'psql.exe'),'-X','-h','127.0.0.1','-p',str(PORT),'-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1','-At']
result={'scope':'existing standalone LOCAL SQL lab; migration and fictional fixtures rolled back together; no cloud Auth or remote project',
        'createdEnvironment':False,'createdDatabase':False,'reusedExistingCluster':True,'evidenceDirectory':str(OUT),'tests':[]}
def run(command,label):
    log=OUT/(label+'.log')
    with log.open('w',encoding='utf-8') as stream:
        completed=subprocess.run(command,env=ENV,stdin=subprocess.DEVNULL,stdout=stream,stderr=subprocess.STDOUT,timeout=60,creationflags=FLAGS)
    return completed.returncode,log.read_text(encoding='utf-8',errors='replace')
def sql(query,label):
    code,text=run(PSQL+['-c',query],label)
    if code:raise RuntimeError(text[-2000:])
    return text.strip()
catalog="""select md5(coalesce(string_agg(v,E'\\n' order by v),'')) from (
select 'f:'||n.nspname||'.'||p.proname||':'||pg_get_functiondef(p.oid) v from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private','auth') and p.prokind='f'
union all select 'p:'||schemaname||'.'||tablename||':'||policyname||':'||coalesce(qual,'')||':'||coalesce(with_check,'') from pg_policies where schemaname in ('public','storage')
union all select 't:'||pg_get_triggerdef(t.oid) from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','private','storage') and not t.tgisinternal
union all select 'c:'||table_schema||'.'||table_name||'.'||column_name||':'||data_type from information_schema.columns where table_schema in ('public','private','auth')) q;"""
started=False
try:
    code,text=run([str(PG/'pg_ctl.exe'),'-D',str(DATA),'-l',str(OUT/'server.log'),'-o',f'-h 127.0.0.1 -p {PORT}','-w','start'],'start')
    if code:raise RuntimeError(text[-1200:])
    started=True
    identity=sql("select current_setting('data_directory')||'|'||current_setting('listen_addresses');",'identity')
    assert str(DATA).replace('\\','/').lower()+'|127.0.0.1' in identity.replace('\\','/').lower()
    assert sql('select (select count(*) from auth.users)+(select count(*) from public.clients)','pre-fixtures')=='0'
    before=sql(catalog,'catalog-before')
    migration=next((REPO/'supabase/migrations').glob('*_guidance_training_t1_candidate.sql'))
    t2migration=next((REPO/'supabase/migrations').glob('*_guidance_training_t2_owner_corrections.sql'))
    tests=REPO/'supabase/tests/guidance_training_t1.sql'
    chunks=[]
    for path in (REPO/'supabase/tests/guidance_training_legacy_before.sql',migration,t2migration,REPO/'supabase/tests/guidance_training_legacy_after.sql',tests,REPO/'supabase/tests/guidance_training_t2.sql',REPO/'supabase/tests/guidance_training_t2_owner_stop.sql',REPO/'supabase/tests/guidance_training_t2_unit_stop.sql'):
        text=path.read_text(encoding='utf-8-sig')
        text=re.sub(r'^\s*(begin|commit|rollback);\s*$', '',text,flags=re.M|re.I)
        chunks.append(text)
    batch=OUT/'candidate-and-tests.rollback.sql'
    batch.write_text('BEGIN;\n'+'\n'.join(chunks)+'\nROLLBACK;\n',encoding='utf-8')
    code,text=run(PSQL+['-f',str(batch)],'candidate-and-tests')
    result['migration']={'path':str(migration.relative_to(REPO)),'sha256':hashlib.sha256(migration.read_bytes()).hexdigest()}
    result['tests']=[{'path':str(tests.relative_to(REPO)),'sha256':hashlib.sha256(tests.read_bytes()).hexdigest(),
                     'status':'PASS' if code==0 and all(marker in text for marker in ('GUIDANCE_TRAINING_T1_SQL_PASS','GUIDANCE_TRAINING_T2_SQL_PASS','T2_OWNER_STOP_COUNTERTEST_PASS','TRAINING_FREEZE_TEST_A_PASS','TRAINING_FREEZE_TEST_B_PASS')) else 'FAIL','exitCode':code}]
    result['tests'][0]['additionalTest']={'path':'supabase/tests/guidance_training_t2.sql','sha256':hashlib.sha256((REPO/'supabase/tests/guidance_training_t2.sql').read_bytes()).hexdigest()}
    result['ownerStopCountertest']={'path':'supabase/tests/guidance_training_t2_owner_stop.sql','sha256':hashlib.sha256((REPO/'supabase/tests/guidance_training_t2_owner_stop.sql').read_bytes()).hexdigest(),'status':'PASS' if code==0 and 'T2_OWNER_STOP_COUNTERTEST_PASS' in text else 'FAIL'}
    result['t2Migration']={'path':str(t2migration.relative_to(REPO)),'sha256':hashlib.sha256(t2migration.read_bytes()).hexdigest()}
    result['countertests']={marker:('PASS' if marker in text else 'FAIL') for marker in ('TRAINING_FREEZE_TEST_A_PASS','TRAINING_FREEZE_TEST_B_PASS')}
    result['legacyFixtures']=[{'path':str(path.relative_to(REPO)),'sha256':hashlib.sha256(path.read_bytes()).hexdigest()} for path in (REPO/'supabase/tests/guidance_training_legacy_before.sql',REPO/'supabase/tests/guidance_training_legacy_after.sql')]
    if code:result['failure']=text[-2400:]
    # Behavioral regressions run against T2 in separate rollback transactions.
    # The historical first-guidance suite retains its old publication_history
    # expectation, so it is verified on E3; T1 exact START is tested above.
    regressions=[('first_guidance_pwd_gate.sql',False),
      ('20260831091634_atomic_pwd_workflow.sql',True),
      ('20260904150825_decision_state_integrity_v1.sql',True),
      ('paper_retirement_integrity.sql',True),('post_audit_guidance_integrity.sql',True),
      ('client_response_contract.sql',True),('client_contact_requests.sql',True),
      ('trainer_signal_contact.sql',True),('021_trainer_totp_mfa_aal2.sql',True),('20260901_stage2_production_runtime_security.sql',True)]
    strip=lambda path:re.sub(r'^\s*(begin|commit|rollback);\s*$', '',path.read_text(encoding='utf-8-sig'),flags=re.M|re.I)
    if code: regressions=[]
    for name,on_candidate in regressions:
        test_path=REPO/'supabase/tests'/name
        body=('\n'+strip(migration)+'\n'+strip(t2migration)+'\n') if on_candidate else '\n'
        if name in ('20260831091634_atomic_pwd_workflow.sql','20260904150825_decision_state_integrity_v1.sql','021_trainer_totp_mfa_aal2.sql','20260901_stage2_production_runtime_security.sql'):
            seed=strip(REPO/'supabase/dev/seed_test_data.sql').split('insert into public.client_access_credentials')[0]
            body+=seed+'\n'
        regression_batch=OUT/(name+'.rollback.sql')
        regression_batch.write_text('BEGIN;\n'+body+strip(test_path)+'\nROLLBACK;\n',encoding='utf-8')
        regression_code,regression_log=run(PSQL+['-f',str(regression_batch)],'regression-'+test_path.stem)
        result['tests'].append({'path':str(test_path.relative_to(REPO)),'sha256':hashlib.sha256(test_path.read_bytes()).hexdigest(),
          'schema':'T2' if on_candidate else 'E3 historical contract','status':'PASS' if regression_code==0 else 'FAIL','exitCode':regression_code})
        if regression_code:result.setdefault('regressionFailures',{})[name]=regression_log[-1500:]
    result['catalogUnchanged']=before==sql(catalog,'catalog-after')
    result['postRollbackFixturesZero']=sql('select (select count(*) from auth.users)+(select count(*) from public.clients)','post-fixtures')=='0'
    result['noCandidateTablesPersisted']=sql("select count(*) from pg_class where relname like 'guidance_training_%'",'post-candidate')=='0'
    print(json.dumps({'tests':[(x['path'],x['status']) for x in result['tests']],'failure':result.get('failure','')[-950:]},ensure_ascii=False),flush=True)
finally:
    if started:
        code,_=run([str(PG/'pg_ctl.exe'),'-D',str(DATA),'-m','fast','-w','stop'],'stop')
        result['ownServerStopped']=code==0
    (OUT/'result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    (OUT.parent/'latest-result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
if any(t['status']!='PASS' for t in result['tests']) or not result.get('catalogUnchanged') or not result.get('postRollbackFixturesZero') or not result.get('ownServerStopped'):
    raise SystemExit(1)
