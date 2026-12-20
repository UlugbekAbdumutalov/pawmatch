import rawCatalog from './src/catalog.json';
import {fee,dedications,wishes,stamps,validName,type Pet} from './src/contracts';
interface NetworkRateLimit {limit(options:{key:string}):Promise<{success:boolean}>}
interface Env {DB:D1Database;ASSETS:Fetcher;API_NETWORK_LIMIT:NetworkRateLimit;NEW_SESSION_LIMIT:NetworkRateLimit}
const catalog=rawCatalog as unknown as Pet[];
const json=(data:unknown,status=200,headers:Record<string,string>={})=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json;charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer',...headers}});
class HttpError extends Error {constructor(public status:number,message:string){super(message)}}
const fail=(status:number,message:string):never=>{throw new HttpError(status,message)};
const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),v=>v.toString(16).padStart(2,'0')).join('');
async function hash(s:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('')}
const now=()=>Math.floor(Date.now()/1000), DAY=86400;
function cookie(req:Request){return req.headers.get('cookie')?.match(/(?:^|; )pm_session=([a-f0-9]{48})(?:;|$)/)?.[1]||''}
async function body(req:Request){const length=Number(req.headers.get('content-length')||0);if(length>4096)fail(413,'Too much data.');const reader=req.body?.getReader();const decoder=new TextDecoder();let raw='',total=0;if(reader){for(;;){const chunk=await reader.read();if(chunk.done)break;total+=chunk.value.byteLength;if(total>4096){await reader.cancel();fail(413,'Too much data.')}raw+=decoder.decode(chunk.value,{stream:true});}raw+=decoder.decode();}try{const value=JSON.parse(raw);if(!value||typeof value!=='object'||Array.isArray(value))fail(400,'Invalid request.');return value;}catch{fail(400,'Invalid JSON.');}}
type Row={id:string;owner:string;idem:string;fingerprint:string;name:string;occasion:string;age:number|null;pet:string;fund:string;fund_id:string;dedication:string;state:string;created:number;expires:number};
type Gift={id:string;card:string;owner:string;idem:string;fingerprint:string;amount:number;stamp:string;wish:string;state:string;created:number;confirmed:number|null;event:string|null};
function key(v:unknown){if(typeof v!=='string'||!/^[-a-zA-Z0-9_]{12,100}$/.test(v))fail(400,'Missing valid request key.');return v as string;}
function pet(id:string){const p=catalog.find(x=>x.id===id&&x.active&&x.fundStatus==="active");if(!p)fail(400,'Please choose an active shelter portrait.');return p!;}
async function getCard(db:D1Database,id:string){const c=await db.prepare('SELECT * FROM cards WHERE id=?').bind(id).first<Row>();if(!c||c.state==='redacted')fail(404,'This card is unavailable.');return c!}
async function getGift(db:D1Database,id:string,owner:string){const g=await db.prepare('SELECT * FROM gifts WHERE id=? AND owner=?').bind(id,owner).first<Gift>();if(!g)fail(404,'This private demo receipt is unavailable.');return g!}
async function rate(db:D1Database,owner:string,action:string){const w=Math.floor(now()/60);const row=await db.prepare('INSERT INTO rate(owner,action,window,count) VALUES(?,?,?,1) ON CONFLICT(owner,action,window) DO UPDATE SET count=count+1 RETURNING count').bind(owner,action,w).first<{count:number}>();if((row?.count||0)>30)fail(429,'Please wait a minute and try again.')}
async function projection(db:D1Database,c:Row,owner:string,page:number){
 const found=catalog.find(p=>p.id===c.pet);if(!found)fail(404,'Portrait unavailable.');
 const p={...found!,fund:c.fund,shelter:c.fund.split(' · ')[0]};
 // One read statement gives the total and requested sheet the same database snapshot.
 const sql=`WITH active AS (
 SELECT id,stamp,wish,amount,confirmed FROM gifts
 WHERE card=? AND state='succeeded' AND NOT EXISTS(SELECT 1 FROM reversals WHERE gift=gifts.id)
 ), totals AS (
 SELECT COUNT(*) count,COALESCE(SUM(amount),0) gross,COALESCE(SUM(amount*3/100+100),0) fees FROM active
 ), sheet AS (
 SELECT id,stamp,wish FROM active ORDER BY confirmed,id LIMIT 6
 OFFSET (SELECT MIN(?,MAX(0,(count-1)/6))*6 FROM totals)
 )
 SELECT totals.*,MIN(?,MAX(0,(count-1)/6)) page,
 (SELECT COUNT(*) FROM reversals JOIN gifts ON gifts.id=reversals.gift WHERE gifts.card=?) reversed,
 (SELECT json_group_array(json_object('id',id,'stamp',stamp,'wish',wish)) FROM sheet) stamps
 FROM totals`;
 const row=await db.prepare(sql).bind(c.id,page,page,c.id).first<{count:number;gross:number;fees:number;page:number;reversed:number;stamps:string}>();
 return {id:c.id,name:c.name,occasion:c.occasion,age:c.age,pet:p,dedication:c.dedication,created:c.created,expires:c.expires,state:c.expires<=now()?'expired':c.state,host:c.owner===owner,count:row?.count||0,gross:row?.gross||0,fees:row?.fees||0,reversed:row?.reversed||0,stamps:JSON.parse(row?.stamps||'[]'),page:row?.page||0};
}
async function route(req:Request,env:Env){
 const u=new URL(req.url), {DB:db}=env,parts=u.pathname.split('/').filter(Boolean),method=req.method;
 if(!u.pathname.startsWith('/api/')){const r=await env.ASSETS.fetch(req);const h=new Headers(r.headers);h.set('X-Robots-Tag','noindex, nofollow');h.set('Referrer-Policy','no-referrer');h.set('Cache-Control','no-store');return new Response(r.body,{status:r.status,headers:h})}
 // Bound API traffic at the edge before accessing D1. Only short-lived rate-limit
 // counters use the network key; the database never receives the IP address.
 const networkKey=await hash(req.headers.get('CF-Connecting-IP')||'local-network');
 if(!(await env.API_NETWORK_LIMIT.limit({key:networkKey})).success)fail(429,'Too many requests from this network. Try again in a minute.');
 let session=cookie(req);const verifier=session?await hash(session):'';const authorized=verifier?!!await db.prepare('SELECT verifier FROM sessions WHERE verifier=? AND expires>?').bind(verifier,now()).first():false;
 if(u.pathname==='/api/session'&&method==='GET'){if(authorized)return json({ready:true});if(!(await env.NEW_SESSION_LIMIT.limit({key:networkKey})).success)fail(429,'Too many new sessions from this network. Try again in a minute.');session=id();await db.prepare('INSERT INTO sessions(verifier,expires) VALUES(?,?)').bind(await hash(session),now()+7*DAY).run();return json({ready:true},200,{'Set-Cookie':`pm_session=${session}; HttpOnly; SameSite=Strict; Path=/api; Max-Age=604800${u.protocol==='https:'?'; Secure':''}`})}
 const owner=authorized?verifier:'';
 if(method==='POST'){if(req.headers.get('origin')!==u.origin)fail(403,'Open this card on its own site.');if(!owner)fail(401,'Refresh your browser session.');if(!req.headers.get('content-type')?.startsWith('application/json'))fail(415,'JSON required.');await rate(db,owner,parts[1]||'api');}
 if(parts[1]==='cards'&&parts.length===2&&method==='POST'){
   const b=await body(req);const name=validName(b.name);if(!name)fail(400,'Enter a pet nickname of 1–24 characters, without contact details.');if(!['birthday','adoption'].includes(b.occasion))fail(400,'Choose an occasion.');const age=b.age===null?null:b.age;if(age!==null&&(!Number.isInteger(age)||age<0||age>50))fail(400,'Years must be between 0 and 50.');const p=pet(b.pet);if(!dedications.includes(b.dedication))fail(400,'Choose a dedication.');const idem=key(b.key),fp=await hash(JSON.stringify([name,b.occasion,age,p.id,b.dedication]));const created=now();
   await db.prepare('INSERT INTO cards(id,owner,idem,fingerprint,name,occasion,age,pet,fund,fund_id,dedication,created,expires) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(owner,idem) DO NOTHING').bind(id(),owner,idem,fp,name,b.occasion,age,p.id,p.fund,p.fundId,b.dedication,created,created+30*DAY).run();
   const c=(await db.prepare('SELECT * FROM cards WHERE owner=? AND idem=?').bind(owner,idem).first<Row>())!;if(c.fingerprint!==fp)fail(409,'This request key was used with different details.');return json({id:c.id});
 }
 if(parts[1]==='cards'&&parts[2]){
   const c=await getCard(db,parts[2]);if(method==='GET'&&parts.length===3){const page=Number(u.searchParams.get('page')||0);if(!Number.isSafeInteger(page)||page<0||page>10000)fail(400,'Invalid sheet.');return json(await projection(db,c,owner,page))}
   if(method==='POST'&&['close','redact'].includes(parts[3])){if(owner!==c.owner)fail(403,'Only the host can manage this card.');await db.prepare("UPDATE cards SET state=?, name=CASE WHEN ?='redacted' THEN '' ELSE name END WHERE id=?").bind(parts[3]==='close'?'closed':'redacted',parts[3]==='close'?'closed':'redacted',c.id).run();return json({ok:true})}
   if(method==='POST'&&parts[3]==='gifts'){
     const b=await body(req),idem=key(b.key),amount=b.amount;if(!Number.isInteger(amount)||amount<500||amount>50000||amount%100!==0)fail(400,'Choose a whole-ringgit amount from RM5 to RM500.');if(!stamps.includes(b.stamp)||!wishes.includes(b.wish))fail(400,'Choose a valid stamp and wish.');const fp=await hash(JSON.stringify([c.id,amount,b.stamp,b.wish]));
     let g=await db.prepare('SELECT * FROM gifts WHERE owner=? AND idem=?').bind(owner,idem).first<Gift>();if(g){if(g.fingerprint!==fp)fail(409,'This request key was used with different details.');return json({id:g.id,state:g.state})}
     if(c.state!=='open'||c.expires<=now()||!catalog.some(p=>p.id===c.pet&&p.active&&p.fundStatus==='active'&&(!c.fund_id||p.fundId===c.fund_id)&&p.fund===c.fund))fail(409,'This card is closed or expired.');
     await db.prepare("INSERT INTO gifts(id,card,owner,idem,fingerprint,amount,stamp,wish,created,fund_id) SELECT ?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM cards WHERE id=? AND state='open' AND expires>?) ON CONFLICT(owner,idem) DO NOTHING").bind(id(),c.id,owner,idem,fp,amount,b.stamp,b.wish,now(),c.fund_id,c.id,now()).run();
     g=await db.prepare('SELECT * FROM gifts WHERE owner=? AND idem=?').bind(owner,idem).first<Gift>();if(!g)fail(409,'This card is closed.');if(g!.fingerprint!==fp)fail(409,'Different gift with this key.');return json({id:g!.id,state:g!.state});
   }
 }
 if(parts[1]==='demo'&&parts[2]==='gifts'&&parts[3]&&method==='POST'){
   const g=await getGift(db,parts[3],owner);const b=await body(req);
   if(parts[4]==='confirm'){
     if(!['succeeded','cancelled','failed'].includes(b.outcome))fail(400,'Invalid simulation outcome.');
     const t=now();const parent=await db.prepare('SELECT * FROM cards WHERE id=?').bind(g.card).first<Row>();const fundActive=!!parent&&catalog.some(p=>p.id===parent.pet&&p.active&&p.fundStatus==='active'&&(!parent.fund_id||p.fundId===parent.fund_id)&&p.fund===parent.fund);
     await db.prepare("UPDATE gifts SET state=CASE WHEN ?=0 OR NOT EXISTS(SELECT 1 FROM cards WHERE id=gifts.card AND state='open' AND expires>?) OR created<? THEN 'expired' ELSE ? END, event=?, confirmed=? WHERE id=? AND state='pending'").bind(fundActive?1:0,t,t-3600,b.outcome,'demo-'+g.id,t,g.id).run();
     const updated=await getGift(db,g.id,owner);return json({id:updated.id,state:updated.state});
   }
   if(parts[4]==='reverse'){await db.prepare("INSERT INTO reversals(gift,event,created) SELECT id,?,? FROM gifts WHERE id=? AND state='succeeded' ON CONFLICT(gift) DO NOTHING").bind('reversal-'+g.id,now(),g.id).run();return json({ok:true})}
 }
 if(parts[1]==='gifts'&&parts[2]&&method==='GET'){
   const g=await getGift(db,parts[2],owner);const c=await db.prepare('SELECT fund FROM cards WHERE id=?').bind(g.card).first<{fund:string}>();const reversed=!!await db.prepare('SELECT gift FROM reversals WHERE gift=?').bind(g.id).first();return json({id:g.id,state:g.state,amount:g.amount,created:g.created,fund:c?.fund,reversed});
 }
 fail(404,'Page unavailable.');
}
export default {async fetch(req:Request,env:Env){try{return await route(req,env)}catch(e){if(e instanceof HttpError)return json({error:e.message},e.status);return json({error:'Something went wrong. Refresh and retry the existing action.'},500)}}};
