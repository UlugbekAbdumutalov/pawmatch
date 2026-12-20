import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {performance} from 'node:perf_hooks';

const base = process.env.PAWMATCH_URL;
assert(base, 'Set PAWMATCH_URL to the authorized deployment or local rehearsal.');
const origin = new URL(base).origin;
assert.equal(base.replace(/\/$/, ''), origin, 'Use the site origin.');
const evidence = {origin, environment: origin.startsWith('https:')?'hosted':'local', assets: {}, checks: []};
const browser = await chromium.launch({headless:true,channel:process.platform==='win32'?'msedge':undefined});
const host = await browser.newContext({viewport:{width:1440,height:900}});
const guest1 = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const guest2 = await browser.newContext({viewport:{width:1024,height:800}});
const hostPage = await host.newPage();
let cardId;
const record = name => { evidence.checks.push(name); console.log('PASS',name); };

try {
  const index = await fetch(origin);
  assert(index.ok);
  const script = (await index.text()).match(/<script[^>]+src="([^"]+)"/i)?.[1];
  assert(script,'The built page must include its script.');
  for (const [asset, expected] of [
    [script, /javascript/],
    ['/model/encoder.onnx', /octet-stream|onnx/],
    ['/model/wasm/ort-wasm-simd-threaded.wasm', /application\/wasm/],
    ['/photos/cat-01.jpg', /image\/jpeg/],
    ['/model/fixtures/cat-01.png', /image\/png/],
    ['/fonts/source.woff2', /woff|font/],
    ['/primary-metrics.json', /application\/json/],
  ]) {
    const response=await fetch(new URL(asset,origin),{method:'HEAD'});
    assert(response.ok,asset);
    const mime=response.headers.get('content-type')||'';
    assert.match(mime,expected,asset);
    evidence.assets[asset]={mime,cache:response.headers.get('cache-control')};
  }
  record('Static assets have the expected MIME types.');

  await hostPage.goto(origin+'/methods');
  await hostPage.getByText('0.582',{exact:true}).waitFor();
  const start=performance.now();
  await hostPage.goto(origin+'/create');
  await hostPage.getByLabel('Pet nickname').fill('Release QA');
  await hostPage.locator('input[type=file]').setInputFiles('public/photos/cat-09.jpg');
  await hostPage.locator('canvas.crop').waitFor();
  await hostPage.getByRole('button',{name:'Find matching pets'}).click();
  await hostPage.getByRole('heading',{name:'Choose a shelter pet.'}).waitFor({timeout:45000});
  assert.match(await hostPage.locator('.flow-heading').innerText(),/Visual matches/);
  evidence.freshPhotoJourneyMs=Math.round(performance.now()-start);
  await hostPage.getByRole('button',{name:/^Choose /}).first().click();
  await hostPage.getByRole('button',{name:'Create my card'}).click();
  await hostPage.waitForURL('**/card/*');
  const invitation=hostPage.url();cardId=invitation.split('/').at(-1);
  assert.match(cardId,/^[a-f0-9]{48}$/);
  const cookie=(await host.cookies()).find(c=>c.name==='pm_session');
  assert(cookie?.httpOnly && cookie.sameSite==='Strict');
  if(origin.startsWith('https:'))assert(cookie.secure);
  record('Fresh permitted photo matched locally and the host created a disposable card.');

  for(const [context,amount,stamp] of [[guest1,20,'Sardine tin'],[guest2,10,'Sunny window']]){
    const page=await context.newPage();
    const opened=await page.goto(invitation);
    assert(opened?.ok());
    const headers=opened.headers();
    assert.match(headers['x-robots-tag']||'',/noindex/);
    assert.match(headers['cache-control']||'',/no-store/);
    await page.getByRole('button',{name:'Add a demo gift'}).click();
    await page.getByRole('button',{name:'RM'+amount,exact:true}).click();
    await page.getByRole('button',{name:stamp,exact:true}).click();
    await page.getByRole('button',{name:'Review gift'}).click();
    await page.getByRole('button',{name:'Simulate RM'+amount+' gift'}).click();
    await page.getByRole('heading',{name:'Your stamp is on the card!'}).waitFor();
  }
  await hostPage.getByRole('button',{name:'Refresh card'}).click();
  await hostPage.waitForFunction(()=>document.querySelector('.card-sidebar')?.textContent.includes('RM30'));
  assert.equal(await hostPage.locator('.stamp-cell .stamp-art').count(),2);
  await hostPage.getByText('Gift breakdown',{exact:true}).click();
  assert.match(await hostPage.locator('.statement').innerText(),/RM27.10/);
  record('Separate guest sessions created two stamps and the host saw RM30 after refresh.');
} finally {
  if(cardId){
    const response=await host.request.post(origin+'/api/cards/'+cardId+'/redact',{headers:{Origin:origin,'Content-Type':'application/json'},data:{}});
    assert.equal(response.status(),200,'Dispose of the test card.');
    assert.equal((await guest1.request.get(origin+'/api/cards/'+cardId)).status(),404);
    record('The disposable card was redacted and its public route revoked.');
  }
  await browser.close();
}
if(process.env.PAWMATCH_EVIDENCE_FILE) await fs.writeFile(process.env.PAWMATCH_EVIDENCE_FILE,JSON.stringify(evidence,null,2));
console.log(JSON.stringify(evidence,null,2));
