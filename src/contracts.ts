export type Species='cat'|'dog';
export interface Pet {id:string;species:Species;name:string;story:string;photo:string;focal:[number,number];alt:string;shelter:string;fund:string;active:boolean;shelterId:string;fundId:string;fundStatus:string;currency:string;demo:boolean;assetId:string;}
export interface Stamp {id:string;stamp:string;wish:string;}
export interface Card {id:string;name:string;occasion:'birthday'|'adoption';age:number|null;pet:Pet;dedication:string;created:number;expires:number;state:string;host:boolean;count:number;gross:number;fees:number;reversed:number;stamps:Stamp[];page:number;}
export const shelters=['Rain Tree House','Bunga Lane Rescue','Kampung Kindness','Little Fern Haven'];
export const dedications=['For the one who always saves me a seat.','Here’s to another year of stolen socks.','For every little ordinary day together.','A little kindness on a very happy day.',''];
export const wishes=['Happy birthday!','More sunny naps!','A little love from me.','To another lovely year!',''];
export const stamps=['Sardine tin','Sunny window','Knotted lead','Biscuit','Cardboard box','Rain umbrella'];
export const money=(sen:number)=>'RM'+(sen/100).toLocaleString('en-MY',{minimumFractionDigits:sen%100?2:0,maximumFractionDigits:2});
export const fee=(sen:number)=>Math.round(sen*.03)+100;
export function cardTitle(c:Pick<Card,'name'|'occasion'|'age'>){return c.occasion==='birthday'?c.age!==null?c.name+' turns '+c.age:c.name+'’s birthday':c.age!==null?c.age+' '+(c.age===1?'year':'years')+' with '+c.name:c.name+'’s adoption day';}
export function validName(value:unknown){if(typeof value!=='string')return null;const s=value.normalize('NFC').trim();const size=Array.from(new Intl.Segmenter('en',{granularity:'grapheme'}).segment(s)).length;return size>=1&&size<=24&&(s.match(/\d/g)?.length||0)<5&&!/[\p{Cc}\p{Cf}<>@]|https?:|www\.|\d{5,}/iu.test(s)&&/[\p{L}\p{N}]/u.test(s)?s:null;}
