# Primary historical evaluation — completed

The full official Adoption Prediction training-only benchmark ran using the owner-provided ZIP, without extraction. The reproducible protocol is in PRIMARY_PROTOCOL.md and the aggregate detail is in primary-metrics.json. The app manifest now selects alpha 1 (visual-only retrieval), with the local color histogram available as a fallback.

## Population and evaluation

- 14,993 original training rows and 58,311 listed training images. 3,428 multi-animal profiles and 235 eligible profiles lacking photos excluded. 41,723 photos decoded within the eligible cohort. Exact and near-image screening removed 768 profiles in 347 multi-profile clusters (78 crossing rescuers).
- 10,562 retained profiles: 7,400 development, 3,162 final. Whole rescuer groups separately assigned to query and gallery sets: development 2,508/4,892, final 1,055/2,107. Candidate pools were identical across methods, within the query species.
- Coat-set Jaccard provided graded relevance. Linear gain nDCG@3 excludes zero-ideal queries only, while precision@3 includes all queries using a Jaccard threshold of 0.5. Ten random repeats and 1,000 paired group-bootstrap replicates; seed 20261220.

| Method | Dev nDCG@3 (11) | Final nDCG@3 (11) | Final P@3 (11) | Final nDCG@3 (50) |
|---|---:|---:|---:|---:|
| Random | 0.451 | 0.445 | 0.303 | 0.328 |
| Histogram | 0.494 | 0.496 | 0.343 | 0.374 |
| Alpha 0.25 | 0.510 | 0.510 | 0.355 | 0.401 |
| Alpha 0.50 | 0.534 | 0.538 | 0.378 | 0.436 |
| Alpha 0.75 | 0.568 | 0.576 | 0.415 | 0.482 |
| Visual-only | 0.574 | 0.582 | 0.421 | 0.502 |

The predeclared rule selected visual-only on development data. The final 11-candidate test included 1,032 nDCG-eligible queries (23 zero-ideal excluded). Absolute visual-minus-color gain +0.086 (95% paired rescuer interval 0.065–0.110); versus random +0.137 (0.119–0.151). For 50 candidates, 1,051 eligible queries gave +0.128 (0.111–0.143) versus color. Visual coverage of the 11-pet query outputs was 69.3%, compared with random 75.1% and color 68.7%. Final visual nDCG for dogs 0.589 (661 eligible), cats 0.569 (371), common colors 0.615 (620) and uncommon colors 0.533 (412). A known-breed diagnostic gave visual nDCG 0.443 and color 0.410 among 254 eligible queries, mostly cats.

## Independent-view retrieval

816 final queries had a distinct alternate photo. Visual Recall@1/3/MRR were 0.781/0.926/0.860 in 11-pet pools and 0.616/0.770/0.713 in 50-pet pools. Color results were 0.438/0.650/0.588 and 0.265/0.413/0.378 respectively. Shared scenes and imperfect identity records limit this diagnostic.

## Private qualitative review

Four of eight reviewed duplicate-check examples appeared to show the same photograph with changes to scale, compression or labels; the four rejected pairs depicted different animals/scenes. Ten deliberately selected retrieval misses showed poor lighting, distant subjects, patterned coats and differences in body shape and pose. Some visually plausible suggestions disagreed with coat annotations. Among queries having a threshold-positive candidate, 189 returned no threshold-positive top-three suggestion, including 112 uncommon-color and six low-light queries. These observations are limited by the selected review sample. Historical images, identifiers and embeddings remain private.

Coat annotations favor color and act as an imperfect visual resemblance proxy. Grouping and conservative deduplication reduce leakage but do not detect every repeated identity, shared scene or labeling error. No behavioral, donation, health, breed-prediction or adoption-speed claim follows from this study.

## Reproduction and local verification

Run `python ml/adoption.py "C:\path\to\petfinder-adoption-prediction.zip"` from the project root. To run the notebook, set `PAWMATCH_ADOPTION_PATH` to the authorized ZIP or extracted input directory. The notebook also discovers a Kaggle-mounted training dataset. Its public-only mode displays aggregate historical results and runs the small public smoke experiment. A full uncapped CLI run and all 15 notebook cells were executed locally. The CLI run took about 151 seconds, with mean encoder inference 1.73 ms and peak observed memory 285 MiB.

The rebuilt app passed strict TypeScript, 2 unit checks, 10 browser acceptance groups, 6 design UX groups, 5 failure checks plus WebKit, 5 extra groups, and the lost-response retry test. All 12 browser/Python identical-tensor fixtures passed (minimum cosine >0.99999999). Independently decoded photographs had 35/36 shared top-three memberships; one dog fixture differed by one candidate. Maximum score difference 0.01301. Desktop headless local cold/warm matching was 1,416/872 ms; mean warm worker inference 26.5 ms. Guests made zero model requests. The recorded four-clip demo is 99.48 seconds, H.264 1440×900 at 25 fps, silent with captions.

Official competition requirements are verified and the narrated final video is complete. Public hosting and the unlisted video are verified. Kaggle version 4 completed the full official-input benchmark and exactly reproduced all reported primary aggregate metrics, partitions and independent-view results (557.2 seconds). See KAGGLE_VERIFICATION.md. Physical-device check and entrant review remain pending.
