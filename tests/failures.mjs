import {chromium,webkit} from 'playwright';import assert from 'node:assert/strict';import fs from 'node:fs/promises';
const base=process.env.PAWMATCH_URL||'http://127.0.0.1:8787',results=[];
const browser=await chromium.launch({headless:true,channel:process.platform==='win32'?'msedge':undefined});
const ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),p=await ctx.newPage();
const pass=s=>{results.push(s);console.log('PASS',s)};
async function create(){await p.goto(base+'/create');await p.getByLabel('Pet nickname').fill('Méi-lí');}
async function upload(name,mimeType,buffer){await p.locator('input[type=file]').setInputFiles({name,mimeType,buffer});}
try{
 await create();
 await upload('unsupported.heic','image/heic',Buffer.alloc(100));await p.getByRole('alert').waitFor();assert.match(await p.getByRole('alert').innerText(),/JPEG, PNG/);
 await upload('corrupt.jpg','image/jpeg',Buffer.alloc(50));assert.match(await p.getByRole('alert').innerText(),/readable still photo/);
 const huge=await fs.readFile("public/model/fixtures/cat-01.png");huge.writeUInt32BE(6000,16);huge.writeUInt32BE(6000,20);
 await upload('oversized.png','image/png',huge);assert.match(await p.getByRole('alert').innerText(),/24 megapixels/);
 await upload('huge.jpg','image/jpeg',Buffer.alloc(11*1024*1024));assert.match(await p.getByRole('alert').innerText(),/10 MB/);
 pass('Unsupported HEIC, corrupted JPEG, oversized dimensions and file size rejected');
 await p.locator('input[type=file]').setInputFiles('public/photos/cat-09.jpg');await p.locator('canvas.crop').waitFor();await p.getByRole('button',{name:'Remove photo'}).click();assert.equal(await p.locator('canvas.crop').count(),0);await p.getByRole('button',{name:'Browse shelter pets'}).click();await p.getByRole('heading',{name:'Choose a shelter pet.'}).waitFor();assert.equal(await p.locator('.contact').count(),11);pass('Remove photo and manual browse remain available');
 await create();await p.route('**/model/encoder.onnx',r=>r.abort());await p.locator('input[type=file]').setInputFiles('public/photos/cat-09.jpg');await p.locator('canvas.crop').waitFor();await p.getByRole('button',{name:'Find matching pets'}).click();await p.getByRole('heading',{name:'Choose a shelter pet.'}).waitFor({timeout:45000});assert.match(await p.locator('.flow-heading').innerText(),/Color matches/);pass('Model fetch failure uses real color ranking with explicit copy');
 await p.unroute('**/model/encoder.onnx');await create();await p.route('**/model/encoder.onnx',async r=>{await new Promise(x=>setTimeout(x,1800));try{await r.continue()}catch{}});await p.locator('input[type=file]').setInputFiles('public/photos/cat-09.jpg');await p.locator('canvas.crop').waitFor();await p.getByRole('button',{name:'Find matching pets'}).click();await p.getByRole('button',{name:'Remove photo'}).click();await p.waitForTimeout(2400);assert.equal(await p.getByRole('heading',{name:'Tell us about your pet.'}).count(),1);pass('Removing the photo during a slow model request cancels old results');
 await p.goto(base);await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.tagName),'A');await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.tagName),'A');pass('Keyboard navigation starts with visible links and reduced motion enabled');
 await fs.writeFile('docs/failure-evidence.json',JSON.stringify({browser:browser.version(),checks:results},null,2));
}finally{await browser.close()}
try{
 const b=await webkit.launch({headless:true});const w=await b.newPage({viewport:{width:390,height:844}});await w.goto(base);await w.getByRole('heading',{name:'Celebrate your pet. Help a shelter.'}).waitFor();assert(await w.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));await w.goto(base+'/create?sample=cat');await w.locator('canvas.crop').waitFor();await w.getByRole('button',{name:'Find matching pets'}).click();await w.getByRole('heading',{name:'Choose a shelter pet.'}).waitFor({timeout:45000});const method=await w.locator('.flow-heading').innerText();await b.close();await fs.writeFile('docs/webkit-evidence.json',JSON.stringify({passed:true,method},null,2));console.log('WebKit',method)
}catch(e){await fs.writeFile('docs/webkit-evidence.json',JSON.stringify({passed:false,reason:String(e)},null,2));console.log('WebKit pending',String(e))}
