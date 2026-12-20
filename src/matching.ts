import type {Pet,Species} from './contracts';
export function histogram(data:ImageData){const bins=new Float32Array(64);let total=0;for(let y=0;y<data.height;y++)for(let x=0;x<data.width;x++){const i=(y*data.width+x)*4;const r=data.data[i]>>6,g=data.data[i+1]>>6,b=data.data[i+2]>>6;const w=(x>=data.width/4&&x<data.width*3/4&&y>=data.height/4&&y<data.height*3/4)?2:1;bins[r*16+g*4+b]+=w;total+=w;}return Array.from(bins,v=>v/total)}
export function cropCanvas(img:HTMLImageElement,x:number,y:number,zoom:number,size=256){const canvas=document.createElement('canvas');canvas.width=canvas.height=size;const side=Math.min(img.naturalWidth,img.naturalHeight)/zoom;const left=(img.naturalWidth-side)*x/100,top=(img.naturalHeight-side)*y/100;const ctx=canvas.getContext('2d')!;ctx.imageSmoothingQuality='high';ctx.drawImage(img,left,top,side,side,0,0,size,size);return canvas}
export async function decode(src:string){const img=new Image();img.src=src;await img.decode();return img;}
export async function validatePhoto(file:File){
 if(file.size>10*1024*1024)throw Error('This photo is over 10 MB. Try a smaller copy.');
 if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPEG, PNG or still WebP. For HEIC, export a JPEG first.');
 const a=new Uint8Array(await file.arrayBuffer());const v=new DataView(a.buffer);let w=0,h=0;
 if(a.length<24)throw Error('This image is incomplete.');
 if(file.type==='image/png'&&a[0]===137&&a[1]===80&&a[2]===78&&a[3]===71){w=v.getUint32(16);h=v.getUint32(20);for(let p=8;p+12<=a.length;){const n=v.getUint32(p);if(String.fromCharCode(...a.slice(p+4,p+8))==='acTL')throw Error('Animated images are unsupported.');if(n>a.length-p-12)throw Error('Invalid PNG.');p+=12+n;}}
 else if(file.type==='image/jpeg'&&a[0]===255&&a[1]===216){for(let p=2;p+4<a.length;){if(a[p++]!==255)break;while(a[p]===255)p++;const marker=a[p++];if(marker===218||marker===217)break;const n=v.getUint16(p);if(n<2||p+n>a.length)break;if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)&&n>=7){h=v.getUint16(p+3);w=v.getUint16(p+5);break;}p+=n;}}
 else if(file.type==='image/webp'&&String.fromCharCode(...a.slice(0,4))==='RIFF'&&String.fromCharCode(...a.slice(8,12))==='WEBP'){const type=String.fromCharCode(...a.slice(12,16));if(type==='VP8X'&&a.length>=30){if(a[20]&2)throw Error('Animated WebP is unsupported.');w=1+a[24]+(a[25]<<8)+(a[26]<<16);h=1+a[27]+(a[28]<<8)+(a[29]<<16);}else if(type==='VP8L'&&a.length>=25){const bits=v.getUint32(21,true);w=(bits&16383)+1;h=((bits>>>14)&16383)+1;}else if(type==='VP8 '&&a.length>=30){w=v.getUint16(26,true)&16383;h=v.getUint16(28,true)&16383;}}
 if(!w||!h||w*h>24000000)throw Error('Use a readable still photo under 24 megapixels.');
}
interface ModelManifest {alpha:number;modelSha256:string;gallerySha256:string;transform:string;dimension:number;preprocessing:{resize:number;crop:number;mean:number[];std:number[]}}
interface Gallery {version:string;modelSha256:string;histograms:Record<string,number[]>;embeddings:Record<string,number[]>}
export async function encode(pixels:ImageData,digest:string,mean:number[],std:number[],signal?:AbortSignal):Promise<number[]>{
 const worker=new Worker(new URL('./encoder.worker.ts',import.meta.url),{type:'module'});
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{worker.terminate();reject(Error('Model timed out'))},30000);
  const finish=()=>{clearTimeout(timer);worker.terminate();signal?.removeEventListener('abort',abort)};
  const abort=()=>{finish();reject(Error('Matching cancelled'))};
  if(signal?.aborted){abort();return}signal?.addEventListener('abort',abort,{once:true});
  worker.onmessage=e=>{finish();if(e.data.error)reject(Error(e.data.error));else resolve(e.data.vector)};
  worker.onerror=e=>{finish();reject(Error(e.message))};
  worker.postMessage({pixels:pixels.data,digest,mean,std});
 });
}
export async function rank(canvas:HTMLCanvasElement,pets:Pet[],species:Species,signal?:AbortSignal){
 const active=pets.filter(p=>p.active&&p.species===species);
 const pixels=canvas.getContext('2d')!.getImageData(16,16,224,224);
 const q=histogram(pixels);
 let gallery:Gallery|undefined,model:ModelManifest|undefined,vector:number[]|undefined;
 try{
  const [g,m]=await Promise.all([fetch('/model/gallery.json',{signal}),fetch('/model/manifest.json',{signal})]);
  if(!g.ok||!m.ok)throw Error('Gallery unavailable');
  model=await m.json() as ModelManifest;const bytes=await g.arrayBuffer();const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  const candidate=JSON.parse(new TextDecoder().decode(bytes)) as Gallery;if(digest!==model.gallerySha256||candidate.version!==model.transform||candidate.modelSha256!==model.modelSha256)throw Error('Incompatible gallery');
  gallery=candidate;
  if(model.alpha>0)vector=await encode(pixels,model.modelSha256,model.preprocessing.mean,model.preprocessing.std,signal);
 }catch{if(signal?.aborted)throw Error("Matching cancelled");vector=undefined;}
 const alpha=vector&&model?model.alpha:0;
 const ranked=await Promise.all(active.map(async p=>{
  let h=gallery?.histograms[p.id];
  if(!h){const im=await decode(p.photo);const c=cropCanvas(im,50,50,1);h=histogram(c.getContext('2d')!.getImageData(16,16,224,224));}
  const color=h.reduce((sum,v,i)=>sum+Math.min(v,q[i]),0);
  const emb=gallery?.embeddings[p.id];
  const cosine=vector&&emb&&vector.length===emb.length?(emb.reduce((sum,v,i)=>sum+v*vector![i],0)+1)/2:0;
  return {pet:p,score:alpha*cosine+(1-alpha)*color};
 }));
 ranked.sort((a,b)=>b.score-a.score||a.pet.id.localeCompare(b.pet.id));
 return {ranked,method:alpha>0?'Visual matches':'Color matches',alpha};
}
