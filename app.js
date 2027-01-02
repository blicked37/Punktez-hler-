'use strict';
{
const VERSION = '6 (02.01.2027)';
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
  $('btnUndo').disabled = !S.undo.length; $('btnUndo').style.opacity = S.undo.length ? 1 : .4;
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
let cur = null, entry = '', neg = false;
function openScore(id) {
  cur = byId(id); if (!cur) return; entry = ''; neg = false;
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
$('sKeys').innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map(k => `<button class="k" data-k="${k}">${k}</button>`).join('');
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
$('btnUndo').onclick = undo;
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


$('ver').textContent = 'Punktezähler · Version ' + VERSION + ' · alles bleibt nur auf diesem Gerät';
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
