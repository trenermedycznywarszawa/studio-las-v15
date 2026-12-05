"""Negative controls for selective packaging and the manual release gate; no network."""
import copy,json,os,shutil,tempfile,unittest
from pathlib import Path
from build_www_pages import load_manifest,safe_path,ROOT
from test_www_pages import verify as artifact_verify
from verify_www_pages_release import verify as release_verify

class ReleaseSafety(unittest.TestCase):
    def setUp(self):
        self.env={"GITHUB_REPOSITORY":"trenermedycznywarszawa/studio-las-v15","GITHUB_EVENT_NAME":"workflow_dispatch","GITHUB_REF":"refs/heads/main","GITHUB_SHA":"a"*40,"APPROVED_RELEASE_SHA":"a"*40,"APPROVED_ARTIFACT_SHA256":load_manifest()["approvedArtifactSha256"],"OWNER_CONFIRMATION":"WWW-ONLY-NO-OS"}
        self.responses={"branches/main":{"commit":{"sha":"a"*40},"protected":True},"pages":{"build_type":"workflow","html_url":load_manifest()["publicBase"],"cname":None,"https_enforced":True}}
    def test_exact_manual_approval(self):self.assertEqual(release_verify(self.env,self.responses.__getitem__)["status"],"PASS")
    def test_automatic_events_denied(self):
        for event in ["push","pull_request","schedule","workflow_run"]:
            with self.subTest(event=event),self.assertRaises(ValueError):release_verify(dict(self.env,GITHUB_EVENT_NAME=event),self.responses.__getitem__)
    def test_non_main_refs_denied(self):
        for ref in ["refs/heads/gh-pages","refs/heads/codex/example","refs/tags/main"]:
            with self.subTest(ref=ref),self.assertRaises(ValueError):release_verify(dict(self.env,GITHUB_REF=ref),self.responses.__getitem__)
    def test_sha_and_digest_are_bound(self):
        for key,value in [("APPROVED_RELEASE_SHA","b"*40),("APPROVED_ARTIFACT_SHA256","b"*64),("OWNER_CONFIRMATION","")]:
            with self.subTest(key=key),self.assertRaises(ValueError):release_verify(dict(self.env,**{key:value}),self.responses.__getitem__)
    def test_drift_fails_closed(self):
        for kind in ["main","protection","pages"]:
            x=copy.deepcopy(self.responses)
            if kind=="main":x["branches/main"]["commit"]["sha"]="b"*40
            elif kind=="protection":x["branches/main"]["protected"]=False
            else:x["pages"]["build_type"]="legacy"
            with self.subTest(kind=kind),self.assertRaises(ValueError):release_verify(self.env,x.__getitem__)
    def test_unsafe_paths_denied(self):
        for path in ["../outside.html","/index.html","docs/README.md","assets/os/app.js","tools/admin.html","studio-las-config.js","studio-las-os.html",".env"]:
            with self.subTest(path=path),self.assertRaises(ValueError):safe_path(path)
    def test_extra_os_file_rejected(self):
        source=Path(os.environ.get("WWW_BUNDLE",ROOT/".www-pages-ci"))
        with tempfile.TemporaryDirectory() as d:
            shutil.copytree(source,Path(d)/"site");(Path(d)/"site/studio-las-os.html").write_text("not allowed")
            with self.assertRaises(ValueError):artifact_verify(Path(d)/"site")
    def test_tampered_public_file_rejected(self):
        source=Path(os.environ.get("WWW_BUNDLE",ROOT/".www-pages-ci"))
        with tempfile.TemporaryDirectory() as d:
            shutil.copytree(source,Path(d)/"site");p=Path(d)/"site/index.html";p.write_bytes(p.read_bytes()+b"<!-- unexpected -->")
            with self.assertRaises(ValueError):artifact_verify(Path(d)/"site")
if __name__=="__main__":unittest.main(verbosity=2)
