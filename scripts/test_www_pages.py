"""Offline WWW artifact acceptance: exact files/hashes and local dependencies."""
import argparse, json, posixpath, re, xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import urlsplit, unquote
from html.parser import HTMLParser
from build_www_pages import load_manifest, sha, digest_map

class References(HTMLParser):
    def __init__(self): super().__init__(); self.refs=[]; self.css=[]; self.in_style=False; self.forms=[]; self.scripts=[]
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if tag=="style": self.in_style=True
        if tag=="form": self.forms.append(a)
        if tag=="script" and a.get("src"): self.scripts.append(a["src"])
        for key in ["href", "src", "poster", "action"]:
            if a.get(key): self.refs.append((tag, key, a[key]))
        for part in a.get("srcset", "").split(","):
            if part.strip(): self.refs.append((tag, "srcset", part.strip().split()[0]))
        if a.get("style"): self.css.append(a["style"])
        if tag=="meta" and a.get("http-equiv", "").lower()=="refresh":
            match=re.search(r"url=(.+)",a.get("content", ""),re.I)
            if match:self.refs.append((tag,"refresh",match.group(1).strip()))
    def handle_endtag(self, tag):
        if tag=="style":self.in_style=False
    def handle_data(self, data):
        if self.in_style:self.css.append(data)

def local_target(source, url):
    x=urlsplit(url)
    if x.scheme or x.netloc:
        if x.netloc!="trenermedycznywarszawa.github.io" or not x.path.startswith("/studio-las-v15/"):return None
        p=x.path[len("/studio-las-v15/"):]
    else:
        if not x.path:return None
        p=x.path[len("/studio-las-v15/"):] if x.path.startswith("/studio-las-v15/") else posixpath.join(posixpath.dirname(source),x.path)
    return posixpath.normpath(unquote(p)).lstrip("/")

def verify(bundle):
    bundle=Path(bundle);m=load_manifest();expected={r["path"]:r["outputSha256"] for r in m["files"]}
    expected.update({p:sha(v.encode()) for p,v in m["generated"].items()})
    actual={p.relative_to(bundle).as_posix():sha(p.read_bytes()) for p in bundle.rglob("*") if p.is_file()}
    if any(p.is_symlink() for p in bundle.rglob("*")):raise ValueError("Artifact has symlinks")
    if actual!=expected:raise ValueError("Artifact contains missing, extra or changed files")
    if digest_map(actual)!=m["approvedArtifactSha256"]:raise ValueError("Digest mismatch")
    missing=[];external=set();checked=0;html_count=0;legacy_seo=[]
    for name in actual:
        if not name.endswith((".html",".css",".xml")):continue
        t=(bundle/name).read_text(encoding="utf-8-sig");refs=[];css=[]
        if name.endswith(".html"):
            html_count+=1;p=References();p.feed(t);refs+=p.refs;css+=p.css
            if any(x in t for x in ["assets/os/","studio-las-config.js","STUDIO_LAS_CONFIG","studio-las-os.html","tools/client-access"]):raise ValueError("OS/admin reference in WWW: "+name)
            if p.scripts:
                if name.startswith("v6/"):
                    allowed_prefix = "v6/"
                elif name == "przewodnik-v6.html" or name.startswith("przewodnik-v6/"):
                    allowed_prefix = "przewodnik-v6/"
                else:
                    raise ValueError("Unreviewed external script in preserved WWW: "+name)
                for src in p.scripts:
                    target=local_target(name,src)
                    if target is None or not target.startswith(allowed_prefix) or target not in actual:
                        raise ValueError(f"Unreviewed external script in {name}: {src}")
            if any("/studio-las-v14/" in u for tag,key,u in refs):legacy_seo.append(name)
            if name=="ankieta-kontakt.html":
                if len(p.forms)!=1 or p.forms[0].get("action")!=m["ingress"] or p.forms[0].get("method", "").upper()!="POST":raise ValueError("Contact endpoint changed")
                if "body:JSON.stringify(buildPayload(goal))" not in t or "event.preventDefault()" not in t:raise ValueError("Contact JSON transport changed")
                if "data-netlify" in t or "netlify-honeypot" in t:raise ValueError("Netlify Forms marker")
        elif name.endswith(".css"):css=[t]
        if name=="sitemap.xml":
            refs += [("xml","loc",e.text) for e in ET.fromstring(t).iter() if e.tag.endswith("}loc")]
        for text in css:
            for match in re.finditer(r'url\(\s*(?:"([^"]*)"|\x27([^\x27]*)\x27|([^)]*))\s*\)',text,re.I):
                refs.append(("css","url",next(v for v in match.groups() if v is not None).strip()))
        for tag,key,url in refs:
            target=local_target(name,url)
            if target is None:
                if url.startswith(("http://","https://")):external.add(urlsplit(url).netloc)
                continue
            checked+=1
            if target not in actual:missing.append({"from":name,"target":target})
    if missing:raise ValueError("Missing local references: "+json.dumps(missing,ensure_ascii=False))
    return {"status":"PASS","files":len(actual),"htmlPages":html_count,"localReferencesChecked":checked,"missingLocalReferences":0,"artifactSha256":digest_map(actual),"externalHostsPreservedNotProbed":sorted(external),"legacyV14SeoOrLinksPreserved":sorted(set(legacy_seo)),"productionFormSubmission":"NOT RUN"}

if __name__=="__main__":
    ap=argparse.ArgumentParser();ap.add_argument("--bundle",required=True);a=ap.parse_args();print(json.dumps(verify(a.bundle),ensure_ascii=False))
