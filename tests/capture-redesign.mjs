import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';

const base = process.env.PAWMATCH_URL || 'http://127.0.0.1:8790';
const dir = path.resolve(process.env.PAWMATCH_WORKDIR || 'work', 'pawmatch-redesign-capture');
await fs.mkdir(dir, {recursive:true});
const browser = await chromium.launch({headless:true, channel:process.platform==='win32'?'msedge':undefined});
const scenes = [];
const pause = (page, ms) => page.waitForTimeout(ms);
const button = (page, name) => page.getByRole('button', {name, exact:true});

async function open(storageState, mobile=false) {
  const viewport = mobile ? {width:390,height:844} : {width:1440,height:900};
  const ctx = await browser.newContext({viewport, isMobile:mobile, hasTouch:mobile, storageState,
    acceptDownloads:true, recordVideo:{dir, size:viewport}});
  await ctx.addInitScript(() => {
    const cursor = document.createElement('div');
    Object.assign(cursor.style,{position:'fixed',left:'0',top:'0',width:'22px',height:'22px',
      border:'2px solid #fff',background:'#6235acce',boxShadow:'0 0 0 2px #48257955',
      borderRadius:'50%',transform:'translate(-50%,-50%)',pointerEvents:'none', zIndex:'99999',opacity:'0'});
    document.addEventListener('DOMContentLoaded',()=>document.body.append(cursor),{once:true});
    document.addEventListener('pointermove',e=>{cursor.style.left=e.clientX+'px';cursor.style.top=e.clientY+'px';cursor.style.opacity='1'});
    document.addEventListener('pointerdown',()=>{cursor.animate([{scale:'1'},{scale:'1.8',opacity:'.6'},{scale:'1'}],{duration:330})});
  });
  const origin = performance.now();
  const page = await ctx.newPage();
  return {ctx,page,origin,mobile,segments:[]};
}
async function loaded(page, url, selector) {
  await page.goto(url);
  if(selector) await page.locator(selector).first().waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await pause(page,400);
}
async function click(page, locator) {
  await locator.scrollIntoViewIfNeeded();
  const point = await locator.boundingBox();
  if(point) await page.mouse.move(point.x+point.width/2,point.y+point.height/2,{steps:12});
  await pause(page,260);
  await locator.click();
}
async function scrollTo(page, selector) {
  await page.locator(selector).first().evaluate(el=>el.scrollIntoView({block:'center',behavior:'smooth'}));
  await pause(page,600);
}
function mark(session, name) {
  const time=(performance.now()-session.origin)/1000;
  if(session.segments.length) session.segments.at(-1).end=time;
  session.segments.push({name,start:time});
}
async function close(session) {
  session.segments.at(-1).end=(performance.now()-session.origin)/1000;
  const video=session.page.video();
  await session.ctx.close();
  const file=await video.path();
  for(const segment of session.segments) scenes.push({...segment,file,mobile:session.mobile});
}

try {
  let host=await open(); let p=host.page;
  await loaded(p,base,'.hero');
  mark(host,'home'); await pause(p,5500);
  await click(p,p.getByRole('link',{name:'Try with Milo’s photo'}));
  await p.locator('canvas.crop').waitFor(); await pause(p,350);
  mark(host,'photo'); await pause(p,5100);
  await click(p,button(p,'Find matching pets'));
  await p.getByRole('heading',{name:'Choose a shelter pet.'}).waitFor({timeout:45000});
  await pause(p,300); mark(host,'match'); await pause(p,6000);
  await click(p,button(p,'Choose Kaya')); await p.getByRole('heading',{name:'Review your card.'}).waitFor();
  await pause(p,350); mark(host,'review'); await pause(p,4800);
  await click(p,button(p,'Create my card')); await p.waitForURL('**/card/*');
  await p.getByRole('heading',{name:'Milo turns 4.'}).waitFor();
  mark(host,'invite'); await pause(p,1700);
  await click(p,button(p,'Copy invitation link')); await pause(p,4000);
  const link=await p.getByLabel('Guest invitation URL').inputValue();
  const hostState=await host.ctx.storageState(); await close(host);

  let guest=await open(); p=guest.page;
  await loaded(p,link,'.card-layout');
  mark(guest,'guest'); await pause(p,1700);
  await click(p,button(p,'Add a demo gift'));
  await p.getByRole('heading',{name:'Leave a gift and a stamp.'}).waitFor();
  await click(p,button(p,'RM20')); await click(p,button(p,'Sardine tin'));
  await pause(p,2600); await click(p,p.getByRole('button',{name:'Review gift'}));
  await pause(p,1500); mark(guest,'confirm');
  await click(p,button(p,'Simulate RM20 gift'));
  await p.getByRole('heading',{name:'Your stamp is on the card!'}).waitFor();
  await pause(p,1700); await scrollTo(p,'.card-layout'); await pause(p,3100);
  assert.match(await p.locator('.collection-amount').innerText(),/RM20/);
  await close(guest);

  const mobile=await open(undefined,true); p=mobile.page;
  await loaded(p,link,'.card-layout'); mark(mobile,'mobile'); await pause(p,1300);
  await click(p,button(p,'Add a demo gift'));
  await click(p,button(p,'RM10')); await click(p,button(p,'Sunny window'));
  await pause(p,1200); await click(p,p.getByRole('button',{name:'Review gift'}));
  await pause(p,1100); await click(p,button(p,'Simulate RM10 gift'));
  await p.getByRole('heading',{name:'Your stamp is on the card!'}).waitFor();
  await pause(p,1300); await scrollTo(p,'.postcard'); await pause(p,2100);
  assert.match(await p.locator('.collection-amount').innerText(),/RM30/); await close(mobile);

  host=await open(hostState); p=host.page;
  await loaded(p,link,'.card-layout'); mark(host,'keepsake');
  assert.match(await p.locator('.collection-amount').innerText(),/RM30/);
  await pause(p,2600);
  const download=p.waitForEvent('download'); await click(p,button(p,'Save postcard'));
  const saved=await download; await saved.saveAs(path.join(dir,'postcard.png'));
  await fs.copyFile(path.join(dir,'postcard.png'),'docs/screenshots/cover.png');
  await pause(p,2200);
  await click(p,p.getByText('Gift breakdown',{exact:true})); await scrollTo(p,'.statement');
  mark(host,'fees'); await pause(p,5500);
  await loaded(p,base+'/methods','.methods-results'); await scrollTo(p,'.methods-results');
  mark(host,'methods'); await pause(p,7500);
  await loaded(p,base+'/costs','.info'); mark(host,'costs');
  await pause(p,6500); await close(host);
} finally {
  await browser.close();
  await fs.writeFile(path.join(dir,'scenes.json'),JSON.stringify(scenes,null,2));
}
console.log(`Captured ${scenes.length} edited chapters and the actual postcard at ${dir}.`);
