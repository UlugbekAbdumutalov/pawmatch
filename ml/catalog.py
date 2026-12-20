"""Validate the rights-cleared public catalog and generate stable fictional records."""
from pathlib import Path
import json, hashlib
ROOT=Path(__file__).resolve().parents[1]
SHELTERS=['Rain Tree House','Bunga Lane Rescue','Kampung Kindness','Little Fern Haven']
NAMES={'cat':['Kaya','Milo','Suri','Nuri','Putih','Batik','Luna','Kopi','Bayang','Mimi','Tiga','Ciku','Manja','Salju'],'dog':['Bumi','Toto','Awan','Roti','Kacang','Hitam','Ollie','Putih','Susu','Pandan','Rimba','Jojo','Hujan','Madu']}
STORIES={'cat':['Kaya waits beside the kettle until somebody sits down.','Milo likes the sound of paper bags.','Suri watches the morning through the window.','Nuri settles on the rug after lunch.','Putih follows the sun across the floor.','Batik chooses the shady corner of the garden.','Luna naps beside the door.','Kopi stretches across a favourite cushion.','Bayang watches leaves move outside.','Mimi prefers the quiet end of the hallway.','Tiga sits near the kitchen when it is busy.','Ciku curls up before the rain starts.','Manja likes a folded blanket.','Salju finds the coolest tile.'],'dog':['Bumi brings his lead to the gate and then changes his mind.','Toto waits for a familiar whistle.','Awan likes the warm spot by the door.','Roti carries a toy between rooms.','Kacang pauses to sniff every leaf.','Hitam tilts his head at familiar sounds.','Ollie rests under the bench after a walk.','Putih likes sleeping beside a chair.','Susu settles on the porch in the afternoon.','Pandan waits by the gate for a familiar footstep.','Rimba prefers a slow walk around the yard.','Jojo brings a toy to anyone who sits down.','Hujan stays close during the rain.','Madu finds a patch of afternoon sun.']}
def main():
    assets=json.loads((ROOT/'public/photos/manifest.json').read_text(encoding='utf8'));out=[];seen=set()
    for a in assets:
        i=int(a['id'].split('-')[1])-1; s=a['species']; name=NAMES[s][i]; sample=i==1; shelter=SHELTERS[i%4]; fund=shelter+' · Shared '+s+' care fund'; shelter_id=['rain-tree','bunga-lane','kampung-kindness','little-fern'][i%4]
        path=ROOT/'public/photos'/f"{a['id']}.jpg"
        assert a['license']=='CC0' and a['id'] not in seen and hashlib.sha256(path.read_bytes()).hexdigest()==a['sha256']
        seen.add(a['id'])
        out.append(dict(id=a['id'],species=s,name=name,story=STORIES[s][i],photo='/photos/'+path.name,focal=a['focal'],alt=f'Illustrative {s} portrait',shelter=shelter,fund=fund,active=not sample,source=a['source'],assetId=a['id'],shelterId=shelter_id,fundId=shelter_id+'-'+s,currency='MYR',fundStatus='active',demo=True))
    for species in ['cat','dog']:
        assert sum(p['active'] and p['species']==species for p in out)>=10, f'Need at least ten active {species} portraits'
        assert sum(not p['active'] and p['species']==species for p in out)==1, f'Need one sample {species}'
        assert len({p['fundId'] for p in out if p['active'] and p['species']==species})>=2
    (ROOT/'src/catalog.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf8')
    print({s:sum(p['species']==s and p['active'] for p in out) for s in ('cat','dog')})
if __name__=='__main__':main()
