"""Builds "Peptides - The Complete Guide.pdf" from book/index.html and the guides it lists.

    python book/build/build.py

Needs Node, Python with pymupdf, pypdf and Pillow, and Playwright's Chrome headless shell
(npx playwright install chromium-headless-shell). Fonts: Calibri and Georgia (Windows).

Steps: print once, read where each guide starts (folios), print again with those page numbers in the
contents, check the two agree, add bookmarks and links, then verify the result against the sources.
The finished file is book/Peptides - The Complete Guide.pdf. The guides and their order come from
index.html; adjustments.json tightens the spacing of guides whose last page would hold only a few lines.
"""

import json
import shutil
import subprocess
import sys
from pathlib import Path

here = Path(__file__).parent
out = here / "out"
book = here.parent / "Peptides - The Complete Guide.pdf"


def run(*command):
    print(">", " ".join(command[1:]), flush=True)
    subprocess.run(command, cwd=here, check=True)


shutil.rmtree(out, ignore_errors=True)
run("node", "print.cjs")
run(sys.executable, "audit.py")
first = json.loads((out / "folios.json").read_text())
run("node", "print.cjs")
run(sys.executable, "audit.py")
if json.loads((out / "folios.json").read_text()) != first:
    sys.exit("Guide start pages moved between the two prints; run the build again.")
issues = json.loads((out / "audit-issues.json").read_text(encoding="utf8"))
if issues:
    sys.exit(f"{len(issues)} source blocks missing from the PDF; see out/audit-issues.json")
run(sys.executable, "finish.py")
run(sys.executable, "verify.py")
shutil.copyfile(out / "Peptides - The Complete Guide.pdf", book)
print("Wrote", book)
