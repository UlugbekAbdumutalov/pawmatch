# Verification evidence

Local machine: Windows, Node 24.15.0, npm 11.12.1, Python 3.12 CPU, local Wrangler 4.20.0 D1, headless Edge 159 and Playwright WebKit 18.5. Localhost, emulated viewports, not a physical phone.

| Command or check | Result |
|---|---|
| npm run lint | Source and public asset check passed |
| npm run typecheck | Strict TypeScript passed |
| npm test | 2/2 tests, both migrations and contract helpers |
| npm run build | Vite production build passed |
| npm run test:browser | 10/10 grouped acceptance checks, no recorded browser errors |
| npm run test:failures | 5/5 grouped Edge error checks; WebKit sample and responsive rendering passed |
| node tests/extra.mjs | 5/5 grouped image, unicode, calendar and revocation checks |
| node tests/retry.mjs | 1/1 real lost-success-response/reload test |
| npm run test:parity | 12/12 identical transformed tensor parity fixtures, 12/12 full top-three independent decode membership overlap |
| npm run test:performance | Measured local and emulated slow-home journeys |
| ml/validate_catalog.py | 24 approved portraits, eight stable shared funds, checksums verified |
| ml/notebook.py with optional Oxford mode | 11 cells executed, actual smoke and 592-image Oxford diagnostic |
| Clean public asset bundle restart/run-all | 11 cells executed without local private archives |
| Fresh source archive extraction, npm ci and npm run check | Passed |
| npm run release:check | Intentionally fails pending official rules, external links and human review |

Source evidence: docs/browser-evidence.json, failure-evidence.json, webkit-evidence.json, extra-evidence.json, retry-evidence.json, parity-evidence.json, performance-evidence.json, reference-scores.json, oxford-metrics.json and public/metrics.json. All browser test data is fictional and isolated in local state. No receipt token, cookie or raw user photo is included in published test logs.

The full browser suite asserts local sample inference and different fresh-upload rankings, separate guest contexts, RM20 and RM10 totaling RM30, illustrative RM27.10 remaining, correct PNG dimensions, D1 idempotency, amount limits, retired sample and HTML/wish rejection, simultaneous confirmations, reversal, terminal cancellation/failure, thirteen stamps across sheets, late success prevention, host authorization, no upload/embedding/photo payloads, and five viewport widths (320/390/768/1024/1440). The extra suites cover malformed JPEG, oversized file/dimensions, HEIC, still/animated WebP, low light and blank-image recovery, EXIF orientation, interrupted inference, model fetch failure using local histogram fallback, keyboard start/focus and reduced motion, private generic recurring calendar, Unicode adoption nickname export and revocation. The timeout regression aborts a real committed success response, reloads, resumes the exact intent, and keeps one stamp and RM20.

The screenshot review found mobile headline words running together, tablet horizontal overflow, stamp accessible-name duplication, close postcard proportion and a postmark too near the title. Changes fixed the missing word spacing, increased the stacking breakpoint, gave stamp buttons explicit names, adjusted the 54% portrait half and stamp proportions, moved/shrank the postmark, and aligned exported stamp ink colors and text styling. Screenshots were recaptured and the exported postcard and eight video frames inspected. The MP4 duration was 98.24 seconds, H.264 1440×900, 25fps, without narration.

Remaining verification: actual phone and mobile network, thorough 200% real browser zoom and full keyboard-only journey, comprehensive WCAG 2.2 AA audit, reliability of non-pet abstention, deployment asset MIME/cache/CPU quotas, public-host abuse safeguards and human approval. The supplied official Kaggle tabs were attempted but their rule text was inaccessible; the owner must manually verify before release.

The submission draft contains 1339 whitespace-delimited words, within the requested 1,100–1,350 range.

## Subsequent design refinement
The revised UI passed the 10 browser acceptance groups, 6 design UX groups, 5 failure checks plus WebKit, 5 image/calendar/revocation checks, 1 lost-response resume check, 12 matching parity fixtures, strict typecheck, both unit tests and the production build. The design tests explicitly check progress labels, no-photo and back routes, immediate mobile copy/gift actions, collapsed settings and fees, invalid custom amount recovery, safe gift exit, consistent ledger feedback, and home, creation and guest screen overflow across five widths. See docs/design-ux-evidence.json and docs/DESIGN_REVIEW.md.

Updated emulated mobile first-contentful paint: 928 ms. Local cold/warm shortlist journeys 1,417/859 ms. Host: 24 completed responses and 9,542,172 reported body bytes; guest: 11 responses, 330,586 bytes, zero model requests. Identical-tensor cosine and decoded top-three overlap remained unchanged.

The 390px secondary-route smoke also rendered How it works, Privacy, Methods, Photo credits, Gift costs and the example postcard without horizontal overflow. See docs/design-help-evidence.json and docs/screenshots/how-mobile.png.

A final review-preview placement assertion was added to the main browser journey and passed after correction.

Final redesigned walkthrough: 98.96 seconds, H.264 1440×900, 25 fps, four real browser recordings with captions. Eight frames inspected, including the corrected desktop preview and updated gift completion.

## Historical evaluation and current application verification

The complete primary historical training-only run finished with 10,562 retained profiles; the notebook independently reran it (15 executed cells). Visual-only selected on development, final nDCG@3 0.582 against 0.496 color and 0.445 random. See PRIMARY_RESULTS.md and primary-metrics.json.

Current selection regression: lint, strict typecheck, both unit tests and Vite build passed. The 10 browser acceptance groups, 6 design checks, 5 failure checks plus WebKit, 5 extra checks and the lost-response test all passed. Identical-tensor parity passed 12/12, minimum cosine 0.9999999999977. Separately decoded images shared 35/36 top-three memberships (11 queries had three common IDs; one had two). Maximum absolute score difference 0.01301. Mean warm worker inference 26.5 ms. Emulated slow-home first-contentful paint 960 ms; local cold/warm matching 1,416/872 ms. Guest made zero model requests. Updated local recording 99.48 seconds, 1440×900, 25 fps, with silent captions. The new matching screenshot and mobile review/host/guest success screenshots were inspected.

The clean offline npm install/check, 15-cell public-only notebook restart, and independent primary rerun passed. The refreshed archives are built from the tested project files. Four targeted Python tests passed for color relevance, grouping, duplicate exclusions and model-bound selection. A ten-frame review included the centered primary score display.

## Public release rehearsal

Production build and Wrangler deployment dry-run verified existing D1/assets bindings and the new API/network rate limit bindings. In a fresh isolated D1 environment, both migrations, all ten main browser acceptance groups and six design checks passed. Network session recreation test: 30 fresh sessions admitted, 5 throttled, and a request with an existing valid session returned success. The completed narrated video is 99.48 seconds, H.264 1440 × 900 at 25 fps with mono 48 kHz AAC audio and an SRT caption file. All remaining isolated suites also passed: five failure scenarios plus WebKit, 12 parity fixtures with 35/36 independently decoded top-three memberships, five additional input/PNG/revocation checks, lost-response retry, and performance. Local cold/warm matching measured 1,402/854 ms; the guest made no model requests. The narrow public smoke test passed locally after defining explicit ONNX, WASM and font MIME types. It verified seven asset types, fresh-photo visual inference, two independent guest contributions totalling RM30, no-store/noindex card route and disposable-card redaction. The public GitHub repository was cloned anonymously and passed the full clean npm install, hash checks and build. The final hosted HTTPS smoke passed. Seven expected MIME and cache types were verified. The fresh-photo journey took 23,849 ms on the actual network and browser; two separately authenticated guests produced two stamps and RM30 after refresh. The test card was redacted and public access revoked. See release-smoke-hosted.json. This is a narrow functional hosted test, not a conversion or physical-phone study.

The final narrated video audio decoded successfully, with mean volume −17.7 dB and peak −1.5 dB. The optional Kaggle dependency bootstrap passed the public-only notebook restart; six verified Linux CPython 3.12 wheels are included in the separate publication kit. The actual Kaggle execution remains an account-dependent release check.

## Kaggle verification

Public kernel version 4 completed on CPU with internet disabled. Kaggle results exactly matched all local primary development/final method metrics, split sizes, selected alpha and independent-view metrics. Historical evaluation elapsed 557.156 seconds. Python 3.13 wheel compatibility and direct mounted input discovery were verified; see KAGGLE_VERIFICATION.md and kaggle-primary-metrics.json. The public notebook/dataset opened without login in an anonymous browser. Pip emitted unrelated preinstalled-package conflict notices but installed all pinned requirements and the full notebook completed.
