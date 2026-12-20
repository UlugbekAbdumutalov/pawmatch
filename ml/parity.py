from pathlib import Path
import json
from PIL import Image
from prepare_model import ROOT,MODEL,pixels
ids=['cat-01','cat-02','cat-04','cat-05','cat-07','cat-09','dog-01','dog-02','dog-04','dog-05','dog-07','dog-10']
dest=MODEL/'fixtures';dest.mkdir(exist_ok=True)
for ident in ids:
    Image.fromarray(pixels(ROOT/'public/photos'/f'{ident}.jpg')).save(dest/f'{ident}.png')
(ROOT/'docs/parity-fixtures.json').write_text(json.dumps(ids,indent=2))
