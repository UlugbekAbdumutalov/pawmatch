import {stamps} from './contracts';
const drawings=[
<><rect x="16" y="24" width="64" height="43" rx="8"/><path d="M23 30h50v30H23zM35 46c9-12 21-12 30 0-9 12-21 12-30 0l-9-7v14zM56 45h.1M16 33l-7 1v24l7 1"/></>,
<><path d="M25 68V28q23-24 46 0v40zM48 17v51M25 43h46M19 68h58v9H19zM34 31l5 4m23 14 5 4"/><circle cx="75" cy="15" r="6"/><path d="M75 4V1M86 15h5M82 7l4-4"/></>,
<><path d="M29 15c-16 8-11 24 9 26l18 1c29 3 20 37-1 31-13-4-9-20 1-22 12-2 16 10 6 17M26 20c-10 11 3 16 12 16l15 1c11 0 28 7 29 22"/><path d="M20 13l12 12M76 62l13 10"/></>,
<><path d="M37 28c-16-14-23 7-13 15-12 13 1 27 12 15h24c10 13 25-1 13-15 10-10-4-25-14-15z"/><path d="M39 34v.1m14 0v.1M45 46v.1m13 7v.1m-21 0v.1"/></>,
<><path d="M15 37l33-14 33 14-33 14zM15 37v29l33 15 33-15V37M48 51v30M25 33l33 14M49 23l-12-10-26 12 4 12m66 0 4-12-25-12-12 10"/><path d="M24 53l15 7v11l-15-7z"/></>,
<><path d="M11 45Q17 14 48 14t37 31q-12-10-24 0-13-10-25 0-12-10-25 0ZM48 14v-7m0 38v27c0 12 17 12 17 0M36 45q0-18 12-31 12 13 13 31M22 64l-4 9m59-15-4 9"/></>
];
export function StampArt({motif,mini=false}:{motif:string;mini?:boolean}){const i=Math.max(0,stamps.indexOf(motif));return <svg className={'stamp-art stamp-'+i} viewBox="0 0 96 102" role="img" aria-label={motif}><path className="stamp-border" d="M7 5h82v91H7z"/><rect x="11" y="9" width="74" height="83" fill="none" stroke="currentColor" strokeWidth=".7"/><g fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">{drawings[i]}</g>{!mini&&<text x="48" y="89" fontSize="7.9" textAnchor="middle" fill="currentColor" letterSpacing=".8">BIRTHDAY POST</text>}</svg>}
