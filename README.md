# PixelProTech Skills — Virtual Computer Laboratory

Offline-first PWA. No build step, no dependencies, all files in one folder.

## Run
    unzip PixelProTech-Skills.zip -d pps && cd pps
    python3 -m http.server 8080      # open http://localhost:8080

## Test
    pip install playwright && playwright install chromium
    python3 test.py

## Deploy (GitHub Pages, needs the GitHub CLI: gh auth login)
This publishes the files, including the director photo, to a public repo.

    git init -b main && git add . && git commit -m "PixelProTech Skills v1"
    gh repo create PixelProTech-ZA/pixelprotech-skills --public --source=. --push
    gh api -X POST repos/PixelProTech-ZA/pixelprotech-skills/pages -f "source[branch]=main" -f "source[path]=/"

Open https://pixelprotech-za.github.io/pixelprotech-skills/ in Chrome on Android,
then ⋮ > Add to Home screen > Install.

## Release an update
Change VERSION in sw.js (pps-v1 to pps-v2), then:

    git add . && git commit -m "Update" && git push

## What this version does
Desktop, File Desk, Docs, Sheets, Present, Mailroom, Web Desk, System Lab, 8 practical tasks
(including the Digital Workday Challenge) in Demonstration, Guided, Practice and Assessment modes,
portfolio, instructor review, rule-based instructor with optional Ollama.

## Not built yet (from the master prompt)
- Server, logins, institutions, courses and instructor-authored assessments
- Tamper-proof records: everything is stored on the learner's device
- Archive compress/extract, .docx/.xlsx/.pptx import and export, spelling checks
- Charts in Present
- Hosted AI providers (only local Ollama; from another origin set OLLAMA_ORIGINS)
