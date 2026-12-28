'use strict';
{
const VERSION = '5 (28.12.2026)';
const KEY = 'pz_state';
const COLORS = ['#e05a47', '#2f7fd8', '#2da86a', '#e3a21a', '#8a5cd6', '#d6528f', '#1aa3a8', '#7a8a3a', '#6b6f78', '#c46a2b'];
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => n.toLocaleString('de-DE');

let S = load();
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && Array.isArray(s.players)) return Object.assign({ title: '', low: false, seat: false, undo: [], past: [], next: 1 }, s); } catch {}
  return { title: '', low: false, seat: false, players: [], undo: [], past: [], next: 1 };
}
function save() { try { S.undo = S.undo.slice(-100); S.past = S.past.slice(0, 30); localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
const byId = id => S.players.find(p => p.id === id);
const plain = n => String(n).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
const hausregel = name => plain(name) === 'raul' ? -5 : 0;

/* ---------- Liste ---------- */
function ranked() {
  const arr = S.players.slice().sort((a, b) => S.low ? a.score - b.score : b.score - a.score);
  const rank = new Map(); let last = null, r = 0;
  arr.forEach((p, i) => { if (p.score !== last) { r = i + 1; last = p.score; } rank.set(p.id, r); });
  return { order: S.seat ? S.players.slice() : arr, rank };
}
function render(flashId, flashVal) {
  const list = $('list'), before = new Map([...list.children].map(el => [el.dataset.id, el.getBoundingClientRect().top]));
  const { order, rank } = ranked(), allZero = S.players.every(p => p.score === 0);
  list.innerHTML = order.map(p => {
    const r = rank.get(p.id), n = p.log.length;
    return `<div class="p ${allZero ? '' : 'r' + r}" data-id="${p.id}">
      <div class="rank">${allZero ? '–' : r}</div><span class="dot" style="background:${p.color}"></span>
      <div class="name"><b>${esc(p.name)}</b><small>${n ? n + (n === 1 ? ' Eintrag' : ' Einträge') + ' · zuletzt ' + (p.log[n - 1] > 0 ? '+' : '') + fmt(p.log[n - 1]) : 'antippen für Punkte'}</small></div>
      <div class="score">${fmt(p.score)}</div></div>`;
  }).join('');
  // sanftes Umsortieren
  for (const el of list.children) {
    const old = before.get(el.dataset.id); if (old == null) continue;
    const dy = old - el.getBoundingClientRect().top;
    if (dy) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 350, easing: 'ease-out' });
  }
  if (flashId != null) {
    const el = list.querySelector(`[data-id="${flashId}"]`);
    if (el) { const f = document.createElement('span'); f.className = 'flash' + (flashVal < 0 ? ' neg' : ''); f.textContent = (flashVal > 0 ? '+' : '') + fmt(flashVal); el.append(f); setTimeout(() => f.remove(), 1200); }
  }
  $('empty').hidden = S.players.length > 0;
  $('bar').hidden = !S.players.length;
  $('title').textContent = S.title || 'Punktezähler';
  const lead = S.players.length && !allZero ? ranked().order.slice().sort((a, b) => rank.get(a.id) - rank.get(b.id)).filter(p => rank.get(p.id) === 1) : [];
  $('info').textContent = S.players.length + ' Spieler' + (lead.length ? ' · vorn: ' + lead.map(p => p.name).join(', ') : '') + (S.low ? ' · wenigste gewinnen' : '');
  $('btnSort').textContent = S.seat ? 'Sitzreihenfolge' : 'Rangliste';
  if (typeof tab === 'undefined' || tab === 'punkte') { $('btnUndo').disabled = !S.undo.length; $('btnUndo').style.opacity = S.undo.length ? 1 : .4; }
}
$('list').addEventListener('click', e => { const el = e.target.closest('.p'); if (el) openScore(+el.dataset.id); });
$('btnSort').onclick = () => { S.seat = !S.seat; save(); render(); };

/* ---------- Blätter + Zurück-Geste ---------- */
let open = null, ignorePop = false;
function show(id) { $('toast').hidden = true; if (open) $(open).hidden = true; else history.pushState({ sheet: 1 }, ''); open = id; $(id).hidden = false; }
function hide() { if (!open) return; $(open).hidden = true; open = null; ignorePop = true; history.back(); }
addEventListener('popstate', () => { if (ignorePop) { ignorePop = false; return; } if (open) { $(open).hidden = true; open = null; } });
for (const v of document.querySelectorAll('.veil')) v.addEventListener('click', e => { if (e.target === v) hide(); });

/* ---------- Punkte eingeben ---------- */
let cur = null, entry = '', neg = false, calcLife = null;
function openScore(id) {
  cur = byId(id); if (!cur) return; entry = ''; neg = false; calcLife = null; drawKeys(false); $('sEdit').hidden = false;
  $('sDot').style.background = cur.color; $('sName').textContent = cur.name;
  $('sSub').textContent = 'Aktuell ' + fmt(cur.score) + ' Punkte';
  $('sHist').innerHTML = cur.log.length ? '<div><span>Bisher</span><span></span></div>' + cur.log.slice(-8).reverse().map((d, i) => `<div><span>${cur.log.length - i}.</span><span>${d > 0 ? '+' : ''}${fmt(d)}</span></div>`).join('') : '';
  drawSign(); disp(); show('vScore');
}
const val = () => (neg ? -1 : 1) * (+entry || 0);
function disp() {
  const v = val(), d = $('sDisp');
  d.textContent = (neg ? '−' : '+') + fmt(+entry || 0);
  d.classList.toggle('neg', v < 0);
  $('sSub').textContent = 'Aktuell ' + fmt(cur.score) + (v ? ' → danach ' + fmt(cur.score + v) : '') + ' Punkte';
  $('sOk').disabled = !v;
  $('sOk').textContent = neg ? 'Abziehen' : 'Dazuzählen'; $('sOk').style.background = $('sOk').style.borderColor = neg ? 'var(--minus)' : '';
}
function drawSign() { for (const b of $('sSign').children) b.classList.toggle('on', (b.dataset.s === '-') === neg); }
$('sSign').onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; neg = b.dataset.s === '-'; drawSign(); disp(); };
const drawKeys = ygo => { $('sKeys').innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ygo ? '00' : 'C', '0', '⌫'].map(k => `<button class="k" data-k="${k}">${k}</button>`).join(''); };
drawKeys(false);
$('sKeys').onclick = e => {
  const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k;
  if (k === '⌫') entry = entry.slice(0, -1); else if (k === 'C') entry = ''; else if (entry.length + k.length <= 7) entry = (entry + k).replace(/^0+/, '');
  disp();
};
addEventListener('keydown', e => {
  if (open !== 'vScore') return;
  if (/^\d$/.test(e.key) && entry.length < 7) entry = (entry + e.key).replace(/^0+/, '');
  else if (e.key === 'Backspace') entry = entry.slice(0, -1);
  else if (e.key === '-' || e.key === '+') { neg = e.key === '-'; drawSign(); }
  else if (e.key === 'Enter') return $('sOk').click();
  else return;
  e.preventDefault(); disp();
});
$('sCancel').onclick = hide;
$('sOk').onclick = () => {
  const v = val(); if (!v || !cur) return;
  if (calcLife != null) { const i = calcLife; calcLife = null; hide(); lifeChange(i, v, true); return; }
  const real = v + hausregel(cur.name); // was wirklich gezählt wird
  cur.score += real; cur.log.push(v); S.undo.push({ t: 'add', id: cur.id, v: real, shown: v }); save(); hide(); render(cur.id, v);
  toast(`${cur.name}: ${v > 0 ? '+' : ''}${fmt(v)}`);
};
$('sEdit').onclick = () => openPlayer(cur.id);

/* ---------- Spieler ---------- */
let editId = null, pickColor = COLORS[0];
function drawColors() { $('pColors').innerHTML = COLORS.map(c => `<button style="background:${c}" class="${c === pickColor ? 'on' : ''}" data-c="${c}" aria-label="Farbe"></button>`).join(''); }
$('pColors').onclick = e => { const b = e.target.closest('[data-c]'); if (b) { pickColor = b.dataset.c; drawColors(); } };
function openPlayer(id) {
  editId = id ?? null; const p = id != null ? byId(id) : null;
  pickColor = p ? p.color : COLORS.find(c => !S.players.some(q => q.color === c)) || COLORS[S.players.length % COLORS.length];
  $('pTitle').textContent = p ? 'Spieler bearbeiten' : 'Spieler hinzufügen';
  $('pName').value = p ? p.name : ''; $('pOk').textContent = p ? 'Speichern' : 'Hinzufügen';
  $('pMore').hidden = !p; drawColors(); show('vPlayer'); setTimeout(() => $('pName').focus(), 50);
}
$('btnAdd').onclick = () => openPlayer();
$('pCancel').onclick = hide;
$('pName').addEventListener('keydown', e => { if (e.key === 'Enter') $('pOk').click(); });
$('pOk').onclick = () => {
  const name = $('pName').value.trim(); if (!name) { $('pName').focus(); return; }
  if (editId != null) { const p = byId(editId); p.name = name; p.color = pickColor; save(); hide(); render(); return; }
  const p = { id: S.next++, name, color: pickColor, score: 0, log: [] };
  S.players.push(p); S.undo.push({ t: 'new', id: p.id }); save(); render();
  // gleich den nächsten anlegen können
  $('pName').value = ''; pickColor = COLORS.find(c => !S.players.some(q => q.color === c)) || COLORS[S.players.length % COLORS.length]; drawColors(); $('pName').focus();
  toast(name + ' ist dabei');
};
$('pDel').onclick = () => {
  const i = S.players.findIndex(p => p.id === editId); if (i < 0) return;
  const p = S.players[i]; S.players.splice(i, 1); S.undo.push({ t: 'del', p, i }); save(); hide(); render(); toast(p.name + ' entfernt');
};
$('pSet').onclick = async () => {
  const p = byId(editId);
  const v = await ask('Neuer Punktestand für ' + p.name, p.score, 'Setzen'); if (v == null) return;
  const n = parseInt(String(v).replace(/[^\d-]/g, ''), 10); if (isNaN(n)) return;
  const d = n - p.score; if (!d) return; p.score = n; p.log.push(d); S.undo.push({ t: 'add', id: p.id, v: d }); save(); render(p.id, d);
};

/* ---------- eigene Rückfrage statt prompt/confirm ---------- */
let askDone = null;
function ask(title, value, okText) {
  return new Promise(res => {
    $('aTitle').textContent = title; const inp = $('aInput');
    inp.hidden = value === undefined; inp.value = value ?? ''; inp.inputMode = typeof value === 'number' ? 'numeric' : 'text';
    $('aYes').textContent = okText || 'OK'; askDone = res; show('vAsk');
    if (!inp.hidden) setTimeout(() => { inp.focus(); inp.select(); }, 50);
  });
}
function askEnd(v) { const r = askDone; askDone = null; hide(); r?.(v); }
$('aYes').onclick = () => askEnd($('aInput').hidden ? true : $('aInput').value);
$('aNo').onclick = () => askEnd(null);
$('aInput').addEventListener('keydown', e => { if (e.key === 'Enter') $('aYes').click(); });

/* ---------- Rückgängig ---------- */
function undo() {
  const u = S.undo.pop(); if (!u) return;
  if (u.t === 'add') { const p = byId(u.id); if (p) { p.score -= u.v; const k = p.log.lastIndexOf(u.shown ?? u.v); if (k >= 0) p.log.splice(k, 1); } }
  else if (u.t === 'new') S.players = S.players.filter(p => p.id !== u.id);
  else if (u.t === 'del') S.players.splice(Math.min(u.i, S.players.length), 0, u.p);
  else if (u.t === 'reset' || u.t === 'clear') { S.players = u.players; if (u.t === 'reset' && u.had) S.past.shift(); }
  save(); render(); toast('Rückgängig gemacht', true);
}
$('btnUndo').onclick = () => tab === 'life' ? lifeUndo() : undo();
let tt = null;
function toast(t, noUndo) { $('toastTxt').textContent = t; $('toastUndo').hidden = !!noUndo; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('toast').hidden = true, 3500); }
$('toastUndo').onclick = () => { $('toast').hidden = true; undo(); };

/* ---------- Menü ---------- */
$('btnMenu').onclick = () => { $('mLow').checked = S.low; show('vMenu'); };
$('mClose').onclick = hide;
$('mLow').onchange = () => { S.low = $('mLow').checked; save(); render(); };
const snapshot = () => JSON.parse(JSON.stringify(S.players));
$('mNew').onclick = () => {
  if (!S.players.length) return hide();
  const old = snapshot(), had = S.players.some(p => p.score || p.log.length);
  if (had) S.past.unshift({ title: S.title || 'Spiel', date: Date.now(), low: S.low, res: ranked().order.slice().sort((a, b) => S.low ? a.score - b.score : b.score - a.score).map(p => [p.name, p.score]) });
  S.players.forEach(p => { p.score = 0; p.log = []; });
  S.undo.push({ t: 'reset', players: old, had }); save(); hide(); render(); toast('Neue Runde – alle auf 0');
};
$('mName').onclick = async () => { const t = await ask('Name des Spiels (z. B. Wizard, Rommé)', S.title, 'Speichern'); if (t == null) return; S.title = t.trim().slice(0, 40); save(); render(); };
$('mClear').onclick = async () => {
  if (!S.players.length) return hide();
  if (!await ask('Alle Spieler entfernen?', undefined, 'Entfernen')) return;
  S.undo.push({ t: 'clear', players: snapshot() }); S.players = []; save(); render(); toast('Alle Spieler entfernt');
};
$('mCopy').onclick = async () => {
  const { rank } = ranked(), arr = S.players.slice().sort((a, b) => rank.get(a.id) - rank.get(b.id));
  const txt = (S.title || 'Punktestand') + ' – ' + new Date().toLocaleDateString('de-DE') + '\n' + arr.map(p => rank.get(p.id) + '. ' + p.name + ': ' + fmt(p.score)).join('\n');
  try { if (navigator.share) await navigator.share({ text: txt }); else { await navigator.clipboard.writeText(txt); toast('Ergebnis kopiert', true); } } catch {}
  hide();
};
$('mPast').onclick = () => {
  $('pastList').innerHTML = S.past.length ? S.past.map(g => `<p><b>${esc(g.title)}</b> · ${new Date(g.date).toLocaleDateString('de-DE')}${g.low ? ' · wenigste gewinnen' : ''}</p><table class="past">${g.res.map(([n, s], i) => `<tr><td>${i ? i + 1 + '.' : '🏆'}</td><td>${esc(n)}</td><td>${fmt(s)}</td></tr>`).join('')}</table>`).join('') : '<p class="sub">Noch keine. Mit „Neue Runde“ wird das laufende Spiel hier abgelegt.</p>';
  show('vPast');
};
$('pastClose').onclick = hide;
for (const v of document.querySelectorAll('.veil')) v.addEventListener('click', e => { if (e.target === v && v.id === 'vAsk' && askDone) { const r = askDone; askDone = null; r(null); } }, true);


/* ================= Lebenspunkte (Magic / Yu-Gi-Oh!) ================= */
const GAMES = { mtg: { name: 'Magic', lp: 20 }, cmd: { name: 'Commander', lp: 40 }, ygo: { name: 'Yu-Gi-Oh!', lp: 8000 } };
const LCOL = ['#2f7fd8', '#d1453b', '#2a9d62', '#8a5cd6'];
function lifeInit(game, n) {
  const old = S.life?.p || [];
  S.life = { game, n, flip: S.life?.flip ?? true, undo: [], p: Array.from({ length: n }, (_, i) => ({ name: old[i]?.name || 'Spieler ' + (i + 1), lp: GAMES[game].lp, log: [] })) };
}
if (!S.life) lifeInit('ygo', 2);
const L = () => S.life;
const pend = {}; // kurzfristig gesammelte Änderungen (Magic-Tippen) je Spieler
function lifeChange(i, v, now) {
  const p = L().p[i]; if (!p) return;
  p.lp += v; L().undo.push({ i, v }); L().undo = L().undo.slice(-200);
  const pd = pend[i] || (pend[i] = { v: 0, t: 0 }); pd.v += v; clearTimeout(pd.t);
  const commit = () => { if (pd.v) p.log.push({ v: pd.v, lp: p.lp, t: Date.now() }); p.log = p.log.slice(-100); pd.v = 0; save(); drawLife(); };
  if (now) commit(); else pd.t = setTimeout(commit, 1500);
  save(); drawLife();
}
function lifeTop() { document.documentElement.style.setProperty('--lifeTop', ($('tabs').getBoundingClientRect().bottom) + 'px'); }
function drawLifeTools() {
  const g = L().game;
  $('ltools').innerHTML = Object.entries(GAMES).map(([k, x]) => `<button class="chip ${k === g ? 'on' : ''}" data-g="${k}">${x.name} ${x.lp}</button>`).join('')
    + `<button class="chip" data-a="n">👥 ${L().n}</button><button class="chip" data-a="reset">↻ Neu</button><button class="chip" data-a="dice">🎲 Würfel</button><button class="chip" data-a="coin">🪙 Münze</button><button class="chip" data-a="log">📜 Verlauf</button><button class="chip ${L().flip ? 'on' : ''}" data-a="flip">⇅ Gegenüber</button>`;
}
function drawLife() {
  const { p, n, game, flip } = L(), ygo = game === 'ygo', compact = n > 2, grid = $('lgrid');
  grid.style.gridTemplateColumns = n === 4 ? '1fr 1fr' : '1fr';
  grid.style.gridTemplateRows = n === 4 ? '1fr 1fr' : `repeat(${n}, 1fr)`;
  grid.innerHTML = p.map((x, i) => {
    const turned = flip && (n === 2 ? i === 0 : n === 4 ? i < 2 : false), d = pend[i]?.v || 0;
    const btns = ygo
      ? `<div class="lrow"><button class="lb big" data-l="calc-" data-i="${i}">− Schaden</button><button class="lb" data-l="calc+" data-i="${i}">+ LP</button><button class="lb" data-l="half" data-i="${i}">½</button></div>`
      : `<button class="half hm" data-l="-1" data-i="${i}" aria-label="minus 1">−</button><button class="half hp" data-l="1" data-i="${i}" aria-label="plus 1">+</button><div class="lrow"><button class="lb" data-l="-5" data-i="${i}">−5</button><button class="lb" data-l="5" data-i="${i}">+5</button></div>`;
    return `<div class="lp ${turned ? 'flip' : ''} ${compact ? 'compact' : ''}" style="background:${LCOL[i]}">
      <button class="ln" data-l="name" data-i="${i}">${esc(x.name)}</button>
      <div class="lv ${x.lp <= 0 ? 'dead' : ''}">${fmt(x.lp)}</div>
      <div class="ld">${d ? (d > 0 ? '+' : '−') + fmt(Math.abs(d)) : ''}</div>${btns}</div>`;
  }).join('');
  $('btnUndo').disabled = !L().undo.length; $('btnUndo').style.opacity = L().undo.length ? 1 : .4;
}
$('lgrid').addEventListener('click', async e => {
  const b = e.target.closest('[data-l]'); if (!b) return; const i = +b.dataset.i, a = b.dataset.l, p = L().p[i];
  if (a === 'name') { const t = await ask('Name', p.name, 'Speichern'); if (t != null && t.trim()) { p.name = t.trim().slice(0, 20); save(); drawLife(); } return; }
  if (a === 'half') { const v = -Math.ceil(p.lp / 2); if (v) lifeChange(i, v, true); return; }
  if (a === 'calc-' || a === 'calc+') {
    cur = { name: p.name, color: LCOL[i], score: p.lp, log: [] }; calcLife = i; entry = ''; neg = a === 'calc-';
    drawKeys(L().game === 'ygo'); $('sEdit').hidden = true; $('sHist').innerHTML = '';
    $('sDot').style.background = LCOL[i]; $('sName').textContent = p.name; drawSign(); disp(); show('vScore'); return;
  }
  lifeChange(i, +a, false);
});
$('ltools').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.g) { if (b.dataset.g === L().game) return; if (L().undo.length && !await ask('Neues Spiel mit ' + GAMES[b.dataset.g].name + ' starten?', undefined, 'Starten')) return; lifeInit(b.dataset.g, L().n); }
  const a = b.dataset.a;
  if (a === 'n') lifeInit(L().game, L().n % 4 + 1 < 2 ? 2 : L().n % 4 + 1);
  if (a === 'reset') { if (L().undo.length && !await ask('Alle wieder auf ' + fmt(GAMES[L().game].lp) + ' setzen?', undefined, 'Neu starten')) return; lifeInit(L().game, L().n); toast('Neues Duell', true); }
  if (a === 'flip') L().flip = !L().flip;
  if (a === 'dice') { const d6 = 1 + Math.floor(Math.random() * 6), d20 = 1 + Math.floor(Math.random() * 20); $('lfTitle').textContent = '🎲 Würfel'; $('lfBody').innerHTML = `<div class="big3d">${d6}</div><p class="sub" style="text-align:center">W6${L().game !== 'ygo' ? ' · W20: <b>' + d20 + '</b>' : ''}</p>`; show('vLife'); }
  if (a === 'coin') { const k = Math.random() < .5; $('lfTitle').textContent = '🪙 Münze'; $('lfBody').innerHTML = `<div class="big3d">${k ? 'Kopf' : 'Zahl'}</div>`; show('vLife'); }
  if (a === 'log') {
    $('lfTitle').textContent = '📜 Verlauf';
    $('lfBody').innerHTML = L().p.map(x => `<p><b>${esc(x.name)}</b> · ${fmt(x.lp)}</p><div class="lhist">${x.log.length ? x.log.slice().reverse().map(l => `<div><span>${new Date(l.t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} · ${l.v > 0 ? '+' : '−'}${fmt(Math.abs(l.v))}</span><span>${fmt(l.lp)}</span></div>`).join('') : '<div><span>noch nichts</span><span></span></div>'}</div>`).join('');
    show('vLife');
  }
  save(); drawLifeTools(); drawLife();
});
$('lfClose').onclick = hide;
function lifeUndo() {
  const u = L().undo.pop(); if (!u) return; const p = L().p[u.i]; p.lp -= u.v;
  const pd = pend[u.i]; if (pd && pd.v) { pd.v -= u.v; } else { const l = p.log[p.log.length - 1]; if (l) { l.v -= u.v; l.lp = p.lp; if (!l.v) p.log.pop(); } }
  save(); drawLife();
}

/* ================= Planechase ================= */
const PCG = [ // Gruppen für die Auswahl
  { k: 'hop', name: 'Planechase (2009)', s: ['OHOP', 'PHOP'] },
  { k: 'pc2', name: 'Planechase 2012', s: ['OPC2'] },
  { k: 'pca', name: 'Planechase Anthology', s: ['OPCA'] },
  { k: 'moc', name: 'Aufmarsch der Maschinen (Commander)', s: ['MOC'] },
  { k: 'who', name: 'Doctor Who', s: ['WHO'] },
  { k: 'unk', name: 'Unknown Event (Spieltest-Karten)', s: ['OUNK'] },
];
let PCD = null;
async function pcData() {
  if (PCD) return PCD;
  PCD = window.PC_DATA || await (await fetch('data/planechase.json?v=1')).json();
  return PCD;
}
S.pc ||= { groups: ['hop', 'pc2', 'pca', 'moc', 'who'], ph: true, deck: [], cur: -1, rolls: 0, last: '', hist: [] };
const P = () => S.pc;
const pcPool = () => { const g = new Set(PCG.filter(x => P().groups.includes(x.k)).flatMap(x => x.s)); return PCD.cards.map((c, i) => i).filter(i => (P().ph || !PCD.cards[i].ph) && PCD.cards[i].s.some(s => g.has(s))); };
function pcShuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function pcNewGame() {
  const pool = pcShuffle(pcPool());
  // Ebene zuerst: das Spiel beginnt nie mit einem Phänomen
  const first = pool.findIndex(i => !PCD.cards[i].ph); if (first > 0) [pool[0], pool[first]] = [pool[first], pool[0]];
  P().deck = pool; P().cur = pool.length ? P().deck.shift() : -1; P().rolls = 0; P().last = ''; P().hist = P().cur >= 0 ? [P().cur] : [];
  save(); pcDraw();
}
function pcWalk() {
  if (P().cur < 0) return pcNewGame();
  P().deck.push(P().cur); P().cur = P().deck.shift(); P().last = ''; P().hist.push(P().cur); P().hist = P().hist.slice(-100);
  save(); pcDraw(); window.scrollTo({ top: 0, behavior: 'smooth' });
}
const pcTxt = t => esc(t).replace(/\{CHAOS\}/g, '🌀').replace(/\{PW\}|\{P\}/g, 'Ⓟ').replace(/(Whenever chaos ensues|Immer wenn (du )?(Chaos|chaos)[^,]*)/g, '<mark>$1</mark>');
function pcDraw() {
  const c = PCD.cards[P().cur];
  if (!c) { $('pcImg').innerHTML = '<div class="noimg">Keine Karten ausgewählt</div>'; $('pcBody').innerHTML = '<p class="sub">Tippe auf „🎛 Karten“ und wähle mindestens eine Edition.</p>'; }
  else {
    const id = c.imgDe || c.img;
    $('pcImg').innerHTML = id ? `<img alt="${esc(c.de || c.en)}" src="https://cards.scryfall.io/large/front/${id[0]}/${id[1]}/${id}.jpg">` : '<div class="noimg">kein Bild</div>';
    const im = $('pcImg').querySelector('img');
    if (im) { im.onload = () => { if (im.naturalHeight > im.naturalWidth) im.classList.add('rot'); }; im.onerror = () => { $('pcImg').innerHTML = '<div class="noimg">Bild nicht geladen (offline?)</div>'; }; }
    const de = !!c.xDe;
    $('pcBody').innerHTML = `<h2>${esc(c.de || c.en)}${c.ph ? '<span class="pcph">Phänomen</span>' : ''}</h2><div class="t">${esc(de && c.tDe ? c.tDe : c.tEn)}${c.de ? ' · ' + esc(c.en) : ''}</div><div class="x">${pcTxt(de ? c.xDe : c.xEn)}</div>${de ? `<div class="en">${pcTxt(c.xEn)}</div>` : ''}`;
  }
  const r = P().last; $('dieRes').className = 'dieRes ' + (r === 'chaos' ? 'chaos' : r === 'pw' ? 'pw' : '');
  $('dieRes').textContent = r === 'chaos' ? '🌀 Chaos!' : r === 'pw' ? 'Ⓟ Planeswalk!' : r === 'leer' ? '– nichts –' : '';
  $('pcWalk').classList.toggle('pulse', r === 'pw' || !!c?.ph);
  $('pcWalk').textContent = c?.ph ? '➡ Phänomen erledigt – weiter' : '➡ Planeswalk';
  $('dieCost').textContent = 'Würfe in diesem Zug: ' + P().rolls + ' · nächster Wurf kostet ' + P().rolls + ' Mana';
  $('pcRoll').disabled = !!c?.ph;
  $('pcInfo').textContent = c ? `Noch ${P().deck.length} Karten im Stapel · ${pcPool().length} ausgewählt` : '';
}
$('pcRoll').onclick = () => {
  const n = Math.floor(Math.random() * 6); P().last = n === 0 ? 'pw' : n === 1 ? 'chaos' : 'leer'; P().rolls++;
  save(); pcDraw(); $('dieRes').animate([{ transform: 'scale(.6)', opacity: .2 }, { transform: 'scale(1)', opacity: 1 }], { duration: 250 });
};
$('pcWalk').onclick = pcWalk;
$('pcTurn').onclick = () => { P().rolls = 0; P().last = ''; save(); pcDraw(); };
$('pcNew').onclick = async () => { if (P().hist.length > 1 && !await ask('Neuen Stapel mischen?', undefined, 'Mischen')) return; pcNewGame(); toast('Neu gemischt', true); };
$('pcSets').onclick = () => {
  $('lfTitle').textContent = '🎛 Karten im Stapel';
  const cnt = g => PCD.cards.filter(c => (P().ph || !c.ph) && c.s.some(s => g.s.includes(s))).length;
  $('lfBody').innerHTML = '<div class="setlist">' + PCG.map(g => `<label><input type="checkbox" data-g="${g.k}" ${P().groups.includes(g.k) ? 'checked' : ''}> ${g.name}<small>${cnt(g)}</small></label>`).join('')
    + `<label><input type="checkbox" id="pcPh" ${P().ph ? 'checked' : ''}> Phänomene mischen<small>${PCD.cards.filter(c => c.ph).length}</small></label></div><p class="sub">Änderungen gelten ab dem nächsten „Neues Spiel“.</p>`;
  $('lfBody').onchange = e => {
    const g = e.target.dataset.g;
    if (g) P().groups = e.target.checked ? [...new Set([...P().groups, g])] : P().groups.filter(x => x !== g);
    if (e.target.id === 'pcPh') P().ph = e.target.checked;
    save(); pcDraw();
  };
  show('vLife');
};
$('pcLog').onclick = () => {
  $('lfTitle').textContent = '📜 Besuchte Ebenen';
  $('lfBody').innerHTML = '<div class="lhist">' + (P().hist.slice().reverse().map((i, k) => { const c = PCD.cards[i]; return c ? `<div><span>${P().hist.length - k}. ${esc(c.de || c.en)}</span><span>${c.ph ? 'Phänomen' : ''}</span></div>` : ''; }).join('') || '<div><span>noch nichts</span><span></span></div>') + '</div>';
  show('vLife');
};
async function pcShow() {
  try { await pcData(); } catch { $('pcBody').innerHTML = '<p class="sub">Kartendaten nicht geladen – einmal mit Internet öffnen.</p>'; return; }
  if (P().cur < 0 || !PCD.cards[P().cur]) pcNewGame(); else pcDraw();
}
/* Reiter */
let tab = ['life', 'pc'].includes(localStorage.getItem('pz_tab')) ? localStorage.getItem('pz_tab') : 'punkte';
function setTab(t) {
  tab = t; try { localStorage.setItem('pz_tab', t); } catch {}
  for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.t === t);
  $('mainPunkte').hidden = t !== 'punkte'; $('btnAdd').hidden = t !== 'punkte'; $('life').hidden = t !== 'life'; $('pc').hidden = t !== 'pc'; $('btnMenu').hidden = t !== 'punkte'; $('btnUndo').hidden = t === 'pc';
  if (t === 'life') { lifeTop(); drawLifeTools(); drawLife(); } else if (t === 'pc') pcShow(); else render();
}
$('tabs').onclick = e => { const b = e.target.closest('[data-t]'); if (b) setTab(b.dataset.t); };
addEventListener('resize', () => { if (tab === 'life') lifeTop(); });

$('ver').textContent = 'Punktezähler · Version ' + VERSION + ' · alles bleibt nur auf diesem Gerät';
setTab(tab);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
