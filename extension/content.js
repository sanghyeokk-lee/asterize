const AHEAD = 240;
const MANY = 240;
const SOON = 20;
const FIRST = 6;
const BATCH = 20;
const SHORT = 60;
const READING = 30;
const WHOLE = 2;
const NOTE = 8;
const NOTES = 12;
const MOST = 2;
const TRIES = 3;
const MAX_RUNNING = 2;
const MAX_WAIT = 30;
const BUSY = { read: '영어 자막을 읽는 중', translate: '한국어로 번역하는 중' };

const player = () => document.getElementById('movie_player');
const subs = () => document.getElementById('asterize-box');
const video = () => player()?.querySelector('video');
const videoId = () => new URL(location.href).searchParams.get('v');
const videoTitle = () => document.title.replace(/ - YouTube$/, '').replace(/^\(\d+\) /, '');
const fit = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
let s = null;
let view = {};
let pos = null;
let drag = null;
let buddy = null;

const baseSize = (height) => fit(Math.round(height * 0.036), 15, 34);
const lineSize = (height) => baseSize(height) * (view.line || 1);
const noteSize = (height) => Math.max(13, baseSize(height) * 0.74) * (view.note || 1);
const paint = () => document.documentElement.style.setProperty('--asterize-color', view.color ?? '');

const marks = (t) => t.replace(/(^|\n)[^\S\n]*[-–—]\s+/g, '$1>> ').replace(/>>+/g, '>>').replace(/\s+/g, ' ').trim();
function byTurn(line) {
  let read = 0;
  const time = () => line.a + (line.b - line.a) * read / line.t.length;
  const parts = line.t.split(/(?=>>)/).map((t) => {
    const a = time();
    read += t.length;
    return { a, b: time(), t: t.trim() };
  });
  return parts.filter((x) => x.t && x.t !== '>>');
}
function linesOf(json) {
  const events = (JSON.parse(json).events || []).filter((e) => e.segs && !e.aAppend);
  const lines = events.map((e) => ({
    a: e.tStartMs / 1000,
    b: (e.tStartMs + (e.dDurationMs || 0)) / 1000,
    t: marks(e.segs.map((x) => x.utf8).join('')),
  }));
  return lines.filter((l) => l.t).flatMap(byTurn);
}
function isWhole({ a, b, t }) {
  const words = t.split(' ').length;
  if (words >= 28 || b - a >= 12) return true;
  return /[.?!]["')\]]?$/.test(t) || (words >= 16 && /[,;:]$/.test(t));
}
function toSentences(json) {
  const out = [];
  let open = false;
  for (const l of linesOf(json)) {
    const last = out.at(-1);
    if (open && !l.t.startsWith('>>')) out[out.length - 1] = { a: last.a, b: l.b, t: `${last.t} ${l.t}` };
    else out.push(l);
    open = !isWhole(out.at(-1));
  }
  const units = pairs(out);
  units.forEach((u, i) => {
    const n = units[i + 1];
    if (n && n.a - u.b < 1.5) u.b = n.a;
    u.t = u.t.slice(0, 600);
  });
  return units;
}
function pairs(list) {
  const out = [];
  list.forEach((u, i) => {
    const p = out.at(-1);
    const end = Math.min(u.b, list[i + 1]?.a ?? u.b);
    const reply = p && !p.two && u.t.startsWith('>>') && u.a - p.b < 1.5;
    const brief = reply && Math.min(u.a - p.a, end - u.a) < 1.8;
    const both = reply && `${p.t} ${u.t}`;
    const fits = brief && end - p.a <= 7 && both.split(' ').length <= 26;
    if (fits) out[out.length - 1] = { a: p.a, b: u.b, t: both, two: true };
    else out.push(u);
  });
  return out;
}
function sameMarks(ko, en) {
  const t = ko.replace(/^\s*>>\s*/, '');
  return (en.startsWith('>>') ? '>> ' : '') + (/\S.*>>/.test(en) ? t : t.replace(/\s*>>\s*/g, ' '));
}
function turns(text) {
  const parts = text.split(/\s*>>\s*/).filter(Boolean);
  return parts.length > 1 || text.startsWith('>>') ? parts.map((x) => `- ${x}`).join('\n') : text;
}

function brief(description) {
  const lines = String(description ?? '').split('\n').map((l) => l.trim());
  return lines.filter((l) => l && !/https?:\/\/|www\./.test(l)).join(' / ').slice(0, 1200);
}

const termKey = (n) => n[0].toLowerCase();
function notesAt(i) {
  const before = new Set(s.notes.slice(0, i).flat().map(termKey));
  return s.notes[i].filter((n) => {
    const key = termKey(n);
    const first = !before.has(key);
    before.add(key);
    return first;
  });
}
function notesFor(i, t) {
  for (let j = i; j >= 0 && j > i - 12; j--) {
    const all = notesAt(j);
    if (!all.length) continue;
    const { a, b } = s.units[j];
    if (t >= Math.max(b, a + (all.length > 1 ? NOTES : NOTE))) return [];
    const open = video().paused || all.some((n) => termKey(n) === pointed);
    const place = (n) => whereIs(s.ko[j], n[0]);
    return all.slice(0, open ? all.length : MOST).sort((x, y) => place(x) - place(y));
  }
  return [];
}
const asterisk = (n, shown) => (shown.length > 1 ? `*${'¹²³⁴⁵'[shown.indexOf(n)]}` : '*');
const word = (text) => el('dfn', 'asterize-word', text);
function whereIs(text, term) {
  const exact = term.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
  const alone = text.search(new RegExp(`(?<![\\p{L}\\p{N}])${exact}(?![\\p{Script=Latin}\\p{N}])`, 'iu'));
  return alone < 0 ? text.toLowerCase().indexOf(term.toLowerCase()) : alone;
}
function star(text, notes, shown) {
  const found = notes.map((n) => ({ n, at: whereIs(text, n[0]) })).sort((x, y) => x.at - y.at);
  const parts = [];
  let done = 0;
  for (const { n, at } of found) {
    if (at < done) continue;
    const end = at + n[0].length;
    parts.push(text.slice(done, at), word(text.slice(at, end)));
    done = end + (/^\([^()]*\)/.exec(text.slice(end))?.[0].length || 0);
    parts.push(text.slice(end, done));
    if (shown.includes(n)) parts.push(el('i', '', asterisk(n, shown)));
  }
  return [...parts, text.slice(done)];
}

let pointed = '';
let spotted = null;
window.addEventListener('pointermove', ({ target, clientX: x, clientY: y }) => {
  const on = target.closest?.('#asterize-box .line dfn');
  const stays = !on && pointed && x >= spotted.left && x <= spotted.right && y >= spotted.top && y <= spotted.bottom;
  if (stays) return;
  const before = pointed;
  pointed = on ? on.textContent.toLowerCase() : '';
  spotted = on && on.getBoundingClientRect();
  if (pointed !== before) tick();
}, true);

const NAMED = /([A-Za-z][\w .'/+-]*)\(([가-힣][^()]*)\)/g;
const named = (text) => [...(text || '').matchAll(NAMED)].map((m) => m[1].toLowerCase());
function once(i) {
  const isNamed = (term) => s.ko.slice(0, i).some((ko) => named(ko).includes(term.toLowerCase()));
  return s.ko[i].replace(NAMED, (all, term) => (isNamed(term) ? term : all));
}

function newBox() {
  const box = el('div', '', el('div', 'line', el('span', '')), el('div', 'note', el('span', '')));
  box.id = 'asterize-box';
  player().append(box);
  return box;
}
function draw(text, dim, notes = [], notice = '') {
  if (!player()) return;
  if (buddy?.hear(notes, notice)) {
    notes = [];
    notice = '';
  }
  if (notice) text = s.stuck ? `${notice} 여기를 눌러 주십시오.` : notice;
  const box = subs() || newBox();
  if (drag && !text && !notes.length) return layout();
  const note = notes.flatMap((n, k) => [`${k ? '\n' : ''}${asterisk(n, notes)} `, word(n[0]), `: ${n[1]}`]);
  for (const [d, v] of [[box.children[0], text], [box.children[1], note]]) {
    const span = el('span', '', ...[v].flat());
    if (!d.firstChild.isEqualNode(span)) d.firstChild.replaceChildren(...span.childNodes);
    d.style.display = v.length ? '' : 'none';
  }
  box.classList.toggle('dim', !!dim);
  box.style.display = text || notes.length ? '' : 'none';
  layout();
}

function controls(p) {
  if (p.classList.contains('ytp-autohide')) return null;
  const bar = p.querySelector('.ytp-chrome-bottom')?.getBoundingClientRect();
  return bar?.height ? bar : null;
}
function layout() {
  const p = player();
  const box = subs();
  if (!p || !box) return;
  const r = p.getBoundingClientRect();
  box.classList.toggle('held', !!drag);
  box.style.fontSize = `${lineSize(r.height)}px`;
  box.children[1].style.fontSize = `${noteSize(r.height)}px`;
  box.style.setProperty('--shade', view.shade ?? '');
  const at = drag?.at || pos;
  const place = at ? movedPlace(box, r, controls(p), at) : usualPlace(p, r, controls(p));
  for (const k of ['left', 'right', 'top', 'bottom']) box.style[k] = k in place ? `${Math.round(place[k])}px` : '';
}
function movedPlace(box, r, bar, at) {
  const h = box.offsetHeight;
  const widths = [...box.querySelectorAll('span')].map((x) => x.getBoundingClientRect().width);
  const half = Math.max(...widths) / 2;
  const shift = fit(at.x * r.width, half + 4, r.width - half - 4) - r.width / 2;
  const low = bar && !drag ? bar.top - r.top : r.height;
  const top = fit(at.y * r.height - (at.edge === 'bottom' ? h : 0), 4, low - h - 4);
  return { left: shift, right: -shift, ...(at.edge === 'top' ? { top } : { bottom: r.height - top - h }) };
}
function usualPlace(p, r, bar) {
  const captions = [...p.querySelectorAll('.caption-window')].map((c) => c.getBoundingClientRect());
  const low = captions.filter((c) => c.height && c.top > r.top + r.height / 2);
  if (low.length) return { bottom: r.bottom - Math.min(...low.map((c) => c.top)) + 6 };
  return { bottom: bar ? r.bottom - bar.top + 4 : Math.max(8, r.height * 0.025) };
}

function spot(centre, top, h, r) {
  const edge = top + h / 2 < r.height / 2 ? 'top' : 'bottom';
  return { x: centre / r.width, y: (edge === 'top' ? top : top + h) / r.height, edge };
}
function here() {
  const r = player().getBoundingClientRect();
  const b = subs().getBoundingClientRect();
  return spot(b.left + b.width / 2 - r.left, b.top - r.top, b.height, r);
}

function noteOf(target) {
  const term = target.closest('dfn')?.textContent.toLowerCase();
  return s.notes.flat().find((n) => termKey(n) === term);
}

draggable({
  inside: (e) => !e.button && !e.ctrlKey && !!subs()?.contains(e.target),
  holder: subs,
  grab(e) {
    drag = { at: here(), note: noteOf(e.target) };
    layout();
    return true;
  },
  move(dx, dy) {
    const r = player().getBoundingClientRect();
    const h = subs().offsetHeight;
    const { x, y, edge } = drag.at;
    const top = y * r.height - (edge === 'bottom' ? h : 0);
    drag.at = spot(x * r.width + dx, top + dy, h, r);
    layout();
  },
  drop(keep, moved) {
    const { note } = drag;
    const save = keep && moved && subs();
    if (save) pos = here();
    drag = null;
    layout();
    if (save) chrome.storage.local.set({ pos });
    if (!keep || moved) return;
    if (s.stuck) openPanel();
    else if (!note || !buddy?.explain(note)) playOrPause(video());
  },
  mousedown: (e) => e.preventDefault(),
});
function playOrPause(v) {
  if (v.paused) v.play().catch(() => {});
  else v.pause();
}

const NAME = chrome.runtime.getManifest().name;
function button() {
  const bar = document.querySelector('#movie_player .ytp-right-controls');
  if (!bar) return;
  let b = document.getElementById('asterize-btn');
  if (!b) {
    b = el('button', 'ytp-button', logo());
    b.id = 'asterize-btn';
    b.setAttribute('aria-label', `${NAME} 한국어 자막`);
    b.addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      if (s && alive()) stop();
      else turnOn();
    });
    bar.prepend(b);
  }
  b.setAttribute('aria-pressed', String(!!s));
  const name = b.getAttribute('aria-label');
  const key = !s && buddy?.key();
  const title = key ? `${name} (단축키 ${key})` : name;
  if (b.title !== title) b.title = title;
}

const alive = () => !!chrome.runtime?.id;
// The page can write to sessionStorage too, so only an entry with the secret value counts.
const AGAIN = 'asterize-again';
let pass = '';
let resume = '';
chrome.storage.local.get(['pos', 'again', 'view']).then((all) => {
  view = all.view || {};
  paint();
  pos = all.pos || null;
  pass = all.again || '';
  const [id, key] = (sessionStorage.getItem(AGAIN) || '').split(' ');
  sessionStorage.removeItem(AGAIN);
  if (pass && key === pass) resume = id;
  if (pass && !resume) return;
  pass = crypto.randomUUID();
  chrome.storage.local.set({ again: pass });
});
function refresh() {
  const u = new URL(location.href);
  const t = video()?.currentTime;
  if (t) u.searchParams.set('t', `${Math.floor(t)}s`);
  sessionStorage.setItem(AGAIN, `${videoId()} ${pass}`);
  if (u.href === location.href) location.reload();
  else location.replace(u);
}
function goOn() {
  const id = resume;
  resume = '';
  if (id === videoId() && !s) start();
}

const openPanel = () => (alive() ? chrome.runtime.sendMessage({ type: 'panel' }).catch(() => {}) : refresh());

const newJob = (from) => ({ from, running: 0, fails: 0, rejected: false, again: 0 });
const turnOn = () => (alive() ? start() : refresh());
function start() {
  const id = videoId();
  if (!id) return;
  s = { id, units: [], ko: [], notes: [], tries: [], note: BUSY.read, reading: 0, whole: 0, job: newJob(0) };
  document.dispatchEvent(new CustomEvent('asterize-start', { detail: id }));
  button();
}
function stop() {
  s = null;
  buddy?.leave();
  document.dispatchEvent(new CustomEvent('asterize-stop'));
  subs()?.remove();
  button();
}

document.addEventListener('asterize-page', async (e) => {
  const m = JSON.parse(e.detail);
  const me = s;
  if (!me || m.id !== me.id) return;
  if (m.type !== 'captions') {
    me.note = m.text;
    if (m.type === 'problem') me.dead = true;
    return;
  }
  if (me.units.length) return;
  const units = toSentences(m.json);
  const saved = (await chrome.runtime.sendMessage({ type: 'load', id: me.id }).catch(() => null)) || {};
  const old = units.map((u) => saved[Math.round(u.a * 1000)] || []);
  me.ko = old.map((x) => x[0]);
  me.notes = old.map((x) => x[1] || []);
  me.tries = units.map(() => 0);
  me.info = { ...m.info, description: brief(m.info?.description) };
  me.units = units;
  me.note = BUSY.translate;
  readAll(me);
});

async function readAll(me) {
  if (me.units.length <= SHORT) return;
  me.reading = Date.now() + READING * 1000;
  const ask = {
    type: 'outline', video: me.id, title: videoTitle(), info: me.info,
    script: me.units.map((u) => u.t),
  };
  await chrome.runtime.sendMessage(ask).catch(() => {});
  me.reading = 0;
}

function at(units, t) {
  let lo = 0;
  let hi = units.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (units[m].a <= t) lo = m + 1;
    else hi = m;
  }
  return lo - 1;
}
const isLive = (i, t) => i >= 0 && t < s.units[i].b;

chrome.storage.onChanged.addListener((c, area) => {
  if (area !== 'local') return;
  if (c.view) {
    view = c.view.newValue || {};
    paint();
    layout();
  }
  if (c.pos) pos = c.pos.newValue || null;
  if (c.again) pass = c.again.newValue || '';
  if (c.about && s && !s.dead) return start();
  if (!c.gpt || !s) return;
  if (s.dead) return start();
  if (s.units.length) redoFromNext();
});
function redoFromNext() {
  s.job = newJob(at(s.units, video().currentTime) + 1);
  for (let i = s.job.from; i < s.units.length; i++) {
    s.ko[i] = undefined;
    s.notes[i] = [];
    s.tries[i] = 0;
  }
}

chrome.runtime.onMessage.addListener((m) => {
  if (m.type !== 'ready') return;
  buddy?.solved();
  if (s?.dead) start();
});

const wanted = (me, i) => me.ko[i] === undefined && me.tries[i] < TRIES;
async function send(me, from, n) {
  const { job } = me;
  const pick = [];
  for (let i = from; i < me.units.length && pick.length < n && wanted(me, i); i++) pick.push(i);
  if (!pick.length) return;
  for (const i of pick) me.ko[i] = null;
  job.running++;
  const short = me.units.length <= SHORT;
  const whole = short || (Date.now() < me.reading && me.whole++ < WHOLE);
  // The model keeps a misheard name when the same sentence also stands in the context.
  const rest = me.units.filter((u, i) => !pick.includes(i));
  const ask = {
    type: 'translate', video: me.id, title: videoTitle(), info: me.info,
    before: me.units.slice(Math.max(0, from - 3), from).map((u) => u.t),
    explained: [...new Set(me.notes.slice(0, from).flat().map((n) => n[0]))].slice(-60),
    named: [...new Set(me.ko.slice(0, from).flatMap(named))].slice(-80),
    lines: pick.map((i) => me.units[i].t),
    script: whole ? rest.map((u) => u.t) : [],
  };
  const r = await chrome.runtime.sendMessage(ask).catch(() => ({ error: 'extension', text: '연결이 끊겼습니다.' }));
  job.running--;
  const save = {};
  pick.forEach((i, k) => {
    if (job !== me.job && i >= me.job.from) return;
    if (r?.rejected) me.tries[i] = TRIES;
    else if (!r?.error) me.tries[i]++;
    const ko = r?.ko?.[k] && sameMarks(plain(r.ko[k]), me.units[i].t);
    me.ko[i] = ko || undefined;
    me.notes[i] = ko ? r.notes[k].map((n) => n.map(plain)).filter((n) => ko.toLowerCase().includes(termKey(n))) : [];
    if (ko) save[Math.round(me.units[i].a * 1000)] = [ko, me.notes[i]];
  });
  if (!me.dead && job === me.job) report(me, r);
  if (!Object.keys(save).length) return;
  chrome.runtime.sendMessage({ type: 'save', id: me.id, fit: r.fit, save }).catch(() => {});
}

function report(me, r) {
  const { job } = me;
  const twice = job.rejected && !!r?.rejected;
  job.rejected = !!r?.rejected;
  if (job.rejected && !twice) return;
  if (!r?.error) {
    job.fails = 0;
    me.note = BUSY.translate;
    return;
  }
  me.note = twice ? `${r.text} 다른 번역 모델을 선택해 주십시오.` : r.text;
  if (r.stop || twice) {
    me.dead = true;
    me.stuck = true;
    return;
  }
  job.fails++;
  job.again = Date.now() + Math.min(MAX_WAIT, 2 ** job.fails) * 1000;
}
function status() {
  if (!s.job.fails) return s.note;
  const wait = Math.ceil((s.job.again - Date.now()) / 1000);
  return `${s.note} ${wait > 0 ? `${wait}초 뒤에 다시 시도합니다.` : '다시 시도하고 있습니다.'}`;
}

function tick() {
  button();
  if (resume && document.getElementById('asterize-btn')) goOn();
  if (!s) return;
  if (videoId() !== s.id) return stop();
  if (!alive()) {
    s.dead = true;
    s.stuck = false;
    s.note = '새 버전으로 업데이트되었습니다. Asterize 버튼을 누르면 이어서 볼 수 있습니다.';
  }
  const v = video();
  if (!v || player().classList.contains('ad-showing')) return draw('');
  if (!s.units.length || s.dead) return draw('', true, [], s.note);
  show(v.currentTime);
  if (!s.job.fails || (Date.now() >= s.job.again && !document.hidden)) sendAhead(v.currentTime);
}
function show(t) {
  const i = at(s.units, t);
  const notes = notesFor(i, t);
  if (!isLive(i, t)) draw('', false, notes);
  else if (s.ko[i]) draw(star(turns(once(i)), notesAt(i), notes), false, notes);
  else if (s.ko[i] === null || s.tries[i] < TRIES) draw('', true, [], status());
  else draw(turns(s.units[i].t), true, notes);
}
function sendAhead(t) {
  const i = at(s.units, t);
  const next = isLive(i, t) ? i : i + 1;
  const end = t + (Date.now() < s.reading ? SOON : AHEAD);
  const last = Math.min(next + MANY, s.units.length);
  for (let j = next; j < last && s.units[j].a < end; j++) {
    if (s.job.running >= MAX_RUNNING) return;
    if (wanted(s, j)) send(s, j, s.units[j].a < t + SOON ? FIRST : BATCH);
  }
}
setInterval(tick, 200);
