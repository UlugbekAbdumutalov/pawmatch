import * as ort from 'onnxruntime-web/wasm';
ort.env.wasm.numThreads=1;
ort.env.wasm.wasmPaths='/model/wasm/';
let session:Promise<ort.InferenceSession>|undefined;
self.onmessage=async(event:MessageEvent<{pixels:Uint8ClampedArray;digest:string;mean:number[];std:number[]}>)=>{
 try{
  if(!session)session=(async()=>{const res=await fetch('/model/encoder.onnx');if(!res.ok)throw Error('Model unavailable');const buffer=await res.arrayBuffer();const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),x=>x.toString(16).padStart(2,'0')).join('');if(actual!==event.data.digest)throw Error('Model version mismatch');return ort.InferenceSession.create(buffer,{executionProviders:['wasm']})})();
  const size=224*224,vals=new Float32Array(size*3),mean=event.data.mean,std=event.data.std;
  for(let ch=0;ch<3;ch++)for(let i=0;i<size;i++)vals[ch*size+i]=(event.data.pixels[i*4+ch]/255-mean[ch])/std[ch];
  const s=await session;const result=await s.run({image:new ort.Tensor('float32',vals,[1,3,224,224])});const raw=Array.from(result.embedding.data as Float32Array);const norm=Math.max(Math.hypot(...raw),1e-12);self.postMessage({vector:raw.map(x=>x/norm)});
 }catch(e){session=undefined;self.postMessage({error:(e as Error).message})}
};
