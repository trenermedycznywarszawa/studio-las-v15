"""Read-only fail-closed deployment preconditions. Never writes settings."""
import os,re,json,urllib.request
from build_www_pages import load_manifest
REPOSITORY="trenermedycznywarszawa/studio-las-v15"
def verify(env, get):
    if env.get("GITHUB_REPOSITORY")!=REPOSITORY or env.get("GITHUB_EVENT_NAME")!="workflow_dispatch" or env.get("GITHUB_REF")!="refs/heads/main":raise ValueError("Manual dispatch on canonical main only")
    release=env.get("APPROVED_RELEASE_SHA","");digest=env.get("APPROVED_ARTIFACT_SHA256","")
    if not re.fullmatch(r"[0-9a-f]{40}",release) or release!=env.get("GITHUB_SHA"):raise ValueError("Dispatch SHA not explicitly approved")
    if not re.fullmatch(r"[0-9a-f]{64}",digest) or digest!=load_manifest()["approvedArtifactSha256"]:raise ValueError("Artifact not explicitly approved")
    if env.get("OWNER_CONFIRMATION")!="WWW-ONLY-NO-OS":raise ValueError("Owner confirmation missing")
    branch=get("branches/main");pages=get("pages")
    if branch["commit"]["sha"]!=release or not branch.get("protected"):raise ValueError("Main drift/protection mismatch")
    if pages.get("build_type")!="workflow" or pages.get("html_url")!=load_manifest()["publicBase"] or pages.get("cname") is not None or not pages.get("https_enforced"):raise ValueError("Pages configuration drift")
    # The server also enforces github-pages environment branch rules at deploy.
    return {"status":"PASS","releaseSha":release,"artifactSha256":digest,"pages":"workflow; same URL and HTTPS"}
def api_get(path):
    req=urllib.request.Request("https://api.github.com/repos/"+REPOSITORY+"/"+path,headers={"Authorization":"Bearer "+os.environ["GH_TOKEN"],"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"})
    with urllib.request.urlopen(req,timeout=20) as r:return json.load(r)
if __name__=="__main__":print(json.dumps(verify(os.environ,api_get)))
