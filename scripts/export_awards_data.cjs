/* Season statistics of the MSR Awards nominees, computed by the live site's own playerRowsFor/agg from recorded scoreboards. Usage: node scripts/export_awards_data.cjs [out.json] */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require(process.env.MSR_PLAYWRIGHT||'playwright');
const root=path.resolve(process.env.MSR_SITE_ROOT||'.');
const out=process.argv[2]||path.join(root,'awards','data.json');
const fixtures=process.env.MSR_FIXTURES?JSON.parse(fs.readFileSync(process.env.MSR_FIXTURES,'utf8')):null;
const html=fs.readFileSync(process.env.MSR_HTML||path.join(root,'index.html'),'utf8');
const scope=html.lastIndexOf('<script',html.indexOf('var PLAYERS = []'));
const end=html.indexOf('</script>',scope);
const pivot=html.lastIndexOf('})();',end);
if(scope<0||end<0||pivot<scope||!html.includes('function playerRowsFor('))throw Error('MSR profile scope not found');
function msrExportPublicStats(cfg){
 const K=n=>__msrNk(n||''), events=new Set(), all=PLAYERS.filter(p=>p.team&&T[p.team]);
 const names=[...new Set(cfg.awards.filter(a=>a.kind==='player').flatMap(a=>a.nominees))], out={}, log={};
 for(const name of names){
   const fix=(cfg.identity||{})[name];
   let c=fix?all.filter(p=>p.nick===fix[0]&&p.team===fix[1]):all.filter(p=>!p.screenshotOnly&&K(p.nick)===K(name));
   c=c.map(p=>({p,id:String(p.gameId||msrKnownGameId(p.nick,p.team)||GAME_IDS[p.team+'|'+K(p.nick)]||''),active:!p.freeAgent&&(ROSTER[p.team]||[]).some(n=>K(n)===K(p.nick))}));
   const seen=c.map(x=>{const rows=playerRowsFor(x.p.nick,x.p.team).filter(r=>!x.p.onlyTeam||r.team===x.p.onlyTeam);rows.forEach(r=>events.add(r.ev));
     const season=rows.filter(r=>cfg.season.includes(r.ev));return {...x,rows,season};});
   log[name]=seen.map(x=>[x.p.nick,x.p.team,T[x.p.team].n,x.id,x.active,x.rows.length,x.season.length]);
   const best=seen.sort((a,b)=>(b.active-a.active)||(b.season.length-a.season.length))[0];
   if(!best){out[name]=null;continue;}
   const g=best.season.length?agg(best.season):null,t=T[best.p.team];
   out[name]={nick:name,gameId:best.id||null,team:t.n,tag:t.tag||null,logo:String(t.img||t.logo||'')||null,code:best.p.team,href:playerHref(best.p.nick,best.p.team),
     stats:g?{rating:+g.rating.toFixed(2),kd:+g.kd.toFixed(2),kpr:+g.kpr.toFixed(2),maps:g.n,kills:g.k,deaths:g.d}:null};
 }
 return {out,log,events:[...events]};
}
const cfgSandbox={window:{}};require('node:vm').runInNewContext(fs.readFileSync(path.join(root,'awards','config.js'),'utf8'),cfgSandbox);
const cfg=JSON.parse(JSON.stringify(cfgSandbox.window.MSR_AWARDS_CONFIG));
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
  const r=await page.evaluate(c=>window.__msrExportPublicStats(c),cfg);
  if(process.env.AWARDS_DEBUG)console.log(JSON.stringify(r.log,null,0).replace(/\],"/g,'],\n"'),r.events);
  const missing=Object.keys(r.out).filter(n=>!r.out[n]);if(missing.length)console.warn('No MSR profile found for: '+missing.join(', '));
  fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify({schema:1,generatedAt:new Date().toISOString(),events:cfg.season,players:r.out},null,1)+'\n');
  console.log('Exported '+Object.values(r.out).filter(p=>p&&p.stats).length+' of '+Object.keys(r.out).length+' nominees with season statistics.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>server.close());
