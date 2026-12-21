import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import catalogRaw from './catalog.json';
import {cardTitle,dedications,fee,money,stamps,validName,wishes,type Card,type Pet,type Species} from './contracts';
import {StampArt} from './stamps';
import {cropCanvas,decode,rank,validatePhoto} from './matching';
const saveCard=async(card:Card)=>(await import('./export')).saveCard(card);
import './style.css';
type Receipt={id:string;state:string;amount:number;created:number;fund:string;reversed:boolean};
type Credit={id:string;author:string;source:string;license:string;licenseUrl:string};
const catalog=catalogRaw as unknown as Pet[];
const active=catalog.filter(p=>p.active);
const sample=(s:Species)=>catalog.find(p=>p.species===s&&!p.active);
const examplePet=active.find(p=>p.species==='cat')!;
const example:Card={id:'example',name:'Milo',occasion:'birthday',age:4,pet:examplePet,dedication:dedications[3],created:0,expires:0,state:'example',host:false,count:2,gross:3000,fees:290,reversed:0,page:0,stamps:[{id:'one',stamp:stamps[0],wish:wishes[0]},{id:'two',stamp:stamps[1],wish:wishes[2]}]};
const requestKey=()=>crypto.randomUUID();
async function api<T=Record<string,unknown>>(path:string,body?:object){await fetch('/api/session',{cache:'no-store'});const response=await fetch('/api'+path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined,cache:'no-store'});const data=await response.json() as T & {error?:string};if(!response.ok)throw Error(data.error||'Could not complete this action.');return data}
function go(path:string){history.pushState(null,'',path);window.dispatchEvent(new PopStateEvent('popstate'));window.scrollTo(0,0)}
function Link({to,children,className=''}:{to:string;children:React.ReactNode;className?:string}){return <a className={className} href={to} onClick={e=>{if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();go(to)}}}>{children}</a>}
function PetIcon({kind}:{kind:'cat'|'dog'|'paw'|'photo'|'mail'}) {
  return <svg className="pet-icon" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    {kind==='cat'&&<><path d="M6 14V5l7 5h6l7-5v9c2 3 2 6 0 9-5 5-15 5-20 0-2-3-2-6 0-9Z"/><path d="M11 17h.1m9.9 0h.1M14 21l2 1 2-1M3 19l7 1m-7 4 7-2m19-3-7 1m7 4-7-2"/></>}
    {kind==='dog'&&<><path d="M9 8C4 6 2 12 3 18l5 1m15-11c5-2 7 4 6 10l-5 1M9 9q7-5 14 0v11c0 5-3 8-7 8s-7-3-7-8Z"/><path d="M12 15h.1m8 0h.1M14 19h4l-2 2v3m-3-1q3 3 6 0"/></>}
    {kind==='paw'&&<g fill="currentColor" stroke="none"><ellipse cx="7" cy="12" rx="3.6" ry="4.8" transform="rotate(-24 7 12)"/><ellipse cx="14" cy="7" rx="3.4" ry="4.8"/><ellipse cx="23" cy="9" rx="3.5" ry="4.8" transform="rotate(19 23 9)"/><ellipse cx="27" cy="16" rx="3" ry="4" transform="rotate(27 27 16)"/><path d="M16 15c-3 0-5 4-8 6-7 6 2 10 8 6 6 4 15 0 8-6-3-2-5-6-8-6Z"/></g>}
    {kind==='photo'&&<><rect x="4" y="8" width="24" height="19" rx="4"/><circle cx="16" cy="17" r="5"/><path d="M10 8l2-4h8l2 4m2 5h.1"/></>}
    {kind==='mail'&&<><rect x="3" y="7" width="26" height="20" rx="4"/><path d="m4 10 12 9 12-9M4 25l8-8m16 8-8-8"/><path d="M16 17c-7-4-4-8 0-5 4-3 7 1 0 5Z" fill="currentColor" stroke="none"/></>}
  </svg>;
}
function Brand(){return <Link to="/" className="brand"><span className="brand-mark"><PetIcon kind="cat"/></span><span><strong>PawMatch</strong><small>THE BIRTHDAY POST</small></span></Link>}
function Header({creating=false}:{creating?:boolean}) {
  return <header className="site-header">
    <div className="container header-inner">
      <Brand/>
      <nav aria-label="Main navigation">
        {creating?<a href="/how" target="_blank" rel="noreferrer">Help ↗</a>:<Link to="/how">How it works</Link>}
        {!creating&&<Link to="/create" className="nav-cta">Make a card</Link>}
      </nav>
    </div>
    <div className="demo-strip"><div className="container demo-note"><span className="notice-dot" aria-hidden="true"/> Competition demo · All gifts are simulated.</div></div>
  </header>;
}
function Footer() {
  return <footer className="container footer">
    <Brand/>
    <div className="footer-links"><Link to="/how">How it works</Link><Link to="/privacy">Privacy</Link><Link to="/methods">Model details</Link><Link to="/credits">Photo credits</Link><Link to="/costs">Gift costs</Link></div>
    <p>Fictional shelters and stories. A digital keepsake for a shared care fund.</p>
  </footer>;
}
function Steps({labels,current}:{labels:string[];current:number}) {
  return <ol className="journey-steps" aria-label="Your progress">
    {labels.map((label,i)=><li key={label} className={i===current?'current':i<current?'complete':''} aria-current={i===current?'step':undefined}>
      <span className="step-number">{i<current?'✓':i+1}</span><span>{label}</span>
    </li>)}
  </ol>;
}
function Postcard({card,hero=false,animate=false}:{card:Card;hero?:boolean;animate?:boolean}) {
  return <article className={'postcard '+(hero?'hero-card':'')} aria-label={cardTitle(card)+' postcard'}>
    <div className="portrait">
      <img src={card.pet.photo} alt={card.pet.alt} style={{objectPosition:card.pet.focal.map(x=>x*100+'%').join(' ')}}/>
      <div className="portrait-caption"><span>{card.pet.name}</span><small>{card.pet.shelter} · Illustrative portrait</small></div>
    </div>
    <div className="postcard-writing">
      <div className="postmark" aria-hidden="true"><span><PetIcon kind="paw"/> BIRTHDAY POST</span><span className="postmark-lines">━━━━<br/>━━━━</span></div>
      <div className="postcard-top">
        <p className="edition">{card.occasion==='birthday'?'BIRTHDAY POSTCARD':'ADOPTION DAY POSTCARD'}</p>
        <h2>{cardTitle(card)}</h2>
        <p className="for">For {card.pet.name} and the {card.pet.species==='cat'?'cats':'dogs'} at {card.pet.shelter}.</p>
        {card.dedication&&<p className="dedication">{card.dedication}</p>}
      </div>
      <div className="stamp-sheet" aria-label="Collected stamps">
        {Array.from({length:6},(_,i)=>{const s=card.stamps[i];return <div key={s?.id||i} className={'stamp-cell '+(s&&animate?'arrived':'')}>{s?<><StampArt motif={s.stamp}/><span className="sr-only">{s.wish||'Anonymous gift'}</span></>:<div className="empty-stamp" aria-hidden="true"/>}</div>})}
      </div>
      <div className="card-foot"><div><strong>{card.count} {card.count===1?'stamp':'stamps'}</strong><span> · {money(card.gross)} in demo gifts</span></div><small>DEMO · NO FUNDS TRANSFERRED</small></div>
    </div>
  </article>;
}
const howSteps=[
  {title:'Tell us about your pet',text:'Add a name, choose an occasion and optionally upload your pet’s photo.'},
  {title:'Choose a shelter pet',text:'Pick a suggested match or browse the shelter pets, then add a dedication.'},
  {title:'Share & collect stamps',text:'Copy your invitation, collect friends’ simulated gifts and save your postcard.'}
];
function HowSteps() {
  const icons=['photo','cat','mail'] as const;
  return <ol className="how-steps">{howSteps.map((step,i)=><li key={step.title}><span className="how-number"><PetIcon kind={icons[i]}/><span>{i+1}</span></span><div><h3>{step.title}</h3><p>{step.text}</p></div></li>)}</ol>;
}
function Home() {
  return <main className="container home">
    <section className="hero">
      <div className="intro">
        <h1>Celebrate your pet.<br/> <span className="headline-accent">Help a shelter<span className="period">.</span></span></h1>
        <p>Make a birthday or adoption-day postcard for your pet. Find a similar-looking shelter animal, then invite friends to add gifts and stamps.</p>
        <div className="hero-actions"><Link className="button primary" to="/create">Make a card <span aria-hidden="true">→</span></Link><Link to="/create?sample=cat" className="button secondary">Try with Milo’s photo</Link></div>
        <div className="home-reassurance"><span><PetIcon kind="paw"/> Free to create</span><span>✓ Your photo stays private</span></div>
      </div>
      <div className="hero-art">
        <div className="hero-art-header"><span className="example-label"><PetIcon kind="mail"/> Example postcard</span><span className="example-note">Milo’s birthday</span></div>
        <Postcard card={example} hero/>
        <div className="example-caption"><span>See how friends’ stamps appear on a card.</span><Link to="/example">View example <span aria-hidden="true">→</span></Link></div>
      </div>
    </section>
    <section className="how-section" aria-labelledby="how-heading"><div className="section-heading"><h2 id="how-heading">How it works</h2><p>No account needed.</p></div><HowSteps/></section>
    <div className="home-question"><div><h3>Don't have a photo handy?</h3><p>You can still make a card. Pick any shelter pet from the catalog.</p></div><Link className="button secondary" to="/create">Get started →</Link></div>
  </main>;
}
const createSteps=['Your pet','Choose a pet','Review card'];
function Create({auto}:{auto:boolean}) {
  const [name,setName]=useState(''),[occasion,setOccasion]=useState<'birthday'|'adoption'>('birthday'),[age,setAge]=useState(''),[species,setSpecies]=useState<Species>('cat');
  const [img,setImg]=useState<HTMLImageElement|null>(null),[src,setSrc]=useState(''),[x,setX]=useState(50),[y,setY]=useState(50),[zoom,setZoom]=useState(1);
  const [phase,setPhase]=useState<'input'|'pick'|'finish'>('input'),[results,setResults]=useState<Pet[]>([]),[matched,setMatched]=useState(false),[method,setMethod]=useState('Color matches'),[pet,setPet]=useState<Pet|null>(null),[dedication,setDedication]=useState(dedications[3]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const controller=useRef<AbortController|null>(null),seq=useRef(0),objectUrl=useRef(''),creating=useRef(''),preview=useRef<HTMLCanvasElement>(null),nameInput=useRef<HTMLInputElement>(null),ageInput=useRef<HTMLInputElement>(null),heading=useRef<HTMLHeadingElement>(null),previousPhase=useRef(phase);

  useEffect(()=>()=>{seq.current++;controller.current?.abort();if(objectUrl.current)URL.revokeObjectURL(objectUrl.current)},[]);
  useEffect(()=>{if(img&&preview.current){const c=cropCanvas(img,x,y,zoom);preview.current.getContext('2d')?.drawImage(c,0,0,preview.current.width,preview.current.height)}},[img,x,y,zoom,phase]);
  useEffect(()=>{if(previousPhase.current!==phase){previousPhase.current=phase;window.scrollTo(0,0);heading.current?.focus({preventScroll:true})}},[phase]);

  function remove(){
    seq.current++;controller.current?.abort();setBusy(false);setImg(null);setSrc('');
    if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);
    objectUrl.current='';setZoom(1);setX(50);setY(50);setError('');
  }
  async function setPhoto(file?:File,s?:Species){
    remove();const token=seq.current;
    try{
      let url='';
      if(file){await validatePhoto(file);if(token!==seq.current)return;url=URL.createObjectURL(file);objectUrl.current=url;}
      else {const p=sample(s||species);if(!p)throw Error('Sample unavailable. Browse shelter pets instead.');url=p.photo;}
      const photo=await decode(url);
      if(token!==seq.current)return;
      setSrc(url);setImg(photo);if(s)setSpecies(s);
    }catch(e){if(token===seq.current)setError((e as Error).message)}
  }
  useEffect(()=>{if(auto){setName('Milo');setAge('4');void setPhoto(undefined,'cat')}},[]);
  function check(){
    const n=validName(name);
    if(!n){setError('Enter a pet nickname of 1–24 characters, without contact details.');nameInput.current?.focus();return false}

    if(age!==''&&(!Number.isInteger(Number(age))||Number(age)<0||Number(age)>50)){
      setError('Enter a number between 0 and 50 for the years, or leave it blank.');ageInput.current?.focus();return false
    }
    setError('');return true;
  }
  function browse(){
    setResults(active.filter(p=>p.species===species));setMatched(false);
  }
  async function find(useMatch:boolean){
    if(!check())return;
    const token=++seq.current;controller.current?.abort();controller.current=new AbortController();setBusy(true);
    try{
      if(useMatch&&img){
        const list=await rank(cropCanvas(img,x,y,zoom),active,species,controller.current.signal);
        if(token!==seq.current)return;
        setResults(list.ranked.slice(0,3).map(r=>r.pet));setMethod(list.method);setMatched(true);
      }else browse();
      setPhase('pick');
    }catch{if(token===seq.current)setError('We couldn’t match that photo. Try again or browse the shelter pets.')}
    finally{if(token===seq.current)setBusy(false)}
  }
  const draft:Card|null=pet?{id:'',name:name.trim(),age:age===''?null:Number(age),occasion,pet,dedication,created:0,expires:0,state:'open',host:true,count:0,gross:0,fees:0,reversed:0,page:0,stamps:[]}:null;
  async function create(){
    if(!draft||busy||!check())return;
    setBusy(true);if(!creating.current)creating.current=requestKey();
    try{const r=await api<{id:string}>('/cards',{name:draft.name,age:draft.age,occasion,pet:pet!.id,dedication,key:creating.current});go('/card/'+r.id)}
    catch(e){setError((e as Error).message)}
    finally{setBusy(false)}
  }
  const step=phase==='input'?0:phase==='pick'?1:2;
  return <main className="container flow create-flow">
    <Steps labels={createSteps} current={step}/>
    {phase!=='input'&&<button type="button" className="back-link" onClick={()=>{setError('');setPhase(phase==='pick'?'input':'pick')}}>← {phase==='pick'?'Back to your pet':'Back to shelter pets'}</button>}
    <div className="flow-heading">
      <h1 ref={heading} tabIndex={-1}>{phase==='input'?'Tell us about your pet.':phase==='pick'?'Choose a shelter pet.':'Review your card.'}</h1>
      <p>{phase==='input'?'A few details are all you need to get started.':phase==='pick'?(matched?method+' based on your photo. Choose any pet from these suggestions.':'Browse our illustrative '+species+' portraits and pick a shelter to support.'):'Add a short dedication, then create your invitation.'}</p>
    </div>
    {error&&<p className="error" role="alert">{error}</p>}
    {phase==='input'&&<form className="creation-form" onSubmit={e=>{e.preventDefault();void find(!!img)}} noValidate>
      <div className="creation-grid">
        <section className="form-section surface" aria-labelledby="pet-details-heading">
          <h2 id="pet-details-heading">Pet details</h2>
          <fieldset><legend>What are you celebrating?</legend><div className="choices segmented">{(['birthday','adoption'] as const).map(v=><button key={v} className={occasion===v?'selected':''} aria-pressed={occasion===v} type="button" onClick={()=>setOccasion(v)}>{v==='birthday'?'Birthday':'Adoption day'}</button>)}</div></fieldset>
          <div className="pet-basics"><label>Pet nickname<input ref={nameInput} value={name} onChange={e=>{setName(e.target.value);setError('')}} placeholder="e.g. Milo" maxLength={96}/></label>
          <label>{occasion==='birthday'?'Age':'Years together'} <span className="optional">(optional)</span><input ref={ageInput} type="number" min="0" max="50" value={age} onChange={e=>setAge(e.target.value)} placeholder="e.g. 4"/></label></div>
          <fieldset><legend>Your pet is a…</legend><div className="choices segmented species-choices">{(['cat','dog'] as const).map(v=><button key={v} type="button" aria-pressed={species===v} className={species===v?'selected':''} onClick={()=>{seq.current++;controller.current?.abort();setBusy(false);setSpecies(v)}}><PetIcon kind={v}/>{v==='cat'?'Cat':'Dog'}</button>)}</div></fieldset>
        </section>
        <section className="photo-panel surface" aria-labelledby="photo-heading">
          <div className="photo-heading"><h2 id="photo-heading">Add a photo <span className="optional">(optional)</span></h2><p>Find similar-looking shelter pets. Your photo stays on this device.</p>{!img&&<button className="text-action mobile-skip" type="button" onClick={()=>void find(false)}>Skip photo →</button>}</div>
          {src?<div className="photo-selected">
            <div className="crop-wrap"><canvas className="crop" ref={preview} width="400" height="400" aria-label="Square crop preview"/><span className="photo-ready">✓ Photo added</span></div>
            <p className="field-help">Keep the photo centered on one {species}.</p>
            <details className="disclosure crop-options"><summary>Adjust photo crop</summary>
              <div className="sliders"><label>Horizontal position<input type="range" min="0" max="100" value={x} onChange={e=>setX(+e.target.value)}/></label><label>Vertical position<input type="range" min="0" max="100" value={y} onChange={e=>setY(+e.target.value)}/></label><label>Zoom<input type="range" min="1" max="2.5" step=".05" value={zoom} onChange={e=>setZoom(+e.target.value)}/></label></div>
              <button type="button" className="text-action" onClick={()=>{setX(50);setY(50);setZoom(1)}}>Reset crop</button>
            </details>
            <button type="button" className="text-action remove-photo" onClick={remove}>Remove photo</button>
          </div>:<>
            <label className="upload-target" htmlFor="photo">
              <span className="upload-symbol" aria-hidden="true"><PetIcon kind="photo"/></span><strong>Upload a photo</strong><small>JPEG, PNG or still WebP · up to 10 MB</small>
              <input className="sr-only" id="photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>void setPhoto(e.target.files?.[0])}/>
            </label>
            <p className="sample-heading">Or try a sample</p>
            <div className="sample-list">{(['cat','dog'] as const).map(s=><button key={s} type="button" onClick={()=>void setPhoto(undefined,s)}>{sample(s)&&<img src={sample(s)!.photo} alt=""/>}<span>Sample {s}</span><span className="sample-arrow" aria-hidden="true">→</span></button>)}</div>
          </>}
        </section>
      </div>
      <div className="flow-actions">
        <p aria-live="polite">{busy?'Finding similar-looking shelter pets…':img?'Ready? We’ll show you three suggested shelter pets.':'You can continue without a photo.'}</p>
        <div className="action-buttons">
          {img&&<button type="button" className="button secondary" onClick={()=>void find(false)}>Browse all {species}s</button>}
          <button className="button primary" type="submit" disabled={busy}>{busy?'Finding matches…':img?'Find matching pets':'Browse shelter pets'} <span aria-hidden="true">→</span></button>
        </div>
      </div>
    </form>}
    {phase==='pick'&&<>
      <div className="match-toolbar"><div className="match-label"><strong>{matched?'Suggested matches':'All shelter '+species+'s'}</strong><span>{results.length} {results.length===1?'pet':'pets'}</span></div>
        {matched&&<button className="button secondary" onClick={browse}>See all {species}s</button>}
      </div>
      <div className="contact-sheet">{results.map(p=><article key={p.id} className="contact surface">
        <img src={p.photo} alt={p.alt} style={{objectPosition:p.focal.map(t=>t*100+'%').join(' ')}}/>
        <div className="contact-body"><h2>{p.name}</h2><p>{p.story}</p><div className="contact-fund"><strong>{p.shelter}</strong><small>Shared {p.species} care fund</small></div>
          <button className="button primary" onClick={()=>{setPet(p);setPhase('finish');creating.current=''}} >Choose {p.name} <span aria-hidden="true">→</span></button>
        </div>
      </article>)}</div>
      {!results.length&&<p className="error">No shelter pets available for this species. Go back and choose another.</p>}
      <p className="match-help"><a href="/methods" target="_blank" rel="noreferrer">How are pets matched? ↗</a></p>
    </>}

    {phase==='finish'&&draft&&<div className="finish-grid">
      <div className="card-display"><p className="preview-caption">Your postcard preview</p><Postcard card={draft}/></div>
      <section className="surface form-section review-settings">
        <h2>Make it personal</h2>
        <label>Dedication<select value={dedication} onChange={e=>{setDedication(e.target.value);creating.current=''}}>{dedications.map(d=><option key={d||'none'} value={d}>{d||'No dedication'}</option>)}</select></label>
        <div className="fund-note"><span className="field-help">Who the gifts support</span><strong>{draft.pet.shelter}</strong><span>Shared {draft.pet.species} care fund</span><small>Fictional shelter · simulated gifts</small></div>
        <p className="field-help">Your friends will see this postcard and the stamps they add. Your own photo stays private.</p>
        <button className="button primary full-width" onClick={()=>void create()} disabled={busy}>{busy?'Creating your card…':'Create my card'} <span aria-hidden="true">→</span></button>
        <small className="center-text">Free to create. Starts with zero gifts.</small>
      </section>
    </div>}
  </main>;
}
function CardPage({id,illustration=false}:{id:string;illustration?:boolean}){
  const [card,setCard]=useState<Card|null>(illustration?example:null),[page,setPage]=useState(0),[error,setError]=useState(''),[giftOpen,setGiftOpen]=useState(false),[amount,setAmount]=useState(''),[customAmount,setCustomAmount]=useState(false),[stamp,setStamp]=useState(''),[wish,setWish]=useState(''),[review,setReview]=useState(false),[busy,setBusy]=useState(false),[receipt,setReceipt]=useState<Receipt|null>(null),[notice,setNotice]=useState(''),[animate,setAnimate]=useState(false),[date,setDate]=useState('');
  const current=useRef<Card|null>(card),intent=useRef<{id?:string;key:string}|null>(null),pending=useRef(false),giftHeading=useRef<HTMLHeadingElement>(null),cardHeading=useRef<HTMLHeadingElement>(null),invitation=useRef<HTMLInputElement>(null),receiptHeading=useRef<HTMLHeadingElement>(null),previousGiftOpen=useRef(false);
  function savePending(){try{if(intent.current)sessionStorage.setItem('pm-pending:'+id,JSON.stringify({intent:intent.current,amount,stamp,wish}));else sessionStorage.removeItem('pm-pending:'+id)}catch{}}
  useEffect(()=>{if(illustration)return;try{const raw=sessionStorage.getItem('pm-pending:'+id);if(raw){const saved=JSON.parse(raw);if(saved.intent?.key&&Number.isInteger(+saved.amount)&&+saved.amount>=5&&+saved.amount<=500&&stamps.includes(saved.stamp)&&wishes.includes(saved.wish)){intent.current=saved.intent;setAmount(saved.amount);setCustomAmount(![10,20,40].includes(+saved.amount));setStamp(saved.stamp);setWish(saved.wish);setReview(true);setGiftOpen(true);setNotice('Resume or cancel your existing demo gift.')}}}catch{}},[id]);
  async function refresh(){
    if(illustration)return true;
    try{const next=await api<Card>('/cards/'+id+'?page='+page);if(current.current&&next.count>current.current.count){setAnimate(true);setNotice('A new stamp has arrived!');setTimeout(()=>setAnimate(false),300)}current.current=next;setCard(next);setPage(next.page);return true}catch(e){setError((e as Error).message);return false}
  }
  useEffect(()=>{void refresh();const onFocus=()=>{if(!document.hidden)void refresh()};window.addEventListener('focus',onFocus);let polls=0;const interval=setInterval(()=>{if(!document.hidden&&polls++<120)void refresh()},3000);return()=>{clearInterval(interval);window.removeEventListener('focus',onFocus)}},[id,page]);
  useEffect(()=>{
    if(giftOpen&&card){window.scrollTo(0,0);giftHeading.current?.focus({preventScroll:true});}
    else if(previousGiftOpen.current){window.scrollTo(0,0);(receiptHeading.current||cardHeading.current)?.focus({preventScroll:true});}
    previousGiftOpen.current=giftOpen;
  },[giftOpen,review,!!card]);
  if(!card)return <main className="container flow empty-page"><h1>{error?'Card unavailable':'Opening the postcard…'}</h1>{error&&<p role="alert">{error}</p>}<Link to="/" className="button secondary">Back to home</Link></main>;
  const c=card,link=location.origin+'/card/'+id;
  const amountValid=Number.isInteger(+amount)&&+amount>=5&&+amount<=500,valid=amountValid&&!!stamp;
  function openGift(){
    setGiftOpen(true);setError('');
    if(intent.current){setReview(true);return}
    setReview(false);setReceipt(null);setNotice('');intent.current=null;setAmount('');setCustomAmount(false);setStamp('');setWish('');
  }
  async function confirm(outcome:string){
    if(pending.current||!valid)return;
    pending.current=true;setBusy(true);setError('');
    try{
      if(!intent.current)intent.current={key:requestKey()};
      savePending();
      if(!intent.current.id){const r=await api<{id:string;state:string}>('/cards/'+id+'/gifts',{key:intent.current.key,amount:+amount*100,stamp,wish});intent.current.id=r.id;savePending();}
      const gid=intent.current.id;
      await api('/demo/gifts/'+gid+'/confirm',{outcome});
      const result=await api<Receipt>('/gifts/'+gid);
      intent.current=null;savePending();
      const refreshed=await refresh();
      setReceipt(result);setReview(false);setGiftOpen(false);
      setNotice(result.state==='succeeded'?(refreshed?'':'Gift recorded. Refresh the card to see the updated total.'):'No stamp was added. You can try again.');
    }catch(e){setError((e as Error).message+' Retry to check the same gift.')}
    finally{pending.current=false;setBusy(false)}
  }
  function leaveGift(){
    if(intent.current){void confirm('cancelled');return}
    setGiftOpen(false);setReview(false);setError('');
  }
  async function copy(){
    try{await navigator.clipboard.writeText(link);setNotice('Invitation link copied. Send it to your friends!')}
    catch{invitation.current?.focus();invitation.current?.select();setNotice('Select and copy the invitation link.')}
  }
  async function manage(action:string){
    if(action==='redact'&&!window.confirm('Remove the nickname and revoke the guest link?'))return;
    if(action==='close'&&!window.confirm('Close this card to new gifts?'))return;
    try{await api('/cards/'+id+'/'+action,{});if(action==='redact')go('/');else await refresh()}catch(e){setError((e as Error).message)}
  }
  function calendar(){
    if(!date)return;const day=date.replaceAll('-','');
    const text=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//PawMatch//Birthday Post//EN','BEGIN:VEVENT','UID:'+requestKey()+'@pawmatch.local','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+/,'').replace('Z','Z'),'DTSTART;VALUE=DATE:'+day,'RRULE:FREQ=YEARLY','SUMMARY:Make a birthday postcard','DESCRIPTION:Create a new card at '+location.origin+'/create','END:VEVENT','END:VCALENDAR'].join('\r\n');
    const url=URL.createObjectURL(new Blob([text],{type:'text/calendar'}));const a=document.createElement('a');a.href=url;a.download='birthday-reminder.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
  }
  async function reverse(){
    if(!receipt)return;
    try{await api('/demo/gifts/'+receipt.id+'/reverse',{});setReceipt({...receipt,reversed:true});setNotice('Demo gift reversed.');await refresh()}catch(e){setError((e as Error).message)}
  }
  if(giftOpen) return <main className="container flow gift-flow">
    <Steps labels={['Choose gift & stamp','Review gift']} current={review?1:0}/>
    <button type="button" className="back-link" disabled={busy} onClick={leaveGift}>← {intent.current?'Cancel pending gift':'Back to postcard'}</button>
    <div className="flow-heading"><h1 ref={giftHeading} tabIndex={-1}>{review?'Review your gift.':'Leave a gift and a stamp.'}</h1><p>{review?'Check the details before adding your stamp.':'Celebrate with '+c.name+' and help the shared fund at '+c.pet.shelter+'.'}</p></div>
    {error&&<p className="error" role="alert">{error}</p>}
    <div className="gift-layout">
      <section id="gift" className="gift-panel surface">
        {!review?<>

          <fieldset><legend>Choose a gift amount</legend><p className="field-help">Choose RM5–RM500, in whole ringgit.</p><div className="choices amount-choices">{[10,20,40].map(v=><button type="button" key={v} aria-pressed={!customAmount&&amount===String(v)} className={!customAmount&&amount===String(v)?'selected':''} onClick={()=>{setAmount(String(v));setCustomAmount(false)}}>RM{v}</button>)}<button type="button" aria-pressed={customAmount} className={customAmount?'selected':''} onClick={()=>{setCustomAmount(true);if(!customAmount)setAmount('')}}>Other</button></div>
            {customAmount&&<label>Other amount (RM)<input type="number" min="5" max="500" step="1" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="Enter an amount"/></label>}
          </fieldset>
          <fieldset><legend>Pick your stamp</legend><p className="field-help">One illustrated stamp will appear on the postcard.</p>
            <div className="stamp-picker">{stamps.map(s=><button key={s} aria-label={s} aria-pressed={stamp===s} className={stamp===s?'selected':''} onClick={()=>setStamp(s)}><StampArt motif={s}/><span>{s}</span>{stamp===s&&<span className="choice-check" aria-hidden="true">✓</span>}</button>)}</div>
          </fieldset>
          <label>Leave a short wish <span className="optional">(optional)</span><select value={wish} onChange={e=>setWish(e.target.value)}>{wishes.map(w=><option value={w} key={w}>{w||'No wish'}</option>)}</select></label>
          <div className="gift-next"><p aria-live="polite" className="field-help">{!amountValid?'Choose an amount to continue.':!stamp?'Pick a stamp to continue.':'Your gift is ready to review.'}</p><button className="button primary full-width" disabled={!valid} onClick={()=>setReview(true)}>Review gift →</button></div>
        </>:<>
          <div className="gift-review"><div><span className="field-help">Your demo gift</span><div className="review-amount">{money(+amount*100)}</div><strong>{stamp}</strong>{wish&&<p>{wish}</p>}</div><div className="review-stamp"><StampArt motif={stamp}/></div></div>
          <dl className="review-breakdown"><div><dt>Shared care fund</dt><dd>{c.pet.shelter}</dd></div><div><dt>Your gift</dt><dd>{money(+amount*100)}</dd></div><div><dt>Actual charge</dt><dd>RM0</dd></div></dl>
          <p className="simulation-note">This is a demo gift. No money will be charged or transferred.</p>
          <button className="button primary full-width" disabled={busy} onClick={()=>void confirm('succeeded')}>{busy?'Checking your gift…':'Simulate '+money(+amount*100)+' gift'} <span aria-hidden="true">→</span></button>
          <div className="review-edit"><button className="text-action" disabled={busy||!!intent.current} onClick={()=>setReview(false)}>Edit gift</button><button disabled={busy} className="text-action" onClick={()=>void confirm('cancelled')}>Cancel gift</button></div>
          <details className="disclosure demo-tools"><summary>Demo testing options</summary><button disabled={busy} className="button secondary" onClick={()=>void confirm('failed')}>Test failed payment</button></details>
        </>}
      </section>
      <aside className="surface gift-context">
        <img src={c.pet.photo} alt={c.pet.alt} style={{objectPosition:c.pet.focal.map(x=>x*100+'%').join(' ')}}/>
        <div><span className="field-help">This gift celebrates</span><h2>{c.name}</h2><p>For {c.pet.name} and the shared {c.pet.species} care fund at <strong>{c.pet.shelter}</strong>.</p><p className="field-help">Illustrative shelter portrait. No account or payment information needed.</p></div>
      </aside>
    </div>
  </main>;
  return <main className="container flow card-page">
    <div className="flow-heading compact"><p className="page-context">{illustration?'Example postcard':c.host?'Your postcard':'You’re invited'}</p><h1 ref={cardHeading} tabIndex={-1}>{cardTitle(c)}<span className="period">.</span></h1><p>Celebrate with {c.pet.name} and the shared {c.pet.species} care fund at {c.pet.shelter}.</p></div>
    {error&&<p role="alert" className="error">{error}</p>}
    {receipt&&<section className={'receipt-banner '+(receipt.state==='succeeded'&&!receipt.reversed?'success':'neutral')} aria-live="polite">
      <div className="receipt-icon" aria-hidden="true">{receipt.state==='succeeded'&&!receipt.reversed?'✓':'i'}</div>
      <div><h2 ref={receiptHeading} tabIndex={-1}>{receipt.reversed?'Gift reversed.':receipt.state==='succeeded'?'Your stamp is on the card!':receipt.state==='cancelled'?'Gift cancelled.':'Gift not added.'}</h2>
        <p>{receipt.state==='succeeded'&&!receipt.reversed?money(receipt.amount)+' in simulated gifts. Thank you for joining '+c.name+'’s celebration.':'No money was transferred.'}</p>
        <details className="disclosure receipt-details"><summary>View private demo receipt</summary><p>{money(receipt.amount)} · {receipt.fund}</p><small>Reference {receipt.id.slice(0,12)} · {new Date(receipt.created*1000).toLocaleString()} · Demo</small>
          {receipt.state==='succeeded'&&!receipt.reversed&&<button className="text-action" onClick={()=>void reverse()}>Simulate reversal</button>}
        </details>
        {receipt.state==='succeeded'&&!receipt.reversed&&<Link to="/create" className="receipt-next">Make my own card →</Link>}
      </div>
    </section>}
    <div className="card-layout">
      <aside className={'card-sidebar surface '+(c.host?'host-sidebar':'guest-sidebar')}>
        {c.host?<div className="share-block">
          <div className="ready-line"><span aria-hidden="true">✓</span> Your card is ready</div>
          <h2>Invite your friends</h2><p>Copy the link and send it to anyone who wants to join the celebration.</p>
          <label className="share-label">Invitation link<input ref={invitation} readOnly value={link} aria-label="Guest invitation URL" onFocus={e=>e.currentTarget.select()}/></label>
          <div className="share-row"><button className="button primary" onClick={()=>void copy()}>Copy invitation link</button>{!!navigator.share&&<button className="button secondary" onClick={()=>void navigator.share({title:cardTitle(c),url:link}).catch(()=>{})}>Share</button>}</div>
          <p aria-live="polite" className="status">{notice}</p>
        </div>:null}
        <div className="collection"><div className="collection-top"><span>Gifts collected</span>{!illustration&&<button className="text-action refresh-link" aria-label="Refresh card" onClick={()=>void refresh()}>Refresh</button>}</div><strong className="collection-amount">{money(c.gross)}</strong><span>{c.count} {c.count===1?'stamp':'stamps'} · simulated gifts</span></div>
        {!c.host&&<div className="fund-note beneficiary"><small>Who the gifts support</small><strong>{c.pet.shelter}</strong><span>Shared {c.pet.species} care fund</span></div>}
        <div className="card-actions">
          {c.state==='open'&&<button className={'button '+(c.host?'secondary':'primary')} onClick={openGift}>Add a demo gift <span aria-hidden="true">→</span></button>}
          {illustration&&<Link to="/create?sample=cat" className="button primary">Make your own card →</Link>}
          {c.state==='closed'||c.state==='expired'?<p className="simulation-note">This card is {c.state}. It can still be viewed and saved.</p>:null}
          <button className="button secondary" onClick={()=>void saveCard(c).catch(e=>setError(e.message))}>Save postcard <span aria-hidden="true">↓</span></button>
        </div>
        <small className="card-disclaimer">All gifts are simulated. No money is charged.</small>
        {!c.host&&<p aria-live="polite" className="status">{notice}</p>}
      </aside>
      <div className="card-display"><Postcard card={c} animate={animate}/>
        {c.count>6&&<div className="pagination"><button disabled={c.page===0} onClick={()=>setPage(page-1)}>Previous sheet</button><span>Sheet {c.page+1} of {Math.ceil(c.count/6)}</span><button disabled={c.page>=Math.ceil(c.count/6)-1} onClick={()=>setPage(page+1)}>Next sheet</button></div>}
        {!c.count&&<p className="empty-collection">There’s room for the first stamp.</p>}

        {c.stamps.length>0&&<details className="disclosure stamp-list"><summary>Stamps and messages ({c.count})</summary><ul className="stamp-wishes">{c.stamps.map(s=><li key={s.id}><strong>{s.stamp}</strong> · {s.wish||'Anonymous gift'}</li>)}</ul></details>}
      </div>
    </div>
    <section className="card-secondary">
      {c.host&&<details className="disclosure surface host-panel"><summary>Card settings</summary><div className="settings-content">
        <p>Anyone with the link can view your card. Keep this browser session for host controls (seven days). The card expires {new Date(c.expires*1000).toLocaleDateString()}.</p>
        <a href={link} target="_blank" rel="noreferrer">Open postcard in another tab ↗</a>
        <details className="disclosure reminder"><summary>Remember next year</summary><label>Choose a local calendar date<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><button disabled={!date} className="button secondary" onClick={calendar}>Download private reminder</button></details>
        <div className="manage-actions">{c.state==='open'&&<button className="button secondary" onClick={()=>void manage('close')}>Close card</button>}<button className="text-action danger" onClick={()=>void manage('redact')}>Remove nickname & revoke link</button></div>
      </div></details>}
      <details className="disclosure surface statement"><summary>Gift breakdown</summary><div className="statement-content"><p>Illustrative fees: 3% + RM1 per successful gift. Shared {c.pet.species} care fund at {c.pet.shelter}.</p>
        <dl><div><dt>Completed gifts</dt><dd>{money(c.gross)}</dd></div><div><dt>Illustrative processing fees</dt><dd>− {money(c.fees)}</dd></div><div><dt>Estimated remainder</dt><dd>{money(c.gross-c.fees)}</dd></div><div><dt>Reversed gifts</dt><dd>{c.reversed}</dd></div><div><dt>Actual funds transferred</dt><dd>RM0</dd></div></dl>
      </div></details>
      {!c.host&&!illustration&&!receipt&&<div className="make-own"><p>Have a pet to celebrate?</p><Link to="/create" className="button secondary">Make a card for your pet →</Link></div>}
    </section>
  </main>
}


function Info({type}:{type:string}){const titles:Record<string,string>={how:'How PawMatch works.',methods:'How the matching works.',privacy:'The photo stays with you.',credits:'Photo credits.',costs:'How gifts add up.'};const [credits,setCredits]=useState<Credit[]>([]),[primary,setPrimary]=useState<typeof import('../public/primary-metrics.json')|null>(null),[oxford,setOxford]=useState<typeof import('../public/oxford-metrics.json')|null>(null);useEffect(()=>{if(type==='credits')fetch('/photos/manifest.json').then(r=>r.json() as Promise<Credit[]>).then(setCredits);if(type==='methods'){fetch('/primary-metrics.json').then(r=>r.json() as Promise<typeof import('../public/primary-metrics.json')>).then(setPrimary).catch(()=>{});fetch('/oxford-metrics.json').then(r=>r.json() as Promise<typeof import('../public/oxford-metrics.json')>).then(setOxford).catch(()=>{})}},[type]);return <main className="container info"><p className="edition">THE BIRTHDAY POST</p><h1>{titles[type]||'The Birthday Post'}</h1>{type==='how'?<><p>Celebrate your pet and invite friends to support a shared shelter care fund.</p><HowSteps/><h2>Do I need a photo?</h2><p>No. You can browse the shelter pets and choose any portrait. Photos for matching stay on your own device.</p><h2>How does giving work?</h2><p>Every confirmed simulated gift adds a stamp to the postcard. Anyone with the invitation can join. All shelters and stories are fictional, and actual funds transferred are RM0.</p><Link to="/create" className="button primary">Make a card →</Link></>:type==='privacy'?<><p>Image selection and matching happen inside your browser. The original image, filename, EXIF and crop are never sent to the card server.</p><p>The public card contains the nickname, occasion, approved portrait and preset dedication. Anyone with its link can view it. The private browser cookie controls host actions and receipts. Cards expire after 30 days.</p></>:type==='methods'?<>
  <h2>How your pet gets matched</h2>
  <p>Choose a photo and a species. An image model running on your device compares your pet with the shelter portraits and shows three suggestions. You can choose any pet by browsing the full catalog. If the model cannot load, PawMatch uses color matching.</p>
  <h2>What we tested</h2>
  <p>We tested whether the suggestions share coat colors with the query pet. We used the historical PetFinder.my training data, removed duplicate profiles and kept rescuers separate for development and final testing.</p>
  {primary?<>
    <p><strong>{primary.sampled_profiles.toLocaleString()} profiles</strong> analyzed. The final test used {primary.final['11'].queries_scored.toLocaleString()} query pets and 11 possible matches per pet. Higher nDCG@3 means better coat-color agreement near the top of the list.</p>
    <dl className="methods-results"><div><dt>Random suggestions</dt><dd>{primary.final['11'].metrics.random.ndcg3.toFixed(3)}</dd></div><div><dt>Color matching</dt><dd>{primary.final['11'].metrics['0'].ndcg3.toFixed(3)}</dd></div><div><dt>PawMatch visual model</dt><dd>{primary.final['11'].metrics['1'].ndcg3.toFixed(3)}</dd></div></dl>
    <p>The visual model was selected on development data. On the held-out test it improved the ranking score over color matching by {primary.final['11'].paired_ndcg_vs_color['1'].delta.toFixed(3)} (95% paired interval {primary.final['11'].paired_ndcg_vs_color['1'].lo95.toFixed(3)}–{primary.final['11'].paired_ndcg_vs_color['1'].hi95.toFixed(3)}).</p>
    <details><summary>More about the evaluation</summary><p>{primary.final['11'].metrics['1'].ndcg_support.toLocaleString()} of {primary.final['11'].queries_scored.toLocaleString()} queries had a positive coat-color match in the candidate pool. The model's nDCG@3 was {primary.final['11'].metrics['1'].subgroups.cat.ndcg3.toFixed(3)} for cats and {primary.final['11'].metrics['1'].subgroups.dog.ndcg3.toFixed(3)} for dogs. With 50 candidates, the visual model scored {primary.final['50'].metrics['1'].ndcg3.toFixed(3)} and color matching scored {primary.final['50'].metrics['0'].ndcg3.toFixed(3)}. The benchmark and its full protocol are available in the project notebook.</p></details>
  </>:<p>The measured results could not load. The project notebook contains the full experiment.</p>}
  <h2>What matching can tell you</h2><p>Coat labels and image appearance are an imperfect guide to resemblance. Light, pose, background and unusual colors can affect suggestions. PawMatch cannot determine breed, identity, health, care needs or how much someone will give.</p>
  {oxford&&<details><summary>Separate breed-annotation diagnostic</summary><p>{oxford.decoded} Oxford-IIIT Pet training images were tested. Among {oxford.pool11.final.metrics['1'].n} eligible final queries, color matching scored {oxford.pool11.final.metrics['0'].ndcg3!.toFixed(3)} and the visual model scored {oxford.pool11.final.metrics['1'].ndcg3!.toFixed(3)} on breed-proxy nDCG@3. This is a separate annotation-based test.</p></details>}
  <h2>Counting gifts</h2><p>A confirmed demo gift contributes one stamp. Cancelled, failed, expired and reversed gifts do not contribute to the current total. The server calculates totals from its ledger.</p>
</>:type==='credits'?<><p>Public-domain CC0 photographs are illustrative. Fictional stories describe no real animal.</p><ul className="credits">{credits.map(a=><li key={a.id}><a href={a.source} target="_blank" rel="noreferrer">{a.id}</a> · {a.author} · <a href={a.licenseUrl}>{a.license}</a></li>)}</ul></>:<><p>Illustrative planning case: 50 cards, four guests per card, 20% gift completion and RM20 per gift produce RM800 gross. At a reference 3% + RM1 fee, the estimated remainder is RM736 before hosting or reversals. Actual demo funds transferred are RM0.</p><p><a href="https://stripe.com/en-my/pricing">Reference pricing</a>. Procurement, shelter onboarding and real payment processing remain outside the simulation.</p></>}</main>}
function App(){const [path,setPath]=useState(location.pathname+location.search);useEffect(()=>{let cb=()=>setPath(location.pathname+location.search);window.addEventListener('popstate',cb);return()=>window.removeEventListener('popstate',cb)},[]);const p=path.split('?')[0];return <><Header creating={p==='/create'}/>{p==='/'?<Home/>:p==='/create'?<Create key={path} auto={path.includes('sample=cat')}/>:p==='/example'?<CardPage id="example" illustration/>:p.startsWith('/card/')?<CardPage key={p} id={p.split('/')[2]}/>:<Info type={p.slice(1)}/>}<Footer/></>}
createRoot(document.getElementById('root')!).render(<App/>);
