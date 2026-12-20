"""Optional independent Oxford-IIIT Pet breed-proxy diagnostic; no image exports."""
from __future__ import annotations
import argparse, hashlib, io, json, tarfile, time
from collections import defaultdict
from pathlib import Path
import numpy as np
import onnxruntime as ort
from PIL import Image, ImageOps
from prepare_model import ROOT,MODEL,hist, tensor, unit
SEED=20261220
def read_split(directory):
    with tarfile.open(directory/'annotations.tar.gz','r:gz') as tar:
        name=next(n for n in tar.getnames() if n.endswith('/trainval.txt'))
        rows=[]
        for line in tar.extractfile(name).read().decode().splitlines():
            if not line.strip() or line.startswith('#'):continue
            ident,breed,species,_=line.split();rows.append((ident,int(breed),int(species)))
        return rows
def load(directory,per_breed):
    rng=np.random.default_rng(SEED);groups=defaultdict(list)
    split=read_split(directory)
    for ident,breed,species in split:groups[(breed,species)].append(ident)
    choices={}
    for (breed,species),names in sorted(groups.items()):
        for i,ident in enumerate(rng.permutation(sorted(names))[:per_breed]):
            choices[ident]=(breed,species,'development' if i%2==0 else 'final')
    sess=ort.InferenceSession(str(MODEL/'encoder.onnx'),providers=['CPUExecutionProvider'])
    records=[];hashes=set();near={1:[],2:[]};counts={'exact_duplicates':0,'near_duplicates':0,'decode_error':0}
    with tarfile.open(directory/'images.tar.gz','r|gz') as tar:
        for member in tar:
            if not member.isfile() or not member.name.lower().endswith('.jpg'):continue
            ident=Path(member.name).stem
            if ident not in choices:continue
            try:
                data=tar.extractfile(member).read();digest=hashlib.sha256(data).digest()
                if digest in hashes:counts['exact_duplicates']+=1;continue
                image=ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert('RGB')
                breed,species,partition=choices[ident]
                # dHash is deliberately conservative: close in a 64-bit comparison.
                small=np.asarray(image.convert('L').resize((9,8),Image.Resampling.BILINEAR));bits=(small[:,1:]>small[:,:-1]).ravel()
                dh=int(''.join(map(str,bits.astype(int))),2)
                if any((dh^other).bit_count()<=3 for other in near[species]):counts['near_duplicates']+=1;continue
                hashes.add(digest);near[species].append(dh)
                size=min(image.size);x=(image.width-size)/2;y=(image.height-size)/2
                rgb=np.asarray(image.crop((x,y,x+size,y+size)).resize((256,256),Image.Resampling.BICUBIC).crop((16,16,240,240)))
                records.append(dict(id=ident,breed=breed,species=species,split=partition,h=hist(rgb),e=unit(sess.run(None,{'image':tensor(rgb)})[0])))
            except Exception:counts['decode_error']+=1
    return records,counts,len(split),len(choices)
def evaluate(records,split,pool_size):
    rng=np.random.default_rng(SEED+(0 if split=='development' else 1)+pool_size)
    groups=defaultdict(list)
    for r in records:
        if r['split']==split:groups[(r['breed'],r['species'])].append(r)
    queries=[];gallery=[]
    for key,group in sorted(groups.items()):
        group=sorted(group,key=lambda x:x['id']);q=int(len(group)/3)
        queries.extend(group[:q]);gallery.extend(group[q:])
    methods=['random','0','0.25','0.5','0.75','1']
    by_method={m:[] for m in methods};support=defaultdict(int);zero=0;covered={m:set() for m in methods}
    discounts=1/np.log2(np.arange(2,5))
    for q in queries:
        eligible=[r for r in gallery if r['species']==q['species']]
        candidates=[eligible[i] for i in rng.choice(len(eligible),min(len(eligible),pool_size),replace=False)]
        rel=np.array([x['breed']==q['breed'] for x in candidates],dtype=float)
        ideal=np.sort(rel)[::-1][:3]@discounts[:min(3,len(rel))]
        if ideal==0:zero+=1;continue
        h=np.array([np.minimum(r['h'],q['h']).sum() for r in candidates])
        e=np.array([(np.dot(r['e'],q['e'])+1)/2 for r in candidates])
        alphabetical=np.array([r['id'] for r in candidates])
        support[str(q['species'])]+=1
        for method in methods:
            if method=='random':
                orders=[rng.permutation(len(candidates))[:3] for _ in range(10)]
            else:
                a=float(method);orders=[np.lexsort((alphabetical,-(a*e+(1-a)*h)))[:3]]
            n=float(np.mean([rel[o]@discounts[:len(o)]/ideal for o in orders]))
            p=float(np.mean([rel[o].mean() for o in orders]))
            for o in orders:covered[method].update(candidates[i]['id'] for i in o)
            by_method[method].append((n,p,q['species']))
    summary={}
    for key,values in by_method.items():
        a=np.array(values,dtype=float)
        summary[key]=dict(n=len(a),ndcg3=float(a[:,0].mean()) if len(a) else None,precision3=float(a[:,1].mean()) if len(a) else None,coverage=len(covered[key])/max(len(gallery),1),per_species={str(s):float(a[a[:,2]==s,0].mean()) if len(a) and np.any(a[:,2]==s) else None for s in [1,2]})
    paired={}
    for method in ['0.25','0.5','0.75','1']:
        differences=np.array([x[0]-y[0] for x,y in zip(by_method[method],by_method['0'])])
        if differences.size:
            bootstrap=np.random.default_rng(SEED).choice(differences,(1000,len(differences)),replace=True).mean(axis=1)
            paired[method]=dict(delta_vs_color=float(differences.mean()),lo95=float(np.quantile(bootstrap,.025)),hi95=float(np.quantile(bootstrap,.975)),replicates=1000,unit='query; descriptive, not rescuer-group')
    return dict(queries=len(queries),gallery=len(gallery),zero_ideal=zero,support=dict(support),metrics=summary,paired_ndcg=paired)
def main(directory,cap=16):
    t=time.perf_counter();records,excluded,trainval,selected=load(directory,cap)
    result=dict(mode='Oxford-IIIT Pet trainval breed-proxy diagnostic',seed=SEED,official_trainval=trainval,selected=selected,decoded=len(records),excluded=excluded,pool11={},pool50={},limitations=['Breed labels are a separate proxy from coat colors.','Unknown actual animal identity and photographer/rescuer; exact and near image hashes cannot guarantee disjoint real identities.','Fixed cap per class; zero ideal gain queries reported and excluded from nDCG.','Development and final image groups disjoint; no raw image, identity, or embedding output.'])
    for size in [11,50]:
        dest=result['pool'+str(size)]
        for split in ['development','final']:dest[split]=evaluate(records,split,size)
        dev=dest['development']['metrics'];dest['dev_best_alpha']=max([0,.25,.5,.75,1],key=lambda a:(dev[str(a).rstrip('0').rstrip('.') if a not in [0,1] else str(a)]['ndcg3'] or 0,-a))
    result['seconds']=time.perf_counter()-t
    (ROOT/'docs/oxford-metrics.json').write_text(json.dumps(result,indent=2))
    print(json.dumps(result,indent=2))
if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('directory',type=Path);ap.add_argument('--per-breed',type=int,default=16);args=ap.parse_args();main(args.directory,args.per_breed)
