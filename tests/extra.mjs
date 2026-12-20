import {chromium} from 'playwright';import fs from 'node:fs/promises';import path from 'node:path';import assert from 'node:assert/strict';
const base=process.env.PAWMATCH_URL||'http://127.0.0.1:8787',browser=await chromium.launch({headless:true,channel:process.platform==='win32'?'msedge':undefined}),ctx=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true}),p=await ctx.newPage();
const results=[];const pass=s=>{results.push(s);console.log('PASS',s)};const folder=path.resolve(process.env.PAWMATCH_WORKDIR||'work','pawmatch-fixtures');
try{
 for(const file of ['rotated.jpg','low-light.jpg','still.webp','blank.png']){
  await p.goto(base+'/create');await p.getByLabel('Pet nickname').fill('新月');await p.locator('input[type=file]').setInputFiles(path.join(folder,file));await p.locator('canvas.crop').waitFor();
  assert(await p.locator('.photo-panel').innerText().then(x=>x.includes('centered on one cat')));
  if(file==='blank.png'||file==='low-light.jpg'){await p.getByRole('button',{name:'Find matching pets'}).click();await p.getByRole('heading',{name:'Choose a shelter pet.'}).waitFor({timeout:45000});assert.match(await p.locator('.flow-heading').innerText(),/suggestions/);await p.getByRole('button',{name:'See all cats'}).click();assert.equal(await p.locator('.contact').count(),11);}
 }
 pass('EXIF-rotated JPEG, low-light JPEG, still WebP and blank-image recovery');
 await p.goto(base+'/create');await p.locator('input[type=file]').setInputFiles(path.join(folder,'animated.webp'));await p.getByRole('alert').waitFor();assert.match(await p.getByRole('alert').innerText(),/Animated WebP/);pass('Animated WebP rejected');
 await ctx.request.get(base+'/api/session');
 const post=async(route,data)=>ctx.request.post(base+'/api'+route,{headers:{origin:base},data});
 const r=await post('/cards',{name:'春の月と小さな友だち',occasion:'adoption',age:3,pet:'cat-04',dedication:'',key:crypto.randomUUID()});assert.equal(r.status(),200);const id=(await r.json()).id;await p.goto(base+'/card/'+id);await p.getByRole('heading',{name:/3 years with/,level:1}).waitFor();
 let d=p.waitForEvent('download');await p.getByRole('button',{name:'Save postcard'}).click();let f=await d;await f.saveAs(path.join(folder,'unicode-empty-card.png'));const buf=await fs.readFile(path.join(folder,'unicode-empty-card.png'));assert.equal(buf.readUInt32BE(16),1800);assert.equal(buf.readUInt32BE(20),1200);pass('Unicode adoption nickname with empty PNG export');
 await p.getByText('Card settings',{exact:true}).click();await p.getByText('Remember next year',{exact:true}).click();await p.getByLabel('Choose a local calendar date').fill('2027-02-28');d=p.waitForEvent('download');await p.getByRole('button',{name:'Download private reminder'}).click();f=await d;await f.saveAs(path.join(folder,'private.ics'));const calendar=await fs.readFile(path.join(folder,'private.ics'),'utf8');assert(calendar.includes('DTSTART;VALUE=DATE:20270228'));assert(calendar.includes('/create'));assert(!calendar.includes('/card/'));assert(!calendar.includes('春の月'));pass('Private recurring calendar includes local date and generic new-card link only');
 const q=await post('/cards/'+id+'/redact',{});assert.equal(q.status(),200);assert.equal((await ctx.request.get(base+'/api/cards/'+id)).status(),404);pass('Host redaction revokes public link');
 await fs.writeFile('docs/extra-evidence.json',JSON.stringify({checks:results},null,2))
}finally{await browser.close()}
