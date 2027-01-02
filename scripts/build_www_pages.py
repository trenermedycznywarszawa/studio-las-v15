"""Build only reviewed WWW files from the pinned published source. No network."""
import argparse, hashlib, json, subprocess
from pathlib import Path, PurePosixPath
ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "config/www-pages-allowlist.json"
V14_COMMIT = "cb91468a7d5f44b8453b99009dbf46e1e8527e90"
V14_FILES = frozenset({"v14/index.html", "v14/desktop.jpg", "v14/telefon.jpg"})
V3_COMMIT = "d2dd1a52f3a1a80896be7ff2fe401cb88645dcbd"
V3_FILES = frozenset({"v3.html", "ankieta-kontakt.html", "images/damian-hero2.webp"})
V4_COMMIT = "2a13307834c5097d9e44591c659932b3ada3b69d"
V4_FILES = frozenset({"v4.html"})
V5_COMMIT = "2899687e54af1c90ba05e24986f520979d11d85b"
V5_FILES = frozenset({
    "v5.html",
    "images/v5/damian-portret-desktop.webp",
    "images/v5/damian-portret-mobile.webp",
    "images/v5/guide-lekcja10.webp",
    "images/v5/guide-mapa.webp",
    "images/v5/guide-okladka.webp",
    "images/v5/guide-spis.webp",
    "images/v5/las-sciezka-hero-16x9.webp",
    "images/v5/las-sciezka-hero-4x5.webp",
    "images/v5/ogrod-lesny-3x2.webp",
    "images/v5/os-klient-dzisiaj.webp",
    "images/v5/os-klient-ustalenia.webp",
    "images/v5/sciezka-swierki-3x2.webp",
})
V6_COMMIT = "7e34d068126c75cb1592f628bc9dbe8464088812"
V6_FILES = frozenset({
    "v6/assets/awf.webp",
    "v6/assets/biomechanika.webp",
    "v6/assets/bryla.webp",
    "v6/assets/damian.webp",
    "v6/assets/horyzont.webp",
    "v6/assets/inter-medium.woff2",
    "v6/assets/inter-regular.woff2",
    "v6/assets/komunikacja.webp",
    "v6/assets/korony.webp",
    "v6/assets/lake.webp",
    "v6/assets/las-detal.webp",
    "v6/assets/las-hero-desktop-1600.webp",
    "v6/assets/las-hero-mobile-780.webp",
    "v6/assets/las-sciezka.webp",
    "v6/assets/newsreader-italic.woff2",
    "v6/assets/newsreader-medium.woff2",
    "v6/assets/newsreader-regular.woff2",
    "v6/assets/otwarcie.mp4",
    "v6/assets/outdoor.webp",
    "v6/assets/pfs.webp",
    "v6/assets/pomoc.webp",
    "v6/assets/przewodnik-1.webp",
    "v6/assets/reps.webp",
    "v6/assets/rzut.webp",
    "v6/assets/sala.webp",
    "v6/assets/swiatlo.webp",
    "v6/assets/szlak.webp",
    "v6/assets/widok.webp",
    "v6/assets/wysilek.webp",
    "v6/assets/wzorce.webp",
    "v6/assets/zywienie.webp",
    "v6/edukacja-i-doswiadczenie.html",
    "v6/favicon.png",
    "v6/historie.js",
    "v6/index.html",
    "v6/main.js",
    "v6/mobile.html",
    "v6/ruch.js",
    "v6/style.css",
})
V6_PAGE_COMMIT = "9927e370ba8ef9506db4d4f7a563600a61471c8e"
V6_PAGE_FILES = frozenset({
    "v6.html",
    "o-mnie-v6.html",
    "images/v6/damian-horyzont.webp",
    "images/v6/damian-jezioro.webp",
    "images/v6/damian-teren.webp",
    "images/v6/rzut-studia.webp",
})
PRZEWODNIK_V6_COMMIT = "6cdbaed33c88f0cbee9e16b62582bf4acd02da31"
PRZEWODNIK_V6_FILES = frozenset({
    "przewodnik-v6.html",
    "przewodnik-v6/brand/damian-portrait.webp",
    "przewodnik-v6/brand/ogrod-lesny.webp",
    "przewodnik-v6/css/przewodnik-v6.css",
    "przewodnik-v6/data/book-data.js",
    "przewodnik-v6/fonts/inter-medium.woff2",
    "przewodnik-v6/fonts/inter-regular.woff2",
    "przewodnik-v6/fonts/newsreader-italic.woff2",
    "przewodnik-v6/fonts/newsreader-medium.woff2",
    "przewodnik-v6/fonts/newsreader-regular.woff2",
    "przewodnik-v6/images/cover-editorial-forest.webp",
    "przewodnik-v6/images/cover-original-art.webp",
    "przewodnik-v6/js/przewodnik-v6-reader.js",
    "przewodnik-v6/rozdzialy/lekcja-01-sprawnosc-to-niezaleznosc.html",
    "przewodnik-v6/rozdzialy/lekcja-10-jak-rozumiec-rpe.html",
    "przewodnik-v6/rozdzialy/lekcja-30-zrozum-swoj-postep.html",
    "przewodnik-v6/rozdzialy/slowo-od-autora.html",
    "przewodnik-v6/vendor/page-flip.LICENSE.txt",
    "przewodnik-v6/vendor/page-flip.browser.js",
    "v6.html",
})
PRZEWODNIK_Z002_COMMIT = "fa4da6d03cd6c3753fbc04cdad4544d1833224d4"
PRZEWODNIK_Z002_FILES = frozenset({
    "przewodnik-v6/css/przewodnik-v6.css",
    "przewodnik-v6/data/book-data.js",
    "przewodnik-v6/rozdzialy/lekcja-01-sprawnosc-to-niezaleznosc.html",
    "przewodnik-v6/rozdzialy/lekcja-30-zrozum-swoj-postep.html",
})
PRZEWODNIK_UX_MOB_01_COMMIT = "e188f74b5a14ac99f9ca782c4ba8ff0882e508e3"
PRZEWODNIK_UX_MOB_01_FILES = frozenset({
    "przewodnik-v6/css/przewodnik-v6.css",
    "przewodnik-v6/js/przewodnik-v6-reader.js",
})
FORBIDDEN_ROOTS = {"assets", "tools", "docs", "supabase", "scripts", "demo", "prototypes", "studio-las-v16"}
FORBIDDEN_FILES = {"studio-las-os.html", "studio-management-os-3.0.html", "studio-las-config.js", "ankieta-pelna.html", "netlify.toml", "deploy-manifest.json"}

def sha(data): return hashlib.sha256(data).hexdigest()
def safe_path(value):
    p = PurePosixPath(value)
    if not value or p.is_absolute() or ".." in p.parts or "\\" in value or any(s.startswith(".") for s in p.parts):
        raise ValueError(f"Unsafe WWW path: {value}")
    if p.parts[0] in FORBIDDEN_ROOTS or p.name in FORBIDDEN_FILES or "studio-las-os" in value.lower():
        raise ValueError(f"Forbidden WWW surface: {value}")
    if p.suffix.lower() not in {".html", ".css", ".js", ".webp", ".jpg", ".jpeg", ".png", ".svg", ".ico", ".woff", ".woff2", ".txt", ".xml", ".mp4"}:
        raise ValueError(f"Unexpected WWW file type: {value}")
    return p

def load_manifest():
    m = json.loads(MANIFEST.read_text(encoding="utf-8"))
    if m["wwwSourceCommit"] != "5c2dd6e8f13c155f414e751fd7e66ccc793f57a7":
        raise ValueError("WWW baseline changed; new owner review required")
    if m["generated"] != {".nojekyll": ""}:
        raise ValueError("Unreviewed generated files")
    paths = [r["path"] for r in m["files"]]
    if paths != sorted(set(paths)): raise ValueError("Duplicate/unsorted WWW allowlist")
    if {p for p in paths if p.startswith("v14/")} != V14_FILES:
        raise ValueError("Unexpected V14 preview files")
    for p in paths: safe_path(p)
    return m

def digest_map(files):
    return sha(json.dumps(files, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode())

def build(repository, output):
    m = load_manifest(); output = Path(output).resolve()
    if output.exists() and any(output.iterdir()): raise ValueError("Output must be new or empty; never delete existing files")
    payload = {}
    for row in m["files"]:
        path = row["path"]
        # The public homepage and every existing URL stay on the original baseline.
        source = (
            PRZEWODNIK_UX_MOB_01_COMMIT if path in PRZEWODNIK_UX_MOB_01_FILES
            else PRZEWODNIK_Z002_COMMIT if path in PRZEWODNIK_Z002_FILES
            else PRZEWODNIK_V6_COMMIT if path in PRZEWODNIK_V6_FILES
            else V14_COMMIT if path in V14_FILES
            else V3_COMMIT if path in V3_FILES
            else V4_COMMIT if path in V4_FILES
            else V5_COMMIT if path in V5_FILES
            else V6_COMMIT if path in V6_FILES
            else V6_PAGE_COMMIT if path in V6_PAGE_FILES
            else m["wwwSourceCommit"]
        )
        mode = subprocess.check_output(["git", "-C", str(repository), "ls-tree", source, "--", path]).decode().split()[0]
        if mode not in {"100644", "100755"}: raise ValueError("Links/non-files forbidden")
        data = subprocess.check_output(["git", "-C", str(repository), "show", source + ":" + path])
        if sha(data) != row["sha256"]: raise ValueError("Baseline hash mismatch: " + path)
        for change in row["transforms"]:
            if not (path.startswith("blog/") and change["remove"] in {
                "background-image:url('./images/blog/post-hero.jpg');",
                "background-image:url('./images/blog/post-04-hero.jpg');"
            } and change["count"] == 1): raise ValueError("Unreviewed transformation")
            target = change["remove"].encode()
            if data.count(target) != 1: raise ValueError("Transformation precondition mismatch")
            data = data.replace(target, b"")
        if sha(data) != row["outputSha256"]: raise ValueError("Output hash mismatch: " + path)
        payload[path] = data
    payload.update({p: v.encode() for p, v in m["generated"].items()})
    digest = digest_map({p: sha(d) for p, d in payload.items()})
    if digest != m["approvedArtifactSha256"]: raise ValueError("Unapproved artifact digest")
    output.mkdir(parents=True, exist_ok=True)
    for path, data in payload.items():
        dest = output / path; dest.parent.mkdir(parents=True, exist_ok=True); dest.write_bytes(data)
    return {"status": "PASS", "files": len(payload), "artifactSha256": digest, "wwwSourceCommit": m["wwwSourceCommit"]}

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--repository", default="."); ap.add_argument("--output", required=True)
    args = ap.parse_args(); print(json.dumps(build(args.repository, args.output), ensure_ascii=False))
