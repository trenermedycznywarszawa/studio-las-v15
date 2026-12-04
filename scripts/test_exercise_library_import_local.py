#!/usr/bin/env python3
"""Local rollback test for deterministic 200 DRAFT exercise catalog import & qualification gates."""

import hashlib
import json
import os
import pathlib
import socket
import subprocess
import sys
import tempfile
import uuid

REPO = pathlib.Path(__file__).resolve().parents[1]
ROOT_WORKSPACE = REPO.parent.parent
PG_BIN = pathlib.Path("C:/Users/Damian/AppData/Local/Programs/PostgreSQL/17.10/pgsql/bin")
PG_DATA = ROOT_WORKSPACE / "output" / "qa-unblock-approved-20261130" / "local-sql-f9bfec58ba" / "data"
NODE_CANDIDATES = [
    pathlib.Path("C:/Users/Damian/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe"),
    pathlib.Path("node"),
]
T1_MIGRATION = REPO / "supabase" / "migrations" / "20261202194112_guidance_training_t1_candidate.sql"


def pick_node() -> str:
    for candidate in NODE_CANDIDATES:
        if candidate.is_file():
            return str(candidate)
    return "node"


def free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def run_cmd(cmd, **kwargs):
    return subprocess.run(cmd, text=True, encoding="utf-8", errors="replace", capture_output=True, **kwargs)


def main() -> int:
    if not PG_DATA.exists() or not (PG_BIN / "psql.exe").exists():
        print(json.dumps({"skipped": True, "reason": "Local PostgreSQL 17.10 lab cluster not found"}, ensure_ascii=False))
        return 0

    with tempfile.TemporaryDirectory(prefix="sl-lib-test-", ignore_cleanup_errors=True) as tmpdir:
        tmp = pathlib.Path(tmpdir)
        mapped_path = tmp / "mapped-200.json"
        map_proc = run_cmd([pick_node(), str(REPO / "scripts" / "map_exercise_library_draft.mjs"), "--check", "--out", str(mapped_path)])
        if map_proc.returncode != 0:
            print(map_proc.stdout, map_proc.stderr, file=sys.stderr)
            return map_proc.returncode
        map_info = json.loads(map_proc.stdout.strip().splitlines()[-1])
        mapped_records = json.loads(mapped_path.read_text(encoding="utf-8"))
        assert len(mapped_records) == 200, f"Expected 200 mapped records, got {len(mapped_records)}"

        port = free_port()
        log_path = tmp / "pg.log"
        pg_opts = f"-h 127.0.0.1 -p {port} -F"
        started = False
        try:
            start_proc = subprocess.run(
                [str(PG_BIN / "pg_ctl.exe"), "-D", str(PG_DATA), "-l", str(log_path), "-o", pg_opts, "start"],
                stdin=subprocess.DEVNULL,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                close_fds=True,
                check=False,
            )
            if start_proc.returncode != 0:
                if log_path.exists():
                    print(log_path.read_text(encoding="utf-8", errors="replace"), file=sys.stderr)
                return start_proc.returncode
            started = True

            # Find user/database that holds public.exercises
            db_name = "postgres"
            pg_user = "postgres"
            probe = run_cmd([str(PG_BIN / "psql.exe"), "-h", "127.0.0.1", "-p", str(port), "-U", pg_user, "-d", db_name, "-tAc", "select to_regclass('public.exercises')::text;"])
            if probe.returncode != 0 or probe.stdout.strip() != "exercises":
                dblist = run_cmd([str(PG_BIN / "psql.exe"), "-h", "127.0.0.1", "-p", str(port), "-U", pg_user, "-d", "postgres", "-tAc", "select datname from pg_database where datistemplate=false;"])
                for cand in dblist.stdout.splitlines():
                    cand = cand.strip()
                    if not cand:
                        continue
                    chk = run_cmd([str(PG_BIN / "psql.exe"), "-h", "127.0.0.1", "-p", str(port), "-U", pg_user, "-d", cand, "-tAc", "select to_regclass('public.exercises')::text;"])
                    if chk.returncode == 0 and chk.stdout.strip() == "exercises":
                        db_name = cand
                        break

            migration_sql = T1_MIGRATION.read_text(encoding="utf-8")
            # Strip outer begin;/commit; from migration so whole scenario runs inside one rollback transaction
            lines = [ln for ln in migration_sql.splitlines() if ln.strip().lower() not in ("begin;", "commit;")]
            migration_body = "\n".join(lines)

            tag = f"tag_{uuid.uuid4().hex}"
            payload_json = json.dumps(mapped_records, ensure_ascii=False)
            assert f"${tag}$" not in payload_json

            one_mod = dict(mapped_records[0])
            one_mod["content_sha256"] = ("f" * 64) if one_mod["content_sha256"] != ("f" * 64) else ("e" * 64)
            one_mod["names"] = {"pl": one_mod["names"]["pl"], "en": one_mod["names"]["en"]}
            one_mod["instruction"] = "Zmieniona wersja instrukcji wymagająca ponownego przeglądu."
            mod_json = json.dumps([one_mod], ensure_ascii=False)

            first_with_url = next(r for r in mapped_records if r.get("instruction_urls"))
            second_with_url = next(r for r in mapped_records if r.get("instruction_urls") and r["id"] != first_with_url["id"])
            band_rec = next(r for r in mapped_records if "band_label" in (r.get("load_units") or []))
            no_url_rec = next(r for r in mapped_records if not r.get("instruction_urls"))

            test_sql = f"""
\\set ON_ERROR_STOP on
begin;
{migration_body}

create function pg_temp.assert_eq(actual text, expected text, msg text) returns void language plpgsql as $$
begin
 if actual is distinct from expected then raise exception 'ASSERTION FAILED (%): expected %, got %', msg, expected, actual; end if;
end $$;

create function pg_temp.expect_sqlstate(sql_cmd text, expected_state text, msg text) returns void language plpgsql as $$
declare got text;
begin
 begin execute sql_cmd; exception when others then got:=sqlstate; end;
 if got is distinct from expected_state then
  raise exception 'EXPECTED SQLSTATE % FOR %, GOT %', expected_state, msg, coalesce(got,'success');
 end if;
end $$;

-- 1. Verify exercises.quality_status default changed to draft & direct reviewed catalog insert fails
select pg_temp.assert_eq(
 (select pg_get_expr(d.adbin, d.adrelid) from pg_attrdef d join pg_attribute a on a.attrelid=d.adrelid and a.attnum=d.adnum
  where d.adrelid='public.exercises'::regclass and a.attname='quality_status'),
 '''draft''::text',
 'exercises quality_status default must be draft'
);
select pg_temp.expect_sqlstate(
 $q$insert into public.exercises(catalog_id,name,client_instruction,quality_status) values('sl-ex-fake-bypass','Fake','Fake instr','reviewed')$q$,
 '23514',
 'direct catalog insert cannot auto-set reviewed'
);

insert into auth.users(id,email) values
 ('a4000000-0000-4000-8000-000000000001','lib-trainer@example.invalid'),
 ('a4000000-0000-4000-8000-000000000002','lib-client@example.invalid');
insert into public.profiles(id,auth_user_id,role) values
 ('b4000000-0000-4000-8000-000000000001','a4000000-0000-4000-8000-000000000001','trainer'),
 ('b4000000-0000-4000-8000-000000000002','a4000000-0000-4000-8000-000000000002','client');
insert into public.clients(id,owner_trainer_id,name) values
 ('c4000000-0000-4000-8000-000000000001','b4000000-0000-4000-8000-000000000001','Klient Katalogowy · Fikcyjny');
insert into public.client_users(client_id,user_id,status) values
 ('c4000000-0000-4000-8000-000000000001','b4000000-0000-4000-8000-000000000002','active');

set local role authenticated;
-- AAL1 rejected
select set_config('request.jwt.claims','{{"sub":"a4000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}}',true);
select pg_temp.expect_sqlstate($q$select public.exercise_library_catalog()$q$,'42501','aal1 denied catalog read');

-- Switch to AAL2 trainer
select set_config('request.jwt.claims','{{"sub":"a4000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}}',true);
do $$
declare
 catalog_payload jsonb := ${tag}${payload_json}${tag}$::jsonb;
 mod_payload jsonb := ${tag}${mod_json}${tag}$::jsonb;
 res1 jsonb; res2 jsonb; res3 jsonb;
 rec jsonb; ex_id uuid;
 cat_snap jsonb; qualified_text jsonb; qualified_media jsonb;
 plan_id uuid:='d4000000-0000-4000-8000-000000000001';
 item1_id uuid:='e4000000-0000-4000-8000-000000000001';
 rev integer;
 units jsonb:='[{{"id":"home-a","label":"Dom A","form":"full","when":"Kiedy pasuje","setting":"home","executionContext":"independent"}}]'::jsonb;
 items_unapproved jsonb;
 items_text_only jsonb;
 items_with_video jsonb;
begin
 res1:=public.import_exercise_library_draft(catalog_payload);
 perform pg_temp.assert_eq(res1->>'inserted','200','first import inserts 200 records');
 perform pg_temp.assert_eq(res1->>'updated','0','first import zero updates');

 -- Verify deterministic UUID mapping matches JS mapper for every one of 200 records
 for rec in select * from jsonb_array_elements(catalog_payload) loop
  select id into ex_id from public.exercises where catalog_id=rec->>'id' and deleted_at is null;
  perform pg_temp.assert_eq(ex_id::text, rec->>'target_exercise_uuid', 'deterministic UUID parity for '|| (rec->>'id'));
 end loop;

 -- Verify zero auto-reviewed rows & exact queue/band counts
 perform pg_temp.assert_eq((select count(*)::text from public.exercises where catalog_id is not null and (quality_status='reviewed' or text_review_status='reviewed' or video_review_status='reviewed' or rights_status='confirmed')),'0','zero auto-reviewed records');
 perform pg_temp.assert_eq((select count(*)::text from public.exercises where catalog_id is not null and review_queue_rank between 1 and 30),'30','30 priority queue items');
 perform pg_temp.assert_eq((select count(*)::text from public.exercises where catalog_id is not null and 'band_label'=any(load_units)),'15','15 band_label exercises');

 -- Blocker 2 Test B: Forgeable session flag CANNOT bypass privilege boundary for catalog OR non-catalog exercises
 perform set_config('studio_las.exercise_rpc','1',true);
 update public.exercises set quality_status='reviewed', text_review_status='reviewed' where catalog_id='{first_with_url["id"]}';
 perform pg_temp.assert_eq((select quality_status from public.exercises where catalog_id='{first_with_url["id"]}'),'draft','studio catalog row remains draft after direct update');
 perform pg_temp.expect_sqlstate(
  $q$insert into public.exercises(owner_trainer_id,catalog_id,name,client_instruction,quality_status) values('b4000000-0000-4000-8000-000000000001','sl-ex-bypass','Bypass','Instr','reviewed')$q$,
  '42501',
  'authenticated trainer cannot insert reviewed catalog exercise even with studio_las.exercise_rpc=1'
 );
 perform pg_temp.expect_sqlstate(
  $q$insert into public.exercises(owner_trainer_id,name,client_instruction,quality_status) values('b4000000-0000-4000-8000-000000000001','Bypass custom','Instr','reviewed')$q$,
  '42501',
  'authenticated trainer cannot insert reviewed custom exercise (catalog_id is null) even with studio_las.exercise_rpc=1'
 );
 insert into public.exercises(owner_trainer_id,name,client_instruction) values('b4000000-0000-4000-8000-000000000001','Own manual draft','Instr');
 perform pg_temp.assert_eq((select quality_status from public.exercises where owner_trainer_id='b4000000-0000-4000-8000-000000000001' and name='Own manual draft'),'draft','omitted quality_status defaults to draft');
 perform pg_temp.expect_sqlstate(
  $q$update public.exercises set quality_status='reviewed', text_review_status='reviewed' where owner_trainer_id='b4000000-0000-4000-8000-000000000001' and name='Own manual draft'$q$,
  '42501',
  'direct text qualification update without SECURITY DEFINER RPC rejected even with studio_las.exercise_rpc=1'
 );
 perform pg_temp.expect_sqlstate(
  $q$update public.exercises set video_review_status='reviewed', rights_status='confirmed', approved_video_url='https://example.invalid/v' where owner_trainer_id='b4000000-0000-4000-8000-000000000001' and name='Own manual draft'$q$,
  '42501',
  'direct media qualification update without SECURITY DEFINER RPC rejected even with studio_las.exercise_rpc=1'
 );
 perform set_config('studio_las.exercise_rpc','',true);

 -- Create qualifying PWD and draft Guidance
 perform public.save_pwd_workflow('c4000000-0000-4000-8000-000000000001',current_date,'Cel','Znaczenie','Granice','Interpretacja','continue_guidance','Plan testowy','[]'::jsonb);
 insert into public.home_plans(id,client_id,title,focus,guidance_channel,status) values(plan_id,'c4000000-0000-4000-8000-000000000001','Test Katalogu','Bezpieczeństwo','app','draft');

 -- Unapproved catalog exercise CANNOT enter save_guidance_training_draft
 items_unapproved:=jsonb_build_array(jsonb_build_object(
  'id',item1_id,'unitId','home-a','exerciseId','{first_with_url["target_exercise_uuid"]}',
  'name','Draft test','dosage','3x10','clientCue','Wskazówka','stopCriteria','Stop przy dyskomforcie',
  'useVideo',false,'sortOrder',0,
  'trainingSpec',jsonb_build_object('unitId','home-a','recordingLevel',2,'requestedFields','{{"status":"ok","load":"obciążenie"}}'::jsonb,
   'plannedSets','[{{"kind":"working","repetitionsMin":8,"repetitionsMax":12,"load":10,"loadUnit":"kg"}}]'::jsonb,'variants','{{}}'::jsonb)
 ));
 perform pg_temp.expect_sqlstate(
  format($q$select public.save_guidance_training_draft(%L,1,%L::jsonb,%L::jsonb)$q$,plan_id,units,items_unapproved),
  '23514',
  'unapproved catalog exercise rejected by save_guidance_training_draft'
 );

 -- Qualify ONLY text of an exercise without video + band_label exercise
 qualified_text:=public.qualify_exercise_text('{no_url_rec["target_exercise_uuid"]}','{no_url_rec["content_sha256"]}','reviewed');
 perform pg_temp.assert_eq(qualified_text->>'textReviewStatus','reviewed','text qualified');
 qualified_text:=public.qualify_exercise_text('{band_rec["target_exercise_uuid"]}','{band_rec["content_sha256"]}','reviewed');
 perform pg_temp.assert_eq(qualified_text->>'textReviewStatus','reviewed','band exercise text qualified');
 qualified_text:=public.qualify_exercise_text('{first_with_url["target_exercise_uuid"]}','{first_with_url["content_sha256"]}','reviewed');

 -- Missing video must NOT block using approved text when useVideo=false (and band_label works cleanly!)
 items_text_only:=jsonb_build_array(jsonb_build_object(
  'id',item1_id,'unitId','home-a','exerciseId','{band_rec["target_exercise_uuid"]}',
  'name','Guma oporowa','dosage','3x6','clientCue','Kontrola ruchu','stopCriteria','Stop przy utracie kontroli',
  'useVideo',false,'sortOrder',0,
  'trainingSpec',jsonb_build_object('unitId','home-a','recordingLevel',2,'requestedFields','{{"status":"ok","load":"opór gumy","repetitions":"zakres"}}'::jsonb,
   'plannedSets','[{{"kind":"working","repetitionsMin":6,"repetitionsMax":8,"loadUnit":"band_label","bandLabel":"Guma średnia (zielona)"}}]'::jsonb,'variants','{{}}'::jsonb)
 ));
 cat_snap:=public.save_guidance_training_draft(plan_id,1,units,items_text_only);
 rev:=(cat_snap->'plan'->>'content_revision')::integer;
 perform pg_temp.assert_eq(cat_snap->'items'->0->>'video_url',null,'no video without approval');

 -- Requesting useVideo=true BEFORE video & rights approval MUST FAIL
 items_with_video:=jsonb_build_array(jsonb_build_object(
  'id',item1_id,'unitId','home-a','exerciseId','{first_with_url["target_exercise_uuid"]}',
  'name','Ćwiczenie z linkiem','dosage','3x8','clientCue','Wskazówka','stopCriteria','Stop',
  'useVideo',true,'sortOrder',0,
  'trainingSpec',jsonb_build_object('unitId','home-a','recordingLevel',1,'requestedFields','{{"status":"ok"}}'::jsonb,
   'plannedSets','[{{"kind":"working","repetitionsMin":8,"repetitionsMax":10}}]'::jsonb,'variants','{{}}'::jsonb)
 ));
 perform pg_temp.expect_sqlstate(
  format($q$select public.save_guidance_training_draft(%L,%s,%L::jsonb,%L::jsonb)$q$,plan_id,rev,units,items_with_video),
  '23514',
  'unreviewed video blocked even after text review'
 );

 -- Video approval WITHOUT confirmed rights fails
 perform pg_temp.expect_sqlstate(
  format($q$select public.qualify_exercise_media(%L,%s,'reviewed',%L,'unconfirmed','external_link_only',null)$q$,
   '{first_with_url["target_exercise_uuid"]}',(qualified_text->>'contentRevision')::integer,'{first_with_url["instruction_urls"][0]}'),
  '23514',
  'video approval requires confirmed rights'
 );

 -- Video + rights confirmed enables useVideo=true + substitute variant release guard
 qualified_media:=public.qualify_exercise_media(
  '{first_with_url["target_exercise_uuid"]}',
  (qualified_text->>'contentRevision')::integer,
  'reviewed',
  '{first_with_url["instruction_urls"][0]}',
  'confirmed',
  'external_link_only',
  'Sprawdzony zewnętrzny odsyłacz instruktażowy'
 );
 perform pg_temp.assert_eq(qualified_media->>'videoReviewStatus','reviewed','media qualified');
 qualified_text:=public.qualify_exercise_text('{second_with_url["target_exercise_uuid"]}','{second_with_url["content_sha256"]}','reviewed');
 qualified_media:=public.qualify_exercise_media(
  '{second_with_url["target_exercise_uuid"]}',
  (qualified_text->>'contentRevision')::integer,
  'reviewed',
  '{second_with_url["instruction_urls"][0]}',
  'confirmed',
  'external_link_only',
  'Sprawdzony wariant zastępczy'
 );
 items_with_video:=jsonb_build_array(jsonb_build_object(
  'id',item1_id,'unitId','home-a','exerciseId','{first_with_url["target_exercise_uuid"]}',
  'name','Ćwiczenie z linkiem','dosage','3x8','clientCue','Wskazówka','stopCriteria','Stop',
  'useVideo',true,'sortOrder',0,
  'trainingSpec',jsonb_build_object('unitId','home-a','recordingLevel',1,'requestedFields','{{"status":"ok"}}'::jsonb,
   'plannedSets','[{{"kind":"working","repetitionsMin":8,"repetitionsMax":10}}]'::jsonb,
   'variants',jsonb_build_object('substitute',jsonb_build_object(
    'label','Wariant zastępczy','instruction','Instrukcja wariantu','stopCriteria','Stop wariantu',
    'exerciseId','{second_with_url["target_exercise_uuid"]}','useVideo',true,
    'plannedSets','[{{"kind":"working","repetitionsMin":6}}]'::jsonb
   )))
 ));
 cat_snap:=public.save_guidance_training_draft(plan_id,rev,units,items_with_video);
 rev:=(cat_snap->'plan'->>'content_revision')::integer;
 perform pg_temp.assert_eq(cat_snap->'items'->0->>'video_url','{first_with_url["instruction_urls"][0]}','reviewed+confirmed video attached');
 perform pg_temp.assert_eq(cat_snap->'items'->0->'training_spec'->'variants'->'substitute'->>'videoUrl','{second_with_url["instruction_urls"][0]}','reviewed+confirmed variant video attached');

 -- Idempotent re-import of identical 200 records yields zero duplicates & preserves prior qualifications
 res2:=public.import_exercise_library_draft(catalog_payload);
 perform pg_temp.assert_eq(res2->>'inserted','0','re-import zero inserts');
 perform pg_temp.assert_eq(res2->>'unchanged','200','re-import 200 unchanged');

 -- Variant text revocation blocks approval
 perform public.qualify_exercise_text('{second_with_url["target_exercise_uuid"]}','{second_with_url["content_sha256"]}','draft_needs_trainer_review');
 perform pg_temp.expect_sqlstate(
  format($q$select public.approve_home_plan_guidance(%L,%s)$q$,plan_id,rev),
  '23514',
  'variant text revocation blocks guidance approval'
 );
 -- Material edit on variant bumps revision & invalidates prior video qualification
 qualified_text:=public.qualify_exercise_text(
  '{second_with_url["target_exercise_uuid"]}',
  '{second_with_url["content_sha256"]}',
  'reviewed',
  null,
  'Zmieniona bezpieczna instrukcja wariantu wymagająca ponownej weryfikacji wideo.',
  null
 );
 perform pg_temp.assert_eq(qualified_text->>'videoReviewStatus','not_reviewed','material edit invalidates variant video review');
 perform pg_temp.expect_sqlstate(
  format($q$select public.approve_home_plan_guidance(%L,%s)$q$,plan_id,rev),
  '23514',
  'stale variant video approval after text edit blocks guidance approval'
 );
 -- Re-qualify variant video for new content_revision & save draft -> approve succeeds, then revoking rights blocks publish!
 qualified_media:=public.qualify_exercise_media(
  '{second_with_url["target_exercise_uuid"]}',
  (qualified_text->>'contentRevision')::integer,
  'reviewed',
  '{second_with_url["instruction_urls"][0]}',
  'confirmed',
  'external_link_only',
  'Ponowne potwierdzenie wideo po edycji tekstu'
 );
 cat_snap:=public.save_guidance_training_draft(plan_id,rev,units,items_with_video);
 rev:=(cat_snap->'plan'->>'content_revision')::integer;
 perform public.approve_home_plan_guidance(plan_id,rev);
 perform public.qualify_exercise_media(
  '{second_with_url["target_exercise_uuid"]}',
  (qualified_text->>'contentRevision')::integer,
  'not_applicable',
  null,
  'unconfirmed',
  'none',
  'Wycofane prawa do materiału wariantu przed publikacją'
 );
 perform pg_temp.expect_sqlstate(
  format($q$select public.publish_home_plan_guidance(%L)$q$,plan_id),
  '23514',
  'variant rights revocation after approval blocks guidance publication'
 );
 -- Restore variant rights for exact same revision & verify publish succeeds
 perform public.qualify_exercise_media(
  '{second_with_url["target_exercise_uuid"]}',
  (qualified_text->>'contentRevision')::integer,
  'reviewed',
  '{second_with_url["instruction_urls"][0]}',
  'confirmed',
  'external_link_only',
  'Przywrócone prawa dla tej samej rewizji'
 );
 perform public.publish_home_plan_guidance(plan_id);
 perform pg_temp.assert_eq((select status from public.home_plans where id=plan_id),'active','publish succeeds once base and all variant qualifications hold');

 -- Idempotent re-import of identical 199 unchanged + 1 edited record -> let's test before mod_payload overrides!
 -- Note: second_with_url was edited locally above, so re-importing catalog updates only catalog hash/reset if catalog sha differs; first check count=200
 perform pg_temp.assert_eq((select count(*)::text from public.exercises where catalog_id is not null),'200','still 200 rows');
 perform pg_temp.assert_eq((select text_review_status from public.exercises where catalog_id='{first_with_url["id"]}'),'reviewed','prior qualification preserved');

 -- Changed content_sha256 invalidates text_review_status & video_review_status & blocks stale draft release
 res3:=public.import_exercise_library_draft(mod_payload);
 perform pg_temp.assert_eq(res3->>'resetReviews','1','modified content hash resets review');
 perform pg_temp.assert_eq((select quality_status from public.exercises where catalog_id='{first_with_url["id"]}'),'draft','re-set back to draft');
 perform pg_temp.assert_eq((select video_review_status from public.exercises where catalog_id='{first_with_url["id"]}'),'not_reviewed','modified catalog hash resets video review too');
 perform pg_temp.expect_sqlstate(
  format($q$select public.confirm_home_plan_qualification(%L,null)$q$,plan_id),
  '23514',
  'active plan cannot re-confirm qualification after catalog hash changed'
 );
end $$;

-- Switch to client role -> catalog RPCs denied
select set_config('request.jwt.claims','{{"sub":"a4000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}}',true);
select pg_temp.expect_sqlstate($q$select public.exercise_library_catalog()$q$,'42501','client denied catalog read');

rollback;
select count(*) as post_rollback_exercises_count from public.exercises;
"""
            sql_file = tmp / "run_200_import_test.sql"
            sql_file.write_text(test_sql, encoding="utf-8")
            psql_proc = run_cmd([str(PG_BIN / "psql.exe"), "-h", "127.0.0.1", "-p", str(port), "-U", pg_user, "-d", db_name, "-f", str(sql_file)])
            if psql_proc.returncode != 0:
                print(psql_proc.stdout)
                print(psql_proc.stderr, file=sys.stderr)
                return psql_proc.returncode
            post = run_cmd([
                str(PG_BIN / "psql.exe"), "-h", "127.0.0.1", "-p", str(port), "-U", pg_user, "-d", db_name, "-tAc",
                "select (select count(*) from information_schema.columns where table_schema='public' and table_name='exercises' and column_name='catalog_id') + (select count(*) from public.exercises);"
            ])
            assert post.stdout.strip() == "0", f"Expected 0 persisted catalog columns/rows after rollback, got {post.stdout}"
            print(json.dumps({"ok": True, "catalogStats": map_info["stats"], "postRollbackCatalogRows": 0}, ensure_ascii=False))
            return 0
        finally:
            if started:
                subprocess.run(
                    [str(PG_BIN / "pg_ctl.exe"), "-D", str(PG_DATA), "stop", "-m", "fast"],
                    stdin=subprocess.DEVNULL,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    close_fds=True,
                    check=False,
                )


if __name__ == "__main__":
    sys.exit(main())
