/* MSR live player: when the SPS/MSR YouTube channel is live (msr_live_status, filled by the msr-community bot),
   show a red LIVE bar; tapping it opens the stream embedded on the page. Checks once a minute. */
(function () {
  var URL = 'https://gqepygqtgosvpfirahgd.supabase.co/rest/v1/msr_live_status?id=eq.1&select=live,video_id,title,updated_at';
  var KEY = 'sb_publishable_BUvr8CQdBWwSP550o5_zPw_QRVpF6nF';
  var css = '#msr-live{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 92px);z-index:9998;width:min(560px,calc(100% - 20px));font:600 14px/1.3 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#fff}' +
    '@media(min-width:900px){#msr-live{left:auto;right:20px;transform:none;bottom:20px;width:420px}}' +
    '#msr-live .bar{display:flex;align-items:center;gap:10px;background:#e11d2e;border-radius:12px;padding:10px 12px;box-shadow:0 10px 30px rgba(0,0,0,.45);cursor:pointer}' +
    '#msr-live .dot{width:10px;height:10px;border-radius:50%;background:#fff;flex:none;animation:msrLiveP 1.2s infinite}@keyframes msrLiveP{50%{opacity:.3}}' +
    '#msr-live .tt{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#msr-live .tt b{margin-right:6px;letter-spacing:1px}' +
    '#msr-live .x{background:none;border:0;color:#fff;font-size:20px;line-height:1;cursor:pointer;padding:0 4px}' +
    '#msr-live .pl{margin-top:8px;border-radius:12px;overflow:hidden;background:#000;box-shadow:0 10px 30px rgba(0,0,0,.5);aspect-ratio:16/9}' +
    '#msr-live .pl iframe{width:100%;height:100%;border:0;display:block}';
  var box = null, cur = null, closed = '';
  try { closed = sessionStorage.getItem('msrLiveClosed') || ''; } catch (e) {}
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function show(s) {
    if (closed === s.video_id) return;
    if (box && cur === s.video_id) return;
    hide(); cur = s.video_id;
    if (!document.getElementById('msr-live-css')) { var st = el('style'); st.id = 'msr-live-css'; st.textContent = css; document.head.appendChild(st); }
    box = el('div'); box.id = 'msr-live';
    var bar = el('div', 'bar'), tt = el('span', 'tt'), x = el('button', 'x', '×');
    tt.appendChild(el('b', null, 'LIVE')); tt.appendChild(document.createTextNode(s.title || 'MSR LIVE'));
    x.setAttribute('aria-label', 'Close');
    bar.appendChild(el('span', 'dot')); bar.appendChild(tt); bar.appendChild(el('span', null, '▶ Үзэх')); bar.appendChild(x);
    box.appendChild(bar); document.body.appendChild(box);
    bar.onclick = function (e) {
      if (e.target === x) { closed = s.video_id; try { sessionStorage.setItem('msrLiveClosed', closed); } catch (_) {} hide(); return; }
      var pl = box.querySelector('.pl');
      if (pl) { pl.remove(); return; }
      pl = el('div', 'pl'); var f = el('iframe');
      f.src = 'https://www.youtube.com/embed/' + encodeURIComponent(s.video_id) + '?autoplay=1&playsinline=1';
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.title = s.title || 'MSR LIVE';
      pl.appendChild(f); box.appendChild(pl);
    };
  }
  function hide() { if (box) box.remove(); box = null; cur = null; }
  function check() {
    fetch(URL, { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY }, cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : []; }).then(function (rows) {
      var s = rows && rows[0];
      // Trust the flag only while the bot keeps refreshing it (it runs every 2 minutes).
      var fresh = s && s.updated_at && Date.now() - Date.parse(s.updated_at) < 15 * 60e3;
      if (s && s.live && s.video_id && fresh) show(s); else hide();
    }).catch(function () {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', check); else check();
  setInterval(function () { if (!document.hidden) check(); }, 60e3);
})();
