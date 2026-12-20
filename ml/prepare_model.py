"""Build the CPU frozen encoder and public gallery from the pinned checkpoint."""
import json, hashlib, subprocess, os, time
from pathlib import Path
import numpy as np
from PIL import Image, ImageOps
ROOT=Path(__file__).resolve().parents[1]
MODEL=ROOT/'public/model'
VERSION='square256-center224-rgb64-center2-v2'
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def hist(rgb):
    h,w,_=rgb.shape
    v=rgb.astype(np.int32)//64
    bins=v[:,:,0]*16+v[:,:,1]*4+v[:,:,2]
    weights=np.ones((h,w));weights[h//4:3*h//4,w//4:3*w//4]=2
    counts=np.bincount(bins.ravel(),weights=weights.ravel(),minlength=64)
    return counts/counts.sum()
def pixels(path):
    im=ImageOps.exif_transpose(Image.open(path)).convert('RGB')
    side=min(im.size);x=(im.width-side)/2;y=(im.height-side)/2
    return np.asarray(im.crop((x,y,x+side,y+side)).resize((256,256),Image.Resampling.BICUBIC).crop((16,16,240,240)))
def tensor(rgb):
    cfg=json.loads((MODEL/'manifest.json').read_text())['preprocessing']
    return (((rgb.astype(np.float32)/255)-np.array(cfg['mean'],np.float32))/np.array(cfg['std'],np.float32)).transpose(2,0,1)[None]
def unit(x):
    x=np.asarray(x,dtype=np.float32).ravel()
    return x/max(np.linalg.norm(x),1e-12)
def apply_historical_selection(manifest, result):
    """Apply an uncapped primary selection only for the exact evaluated encoder."""
    if (result.get('cpu_cap_requested') != 0
            or result.get('model_sha256') != manifest.get('modelSha256')
            or result.get('selection', {}).get('alpha') not in (0, .25, .5, .75, 1)):
        return False
    manifest.update(alpha=result['selection']['alpha'],
                    selectionSource='historical_coat_development',
                    selectionSeed=result['seed'],
                    selectionMetric='linear coat-set Jaccard nDCG@3; 11 candidates; grouped development split')
    return True

def get(url,path):
    subprocess.run(['curl','--fail','--silent','--show-error','--location','--retry','2','-o',str(path),url],check=True)
def build():
    import torch,timm,onnx,onnxruntime as ort
    from safetensors.torch import load_file
    MODEL.mkdir(exist_ok=True);cache=ROOT/'ml/cache';cache.mkdir(exist_ok=True)
    repo='https://huggingface.co/timm/mobilenetv3_small_100.lamb_in1k'
    meta=cache/'source.json'
    if not meta.exists():get('https://huggingface.co/api/models/timm/mobilenetv3_small_100.lamb_in1k',meta)
    source=json.loads(meta.read_text());rev='76b303ec28c466e9df37f4745dfb7aef20ab87ae';print('revision',rev,flush=True)
    weights=cache/'model.safetensors';cfg=cache/'config.json'
    if not weights.exists():get(f'{repo}/resolve/{rev}/model.safetensors',weights)
    if not cfg.exists():get(f'{repo}/resolve/{rev}/config.json',cfg)
    assert sha(weights)=='46d2c063b18125884c48937afa4c49e18128869e52e8db96df48bf0a4d7ff697'
    checkpoint=json.loads(cfg.read_text());pc=checkpoint['pretrained_cfg'];assert pc['input_size']==[3,224,224] and pc['crop_pct']==.875 and pc['interpolation']=='bicubic'
    model=timm.create_model('mobilenetv3_small_100',pretrained=False,num_classes=0)
    result=model.load_state_dict(load_file(str(weights)),strict=False)
    assert not result.missing_keys and all(k.startswith('classifier') for k in result.unexpected_keys),result
    model.eval();torch.set_num_threads(2)
    sample=torch.zeros(1,3,224,224)
    with torch.no_grad():out=model(sample)
    print('output',out.shape,flush=True)
    torch.onnx.export(model,sample,str(MODEL/'encoder.onnx'),input_names=['image'],output_names=['embedding'],opset_version=17,dynamo=False,do_constant_folding=True)
    onnx.checker.check_model(str(MODEL/'encoder.onnx'))
    sess=ort.InferenceSession(str(MODEL/'encoder.onnx'),providers=['CPUExecutionProvider'])
    test=sess.run(None,{'image':sample.numpy()})[0]
    assert np.allclose(test,out.numpy(),atol=1e-4,rtol=1e-3)
    m=dict(revision=rev,source=repo,license='Apache-2.0',weightSha256=sha(weights),modelSha256=sha(MODEL/'encoder.onnx'),bytes=(MODEL/'encoder.onnx').stat().st_size,opset=17,dimension=int(out.shape[-1]),versions=dict(torch=torch.__version__,timm=timm.__version__,onnx=onnx.__version__,onnxruntime=ort.__version__),transform=VERSION,alpha=0,checkpointConfig=checkpoint,preprocessing=dict(resize=256,crop=224,mean=pc['mean'],std=pc['std'],histogramBins=64,centerWeight=2))
    historical=ROOT/'public/primary-metrics.json'
    if historical.is_file():
        apply_historical_selection(m,json.loads(historical.read_text(encoding='utf8')))
    (MODEL/'manifest.json').write_text(json.dumps(m,indent=2))
    return sess,m
def gallery(sess=None,m=None):
    MODEL.mkdir(exist_ok=True)
    pets=json.loads((ROOT/'src/catalog.json').read_text(encoding='utf8'));h={};e={}
    for p in pets:
        rgb=pixels(ROOT/'public'/p['photo'].lstrip('/'));h[p['id']]=hist(rgb).tolist()
        if sess is not None:e[p['id']]=unit(sess.run(None,{'image':tensor(rgb)})[0]).tolist()
    output=dict(version=VERSION,modelSha256=m['modelSha256'] if m else None,histograms=h,embeddings=e)
    (MODEL/'gallery.json').write_text(json.dumps(output,separators=(',',':')))
    if m is not None:
        m.update(gallerySha256=sha(MODEL/'gallery.json'),catalogSha256=sha(ROOT/'src/catalog.json'),identicalTensorCosineThreshold=.999)
        (MODEL/'manifest.json').write_text(json.dumps(m,indent=2))
    print('Encoded',len(h),'histograms and',len(e),'embeddings')
if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser();parser.add_argument('--histogram-only',action='store_true');a=parser.parse_args()
    if a.histogram_only:gallery()
    else:
        session,manifest=build();gallery(session,manifest)
