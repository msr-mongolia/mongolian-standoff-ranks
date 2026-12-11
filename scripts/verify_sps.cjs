const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const roster = fs.readFileSync(path.join(root, 'assets/teams_snapshot.json'), 'utf8');
// Fixed public series as synthetic REST responses; no live credentials, traffic or writes.
const hosted = [
 ['1579509435431264326','F','A','Okz','X5L',2,0],
 ['1579510115458097234','C','B','Mnkt black','6MVP6 legacy',2,1],
 ['1579515809758449816','G','C','5RV','8mna',2,1],
 ['1579516496839704629','H','H','Eknz','R9',2,0],
 ['1579519632992248011','A','E','Rvurz white','2990 Purple',0,2],
 ['1579521972944117932','F','D','SNT','2990 Red',2,1],
].map(([message_id,ga,gb,a,b,a_score,b_score])=>({message_id,ga,gb,a,b,a_score,b_score,tournament:'sps',swiss_round:3,match_date:1207,maps:[],hidden:false}));
const previousRound = [
 ['1579126791195598888','F','C','Okz','Mnkt black',2,0,1206],
 ['1579133339238137907','A','D','X5L','2990 Red',2,0,1206],
 ['1579143546252820490','B','C','6MVP6 legacy','8mna',2,0,1206],
 ['1579149997172199525','D','G','FocuS','5RV',2,0,1206],
 ['1579163684255563987','E','E','2990 Purple','Valhallaz',2,1,1206],
 ['1579178187676586277','H','F','Eknz','SNT',2,1,1207],
 ['1579330400805715968','H','A','R9','Rvurz white',2,1,1207]
].map(([message_id,ga,gb,a,b,a_score,b_score,match_date])=>({message_id,ga,gb,a,b,a_score,b_score,tournament:'sps',swiss_round:2,match_date,maps:[],hidden:false}));
const norm = value => {
 const key=String(value).toLowerCase().replace(/[^a-z0-9]/g,'');
 return ({'0kz':'okz','2990':'2990red','7z1':'valhallaz','nnrds':'nmdrs','mnkteamblack':'mnktblack','vampempirelegacy':'6mvp6legacy','elitekingzz':'eknz','omegaforcez':'okz','x5ivel':'x5l','starfirenirvanateam':'snt','revolution':'5rv','manai':'8mna','restine':'r9','neonriderss':'nmdrs'})[key] || key;
};
const pair = (a,b) => [norm(a),norm(b)].sort().join('|');
const expected = hosted.map(x=>pair(x.a,x.b)).concat(pair('2990 White','FocuS'),pair('Valhallaz','Nmdrs')).sort();

(async()=>{
 const browser = await chromium.launch({executablePath:process.env.MSR_TEST_CHROMIUM || undefined});
 try {
  for (const width of [420,1280]) {
   const p = await browser.newPage({viewport:{width,height:1000},timezoneId:'Asia/Ulaanbaatar'});
   p.setDefaultTimeout(12000);
   const errors=[];
   p.on('pageerror', e=>errors.push(e.message));
   await p.clock.setFixedTime(new Date('2026-12-09T02:00:00Z'));
   await p.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.hostname==='api.msr.test') {
     const table=u.pathname.split('/').at(-1);
     return r.fulfill({contentType:'application/json',body:table==='msr_live_results'?JSON.stringify([...hosted,...previousRound]):table==='msr_discord_teams'?roster:'[]',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});
    }
    if(u.hostname!=='msr.test') return r.abort();
    if(u.pathname==='/') return r.fulfill({contentType:'text/html',body:html});
    // Deliberately isolate identity/result data from production, including optional scripts.
    if(u.pathname==='/msr-config.js') return r.fulfill({contentType:'text/javascript',body:"window.MSR_CONFIG={SUPABASE_URL:'https://api.msr.test',SUPABASE_ANON_KEY:'qa-mock'}"});
    if(u.pathname==='/assets/teams_snapshot.json') return r.fulfill({contentType:'application/json',body:roster});
    return r.abort();
   });
   await p.goto('http://msr.test/#results',{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>window.MSR_VERIFIED_RESULT_NEWS_ROWS?.length===13);
   const date=p.locator('.msr-res-days .ap-day').filter({has:p.getByText('07',{exact:true})});
   await date.waitFor({state:'visible'});
   if ((await date.getAttribute('class')).split(' ').includes('on')===false) await date.click();
   await p.locator('.msr-res-ev button[data-k=sps]').click();
   const cards=p.locator('.msr-match-expand[data-ev=sps]:visible').filter({hasText:/Swiss Round 3/i});
   const rows=await cards.evaluateAll(els=>els.map(e=>[...e.querySelectorAll('summary strong[data-tc]')].map(x=>x.textContent)));
   assert.deepEqual(rows.map(x=>pair(...x)).sort(),expected,'Dec 7 Results must show the eight exact SPS series');
   const focus=cards.filter({hasText:/FocuS/i});
   assert.match(await focus.innerText(),/KDA complete/);
   await focus.locator('summary').click();
   await p.waitForFunction(()=>/Province/i.test([...document.querySelectorAll('.msr-match-expand[open]')].map(x=>x.innerText).join(' ')));
   const maps=(await focus.innerText()).replace(/\s+/g,' ');
   assert.match(maps,/Province.{0,100}13\s*[:–-]\s*3/i);
   assert.match(maps,/Breeze.{0,100}13\s*[:–-]\s*6/i);
   assert.match(maps,/yakuya/i);
   assert.match(maps,/NeverMind/i);
   assert.match(await cards.filter({hasText:/Valhallaz|7z1/i}).innerText(),/Walkover/);

   await p.evaluate(()=>location.hash='event/sps');
   await p.getByRole('tab',{name:'Swiss',exact:true}).click();
   const col = round=>p.locator('.sw-col').filter({has:p.getByText('Round '+round,{exact:true})});
   const sides=rows=>rows.evaluateAll(els=>els.map(e=>[e.firstElementChild?.getAttribute('title'),e.lastElementChild?.getAttribute('title'),e.querySelector('.sw-vs')?.textContent]));
   const r3=await sides(col(3).locator('.sw-m.done'));
   assert.equal(r3.length,8,'Round 3 must show eight finished series');
   assert.deepEqual(r3.map(([a,b])=>pair(a,b)).sort(),expected,'Swiss board must match the exact Result pairs');
   assert.equal(r3.filter(row=>row[2]==='W/O').length,1);
   const r4=await sides(col(4).locator('.sw-m'));
   // R9 beat 2990 White 2–1 on Dec 8 (recorded in 4ac1e62): the pairing stays in Round 4,
   // shown as VS/time before the result and as R9's 2:1 once it is recorded.
   const r4pair=r4.find(([a,b])=>pair(a,b)===pair('2990 White','R9'));
   assert(r4pair,'2990 White–R9 pairing must stay visible in Swiss Round 4');
   const [r4a,,r4s]=r4pair;
   const r9score=norm(r4a)==='r9'?'2:1':'1:2';
   assert(r4s==='VS' || /^\d+\/\d+/.test(r4s) || r4s===r9score,'2990 White–R9 must show VS/time or R9 winning 2–1, got '+r4s);
   assert.deepEqual(errors,[]);
   await p.close();
  }
  console.log('MSR SPS Results and Swiss checks passed at 420px and 1280px.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
