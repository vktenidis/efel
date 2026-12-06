#!/usr/bin/env python3
"""EFEL · έλεγχος κειμένων πριν από κάθε commit (και στο GitHub Actions).

Πιάνει τα λάθη που έσπασαν τα ελληνικά στο efel-prod76:
  - αρχείο που δεν είναι έγκυρο UTF-8
  - BOM στην αρχή
  - χαρακτήρες «�» (U+FFFD) ή mojibake (Ï€, Î±, Ã) σε αρχεία που πριν δεν τα είχαν
  - αλλαγή τέλους γραμμής (το index.html είναι CRLF, τα υπόλοιπα LF)
  - ίδια έκδοση efel-prodNN σε app.js, sw.js, index.html

Χρήση: python3 tools/check-text.py   (κωδικός εξόδου 1 αν βρει πρόβλημα)
"""
import pathlib, re, subprocess, sys

import os
ROOT = pathlib.Path(os.environ.get("EFEL_ROOT") or pathlib.Path(__file__).resolve().parent.parent)
FILES = ["app.js", "index.html", "sw.js", "assets/ui/v5.css", "assets/ui/league.css",
         "WORKLOG.md", "CLAUDE_HANDOFF.md", "docs/CHATGPT_RULES.md", "docs/STATE.md", "README.md",
         "privacy.html", "media-credits.html"]
FILES += [str(p.relative_to(ROOT)) for p in (ROOT / "supabase").glob("*.sql")]
FILES += [str(p.relative_to(ROOT)) for p in (ROOT / "docs" / "archive").glob("*.md")]
CRLF = {"index.html"}
# γνωστές παλιές εμφανίσεις (π.χ. το WORKLOG/HANDOFF που περιγράφουν το λάθος)
ALLOW_FFFD = {"CLAUDE_HANDOFF.md", "WORKLOG.md", "docs/CHATGPT_RULES.md"}
ALLOW_FFFD |= {str(p.relative_to(ROOT)) for p in (ROOT / "docs" / "archive").glob("*.md")}
MOJI = re.compile(r"(Ï[\u0080-¿€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]|Î[\u0080-¿‘’“”]|Ã[\u0080-¿])")

errors = []
for name in FILES:
    p = ROOT / name
    if not p.exists():
        continue
    raw = p.read_bytes()
    if raw.startswith(b"\xef\xbb\xbf"):
        errors.append(f"{name}: έχει BOM στην αρχή (αποθήκευσε ως UTF-8 χωρίς BOM)")
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError as e:
        errors.append(f"{name}: δεν είναι έγκυρο UTF-8 ({e})")
        continue
    if "�" in text and name not in ALLOW_FFFD:
        errors.append(f"{name}: περιέχει «�»· τα ελληνικά χάλασαν")
    m = MOJI.search(text)
    if m and name not in ALLOW_FFFD:
        line = text.count("\n", 0, m.start()) + 1
        errors.append(f"{name}:{line}: μοιάζει με χαλασμένα ελληνικά (mojibake «{m.group(0)}»)")
    crlf, lf = raw.count(b"\r\n"), raw.count(b"\n")
    if name in CRLF and lf and crlf != lf:
        errors.append(f"{name}: πρέπει να έχει παντού CRLF ({crlf} από {lf} γραμμές)")
    if name not in CRLF and crlf and name.endswith((".js", ".css")):
        errors.append(f"{name}: πρέπει να έχει LF, όχι CRLF")

vers = {}
VER = re.compile(r"(?:app\.js|v5\.css|league\.css|economy-model\.js|media\.json)\?v=(efel-prod\d+)|CACHE = '(efel-prod\d+)'")
for name in ("app.js", "sw.js", "index.html"):
    p = ROOT / name
    if p.exists():
        vers[name] = {a or b for a, b in VER.findall(p.read_text(encoding="utf-8", errors="replace"))}
allv = set().union(*vers.values()) if vers else set()
if len(allv) > 1:
    errors.append(f"διαφορετικές εκδόσεις cache: {sorted(allv)} (πρέπει να είναι ίδια σε app.js, sw.js, index.html)")

if (ROOT / "app.js").exists():
    r = subprocess.run(["node", "--check", str(ROOT / "app.js")], capture_output=True, text=True)
    if r.returncode:
        errors.append("app.js: node --check απέτυχε\n" + r.stderr.strip()[:500])

if errors:
    print("ΠΡΟΒΛΗΜΑΤΑ:\n- " + "\n- ".join(errors))
    sys.exit(1)
print("OK: UTF-8, τέλη γραμμής, έκδοση cache " + (", ".join(sorted(allv)) or "—") + ", node --check")
