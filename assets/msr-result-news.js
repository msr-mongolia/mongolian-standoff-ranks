/* Match-scoped news cards. Only complete verified BO3 results may enter this feed. */
(function (root) {
  'use strict';
  var start = Date.parse('2026-12-07T14:00:00Z');
  var normal = function (x) {
    return String(x || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  };
  var whole = function (x) { return Number.isInteger(x) && x >= 0; };
  var label = function (s, n) { return typeof s === 'string' && s.trim() && s.length <= n; };
  function series(row, ratingFn) {
    if (!row || row.hidden !== false || row.tournament !== 'sps' ||
        !/^\d{17,20}$/.test(row.message_id || '') ||
        !label(row.a, 72) || !label(row.b, 72) || normal(row.a) === normal(row.b) ||
        !whole(row.a_score) || !whole(row.b_score) || Math.max(row.a_score,row.b_score) !== 2 ||
        Math.min(row.a_score,row.b_score) >= 2 || !Number.isInteger(row.swiss_round) || row.swiss_round < 1 || row.swiss_round > 5 ||
        !Array.isArray(row.maps) || row.maps.length !== row.a_score + row.b_score ||
        typeof ratingFn !== 'function') return null;
    var winners = [0,0], names = new Set(), players = new Map();
    for (var map of row.maps) {
      if (!map || !label(map.map, 28) || names.has(normal(map.map)) ||
          !whole(map.aScore) || !whole(map.bScore) || map.aScore === map.bScore ||
          Math.max(map.aScore,map.bScore) < 13 || map.aScore + map.bScore > 100) return null;
      names.add(normal(map.map));
      winners[map.aScore > map.bScore ? 0 : 1]++;
      for (var side of ['a','b']) {
        var source = map[side], seen = new Set();
        if (!Array.isArray(source) || source.length !== 5) return null;
        for (var values of source) {
          if (!Array.isArray(values) || values.length < 4 || !label(values[0], 56) ||
              !values.slice(1,4).every(whole) || values[2] > map.aScore + map.bScore) return null;
          var key = normal(values[0]);
          if (!key || seen.has(key)) return null;
          seen.add(key);
          var playerKey = side + '|' + key;
          var p = players.get(playerKey) || { nick: values[0], side: side, k:0,d:0,a:0,rounds:0,maps:0 };
          p.k += values[1]; p.d += values[2]; p.a += values[3]; p.rounds += map.aScore + map.bScore; p.maps++;
          players.set(playerKey, p);
        }
      }
    }
    if (winners[0] !== row.a_score || winners[1] !== row.b_score) return null;
    var ranked = Array.from(players.values(), function (p) {
      var score = ratingFn(p.k,p.d,p.a,p.rounds);
      return Object.assign(p, { rating: score && Number.isFinite(score.rating) ? Number(score.rating.toFixed(2)) : NaN });
    });
    if (ranked.some(function (p) { return !Number.isFinite(p.rating); })) return null;
    ranked.sort(function (a,b) { return b.rating-a.rating || b.k-a.k || a.d-b.d; });
    var top = ranked[0], alt = ranked[1];
    // Same metric as Results, but do not auto-publish a poster if the leader has
    // only partial map coverage (substitute or unverified spelling) or a dead tie.
    if (!top || top.maps !== row.maps.length || (alt && top.rating === alt.rating && top.k === alt.k && top.d === alt.d)) return null;
    return {row:row,mvp:top};
  }
  function select(rows,ratingFn,from) {
    if (!Array.isArray(rows)) return [];
    var seen = new Set(), result = [];
    for (var row of rows.slice().sort(function(a,b) {
      return Date.parse(b && b.published_at)-Date.parse(a && a.published_at);
    })) {
      var when = Date.parse(row && row.published_at), sourceWhen = Date.parse(row && row.source_timestamp);
      if (!Number.isFinite(when) || !Number.isFinite(sourceWhen) || Math.min(when,sourceWhen) < (from == null ? start : from)) continue;
      var item = series(row,ratingFn);
      if (!item) continue;
      var pair = [normal(row.a),normal(row.b)].sort().join('|');
      var key = row.tournament + '|' + row.swiss_round + '|' + pair;
      if (seen.has(key)) continue;
      seen.add(key);result.push(item);
      if (result.length >= 8) break;
    }
    return result;
  }
  var api = { series:series, select:select };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.MSR_RESULT_NEWS = api;
})(typeof window === 'object' ? window : null);
