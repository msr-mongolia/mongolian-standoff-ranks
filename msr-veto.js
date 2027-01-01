/* #veto: pick the teams, day and time, then tap the maps. Makes one clean text for the Discord veto channel,
   in the exact form msr-veto-sync reads (A vs B, TEAM ban Map, TEAM pick Map, Decider: Map). Nothing is stored or sent from here. */
(function () {
  'use strict';
  var mn = false; try { mn = localStorage.getItem('msr-language') === 'mn'; } catch (e) {}
  var MAPS = ['Breeze', 'Dune', 'Hanami', 'Prison', 'Province', 'Rust', 'Sandstone'];
  var STEPS = [['ban', 0], ['ban', 1], ['pick', 0], ['pick', 1], ['ban', 0], ['ban', 1]];
  var CHANNEL = 'https://discord.com/channels/1568348065595785316/1578057812288737431';
  var L = mn ? {
    h: 'Map veto', p: 'Багаа сонгоод map-аа дар. Discord-д тавих текст өөрөө гарна.', teams: 'Багууд', a: 'Эхэлж ban хийх баг', b: 'Нөгөө баг', choose: 'Баг сонгох', swap: 'Байрыг солих', other: 'Бусад баг',
    when: 'Өдөр, цаг (УБ)', today: 'Өнөөдөр', tomorrow: 'Маргааш', maps: 'Map', first: 'Эхлээд хоёр багаа сонго.', same: 'Хоёр өөр баг сонго.', turn: 'ээлж', undo: 'Буцаах', again: 'Шинээр эхлэх',
    ready: 'Бэлэн текст', need: 'Хоёр баг, өдөр, цаг, бүх map сонгогдоход текст энд гарна.', copy: 'Хуулах', copied: 'Хуулсан ✓', open: '#anvex-vote нээх', share: 'Илгээх', hint: 'Хуулаад veto сувагт paste хийнэ. Сайтад хэдэн минутын дараа өөрөө орно.'
  } : {
    h: 'Map veto', p: 'Choose the teams, then tap the maps. The text for Discord is made for you.', teams: 'Teams', a: 'Team that bans first', b: 'Other team', choose: 'Choose a team', swap: 'Swap teams', other: 'Other teams',
    when: 'Day and time (Ulaanbaatar)', today: 'Today', tomorrow: 'Tomorrow', maps: 'Maps', first: 'Choose both teams first.', same: 'Choose two different teams.', turn: 'turn', undo: 'Undo', again: 'Start over',
    ready: 'Ready text', need: 'The text appears here once both teams, the day, the time and every map are chosen.', copy: 'Copy', copied: 'Copied ✓', open: 'Open #anvex-vote', share: 'Share', hint: 'Copy it and paste it in the veto channel. The site picks it up by itself after a few minutes.'
  };
  var S = { a: '', b: '', day: 0, time: '', taken: [] };
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; if (tag === 'button') n.type = 'button'; return n; }
  function day(i) { return new Date(Date.now() + 288e5 + i * 864e5); } // Ulaanbaatar calendar day, read with the UTC getters
  function stamp(i) { var d = day(i), p = function (n) { return String(n).padStart(2, '0'); }; return p(d.getUTCMonth() + 1) + '/' + p(d.getUTCDate()); }
  function clean(n) { return String(n || '').replace(/[*_`~|<>@#]/g, '').replace(/\s+/g, ' ').trim(); }
  window.msrVetoText = function (s) {
    var n = [clean(s.a), clean(s.b)], left = MAPS.filter(function (m) { return s.taken.indexOf(m) < 0; });
    return [s.date + ' ' + s.time, '**' + n[0] + ' vs ' + n[1] + '**'].concat(STEPS.map(function (x, i) { return n[x[1]] + ' ' + x[0] + ' ' + s.taken[i]; }), 'Decider: ' + left[0]).join('\n');
  };
  /* groups: {anvex:[name], other:[name]}, art: map name -> css background */
  window.msrVetoPage = function (groups, art) {
    var page = el('div', 'msr-vt');
    function select(k, label) {
      var w = el('label'), sel = el('select'); w.append(el('span', '', label), sel);
      var none = el('option', '', L.choose); none.value = ''; sel.appendChild(none);
      [['Anvex', groups.anvex], [L.other, groups.other]].forEach(function (g) { if (!g[1].length) return; var o = el('optgroup'); o.label = g[0]; g[1].forEach(function (t) { var x = el('option', '', t); x.value = t; o.appendChild(x); }); sel.appendChild(o); });
      sel.value = S[k]; sel.addEventListener('change', function () { S[k] = sel.value; draw(); }); return w;
    }
    function chips(list, on, pick, cls) { var r = el('div', 'chips ' + cls); list.forEach(function (x) { var b = el('button', '', x[1]); if (x[2]) b.appendChild(el('small', '', x[2])); b.setAttribute('aria-pressed', x[0] === on ? 'true' : 'false'); b.addEventListener('click', function () { pick(x[0]); draw(); }); r.appendChild(b); }); return r; }
    function section(title) { var s = el('section'); s.appendChild(el('h2', '', title)); page.appendChild(s); return s; }
    function draw() {
      var y = window.scrollY; page.textContent = '';
      var hd = el('header'); hd.append(el('h1', '', L.h), el('p', '', L.p)); page.appendChild(hd);
      var t = section('1. ' + L.teams), row = el('div', 'two'); row.append(select('a', L.a), select('b', L.b)); t.appendChild(row);
      var sw = el('button', 'line', '⇄ ' + L.swap); sw.disabled = !S.a && !S.b; sw.addEventListener('click', function () { var x = S.a; S.a = S.b; S.b = x; draw(); }); t.appendChild(sw);
      var w = section('2. ' + L.when), wd = mn ? ['Ня', 'Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      w.appendChild(chips([0, 1, 2, 3, 4, 5, 6].map(function (i) { return [i, i === 0 ? L.today : i === 1 ? L.tomorrow : wd[day(i).getUTCDay()], stamp(i)]; }), S.day, function (v) { S.day = v; }, 'vd'));
      var times = []; for (var q = 36; q <= 46; q++) times.push(Math.floor(q / 2) + ':' + (q % 2 ? '30' : '00'));
      w.appendChild(chips(times.map(function (v) { return [v, v]; }), S.time, function (v) { S.time = v; }, 'vt'));
      var m = section('3. ' + L.maps), ok = S.a && S.b && S.a !== S.b, n = S.taken.length, done = n === STEPS.length;
      var who = [S.a, S.b], left = MAPS.filter(function (x) { return S.taken.indexOf(x) < 0; });
      var turn = el('p', 'turn', !S.a || !S.b ? L.first : !ok ? L.same : done ? 'Decider: ' + left[0] : who[STEPS[n][1]] + ' · ' + STEPS[n][0].toUpperCase()); turn.setAttribute('aria-live', 'polite'); if (ok && !done) turn.classList.add(STEPS[n][0]); m.appendChild(turn);
      var g = el('div', 'maps'); MAPS.forEach(function (name) {
        var i = S.taken.indexOf(name), dec = done && i < 0, b = el('button'), tag = i >= 0 ? STEPS[i][0] : dec ? 'decider' : ''; b.style.backgroundImage = 'linear-gradient(rgba(8,10,12,.18),rgba(8,10,12,.82))' + (art[name] ? ',' + art[name] : '');
        b.append(el('b', '', name)); if (tag) { b.classList.add(tag); b.appendChild(el('span', '', dec ? 'DECIDER' : tag.toUpperCase() + ' · ' + who[STEPS[i][1]])); }
        b.disabled = !ok || i >= 0 || done; b.addEventListener('click', function () { S.taken.push(name); draw(); }); g.appendChild(b);
      }); m.appendChild(g);
      var act = el('div', 'acts'), un = el('button', 'line', '↶ ' + L.undo), ag = el('button', 'line', L.again); un.disabled = ag.disabled = !n;
      un.addEventListener('click', function () { S.taken.pop(); draw(); }); ag.addEventListener('click', function () { S.taken = []; draw(); }); act.append(un, ag); m.appendChild(act);
      var r = section('4. ' + L.ready);
      if (!(ok && done && S.time)) { r.appendChild(el('p', 'muted', L.need)); }
      else {
        var text = window.msrVetoText({ a: S.a, b: S.b, date: stamp(S.day), time: S.time, taken: S.taken }), box = el('textarea'); box.readOnly = true; box.rows = 9; box.value = text; box.setAttribute('aria-label', L.ready); r.appendChild(box);
        var cp = el('button', 'main', L.copy), op = el('a', 'main alt', L.open); op.href = CHANNEL; op.target = '_blank'; op.rel = 'noopener';
        cp.addEventListener('click', function () {
          var yes = function () { cp.textContent = L.copied; setTimeout(function () { cp.textContent = L.copy; }, 2500); }, old = function () { box.focus(); box.select(); try { if (document.execCommand('copy')) yes(); } catch (e) {} };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(yes, old); else old();
        });
        var bt = el('div', 'go'); bt.append(cp, op);
        if (navigator.share) { var sh = el('button', 'line', L.share); sh.addEventListener('click', function () { navigator.share({ text: text }).catch(function () {}); }); bt.appendChild(sh); }
        r.append(bt, el('p', 'muted', L.hint));
      }
      if (page.isConnected) window.scrollTo(0, y);
    }
    draw(); return page;
  };
})();
