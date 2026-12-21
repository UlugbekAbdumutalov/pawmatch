# Public notebook attachment

PawMatch-notebook-assets.zip contains the executed notebook, the 6,078,503-byte public ONNX encoder, model/transform and gallery manifests, the CC0 portrait derivatives and their metadata, static catalog, primary historical aggregates, public sample results, aggregate Oxford breed-proxy results, model and source license notices and pinned requirements. The attachment must contain no raw Oxford or historical Kaggle archives, real shelter records, private photographs, individual historical identifiers or historical embeddings.

For network-disabled execution, attach the ZIP as an approved Kaggle project input named PawMatch-notebook-assets.zip, or attach its extracted folder preserving the same structure. The notebook locates the project root, PAWMATCH_ASSET_DIR, or the Kaggle mounted bundle, copying/extracting a mounted input to a writable subfolder. The 15-cell notebook automatically detects the authorized Adoption Prediction training layout or uses PAWMATCH_ADOPTION_PATH pointing to the original ZIP or extracted folder. Without this input it displays saved historical aggregates and runs the public sample smoke experiment. To execute the separately licensed Oxford diagnostic, provide both official archives outside the public project and set PAWMATCH_OXFORD_DIR. The notebook contains actual full historical results and aggregate Oxford output from real local runs.

For exact runtime versions, requirements-notebook.txt pins numpy, pillow, onnxruntime, flatbuffers, packaging and protobuf. Public dataset version 2 at https://www.kaggle.com/datasets/ulugbekabdumutalov/pawmatch-notebook-assets includes nine Linux wheels supporting CPython 3.12 and the current Kaggle CPython 3.13 runtime. The public notebook at https://www.kaggle.com/code/ulugbekabdumutalov/pawmatch-the-birthday-post completed its full offline CPU run in version 4. The notebook checks for the core packages and uses the mounted wheelhouse when a package is missing. Use a networked machine with the same OS, architecture and Python version as the intended offline kernel to download wheels:

```sh
python -m pip download --only-binary=:all: -r requirements-notebook.txt -d wheelhouse
```

Attach the wheelhouse and requirements file only if the kernel lacks compatible packages. Install with `python -m pip install --no-index --find-links /path/to/wheelhouse -r /path/to/requirements-notebook.txt` in the kernel environment. The local Windows Python 3.12 runtime and offline inputs were tested. The Kaggle Linux runtime and actual uploaded attachment must be rehearsed by the owner. Do not upload historical/raw Oxford assets as a public project attachment. Model export (PyTorch, timm, ONNX) is separately reproducible using the full CPU project environment and pinned upstream model checkpoint.

Verify the official competition dataset and attachment permission first. No public attachment or account action has occurred.
