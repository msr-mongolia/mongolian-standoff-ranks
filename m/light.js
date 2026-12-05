/* Shared helpers for the light pages under /m/. */
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;}
function src(u){return !u?'':/^https?:|^data:/.test(u)?u:'/'+u;}
function logo(u){var i=el('img','lg');i.loading='lazy';i.alt='';if(src(u))i.src=src(u);return i;}
function getJSON(u){return fetch(u,{cache:'no-cache'}).then(function(r){if(!r.ok)throw r.status;return r.json();});}
function teamMap(site){var m={};(site.teams||[]).forEach(function(t){m[t.code]=t;});(site.rank||[]).forEach(function(t){m[t.code]=Object.assign({},m[t.code]||{},t);});return m;}
