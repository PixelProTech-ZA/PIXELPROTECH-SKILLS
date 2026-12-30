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

## AI instructor on Cloudflare (run in this folder, needs Node)
Get a free key at aistudio.google.com. Never put it in a file or a chat.
Google's Gemini API terms: not for apps used by anyone under 18, and no personal information
on the free tier. Leave the AI off for classes with minors.

    npx wrangler login
    npx wrangler deploy                    # note the https://...workers.dev address
    npx wrangler secret put AI_API_KEY     # paste the Gemini key when asked
    openssl rand -hex 4                    # make a class code
    npx wrangler secret put CLASS_CODE     # paste that code
    sed -i "s|^const CLOUD_URL=.*|const CLOUD_URL='https://YOUR-WORKER.workers.dev';|" config.js
    git add . && git commit -m "Add AI instructor" && git push

If your site is not on pixelprotech-za.github.io, change ALLOWED_ORIGIN in wrangler.toml
and deploy again. In the app: Settings > Class code. The instructor appears in Guided mode.
Test the Worker offline: `node test-worker.mjs`

## Release an update
Change VERSION in sw.js (for example pps-v2 to pps-v3), then:

    git add . && git commit -m "Update" && git push

## What this version does
Desktop, File Desk, Docs, Sheets, Present, Mailroom, Web Desk, System Lab, 8 practical tasks
(including the Digital Workday Challenge) in Demonstration, Guided, Practice and Assessment modes,
portfolio, instructor review, rule-based instructor with optional Ollama.

## Season 2027
17 missions: 8 core, plus one that opens each month (season.js, `opens:'YYYY-MM'`; the first is open now,
then January to August 2027). An instructor PIN can open them all. Proving all 17 earns the Season Seal.
Proofprint (forge.js) draws each learner's results as a 3D woven form. Daily drill: five questions made
from the date. Locks use the device clock. November 2027 is left free for a new feature.

## Not built yet (from the master prompt)
- Server, logins, institutions, courses and instructor-authored assessments
- Tamper-proof records: everything is stored on the learner's device
- Archive compress/extract, .docx/.xlsx/.pptx import and export, spelling checks
- Charts in Present
- Separate key per learner (one shared class code). Local Ollama needs OLLAMA_ORIGINS set
