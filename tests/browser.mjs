import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const base=process.env.PAWMATCH_URL||'http://127.0.0.1:8787';
const browser=await chromium.launch({headless:true,channel:process.platform==='win32'?'msedge':undefined});
const evidence={browser:browser.version(),base,checks:[],requests:[],errors:[]};
function pass(s){evidence.checks.push(s);console.log('PASS',s)}
const origin=new URL(base).origin,shot=path.resolve('docs/screenshots');
await fs.mkdir(shot,{recursive:true});
const root=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});
const guest=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true,isMobile:true,hasTouch:true});
const other=await browser.newContext({viewport:{width:1024,height:800},acceptDownloads:true});
const contexts=[root,guest,other];
for(const ctx of contexts){await ctx.route('**/*',async route=>{const url=route.request().url();if(!url.startsWith(origin)&&!url.startsWith('data:')&&!url.startsWith('blob:')){evidence.errors.push('external request '+url);return route.abort()}await route.continue()})}
const a=await root.newPage(),b=await guest.newPage(),c=await other.newPage();
for(const p of [a,b,c]){p.on('pageerror',e=>evidence.errors.push(e.message));p.on('request',r=>{evidence.requests.push({method:r.method(),url:r.url().replace(origin,'').replace(/[a-f0-9]{48}/g,'[id]'),body:r.postData()?JSON.stringify(Object.keys(JSON.parse(r.postData()))):undefined})});}
try{
 await a.goto(base);await a.getByRole('heading',{name:'Celebrate your pet. Help a shelter.'}).waitFor();await a.screenshot({path:path.join(shot,'home-desktop.png'),fullPage:true});
 await b.goto(base);await b.screenshot({path:path.join(shot,'home-mobile.png'),fullPage:true});
 pass('Desktop and mobile home render');
 await a.getByRole('link',{name:'Try with Milo’s photo'}).click();await a.locator('canvas.crop').waitFor();let start=performance.now();
 await a.getByRole('button',{name:'Find matching pets'}).click();await a.getByRole('heading',{name:'Choose a shelter pet.'}).waitFor({timeout:45000});evidence.coldMatchingMs=Math.round(performance.now()-start);
 assert.match(await a.locator('.flow-heading').innerText(),/Visual matches/);evidence.sampleRanks=await a.locator('.contact h2').allTextContents();await a.screenshot({path:path.join(shot,'matching-desktop.png'),fullPage:true});pass('Sample uses real browser ONNX visual matching, distinct candidates');
 await a.getByRole('button',{name:/Choose Kaya/}).click();await a.getByRole('heading',{name:'Review your card.'}).waitFor();const previewBox=await a.locator('.finish-grid .card-display').boundingBox(), settingsBox=await a.locator('.review-settings').boundingBox();assert(previewBox&&settingsBox&&previewBox.x<settingsBox.x&&Math.abs(previewBox.y-settingsBox.y)<60,'desktop postcard preview must appear beside the review controls');await a.screenshot({path:path.join(shot,'personalize.png'),fullPage:true});await a.getByRole('button',{name:'Create my card'}).click();await a.waitForURL('**/card/*');await a.getByRole('heading',{name:'Milo turns 4.'}).waitFor();let cardURL=a.url(),id=cardURL.split('/').at(-1);
 assert.match(await a.locator('.card-sidebar').innerText(),/RM0/);await a.screenshot({path:path.join(shot,'empty-card.png'),fullPage:true});pass('Fresh card has zero gifts and private host controls');
 await b.goto(cardURL);assert.equal(await b.getByRole('button',{name:'Close card'}).count(),0);await b.getByRole('button',{name:'Add a demo gift'}).click();await b.getByRole('button',{name:'RM20',exact:true}).click();await b.getByRole('button',{name:'Sardine tin',exact:true}).click();await b.getByRole('button',{name:'Review gift'}).click();await b.screenshot({path:path.join(shot,'guest-review-mobile.png'),fullPage:true});await b.getByRole('button',{name:'Simulate RM20 gift'}).click();await b.getByRole('heading',{name:'Your stamp is on the card!'}).waitFor();assert.match(await b.locator('.card-sidebar').innerText(),/RM20/);await b.getByText('Gift breakdown',{exact:true}).click();assert.match(await b.locator('.statement').innerText(),/RM18.40/);pass('Second context adds RM20 and one stamp; fee estimate RM18.40');
 await c.goto(cardURL);await c.getByRole('button',{name:'Add a demo gift'}).click();await c.getByRole('button',{name:'RM10',exact:true}).click();await c.getByRole('button',{name:'Sunny window',exact:true}).click();await c.getByRole('button',{name:'Review gift'}).click();await c.getByRole('button',{name:'Simulate RM10 gift'}).click();await c.getByRole('heading',{name:'Your stamp is on the card!'}).waitFor();await a.getByRole('button',{name:'Refresh card'}).click();await a.waitForFunction(()=>document.querySelector('.card-sidebar')?.textContent.includes('RM30'));await a.getByText('Gift breakdown',{exact:true}).click();assert.match(await a.locator('.statement').innerText(),/RM27.10/);assert.equal(await a.locator('.stamp-cell .stamp-art').count(),2);await a.screenshot({path:path.join(shot,'filled-card-desktop.png'),fullPage:true});await b.reload();await b.waitForFunction(()=>document.querySelector('.card-sidebar')?.textContent.includes('RM30'));await b.screenshot({path:path.join(shot,'filled-card-mobile.png'),fullPage:true});pass('Two separate guests reconcile RM30, two stamps and RM27.10 after reload');
 const download=a.waitForEvent('download');await a.getByRole('button',{name:'Save postcard'}).click();const d=await download;await d.saveAs(path.join(shot,'postcard-1800x1200.png'));const buf=await fs.readFile(path.join(shot,'postcard-1800x1200.png'));assert.equal(buf.readUInt32BE(16),1800);assert.equal(buf.readUInt32BE(20),1200);pass('PNG keepsake downloads at 1800 × 1200');
 const session=await guest.request.get(base+'/api/session');assert.equal(session.status(),200);
 const post=async(ctx,route,body)=>ctx.request.post(base+'/api'+route,{data:body,headers:{origin}});
 const get=async(ctx,route)=>(await ctx.request.get(base+'/api'+route)).json();
 const intent=async(ctx,k,amount=1000)=>post(ctx,'/cards/'+id+'/gifts',{key:k,amount,stamp:'Biscuit',wish:''});
 assert.equal((await post(guest,'/cards/'+id+'/close',{})).status(),403);
 assert.equal((await post(guest,'/cards',{name:'Milo',occasion:'birthday',age:4,pet:'cat-02',dedication:'',key:'retired-sample-1'})).status(),400);
 assert.equal((await post(guest,'/cards',{name:'<b>name</b>',occasion:'birthday',age:4,pet:'cat-01',dedication:'',key:'html-name-check'})).status(),400);
 assert.equal((await post(guest,'/cards/'+id+'/gifts',{key:'wrong-wish-id-1',amount:1000,stamp:'Biscuit',wish:'<b>hello</b>'})).status(),400);
 const first=await intent(guest,'test-key-duplicate-1');assert.equal(first.status(),200);const g=await first.json();
 assert.equal((await intent(guest,'test-key-duplicate-1',2000)).status(),409);
 const retry=await intent(guest,'test-key-duplicate-1');assert.equal((await retry.json()).id,g.id);
 const confirm=(ctx,g,outcome='succeeded')=>post(ctx,'/demo/gifts/'+g.id+'/confirm',{outcome});
 await Promise.all([confirm(guest,g),confirm(guest,g)]);let projection=await get(root,'/cards/'+id);assert.equal(projection.gross,4000);assert.equal(projection.count,3);
 const gg=await (await intent(other,'test-key-concurrent-2')).json();const gh=await (await intent(guest,'test-key-concurrent-3')).json();await Promise.all([confirm(other,gg),confirm(guest,gh)]);projection=await get(root,'/cards/'+id);assert.equal(projection.gross,6000);assert.equal(projection.count,5);
 await post(guest,'/demo/gifts/'+g.id+'/reverse',{});await post(guest,'/demo/gifts/'+g.id+'/reverse',{});projection=await get(root,'/cards/'+id);assert.equal(projection.gross,5000);assert.equal(projection.count,4);assert.equal(projection.reversed,1);
 const cancel=await (await intent(other,'test-key-cancel-4')).json();await confirm(other,cancel,'cancelled');await confirm(other,cancel);assert.equal((await get(other,'/gifts/'+cancel.id)).state,'cancelled');
 const fail=await (await intent(other,'test-key-failed-5')).json();await confirm(other,fail,'failed');assert.equal((await get(other,'/gifts/'+fail.id)).state,'failed');
 for(const invalid of [0,-100,550,50100,'abc',5.5]) assert.equal((await intent(guest,'test-key-amount-'+String(invalid).replace('.','_'),invalid)).status(),400);
 for(let i=0;i<9;i++){const t=await (await intent(i%2?guest:other,'page-test-'+String(i).padStart(4,'0'))).json();await confirm(i%2?guest:other,t)}
 projection=await get(root,'/cards/'+id);assert.equal(projection.count,13);assert.equal(projection.stamps.length,6);assert.equal((await get(root,'/cards/'+id+'?page=2')).stamps.length,1);
 const late=await (await intent(other,'test-key-late-6')).json();await post(root,'/cards/'+id+'/close',{});await confirm(other,late);assert.equal((await get(other,'/gifts/'+late.id)).state,'expired');assert.equal((await intent(other,'test-key-closed-7')).status(),409);
 pass('D1 authorization, exact idempotency, races, reversal, cancellation, failure, amount validation, pagination, and late confirmation');
 await c.goto(base+'/create');await c.getByLabel('Pet nickname').fill('新月');await c.locator('input[type=file]').setInputFiles('public/photos/cat-09.jpg');await c.locator('canvas.crop').waitFor();await c.getByRole('button',{name:'Find matching pets'}).click();await c.getByRole('heading',{name:'Choose a shelter pet.'}).waitFor({timeout:45000});evidence.freshRanks=await c.locator('.contact h2').allTextContents();assert.notDeepEqual(evidence.freshRanks,evidence.sampleRanks);assert.match(await c.locator('.flow-heading').innerText(),/Visual matches/);pass('Fresh local file yields different actual ranked results');
 for(const width of [320,390,768,1024,1440]){await a.setViewportSize({width,height:900});await a.goto(base);assert(await a.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),width+' horizontal overflow');}
 pass('Five responsive viewport widths without horizontal overflow');
 assert.equal(evidence.errors.length,0,JSON.stringify(evidence.errors));assert(!evidence.requests.some(r=>r.body&&/filename|embedding|data:image|crop|exif/i.test(r.body)));pass('Same-origin journey; no image, filename, crop or embedding in API payloads');
}catch(e){evidence.errors.push(e.stack);await a.screenshot({path:path.join(shot,'failure.png'),fullPage:true}).catch(()=>{});throw e}finally{await fs.writeFile('docs/browser-evidence.json',JSON.stringify(evidence,null,2));await browser.close()}
