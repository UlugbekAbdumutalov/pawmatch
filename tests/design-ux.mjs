import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const base=process.env.PAWMATCH_URL||'http://127.0.0.1:8787';
const browser=await chromium.launch({headless:true,channel:process.platform==='win32'?'msedge':undefined});
const shots=path.resolve('docs/screenshots');
await fs.mkdir(shots,{recursive:true});
const results=[];
const pass=s=>{results.push(s);console.log('PASS',s)};
const desktop=await browser.newContext({viewport:{width:1440,height:900}});
const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true});
const guest=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const a=await desktop.newPage(),b=await mobile.newPage(),c=await guest.newPage();
const shot=(p,name)=>p.screenshot({path:path.join(shots,name),fullPage:true});
const inView=async locator=>locator.evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.bottom<=window.innerHeight&&r.left>=0&&r.right<=window.innerWidth});
const step=(p,label)=>p.locator('.journey-steps [aria-current=step]').innerText().then(s=>assert(s.includes(label)));
const noOverflow=async p=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'horizontal overflow');

try {
  await a.goto(base+'/create');
  await a.getByRole('heading',{name:'Tell us about your pet.'}).waitFor();
  await shot(a,'create-desktop.png');
  await a.getByRole('link',{name:/Help/}).getAttribute('target').then(t=>assert.equal(t,'_blank'));
  await a.getByRole('button',{name:'Browse shelter pets'}).click();
  await a.getByRole('alert').waitFor();
  assert(await a.getByLabel('Pet nickname').evaluate(el=>document.activeElement===el));
  pass('Missing nickname has a clear recovery and focus; help opens separately');

  await b.goto(base+'/create');await step(b,'Your pet');
  await b.getByLabel('Pet nickname').fill('Nori');
  await b.getByRole('button',{name:'Adoption day'}).click();
  await b.getByLabel(/Years together/).fill('2');
  await b.getByRole('button',{name:'Dog',exact:true}).click();
  await shot(b,'create-mobile.png');
  await b.getByRole('button',{name:'Skip photo'}).click();
  await b.getByRole('heading',{name:'Choose a shelter pet.'}).waitFor();await step(b,'Choose a pet');
  assert.equal(await b.locator('.contact').count(),11);await noOverflow(b);await shot(b,'matching-mobile.png');
  await b.getByRole('button',{name:/Choose /}).first().click();
  await b.getByRole('heading',{name:'Review your card.'}).waitFor();await step(b,'Review card');
  await shot(b,'review-mobile.png');
  await b.getByRole('button',{name:'Back to shelter pets'}).click();await step(b,'Choose a pet');
  await b.getByRole('button',{name:'Back to your pet'}).click();await step(b,'Your pet');
  assert.equal(await b.getByLabel('Pet nickname').inputValue(),'Nori');assert.equal(await b.getByLabel(/Years together/).inputValue(),'2');assert.equal(await b.getByRole('button',{name:'Dog',exact:true}).getAttribute('aria-pressed'),'true');
  pass('Photo-free mobile path, three progress stages and back-navigation preserve pet details');

  await b.getByRole('button',{name:'Browse shelter pets'}).click();await b.getByRole('button',{name:/Choose /}).first().click();
  await b.getByRole('button',{name:'Create my card'}).click();await b.waitForURL('**/card/*');
  await b.getByRole('heading',{name:'2 years with Nori.'}).waitFor();
  await b.getByRole('button',{name:'Copy invitation link'}).waitFor();
  assert(await inView(b.getByRole('button',{name:'Copy invitation link'})),'mobile host primary action must be in viewport');
  assert.equal(await b.locator('.host-panel').evaluate(el=>el.open),false);
  assert.equal(await b.locator('.statement').evaluate(el=>el.open),false);
  const link=await b.getByLabel('Guest invitation URL').inputValue();
  await shot(b,'host-mobile.png');
  pass('Host sees invite link and main action immediately while settings and fees stay collapsed');

  await c.goto(link);await c.getByRole('heading',{name:'2 years with Nori.'}).waitFor();
  assert(await inView(c.getByRole('button',{name:'Add a demo gift'})),'guest primary action must be in viewport');
  assert.equal(await c.getByRole('button',{name:'Copy invitation link'}).count(),0);
  await shot(c,'guest-card-mobile.png');
  await c.getByRole('button',{name:'Add a demo gift'}).click();
  await c.getByRole('heading',{name:'Leave a gift and a stamp.'}).waitFor();
  await step(c,'Choose gift & stamp');
  assert.equal(await c.locator('.card-layout').count(),0);
  assert(await c.getByRole('button',{name:'Review gift'}).isDisabled());
  await c.getByRole('button',{name:'Other',exact:true}).click();await c.getByLabel('Other amount (RM)').fill('4');assert(await c.getByRole('button',{name:'Review gift'}).isDisabled());
  await c.getByRole('button',{name:'RM20',exact:true}).click();
  assert.equal(await c.getByLabel('Other amount (RM)').count(),0);assert(await c.getByRole('button',{name:'Review gift'}).isDisabled());
  await c.getByRole('button',{name:'Sardine tin',exact:true}).click();
  assert(await c.getByRole('button',{name:'Review gift'}).isEnabled());
  await noOverflow(c);await shot(c,'gift-mobile.png');
  await c.getByRole('button',{name:'Review gift'}).click();await step(c,'Review gift');
  await c.getByRole('button',{name:'Edit gift'}).click();
  assert.equal(await c.getByRole('button',{name:'RM20',exact:true}).getAttribute('aria-pressed'),'true');
  assert.equal(await c.getByRole('button',{name:'Sardine tin',exact:true}).getAttribute('aria-pressed'),'true');
  await c.getByRole('button',{name:'Review gift'}).click();
  await c.getByRole('button',{name:'Back to postcard'}).click();
  assert.match(await c.locator('.collection-amount').innerText(),/RM0/);
  pass('Guest gift is a focused two-step journey, with explicit validation, editable selection and safe exit');

  await c.getByRole('button',{name:'Add a demo gift'}).click();
  await c.getByRole('button',{name:'RM20',exact:true}).click();
  await c.getByRole('button',{name:'Sardine tin',exact:true}).click();
  await c.getByRole('button',{name:'Review gift'}).click();
  await c.getByRole('button',{name:'Simulate RM20 gift'}).click();
  await c.getByRole('heading',{name:'Your stamp is on the card!'}).waitFor();
  assert.match(await c.locator('.collection-amount').innerText(),/RM20/);
  await shot(c,'guest-success-mobile.png');
  await c.getByText('Gift breakdown',{exact:true}).click();
  assert.match(await c.locator('.statement').innerText(),/RM18.40/);
  pass('Completed gift returns directly to an updated postcard with visible confirmation');

  for(const width of [320,390,768,1024,1440]){
    await a.setViewportSize({width,height:880});
    for(const url of ['/', '/create', link.slice(base.length)]){
      await a.goto(base+url);
      if(url.includes('/card/'))await a.locator('.card-layout').waitFor();
      await noOverflow(a);
    }
  }
  pass('Home, creation and guest card layouts have no overflow at five viewport widths');
  await fs.writeFile('docs/design-ux-evidence.json',JSON.stringify({browser:browser.version(),checks:results},null,2));
} finally { await browser.close() }
