"""Validate a versioned public catalog before publishing or rebuilding its gallery."""
import hashlib,json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
assets={a['id']:a for a in json.loads((root/'public/photos/manifest.json').read_text(encoding='utf8'))}
pets=json.loads((root/'src/catalog.json').read_text(encoding='utf8'))
seen=set();funds={}
for p in pets:
    for key in ['id','name','story','alt','shelter','shelterId','fund','fundId','fundStatus','assetId','photo','source']:
        assert isinstance(p[key],str) and p[key].strip(),f'{p.get("id")}: missing {key}'
    assert p['id'] not in seen and p['species'] in ('cat','dog')
    seen.add(p['id'])
    assert type(p['active']) is bool and p['demo'] is True and p['currency']=='MYR'
    assert len(p['focal'])==2 and all(0<=x<=1 for x in p['focal'])
    a=assets[p['assetId']]
    assert a['species']==p['species'] and a['license']=='CC0' and a['author'] and a['source']
    img=root/'public'/p['photo'].lstrip('/')
    assert img.resolve().is_relative_to((root/'public/photos').resolve())
    assert hashlib.sha256(img.read_bytes()).hexdigest()==a['sha256']
    identity=(p['shelterId'],p['shelter'],p['fund'],p['species'],p['currency'],p['fundStatus'])
    assert funds.setdefault(p['fundId'],identity)==identity
    if p['active']:assert p['fundStatus']=='active'
for s in ['cat','dog']:
    assert len([p for p in pets if p['species']==s and p['active']])>=10
    assert len([p for p in pets if p['species']==s and not p['active']])==1
print('Catalog verified:',len(pets),'portraits,',len(funds),'stable shared funds')
