# PawMatch — The Birthday Post

A local-first birthday / adoption-anniversary postcard. Choose a pet photo or browse a shelter portrait, invite friends to add simulated gifts, and save one collective postcard.

**Competition demo. All gifts are simulated. All shelters, stories and fund records are fictional.** No provider credentials, Kaggle login, GPU or public account is needed for the local product.

## Start the product

Prerequisites: Node.js 24 (tested 24.15.0), npm 11 (tested 11.12.1), Windows PowerShell or Linux shell. In this directory, from a fresh checkout containing the public assets and model:

Windows PowerShell:

```powershell
npm.cmd ci
npm.cmd run dev
```

Linux:

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:8787 . The command builds the static assets, applies the local D1 migration and launches Wrangler. Local state is in .wrangler/state. No Cloudflare login is necessary. Confirm the migration prompt if it appears. Stop with Ctrl+C. The checked-in database binding ID is a local placeholder only.

To test a gift, open the sample from the home page, edit the nickname if desired, choose Find matching pets, select a shelter portrait, choose a dedication and Create my card. Choose Copy invitation link and open it in a private window or another browser. Choose RM20, the sardine tin, review, then simulate. Repeat from a separate context with RM10 and a sunny-window stamp. The host can refresh or wait for a visible-page poll. The total should be RM30, two stamps and an illustrative RM27.10 remainder. Save a PNG from the card. No money moves.

## Local checks

```sh
npm run check
npm run test:browser
npm run test:design
npm run test:parity
npm run test:failures
npm run test:performance
# Additional image and calendar tests after running ml/test_fixtures.py:
node tests/extra.mjs
node tests/retry.mjs
npm run release:check
```

Keep the local server running in a second terminal for browser and parity checks. They create fresh demo cards in local D1. On Windows the scripts use installed Microsoft Edge via Playwright. On Linux install Chromium with `npx playwright install chromium`. The release gate intentionally fails until pending owner/public-link checks are completed.

For a clean disposable test namespace use Wrangler's `--persist-to` flag for both migration and dev; choose a fresh directory unique to that test run. Do not share that namespace with a public demo. For manual testing, localhost works on the same computer. Another physical device needs an explicitly configured private network and firewall access.

## Reproduce the scientific work

Python 3.12 CPU, a working HTTPS connection for installation, and about 2 GB free environment space. Public photo derivatives and encoder are already included. Never put authorized historical Kaggle data in public/ or a published repository.

Windows:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.lock.txt --extra-index-url https://download.pytorch.org/whl/cpu
.\.venv\Scripts\python.exe ml/catalog.py
.\.venv\Scripts\python.exe ml/prepare_model.py
.\.venv\Scripts\python.exe ml/notebook.py
.\.venv\Scripts\python.exe ml/parity.py
.\.venv\Scripts\python.exe ml/economics.py
```

Linux:

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.lock.txt --extra-index-url https://download.pytorch.org/whl/cpu
.venv/bin/python ml/catalog.py
.venv/bin/python ml/prepare_model.py
.venv/bin/python ml/notebook.py
.venv/bin/python ml/parity.py
.venv/bin/python ml/economics.py
```

If a dependency cannot install on the target OS, use the tested primary versions in requirements.lock.txt and match the platform's PyTorch CPU wheels. Run ml/validate_catalog.py after changes to the catalog. For the targeted local acceptance checks, first run ml/test_fixtures.py (it generates temporary files in work/). The notebook uses PIL, NumPy, ONNX Runtime, nbformat, nbclient and ipykernel. The model preparation script downloads the pinned upstream safetensors and configuration using curl, exports CPU ONNX, checks PyTorch/ONNX agreement, generates vectors, and writes the model manifest. Retain the copyright notices.

Notebook `notebooks/PawMatch.ipynb` contains the executed primary historical benchmark, the public sample smoke and Oxford aggregate output. See docs/NOTEBOOK_ASSETS.md for offline attachment. The public notebook is https://www.kaggle.com/code/ulugbekabdumutalov/pawmatch-the-birthday-post and its public assets are https://www.kaggle.com/datasets/ulugbekabdumutalov/pawmatch-notebook-assets. Version 4 completed with exact aggregate agreement. The final Kaggle publication kit contains dataset and notebook metadata, public asset ZIP and nine Linux x86_64 wheels for CPython 3.12 and 3.13. See docs/COMPETITION_RULES.md for verified submission requirements and docs/YOUTUBE_UPLOAD.md for the narrated video upload details. It expects the project asset bundle in the layout public/model and src/catalog.json. The current project folder contains the aggregate reports and the locked model manifest. The refreshed public-only portable ZIPs contain the final source and notebook assets. For Kaggle Project Files (after formal rule review), attach the notebook and approved public asset bundle. When an authorized historical training dataset is mounted the notebook reruns the full benchmark. Without it, the notebook displays the packaged historical aggregate and runs the public sample diagnostic. No credentials, network or GPU is needed with the required dependencies and approved data already available. No historical archive or Oxford images belong in the public bundle.

Run the historical evaluation locally from the supplied ZIP (no extraction required):

```powershell
python ml/adoption.py "C:\path\to\petfinder-adoption-prediction.zip"
$env:PAWMATCH_ADOPTION_PATH="C:\path\to\petfinder-adoption-prediction.zip"
python ml/notebook.py
```

The primary protocol and detailed interpretation are in docs/PRIMARY_PROTOCOL.md and docs/PRIMARY_RESULTS.md. A capped run writes a separate diagnostic report and does not change the model selection. The uncapped run used 10,562 retained profiles and selected the frozen visual encoder based on development data; the app now uses that selection.

Optional Oxford research benchmark, only using locally obtained official archives:

```sh
python ml/oxford.py /path/to/official-oxford-archives --per-breed 16
```

Keep the archives outside the project and do not publish them. See docs/MODEL_CARD.md for interpretation of both completed evaluation tasks.

## Deploy later, with owner authorization

See docs/DEPLOYMENT.md. The local database is isolated and is never deployed. Recheck competition rules and all public links before publishing or submitting. Use a distinct remote D1 database and fresh migrations. Hosting and release remain pending.

## Main files

- src/ — React routes, original SVG art, client worker, image checks, CSS, PNG export.
- worker.ts / migrations/ — API and authoritative simulated gift state.
- public/photos/manifest.json / public/model/manifest.json — licensed source inventory and model version.
- ml/ and notebooks/ — reproducible CPU model and evaluation.
- docs/ — evidence, submission, release, economics and demo materials.

Original code MIT. Original written documentation CC BY 4.0. Third-party assets retain their own licenses. See docs/LICENSES.md.
