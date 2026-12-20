"""Generate and execute the portable primary + diagnostic PawMatch notebook."""
from pathlib import Path
import nbformat
from nbclient import NotebookClient

ROOT=Path(__file__).resolve().parents[1]
prep=(ROOT/'ml/prepare_model.py').read_text(encoding='utf8')
functions=prep[prep.index('def hist('):prep.index('def get(')]
smoke=(ROOT/'ml/evaluate.py').read_text(encoding='utf8')
smoke=smoke[smoke.index('ALPHAS='):smoke.index("if __name__")]
adoption=(ROOT/'ml/adoption.py').read_text(encoding='utf8')
adoption=adoption[:adoption.rindex('if __name__==')].replace('from __future__ import annotations','').replace('from prepare_model import ROOT, MODEL, hist, unit, apply_historical_selection','')
oxford=(ROOT/'ml/oxford.py').read_text(encoding='utf8')
oxford=oxford[oxford.index('import argparse'):oxford.index("if __name__")].replace('from prepare_model import ROOT,MODEL,hist, tensor, unit','')

setup="""from pathlib import Path
import json, time, os, shutil, zipfile
import sys, subprocess, importlib.util

# The optional Linux wheelhouse is attached to the public Kaggle assets dataset.
# Use it only when the runtime is missing the core CPU packages.
missing=[name for name in ('numpy','PIL','onnxruntime') if importlib.util.find_spec(name) is None]
if missing:
    kaggle_input=Path('/kaggle/input')
    wheel=next(kaggle_input.glob('**/onnxruntime-*.whl'),None) if kaggle_input.exists() else None
    if wheel is None:
        raise RuntimeError('Install the CPU dependencies in requirements-notebook.txt or attach the matching public Linux wheelhouse.')
    requirements=wheel.parent/'requirements-notebook.txt'
    if not requirements.is_file():
        requirements=wheel.parent.parent/'requirements-notebook.txt'
    if not requirements.is_file():
        raise RuntimeError('The wheelhouse input must contain requirements-notebook.txt.')
    subprocess.run([sys.executable,'-m','pip','install','--no-index','--find-links',str(wheel.parent),'-r',str(requirements)],check=True)
import numpy as np
import onnxruntime as ort
from PIL import Image, ImageOps, ImageEnhance

ROOT=Path(os.environ.get('PAWMATCH_ASSET_DIR',str(Path.cwd())))
if not (ROOT/'public/model/encoder.onnx').is_file() and (ROOT.parent/'public/model/encoder.onnx').is_file():
    ROOT=ROOT.parent
kaggle=Path('/kaggle/input')
mounted=next(kaggle.glob('**/public/model/encoder.onnx'),None) if kaggle.exists() else None
archive=next(kaggle.glob('**/PawMatch-notebook-assets.zip'),None) if kaggle.exists() else None
if not (ROOT/'public/model/encoder.onnx').is_file() or (kaggle.exists() and ROOT.resolve().is_relative_to(kaggle)):
    source=ROOT if (ROOT/'public/model/encoder.onnx').is_file() else (mounted.parents[2] if mounted else None)
    ROOT=Path.cwd()/'pawmatch-notebook-work'
    ROOT.mkdir(exist_ok=True)
    if source:
        for folder in ['public','src','docs']:
            if (source/folder).exists(): shutil.copytree(source/folder,ROOT/folder,dirs_exist_ok=True)
    elif archive:
        with zipfile.ZipFile(archive) as bundle:
            for item in bundle.namelist():
                if Path(item).is_absolute() or '..' in Path(item).parts: raise ValueError('Unsafe bundle path')
            bundle.extractall(ROOT)
MODEL=ROOT/'public/model'
(ROOT/'docs').mkdir(exist_ok=True)
assert (MODEL/'encoder.onnx').exists(), 'Attach the approved public project model and asset bundle.'
print('CPU notebook; no private data is bundled.')
"""

primary_run="""def locate_adoption_input():
    explicit=os.environ.get('PAWMATCH_ADOPTION_PATH')
    if explicit:
        return Path(explicit)
    # Detect the official training layout when mounted as approved Kaggle input.
    if not kaggle.exists():
        return None
    candidates=set()
    for csv_path in kaggle.glob('**/train/train.csv'):
        candidate=csv_path.parent.parent
        if (candidate/'train_images').is_dir() and any((candidate/f).is_file() for f in ['color_labels.csv','ColorLabels.csv','PetFinder-ColorLabels.csv']):
            candidates.add(candidate)
    if not candidates:
        for csv_path in kaggle.glob('**/train.csv'):
            candidate=csv_path.parent
            if (candidate/'train_images').is_dir() and any((candidate/f).is_file() for f in ['color_labels.csv','ColorLabels.csv','PetFinder-ColorLabels.csv']):
                candidates.add(candidate)
    if len(candidates)>1:
        raise ValueError('Multiple Adoption Prediction inputs found: set PAWMATCH_ADOPTION_PATH to the authorized one.')
    if candidates:
        return next(iter(candidates))
    archives=list(kaggle.glob('**/petfinder-adoption-prediction.zip'))
    if len(archives)>1:
        raise ValueError('Multiple Adoption Prediction archives found: set PAWMATCH_ADOPTION_PATH.')
    return archives[0] if archives else None

historical_input=locate_adoption_input()
if historical_input is not None:
    cut=int(os.environ.get('PAWMATCH_CPU_CAP','0'))
    primary_result=run_adoption(historical_input,cap=cut,output_root=ROOT)
    print('Primary benchmark rerun from authorized training input.')
else:
    saved=ROOT/'public/primary-metrics.json'
    primary_result=json.loads(saved.read_text()) if saved.exists() else None
    print('No authorized training input mounted here. Displaying packaged aggregate historical results if available. No historical rerun in this execution mode.')
"""

primary_tables="""if primary_result:
    r=primary_result
    print('INPUT AND FILTERS')
    print('Training records:',r['source']['training_rows'],'training photos:',r['source']['training_images'])
    print('Metadata exclusions:',r['metadata_exclusions'])
    print('Photo screening:',r['photo_scan'])
    print('Duplicate clusters:',r['duplicate_clusters'])
    print('Analyzed profiles:',r['sampled_profiles'],'split support:',r['splits'])
    print('Locked development alpha:',r['selection'])
    for split in ['development','final']:
        for pool in ['11','50']:
            group=r[split][pool]
            print('\\n',split,'pool',pool,'counts:',group['counts'],'queries:',group['queries_scored'])
            print('Method       nDCG@3    P@3 all   Coverage  Breed nDCG [n]')
            for method,values in group['metrics'].items():
                breed=values['breed_ndcg3']
                print(f"{method:10}  {values['ndcg3']:.4f}     {values['precision3_all']:.4f}     {values['coverage']:.4f}     {breed if breed is not None else 'NA'} [{values['breed_ndcg_support']}]")
    chosen=str(r['selection']['alpha'])
    print('\\nFINAL GROUPED PAIRED INTERVALS VS COLOR AND RANDOM')
    print(r['final']['11']['paired_ndcg_vs_color'])
    print(r['final']['11']['paired_ndcg_vs_random'])
    print('\\nFINAL SELECTED METHOD SUBGROUPS')
    print(r['final']['11']['metrics'][chosen]['subgroups'])
    print('\\nINDEPENDENT VIEW FINAL')
    for pool,table in r['independent_view'].items():
        print('pool',pool,'queries',table['queries_with_distinct_alternate'])
        for method,result in table['metrics'].items():
            print(method,result['all'])
    print('Runtime seconds:',r['elapsed_seconds'],'CPU mean encoder ms:',r['mean_cpu_encoder_ms'])
"""

cells=[
 nbformat.v4.new_markdown_cell('# PawMatch — The Birthday Post\n\n## Primary historical coat-relevance evaluation\nThe official Adoption Prediction labeled training split provides annotated coat-color sets. The product retrieves different pets within the chosen species. Jaccard overlap is an accessible graded proxy, with important limitations: coat annotation naturally favors color features and does not establish breed, individual identity, health, need or donation intent. No raw historical images, text, profile IDs or features are included in this notebook output.'),
 nbformat.v4.new_code_cell(setup),
 nbformat.v4.new_markdown_cell('## Frozen feature extraction\nMobileNetV3 small is pooled to 1024 dimensions. Color features use a center-weighted 64-bin RGB histogram. Python and browser use the pinned crop and model manifest.'),
 nbformat.v4.new_code_cell(functions),
 nbformat.v4.new_markdown_cell('## Fixed historical protocol\nTraining-only single-pet filtering, full-profile exact/near duplicate screening before splitting. Conservative duplicate clusters are removed. Rescuer groups are shuffled with seed 20261220 into approximately 70/30 development and final sets, then separate groups for queries and galleries within each. All methods rank identical same-species random pools of 11 or 50 candidates. Coat-set Jaccard is the linear nDCG gain, with precision threshold 0.5; zero ideal gain is excluded only for nDCG and reported. Alpha is chosen on development pool-11 using the predeclared simplicity and paired-bootstrap rules in docs/PRIMARY_PROTOCOL.md, then frozen before evaluating final data. One thousand whole-rescuer bootstrap replicates compare methods. The independent-view diagnostic alone permits a same-profile positive.'),
 nbformat.v4.new_code_cell(adoption),
 nbformat.v4.new_code_cell(primary_run),
 nbformat.v4.new_code_cell(primary_tables),
 nbformat.v4.new_markdown_cell('## Small public-sample smoke diagnostic\nTwelve transformed public-photo queries, six development and six final identities. Same-image positives are easier than independently photographed different pets. This is a pipeline and robustness check. Its provisional development choice is recorded separately from the locked primary selection.'),
 nbformat.v4.new_code_cell(smoke),
 nbformat.v4.new_code_cell("smoke_metrics=calculate()"),
 nbformat.v4.new_markdown_cell('## Separate Oxford-IIIT Pet breed-proxy diagnostic\nRun this explicitly by setting PAWMATCH_OXFORD_DIR to a local folder containing the two authorized archives. Its breed annotation proxy is different from coat-color overlap. Only aggregate outputs are distributed.'),
 nbformat.v4.new_code_cell(oxford),
 nbformat.v4.new_code_cell("if os.environ.get('PAWMATCH_OXFORD_DIR'):\n    main(Path(os.environ['PAWMATCH_OXFORD_DIR']),16)\nelse:\n    saved=ROOT/'docs/oxford-metrics.json'\n    if saved.exists():\n        archived=json.loads(saved.read_text())\n        print('Packaged Oxford aggregate results; no rerun:',archived['decoded'],'decoded images')\n    else: print('Oxford input absent; optional diagnostic skipped.')"),
 nbformat.v4.new_markdown_cell('## Interpretation and limitations\nAn image ranking result measures an annotation-based retrieval proxy. Grouping and duplicate screening reduce leakage but cannot fully remove shared-scene or identity bias. Actual willingness to give or incremental value of personalized cards requires a separate consent-based behavioral study. The project uses only fictional, rights-cleared public demo portraits in its interface.')
]
nb=nbformat.v4.new_notebook(cells=cells,metadata={'kernelspec':{'display_name':'Python 3','language':'python','name':'python3'}})
path=ROOT/'notebooks/PawMatch.ipynb'
nbformat.write(nb,path)
NotebookClient(nb,timeout=1200,kernel_name='python3',resources={'metadata':{'path':str(ROOT)}}).execute()
nbformat.write(nb,path)
print('Notebook executed:',len(nb.cells),'cells')
