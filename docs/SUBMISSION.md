# PawMatch — The Birthday Post

**A shared birthday postcard connects pets, friends and a shelter care fund.**

Public demo: https://pawmatch-competition.pawmatch-birthday-post.workers.dev · Public source: https://github.com/UlugbekAbdumutalov/pawmatch · Public notebook: https://www.kaggle.com/code/ulugbekabdumutalov/pawmatch-the-birthday-post · Unlisted YouTube walkthrough: (unlisted URL retained in the owner submission copy)

## The occasion

A pet birthday brings family-chat photos, treats and messages. PawMatch turns that familiar moment into a digital group card connected to shelter care. Rather than asking a rescue to organize an individual appeal for every birthday, the product lets a host select an approved shelter portrait that represents an existing pooled fund. Friends leave a stamp and a simulated gift, and the host keeps the finished postcard. The same flow works for adoption anniversaries, with no account required for either host or guest.

The payer is a friend or family member who receives an invitation and wants a meaningful contribution to the celebration. A friend can participate with a small amount, irrespective of the other gifts. The host benefits from a single invitation link and a shared keepsake. The shelter would benefit from a product that draws attention to an existing fund with a manageable number of approved profiles and no physical fulfillment. Whether people actually give is a hypothesis that needs its own evidence.

## A working digital experience

On the first screen, visitors can inspect an example card and select a photo of their own pet. They enter a nickname, choose birthday or adoption day, optionally provide age or years together, and confirm the species. A square image preview includes position and zoom controls. The photograph is processed locally. Visitors can also browse the illustrative catalog.

The model suggests three visually similar portraits from the selected species. In the public sample flow, Milo’s photo produces Kaya, Manja and Luna. The host can choose any portrait. The next screen confirms the portrait, preset dedication and shared fund. The public card contains the shelter portrait, with the original host photo kept in the browser. A newly created card has zero gifts.

The host copies the unlisted guest link and shares it through a channel they control. Independent browser sessions can view the same postcard and add gifts. One example guest chooses RM20 and a sardine-tin illustration, and another chooses RM10 and a sunny-window illustration. The confirmed contributions produce two equally prominent stamps and a total of RM30. A new gift appears in the host view and survives a refresh. The host can save a genuine 1800 × 1200 PNG, close the card to new gifts, or revoke public access by removing the nickname. An optional browser-generated calendar file provides a generic annual reminder.

Every contribution is explicitly a simulation. No real checkout, payment credential, sponsored campaign, email or donation transfer is enabled. No fund belongs exclusively to the animal pictured. The cards name fictional pooled care funds so the intended destination remains clear throughout the journey.

## What visual matching changes

Photo similarity is used only to reorder the visitor’s first three approved same-species portraits. It is not a predictor of adoption likelihood, financial need, animal identity, breed, medical urgency or giving probability. A manual browsing route remains available to everyone.

The prototype uses a frozen MobileNetV3 small encoder from timm, with a pinned Apache-2.0 checkpoint and a CPU-produced ONNX graph. It produces a normalized 1,024-dimensional pooled feature vector. A square crop is resized to 256 pixels and center cropped to 224, with RGB channels normalized using the source model’s configuration. We compare embeddings using cosine similarity and a center-weighted 64-bin RGB histogram using intersection. Historical development selects the visual model alone, with color as fallback. Candidate IDs break ties deterministically.

Twenty-two active illustrative portraits and two sample photos form the local catalog. Their CC0 authorship, sources, crop points and checksums are documented. The model, vectors, catalog and runtime are served from the same origin. Browser single-threaded WASM runs in a dedicated worker after photo selection. If the worker cannot run, an explicit local color-matching fallback or manual browsing is available.

## Evaluation and limitations

Our primary benchmark read the Adoption Prediction training archive. Of 14,993 profiles, metadata, missing photographs and duplicate-cluster screening removed 4,431; 10,562 remained. All 41,723 available eligible photos decoded. Whole rescuer groups separated 7,400 development and 3,162 final profiles, with disjoint query and gallery groups. Identical same-species candidate pools used coat-set Jaccard as linear nDCG@3 gain and a 0.5 precision threshold.

Visual-only was locked on development data (nDCG@3 0.574 versus color 0.494). Of 1,055 final 11-pet queries, 1,032 had positive ideal gain. Final nDCG@3 was 0.445 random, 0.496 color, 0.510/0.538/0.576 for three hybrid weights, and 0.582 visual. Paired group-bootstrap gain versus color was +0.086 (95% interval 0.065–0.110, 1,000 replicates). Precision@3 was 0.421 versus 0.343; 50-candidate nDCG was 0.502 versus 0.374. Visual nDCG was 0.569 cats, 0.589 dogs, 0.615 common and 0.533 uncommon colors. An independent-view diagnostic with 816 queries returned visual Recall@3 of 0.926 versus color 0.650.

Twelve public-photo smoke queries checked transformed-image retrieval. Browser/Python identical-tensor cosine exceeded 0.99999999, with 35/36 shared top-three memberships after separate photo decoding. Mean warm worker inference was 26.5 ms and local cold matching 1,416 ms. The separate Oxford breed-proxy study used 592 training images and 38 eligible final queries, scoring 0.790 visual and 0.202 color.

Coat labels favor color and imperfectly represent resemblance. Review of selected misses showed distracting low light, distant subjects, pose and patterned coats. Manual choice remains available. Historical images and identifiers stay private. Human visual resemblance and actual giving behavior require independent study.

## Accounting and reliability

The backend stores integer-sen demo intents and authoritative card state in D1. An unguessable guest identifier and a private browser session separate viewing from host management. A gift moves through a server-side state transition, and a reversal is recorded separately. Aggregate public totals are calculated from canonical successful, unreversed gifts. Cancelled, failed and expired intents do not leave stamps. Idempotent request keys and conditional writes prevent a repeated confirmation from creating another gift. Edge limits bound API traffic and new-session creation per network; D1 throttles authenticated mutations per session. Browser checks exercised two distinct guest sessions, concurrent confirmations, reversal, failed and cancelled intents, authorization, amount validation, pagination and a late confirmation after closure.

With a real provider, a participating shelter would need to verify its organization, payout account, permissions and fund purpose. A provider-hosted checkout would direct settlement to the approved beneficiary. The application would publish a stamp only after verified successful server events with matching amount, currency, beneficiary and intent reference. Disputes, refunds, settlement reconciliation, fees and compliance would require separate implementation and review. The competition app transfers RM0.

## Cost and what impact still needs evidence

Consider 1,000 monthly active people, including 50 hosts and 200 distinct guests. With hypothetical 20% completion and an RM20 gift, forty completed gifts would total RM800. A reference rate of 3% plus RM1 per successful charge produces RM64 in fees and RM736 before hosting or reversals. At 5% and 35% completion, the corresponding illustrative remainders are RM184 and RM1,288. The editable economics model also handles zero gifts and negative net contribution.

An independent Kaggle CPU run reproduced every reported primary ranking metric and split count exactly.

The client encoder is approximately 6.08 MB, with an additional 11.21 MB WASM runtime, loaded only for matching. Guests do not download it. Static assets and modest dynamic activity are designed for Workers and D1 free quotas, with a paid minimum of USD5 per month if approved. The owner would cover hosting. The hosted HTTPS smoke verified fresh-photo matching, two independent guest gifts, RM30 reconciliation and redaction. The cold fresh-photo journey took 23.8 seconds. A post-test D1 snapshot showed 257 rows read, 75 written and 90.1 kB stored in its first 24-hour counters. No paid plan change was made; the account subscription read was unavailable, so the cost model uses documented Free allowances rather than a claimed invoice. Real conversion, real provider fees and the incremental value of matching require an independently consented study. PawMatch makes that uncertainty explicit while offering a tangible postcard and a testable, low-cost local prototype.
