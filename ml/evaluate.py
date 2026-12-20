"""Public photo smoke mode; identity-under-transformation only, not coat relevance."""
from pathlib import Path
import json,time
import numpy as np
from PIL import Image,ImageEnhance
import onnxruntime as ort
from prepare_model import ROOT,MODEL,pixels,hist,tensor,unit
ALPHAS=[0,.25,.5,.75,1]
# Fixed distinct query identities. No sample-photo branch and no historical data.
DEV=['cat-01','cat-04','cat-06','dog-01','dog-04','dog-06']
FINAL=['cat-05','cat-07','cat-09','dog-05','dog-07','dog-10']
def calculate():
    start=time.perf_counter()
    pets=json.loads((ROOT/'src/catalog.json').read_text(encoding='utf8'))
    by_id={p['id']:p for p in pets};gallery=json.loads((MODEL/'gallery.json').read_text())
    h,e=gallery['histograms'],gallery['embeddings']; manifest=json.loads((MODEL/'manifest.json').read_text())
    sess=ort.InferenceSession(str(MODEL/'encoder.onnx'),providers=['CPUExecutionProvider'])
    rng=np.random.default_rng(20261220); rows=[]; ref=[]; times=[]
    for split,ids in [('development',DEV),('final',FINAL)]:
        for i,ident in enumerate(ids):
            p=by_id[ident];rgb=pixels(ROOT/'public'/p['photo'].lstrip('/'));im=Image.fromarray(rgb)
            # Prespecified mild asymmetric crop and exposure shift.
            factor=[.62,1.25,.85][i%3]
            altered=ImageEnhance.Brightness(im.crop((14,8,212,215)).resize((224,224),Image.Resampling.BICUBIC)).enhance(factor)
            q=np.asarray(altered)
            qh=hist(q);t=time.perf_counter();qe=unit(sess.run(None,{'image':tensor(q)})[0]);times.append((time.perf_counter()-t)*1000)
            candidates=sorted(x['id'] for x in pets if x['active'] and x['species']==p['species'])
            hs={k:float(np.minimum(qh,h[k]).sum()) for k in candidates};cs={k:float((np.dot(qe,e[k])+1)/2) for k in candidates}
            rankings={str(a):sorted(candidates,key=lambda k:(-(a*cs[k]+(1-a)*hs[k]),k)) for a in ALPHAS}
            rankings['random']=list(rng.permutation(candidates))
            rows.append(dict(split=split,query=ident,species=p['species'],rank={a:r.index(ident)+1 for a,r in rankings.items()}))
            ref.append(dict(query=ident,split=split,histogram=hs,cosine=cs,ranks=rankings))
    def summarize(split):
        q=[r for r in rows if r['split']==split]
        return {method:dict(n=len(q),recall1=sum(r['rank'][method]==1 for r in q)/len(q),recall3=sum(r['rank'][method]<=3 for r in q)/len(q),mrr=sum(1/r['rank'][method] for r in q)/len(q)) for method in rows[0]['rank']}
    development=summarize('development');final=summarize('final')
    # Prespecified simplicity-first tie break on development MRR.
    selected=max(ALPHAS,key=lambda a:(development[str(a)]['mrr'],-a))
    if manifest.get('selectionSource')!='historical_coat_development':
        manifest['alpha']=selected
        manifest['selectionSource']='public_sample_smoke_development'
        (MODEL/'manifest.json').write_text(json.dumps(manifest,indent=2))
    deployed=manifest['alpha']
    sample_rank={}
    for p in pets:
        if p['active']:continue
        candidates=sorted(x['id'] for x in pets if x['active'] and x['species']==p['species'])
        sample_rank[p['id']]=sorted(candidates,key=lambda k:(-(deployed*(np.dot(e[p['id']],e[k])+1)/2+(1-deployed)*np.minimum(h[p['id']],h[k]).sum()),k))[:3]
    out=dict(mode='Public sample smoke: transformed same-image identity retrieval',seed=20261220,development=development,final=final,selectedAlpha=selected,deployedAlpha=deployed,queryCount=len(rows),gallerySize={s:sum(p['species']==s and p['active'] for p in pets) for s in ['cat','dog']},meanCpuInferenceMs=float(np.mean(times)),wallSeconds=time.perf_counter()-start,samples=sample_rank,limitations=['Only 12 queries, 6 development and 6 final.','Same-image transformations are easier than independent photos. No historical coat, breed or behavioral conclusions.','Candidate galleries overlap across development/final.','No rescuer metadata or uncertainty estimates.'],rows=rows)
    (ROOT/'public/metrics.json').write_text(json.dumps(out,indent=2))
    (ROOT/'docs/reference-scores.json').write_text(json.dumps(ref,indent=2))
    print(json.dumps(out,indent=2))
    return out
if __name__=='__main__':calculate()
