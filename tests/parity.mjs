import {chromium} from 'playwright';import fs from 'node:fs/promises';import assert from 'node:assert/strict';import {performance} from 'node:perf_hooks';
const base=process.env.PAWMATCH_URL||'http://127.0.0.1:8787';
const gallery=JSON.parse(await fs.readFile('public/model/gallery.json','utf8')),manifest=JSON.parse(await fs.readFile('public/model/manifest.json','utf8')),ids=JSON.parse(await fs.readFile('docs/parity-fixtures.json','utf8')),pets=JSON.parse(await fs.readFile('src/catalog.json','utf8'));
const workerPath='/assets/'+(await fs.readdir('dist/assets')).find(f=>f.startsWith('encoder.worker-'));
const browser=await chromium.launch({headless:true,channel:process.platform==='win32'?'msedge':undefined}),page=await browser.newPage();await page.goto(base);
const results=[];
const cosine=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)/Math.max(1e-12,Math.hypot(...a)*Math.hypot(...b));
const scores=(ident,q,e)=>pets.filter(p=>p.active&&p.id!==ident&&p.species===ident.split('-')[0]).map(p=>({id:p.id,score:manifest.alpha*(cosine(e,gallery.embeddings[p.id])+1)/2+(1-manifest.alpha)*q.reduce((s,x,i)=>s+Math.min(x,gallery.histograms[p.id][i]),0)})).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
try{
for(const ident of ids){
 const rendered=await page.evaluate(async({id,workerPath,digest,mean,std})=>{
   const worker=new Worker(workerPath,{type:'module'});const send=pixels=>new Promise((resolve,reject)=>{worker.onmessage=e=>e.data.error?reject(Error(e.data.error)):resolve(e.data.vector);worker.onerror=e=>reject(Error(e.message));worker.postMessage({pixels,digest,mean,std});});
   const load=async(url,raw)=>{const img=new Image();img.src=url;await img.decode();const can=document.createElement('canvas');can.width=can.height=raw?224:256;const ctx=can.getContext('2d');ctx.imageSmoothingQuality='high';const side=Math.min(img.width,img.height);ctx.drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,can.width,can.height);return ctx.getImageData(raw?0:16,raw?0:16,224,224).data};
   try{const exact=await load('/model/fixtures/'+id+'.png',true), t=performance.now(),a=await send(exact), cold=performance.now()-t;const p=await load('/photos/'+id+'.jpg',false),warmStart=performance.now(),b=await send(p),warm=performance.now()-warmStart;
   const h=Array(64).fill(0);let total=0;for(let y=0;y<224;y++)for(let x=0;x<224;x++){let i=(y*224+x)*4,w=x>=56&&x<168&&y>=56&&y<168?2:1;h[(p[i]>>6)*16+(p[i+1]>>6)*4+(p[i+2]>>6)]+=w;total+=w;}return {a,b,h:h.map(v=>v/total),cold,warm};}finally{worker.terminate()}
 },{id:ident,workerPath,digest:manifest.modelSha256,mean:manifest.preprocessing.mean,std:manifest.preprocessing.std});
 const expected=gallery.embeddings[ident];const exactCos=cosine(rendered.a,expected),decodedCos=cosine(rendered.b,expected);
 assert(exactCos>=.999,ident+' identical PNG cosine '+exactCos);
 const expectedRank=scores(ident,gallery.histograms[ident],expected),actualRank=scores(ident,rendered.h,rendered.b);
 const overlap=expectedRank.slice(0,3).filter(x=>actualRank.slice(0,3).some(y=>x.id===y.id)).length;
 const maxDiff=Math.max(...expectedRank.map(x=>Math.abs(x.score-actualRank.find(y=>y.id===x.id).score)));
 results.push({id:ident,exactCos,decodedCos,overlap,maxDiff,coldMs:rendered.cold,warmMs:rendered.warm,expected:expectedRank.slice(0,3).map(x=>x.id),actual:actualRank.slice(0,3).map(x=>x.id)});console.log(ident,exactCos,decodedCos,overlap,maxDiff);
}
const summary={count:results.length,minExactCos:Math.min(...results.map(x=>x.exactCos)),minDecodedCos:Math.min(...results.map(x=>x.decodedCos)),meanTop3Overlap:results.reduce((s,x)=>s+x.overlap,0)/results.length,maxScoreDiff:Math.max(...results.map(x=>x.maxDiff)),meanWarmMs:results.reduce((s,x)=>s+x.warmMs,0)/results.length,results};await fs.writeFile('docs/parity-evidence.json',JSON.stringify(summary,null,2));console.log(summary.count,'parity fixtures passed');
}finally{await browser.close()}
