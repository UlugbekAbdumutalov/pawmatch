# Kaggle execution and publication verification

- Public CPU notebook: https://www.kaggle.com/code/ulugbekabdumutalov/pawmatch-the-birthday-post (latest version 4, COMPLETE).
- Public release inputs: https://www.kaggle.com/datasets/ulugbekabdumutalov/pawmatch-notebook-assets (dataset version 2, ready; nine pinned Python 3.12/3.13 Linux wheels).
- Official competition input: `petfinder-ai-fur-good`, training-only path; internet disabled and GPU disabled in kernel metadata.
- Both public URLs opened in a fresh anonymous browser with HTTP 200 and the expected PawMatch titles.
- The complete historical evaluation ran on Kaggle in 557.2 seconds. It retained 10,562 profiles and 1,055 final queries, with alpha 1. All development and final method metrics, split counts, selected alpha and independent-view metrics exactly reproduced the local aggregate.
- Final nDCG@3: visual 0.5818863428398592, color 0.49611114952695234, random 0.4451381728492132. The complete Kaggle-generated aggregate is `kaggle-primary-metrics.json` (SHA-256 `3857ef2f7171daf14c8b0a10fa6c3dadd45541cb2560baaf64011312f17379dd`).

The first run exposed Python 3.13 compatibility and offline wheels were added. Subsequent revisions eliminated recursive scans of unrelated mounted data and per-image metadata calls during directory listing. The final version uses one mounted-image filename listing and unchanged decode-based eligibility and ranking rules. Pip reported dependency conflicts with unrelated preinstalled libraries; the pinned required packages installed successfully and all notebook cells completed. No historical records, images, identifiers or individual feature embeddings were exported. The dataset's embedded public asset snapshot is version 2; the public notebook version 4 contains the latest executable discovery code.
