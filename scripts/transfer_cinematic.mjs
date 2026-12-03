// Exact text and real logo compositing over a generic anonymous athlete image.
import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { backgroundWebpBase64 } from './transfer_background.mjs';
const sharp=createRequire(import.meta.url)('sharp');
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const short=(s,n)=>Array.from(String(s)).length>n?Array.from(String(s)).slice(0,n-1).join('')+'…':String(s);
const metric=(x,d=0)=>typeof x==='number'&&Number.isFinite(x)&&x>=0?x.toFixed(d):'—';
const validTeam=x=>x&&typeof x.id==='string'&&/^[a-z0-9_-]{1,60}$/i.test(x.id);
async function logo(team){
 if(!validTeam(team))return null;
 const id=team.id.toLowerCase();
 const paths=id==='ds_9c51ef940061fe6ea58d69fc'?[resolve(root,'assets','2990-red-logo.jpg')]:[];
 for(const ext of ['webp','png','jpg','jpeg'])paths.push(resolve(root,'assets','logos',id+'.'+ext));
 for(const path of paths){try{return await sharp(await readFile(path)).resize(180,180,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).png().toBuffer();}catch{}}
 return null;
}
async function color(buf){
 if(!buf)return '#40a8df';
 const {data,info}=await sharp(buf).resize(48,48).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 let r=0,g=0,b=0,w=0;
 for(let i=0;i<data.length;i+=info.channels){const [a,c,d,alpha]=data.subarray(i,i+4);const mx=Math.max(a,c,d),mn=Math.min(a,c,d),sat=mx-mn;if(alpha<180||mx<75||sat<35)continue;r+=a*sat;g+=c*sat;b+=d*sat;w+=sat;}
 if(!w)return '#a9b7c8';
 const avg=[r/w,g/w,b/w],max=Math.max(...avg);return '#'+avg.map(x=>Math.max(24,Math.min(255,Math.round(x*230/max))).toString(16).padStart(2,'0')).join('');
}
const embedded=(buf,x,y,size)=>buf?`<image x="${x}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet" href="data:image/png;base64,${buf.toString('base64')}"/>`:'';
export async function renderCinematic(event,output,variant='default'){
 const farewell=variant==='thank-you';
 if(farewell&&event.kind!=='transfer'&&event.kind!=='free-agent')throw Error('Invalid farewell');
 if(!['default','thank-you'].includes(variant))throw Error('Unknown poster variant');
 const free=event.kind==='free-agent'&&!farewell;
 const primary=farewell?event.from:free?null:event.to;
 const [oldLogo,newLogo,brand]=await Promise.all([logo(event.from),logo(event.to),logo(primary)]);
 const accent=free?'#4a9ae8':await color(brand);
 const headline=farewell?'THANK YOU':free?'FREE AGENT':'WELCOME';
 const team=farewell?event.from.name:free?'AVAILABLE FOR OFFERS':event.to.name;
 const sub=farewell?'GOOD LUCK ON YOUR NEXT CHAPTER':free?'CONFIRMED FREE AGENT':'OFFICIAL TRANSFER';
 const stats=event.stats||{};
 const cards=[['RATING',metric(stats.rating,2)],['K/D',metric(stats.kd,2)],['MAPS',metric(stats.maps)],['K / D / A',[stats.kills,stats.deaths,stats.assists].map(x=>metric(x)).join(' / ')]];
 const name=short(event.ign,24),nameSize=Math.min(84,Math.floor(620/(Math.max(1,name.length)*.72)));
 const overlay=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="900" height="1125"><defs><linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0.12"/><stop offset=".48" stop-color="#08090d" stop-opacity="0.04"/><stop offset=".72" stop-color="#050609" stop-opacity=".92"/><stop offset="1" stop-color="#050609"/></linearGradient><linearGradient id="tint" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${accent}" stop-opacity=".48"/><stop offset=".55" stop-color="${accent}" stop-opacity=".08"/><stop offset="1" stop-color="${accent}" stop-opacity=".31"/></linearGradient></defs><rect width="900" height="1125" fill="url(#tint)"/><rect width="900" height="1125" fill="url(#shade)"/><path d="M0 123 L235 0 H305 L0 205Z M900 330 L900 408 L770 520 L725 520Z" fill="${accent}" opacity=".58"/><rect x="24" y="24" width="852" height="1077" rx="2" fill="none" stroke="${accent}" stroke-width="2" opacity=".7"/><g font-family="DejaVu Sans" fill="white"><text x="48" y="66" font-size="19" font-weight="bold" letter-spacing="3">MSR / TRANSFER SERIES</text><text x="852" y="66" text-anchor="end" font-size="16" fill="#e1e6ed">STANDOFF 2 MONGOLIA</text>${embedded(brand,660,90,160)}<rect x="48" y="570" width="804" height="6" fill="${accent}"/><text x="450" y="665" text-anchor="middle" font-size="${headline.length>9?78:93}" font-weight="bold" font-style="italic" letter-spacing="-3">${headline}</text><path d="M120 690 H800 L760 782 H80Z" fill="${accent}"/><text x="450" y="759" text-anchor="middle" font-size="${nameSize}" font-weight="bold" fill="#090b10">${esc(name.toUpperCase())}</text><text x="450" y="825" font-size="32" text-anchor="middle" font-weight="bold">${esc(short(team,35).toUpperCase())}</text><text x="450" y="861" font-size="18" text-anchor="middle" letter-spacing="2" fill="#d5dce4">${sub}</text>${embedded(oldLogo,48,882,54)}${embedded(newLogo,798,882,54)}<text x="112" y="916" font-size="17" fill="#e1e6ed">${esc(short(event.from.name,24))}</text><text x="788" y="916" font-size="17" text-anchor="end" fill="#e1e6ed">${esc(short(event.to?.name||'FREE AGENT',24))}</text><text x="450" y="916" font-size="25" text-anchor="middle" fill="${accent}">→</text>${cards.map(([label,value],i)=>{const x=48+i*202;return `<rect x="${x}" y="957" width="190" height="82" rx="4" fill="#12161e" stroke="${accent}" stroke-opacity=".5"/><text x="${x+95}" y="982" text-anchor="middle" font-size="15" fill="#bdc5d2">${label}</text><text x="${x+95}" y="1018" text-anchor="middle" font-weight="bold" font-size="${i===3?23:31}">${esc(value)}</text>`}).join('')}<text x="48" y="1076" font-size="16" font-weight="bold" fill="${accent}">MSR</text><text x="852" y="1076" text-anchor="end" font-size="16" fill="#d5dce4">MSRMONGOLIA.COM</text></g></svg>`;
 await sharp(Buffer.from(backgroundWebpBase64,'base64')).resize(900,1125,{fit:'cover'}).composite([{input:Buffer.from(overlay)}]).png().toFile(output);
}
