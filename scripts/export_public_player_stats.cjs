/* Export only already public MSR profile totals, using the same playerRowsFor/agg as the live profile. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require(process.env.MSR_PLAYWRIGHT||'playwright');
const root=path.resolve(process.env.MSR_SITE_ROOT||'.');
const out=process.argv[2]||path.join(root,'data','msr-free-agent-stats.json');
const fixtures=process.env.MSR_FIXTURES?JSON.parse(fs.readFileSync(process.env.MSR_FIXTURES,'utf8')):null;
const html=fs.readFileSync(process.env.MSR_HTML||path.join(root,'index.html'),'utf8');
const scope=html.lastIndexOf('<script',html.indexOf('var PLAYERS = []'));
const end=html.indexOf('</script>',scope);
const pivot=html.lastIndexOf('})();',end);
if(scope<0||end<0||pivot<scope||!html.includes('function playerRowsFor('))throw Error('MSR profile scope not found');
function msrExportPublicStats(){
 const candidates=new Map(), rank=new Map(), pkey=(n,t)=>t+'|'+__msrNk(n||'');
 const ranked=PLAYERS.filter(p=>p.team&&T[p.team]&&p.rank>0).slice().sort((a,b)=>a.rank-b.rank);
 ranked.forEach((p,j)=>rank.set(p,j+1));
 const push=(p,active)=>{
   if(!p?.team||!p.nick||p.screenshotOnly||!T[p.team])return;
   const known=msrKnownGameId(p.nick,p.team), current=String(GAME_IDS[pkey(p.nick,p.team)]||'');
   const i=String(p.gameId||known||current||'');
   if(!/^\d{5,12}$/.test(i)||((known||current)&&i!==(known||current)))return;
   if(!active&&!known)return;
   const list=candidates.get(i)||[];
   if(!list.some(x=>x.p.nick===p.nick&&x.p.team===p.team))list.push({p,active});
   candidates.set(i,list);
 };
 PLAYERS.forEach(p=>push(p,!p.freeAgent&&(ROSTER[p.team]||[]).some(n=>__msrNk(n)===__msrNk(p.nick))));
 Object.values(window.MSR_FORMER_PLAYERS||{}).forEach(p=>push(p,false));
 const output={};
 for(const [id,list] of [...candidates].sort((a,b)=>a[0].localeCompare(b[0]))){
   const active=list.filter(x=>x.active);
   if(active.length>1)continue;
   if(!active.length&&list.length!==1)continue;
   const p=(active[0]||list[0]).p, team=p.team;
   const rows=filterRows(playerRowsFor(p.nick,team).filter(r=>!p.onlyTeam||r.team===p.onlyTeam),{days:'all',ev:'all',map:'all'});
   let g=rows.length?agg(rows):null,maps=rows.length;
   if(!g&&p.verifiedMSR&&Number(p.maps)>0){
     const rounds=Number(p.rounds)||0,k=Number(p.kills)||0,d=Number(p.deaths)||0,a=Number(p.assists)||0;
     const est=rounds>0&&window.msrCalc?window.msrCalc(k,d,a,rounds):null;
     maps=Number(p.maps);
     g={k,d,a,R:rounds,kd:Number(p.kd)||0,rating:Number(p.rating)||0,adr:est?.adr,kast:est?.kast,kpr:rounds?k/rounds:null,dpr:rounds?d/rounds:null,apr:rounds?a/rounds:null,estimated:true};
   }
   const fixed=(v,n)=>typeof v==='number'&&Number.isFinite(v)?v.toFixed(n):null;
   const href=playerHref(p.nick,team);
   if(!/^#player\/[^/]+\/[A-Za-z0-9_-]+$/.test(href))continue;
   output[id]={ign:String(p.nick),team,href,maps,
     stats:g?{kills:g.k,deaths:g.d,assists:g.a,rounds:g.R,kd:fixed(g.kd,2),rating:fixed(g.rating,2),
       adr:fixed(g.adr,1),kast:fixed(g.kast,1),kpr:fixed(g.kpr,2),dpr:fixed(g.dpr,2),apr:fixed(g.apr,2),
       rank:rank.get(p)||null,ranked:ranked.length,estimated:!!g.estimated}:null};
 }
 return output;
}
const inline=html.slice(0,pivot)+'\nwindow.__msrExportPublicStats='+msrExportPublicStats.toString()+';\n'+html.slice(pivot);
const server=http.createServer((req,res)=>{
 let pathname=new URL(req.url,'http://127.0.0.1').pathname;
 if(pathname==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(inline);}
 const f=path.resolve(root,'.'+pathname);
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}
 if(f.endsWith('.js'))res.setHeader('Content-Type','application/javascript; charset=utf-8');
 if(f.endsWith('.json'))res.setHeader('Content-Type','application/json; charset=utf-8');
 fs.createReadStream(f).pipe(res);
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,...(process.env.MSR_CHROME?{executablePath:process.env.MSR_CHROME}:{})});
 try{
  const page=await browser.newPage({viewport:{width:420,height:920},timezoneId:'Asia/Ulaanbaatar',serviceWorkers:'block'});
  const required=new Set(['msr_discord_teams','msr_live_results']),got=new Set();
  page.on('response',r=>{const u=new URL(r.url());if(u.hostname==='gqepygqtgosvpfirahgd.supabase.co'&&r.ok())got.add(u.pathname.split('/').pop());});
  await page.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url()),tab=u.pathname.split('/').pop();
   if(req.resourceType()==='image'||req.resourceType()==='font'||req.resourceType()==='media')return route.abort();
   if(u.origin===origin)return route.continue();
   if(u.hostname==='gqepygqtgosvpfirahgd.supabase.co'&&u.pathname.startsWith('/rest/v1/')&&req.method()==='GET'){
    if(fixtures&&Object.prototype.hasOwnProperty.call(fixtures,tab))return route.fulfill({json:fixtures[tab],headers:{'Access-Control-Allow-Origin':'*'}});
    if(!fixtures)return route.continue();
   }
   if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('@supabase/supabase-js'))return route.continue();
   return route.abort();
  });
  await page.goto(origin+'/#players',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.MSR_ROSTER_LOAD_STATE==='ready'&&window.MSR_RESULTS_REVISION>0&&typeof window.__msrExportPublicStats==='function',null,{timeout:35000});
  if([...required].some(x=>!got.has(x)))throw Error('Live roster or results response could not be verified');
  const players=await page.evaluate(()=>window.__msrExportPublicStats());
  if(Object.keys(players).length<100||Object.values(players).filter(p=>p.maps>0).length<30)throw Error('Suspiciously small public stats snapshot');
  // Check the export against a real profile tile, not a second independent rating formula.
  const check=players['287394769']||Object.values(players).find(p=>p.maps>0);
  await page.evaluate(h=>{location.hash=h;},check.href);
  await page.locator('.msr-stat-tile').first().waitFor({timeout:10000});
  const tiles=await page.locator('.msr-stat-tile').evaluateAll(items=>Object.fromEntries(items.map(e=>[e.querySelector('.k')?.textContent,e.querySelector('.v')?.textContent])));
  if(tiles['Maps played']!==String(check.maps)||tiles['K/D']!==check.stats?.kd||tiles.Rating!==check.stats?.rating)throw Error('Profile parity test failed');
  fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify({schema:1,generatedAt:new Date().toISOString(),players})+'\n');
  console.log('Exported '+Object.keys(players).length+' MSR IDs; live profile parity verified for '+check.ign+' ('+check.maps+' maps).');
 }finally{await browser.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>server.close());
