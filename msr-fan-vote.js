/* MSR Awards fan vote. One Google account = one team vote + one player vote. No vote counts are ever sent to the browser. */
(function () {
  'use strict';
  var END = Date.parse('2027-01-09T00:00:00+08:00'), KS = 'msr-fv-session', KP = 'msr-fv-pending', KV = 'msr-fv-verifier';
  var mn = false; try { mn = localStorage.getItem('msr-language') === 'mn'; } catch (e) {}
  var L = mn ? {
    team: 'Фэнүүдийн шилдэг баг', player: 'Фэнүүдийн шилдэг тоглогч', vote: 'САНАЛ ӨГӨХ', mine: '✓ ТАНЫ САНАЛ', change: 'САНАЛАА СОЛИХ', wait: 'ТҮР ХҮЛЭЭ…',
    note: 'Google-ээр нэвтэрч санал өгнө · Санал нууц · 1/8-ны 23:59 хүртэл', voted: 'Санал нууц · 1/8-ны 23:59 хүртэл сольж болно', yours: 'Таны санал: ', out: 'Гарах', done: 'Санал бүртгэгдлээ: ',
    closed: 'Санал хураалт дууссан.', fail: 'Санал бүртгэгдсэнгүй. Дахин оролдоно уу.', login: 'Google-ээр нэвтэрч чадсангүй. Дахин оролдоно уу.', store: 'Browser чинь мэдээлэл хадгалахгүй байна. Chrome эсвэл Safari-аар нээнэ үү.',
    app: 'Энэ апп дотор Google нэвтрэлт ажиллахгүй. msrmongolia.com-ийг Chrome эсвэл Safari-аар нээнэ үү.'
  } : {
    team: 'Fan Favorite Team', player: 'Fan Favorite Player', vote: 'VOTE', mine: '✓ YOUR VOTE', change: 'CHANGE VOTE', wait: 'PLEASE WAIT…',
    note: 'Sign in with Google to vote · Votes are secret · Ends Jan 8, 23:59', voted: 'Votes are secret · You can change it until Jan 8, 23:59', yours: 'Your vote: ', out: 'Sign out', done: 'Vote saved: ',
    closed: 'Voting is closed.', fail: 'Your vote was not saved. Please try again.', login: 'Google sign-in did not work. Please try again.', store: 'This browser does not save data. Please open the site in Chrome or Safari.',
    app: 'Google sign-in does not work inside this app. Open msrmongolia.com in Chrome or Safari.'
  };
  function get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function cfg() { return window.MSR_CONFIG || {}; }
  function call(path, body, token) {
    return fetch(cfg().SUPABASE_URL + path, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: cfg().SUPABASE_ANON_KEY, Authorization: 'Bearer ' + (token || cfg().SUPABASE_ANON_KEY) }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) })
      .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) { if (!r.ok) { var e = Error(String(j && (j.message || j.error_code || j.msg) || r.status)); e.status = r.status; throw e; } return j; }); });
  }
  var votes = {}, busy = false;
  function save(j) { var s = { a: j.access_token, r: j.refresh_token, x: Date.now() + (Number(j.expires_in) || 3600) * 1000 }; set(KS, s); return s; }
  function session() {
    var s = get(KS); if (!s || !s.a) return Promise.resolve(null);
    if (s.x - Date.now() > 60000) return Promise.resolve(s);
    return call('/auth/v1/token?grant_type=refresh_token', { refresh_token: s.r }).then(save, function (e) { if (e.status >= 400 && e.status < 500) { del(KS); return null; } throw e; });
  }
  function toast(m, bad) {
    var t = document.createElement('div'); t.className = 'msr-fv-toast' + (bad ? ' bad' : ''); t.setAttribute('role', 'status'); t.textContent = m;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 6000);
  }
  function b64(u) { return btoa(String.fromCharCode.apply(null, u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function login(p) {
    if (/FBAN|FBAV|FB_IAB|Instagram|musical_ly|BytedanceWebview|; wv\)/i.test(navigator.userAgent)) { toast(L.app, true); return Promise.resolve(); }
    var v = b64(crypto.getRandomValues(new Uint8Array(48)));
    p.hash = location.hash; p.at = Date.now();
    if (!set(KP, p) || !set(KV, v)) { toast(L.store, true); return Promise.resolve(); }
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)).then(function (d) {
      location.assign(cfg().SUPABASE_URL + '/auth/v1/authorize?provider=google&prompt=select_account&code_challenge_method=s256&code_challenge=' + b64(new Uint8Array(d)) + '&redirect_to=' + encodeURIComponent(location.origin + '/'));
      return new Promise(function () {});
    });
  }
  function send(p, s) {
    return call('/rest/v1/rpc/msr_fan_vote', { p_kind: p.kind, p_target: p.target, p_label: p.label }, s.a).then(function (j) { votes = j || {}; toast(L.done + p.label); });
  }
  function problem(e) { if (/voting_closed/.test(e.message)) return toast(L.closed, true); if (e.status === 401 || /google_required/.test(e.message)) { del(KS); votes = {}; return toast(L.login, true); } toast(L.fail, true); }
  function press(p) {
    if (busy) return; busy = true; paint();
    session().then(function (s) { return s ? send(p, s) : login(p); }).catch(problem).then(function () { busy = false; paint(); });
  }
  function paint() {
    document.querySelectorAll('.msr-fv').forEach(function (b) {
      var p = b._p, m = votes[p.kind], on = !!m && m.target === p.target, s = get(KS), btn = b.querySelector('button');
      b.classList.toggle('on', on); btn.disabled = busy || on; btn.textContent = busy ? L.wait : on ? L.mine : m ? L.change : L.vote;
      b.querySelector('small').textContent = m && !on ? L.yours + m.label : s ? L.voted : L.note;
      b.querySelector('.out').hidden = !s;
    });
  }
  window.msrFanVoteBar = function (kind, target, label) {
    if (Date.now() >= END) return null;
    var b = document.createElement('section'); b.className = 'msr-fv'; b._p = { kind: kind, target: String(target).slice(0, 80), label: String(label).replace(/[<>\u0000-\u001f]/g, '').slice(0, 80) };
    b.setAttribute('aria-label', 'MSR Awards 2026 ' + L[kind]);
    b.innerHTML = '<div><em>MSR AWARDS 2026</em><strong></strong><small></small></div><div class="act"><button type="button"></button><a class="out" role="button" tabindex="0" hidden></a></div>';
    b.querySelector('strong').textContent = L[kind]; var o = b.querySelector('.out'); o.textContent = L.out;
    b.querySelector('button').addEventListener('click', function () { press(b._p); });
    o.addEventListener('click', function () { del(KS); votes = {}; paint(); });
    o.addEventListener('keydown', function (e) { if (e.key === 'Enter') o.click(); });
    requestAnimationFrame(paint); return b;
  };
  /* Back from Google (the head snippet moved ?code out of the address), or a returning voter: load own votes only. */
  function start() {
    var back = window.__msrFvBack, p = get(KP), v = get(KV); window.__msrFvBack = null;
    if (Date.now() >= END) return;
    if (back) {
      del(KP); del(KV);
      if (!back.code || !v) { toast(L.login, true); return; }
      busy = true; paint();
      call('/auth/v1/token?grant_type=pkce', { auth_code: back.code, code_verifier: v }).then(save, function (e) { toast(L.login, true); return null; })
        .then(function (s) { if (s && p && p.kind && Date.now() - p.at < 9e5) return send(p, s); if (s) return mine(s); }).catch(problem).then(function () { busy = false; paint(); });
    } else if (get(KS)) session().then(function (s) { if (s) return mine(s); }).catch(function () {}).then(paint);
  }
  function mine(s) { return call('/rest/v1/rpc/msr_my_fan_votes', {}, s.a).then(function (j) { votes = j || {}; }); }
  start();
})();
