// Deterministic poster renderer. Inputs must be reviewed against the current MSR
// player profile and a confirmed roster event. This script never modifies a
// roster, posts to Discord, or guesses missing statistics.
import { readFile, access } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { renderCinematic } from './transfer_cinematic.mjs';
const sharp = createRequire(import.meta.url)('sharp');

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const gameId = x => /^\d{5,12}$/.test(String(x));
const teamId = x => typeof x === 'string' && /^[a-z0-9_-]{1,60}$/i.test(x);
const number = x => typeof x === 'number' && Number.isFinite(x) && x >= 0;
const metric = (x, digits=0) => number(x) ? x.toFixed(digits) : '—';
const validText = (x,max=80) => typeof x==='string' && x.trim().length>0 && x.length<=max && !/[\r\n]/.test(x);

export function validateEvent(event) {
  if (!event || event.approved !== true || !/^\d{17,20}$/.test(String(event.sourceMessageId)) || !gameId(event.gameId)) throw Error('Confirmed source message and exact Game ID required');
  if (!validText(event.ign) || !['transfer','free-agent'].includes(event.kind)) throw Error('Invalid event');
  if (!event.from || !teamId(event.from.id) || !validText(event.from.name) || !validText(event.from.tag,16)) throw Error('Previous team is required');
  if (event.kind==='transfer' && (!event.to || !teamId(event.to.id) || !validText(event.to.name) || !validText(event.to.tag,16) || event.to.id.toLowerCase()===event.from.id.toLowerCase())) throw Error('Distinct destination team required');
  if (event.kind==='free-agent' && event.to!==null) throw Error('Free agent cannot have a destination team');
  if (event.stats !== null && (!event.stats || String(event.stats.id)!==String(event.gameId) || !validText(event.stats.url,250) || !/^#player\//.test(event.stats.url))) throw Error('Stats must have the same Game ID and MSR profile link');
  return event;
}

async function teamBadge(t,x,y) {
  const fallback=`<rect x="${x}" y="${y}" width="100" height="100" rx="14" fill="#1c2b40"/><text x="${x+50}" y="${y+58}" text-anchor="middle" font-size="22" font-weight="bold" fill="#36d8bb">${esc(t?.tag||'FA')}</text>`;
  if (!t) return fallback;
  // Only use local, public logo files tied to the exact team ID.
  const files=['webp','png','jpg'].map(ext=>resolve(root,'assets','logos',String(t.id).toLowerCase()+'.'+ext));
  for (const p of files) {
    try { await access(p); const mime=p.endsWith('.webp')?'webp':p.endsWith('.png')?'png':'jpeg'; return `<rect x="${x}" y="${y}" width="100" height="100" rx="14" fill="#1c2b40"/><image x="${x}" y="${y}" width="100" height="100" preserveAspectRatio="xMidYMid meet" xlink:href="data:image/${mime};base64,${(await readFile(p)).toString('base64')}"/>`; } catch { /* fallback */ }
  }
  return fallback;
}

export async function renderTransferPoster(event, output, variant='default') {
  validateEvent(event);
  return renderCinematic(event,output,variant);
}

export async function renderLegacyTransferPoster(event, output) {
  validateEvent(event);
  const [from,to]=await Promise.all([teamBadge(event.from,56,270),teamBadge(event.to,675,270)]);
  const stats=event.stats || {};
  const title=event.kind==='transfer'?'OFFICIAL TRANSFER':'FREE AGENT';
  const accent=event.kind==='transfer'?'#36d8bb':'#e9bc60';
  const cards=[['RATING',metric(stats.rating,2)],['K/D',metric(stats.kd,2)],['MAPS',metric(stats.maps)],['K / D / A',[stats.kills,stats.deaths,stats.assists].map(x=>metric(x)).join(' / ')]];
  const short=(x,n)=>Array.from(String(x)).length>n?Array.from(String(x)).slice(0,n-1).join('')+'…':x;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="675"><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#182a40"/><stop offset="1" stop-color="#060912"/></linearGradient></defs><rect width="1200" height="675" fill="url(#bg)"/><g font-family="DejaVu Sans" fill="#fff"><text x="56" y="64" font-size="17" letter-spacing="3" fill="#c2cedc">MSR / TRANSFER NEWS</text><text x="1144" y="64" text-anchor="end" font-size="17" fill="#c2cedc">STANDOFF 2 MONGOLIA</text><rect x="56" y="90" width="90" height="5" fill="${accent}"/><text x="56" y="165" font-size="54" font-weight="bold" fill="${accent}">${title}</text><text x="56" y="235" font-size="54" font-weight="bold">${esc(short(event.ign,29))}</text>${from}${to}<text x="175" y="301" font-size="16" fill="#97a8bd">FROM</text><text x="175" y="342" font-size="25" font-weight="bold">${esc(short(event.from.name,22))}</text><text x="600" y="335" font-size="48" text-anchor="middle" fill="${accent}">→</text><text x="795" y="301" font-size="16" fill="#97a8bd">TO</text><text x="795" y="342" font-size="25" font-weight="bold">${esc(short(event.to?.name||'FREE AGENT',22))}</text>${cards.map(([label,value],n)=>{const x=56+n*274;return `<rect x="${x}" y="422" width="258" height="110" rx="12" fill="#162438" stroke="#334760"/><text x="${x+18}" y="454" font-size="15" fill="#97a8bd">${label}</text><text x="${x+18}" y="500" font-size="${n===3?24:36}" font-weight="bold">${esc(value)}</text>`;}).join('')}<path d="M56 600 H1144" stroke="#334760"/><text x="56" y="630" font-size="16" fill="#a4b4c8">GAME ID ${esc(event.gameId)} · ${event.stats?'MSR PROFILE STATS':'STATISTICS UNAVAILABLE'}</text><text x="1144" y="630" text-anchor="end" font-size="16" fill="#a4b4c8">MSRMONGOLIA.COM</text></g></svg>`;
  await sharp(Buffer.from(svg)).png().toFile(output);
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  if(![4,5].includes(process.argv.length)) throw Error('Usage: node scripts/transfer_poster.mjs approved-event.json poster.png [thank-you]');
  const event=JSON.parse(await readFile(process.argv[2],'utf8'));
  await renderTransferPoster(event,resolve(process.argv[3]),process.argv[4]||'default');
}
