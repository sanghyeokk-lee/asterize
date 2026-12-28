importScripts('model.js', 'ask.js');
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

async function setConnection(connection) {
  const { connection: old } = await chrome.storage.session.get('connection');
  if (['limit', 'offline'].includes(connection.state)) connection.models = old?.models;
  await chrome.storage.session.set({ connection });
  if (connection.state !== 'ready' || old?.state === 'ready') return;
  const tabs = await chrome.tabs.query({ url: 'https://www.youtube.com/*' });
  for (const tab of tabs) chrome.tabs.sendMessage(tab.id, { type: 'ready' }).catch(() => {});
}
let approving = false;
async function account(type, fresh) {
  if (approving) return;
  if (type === 'login') {
    approving = true;
    await setConnection({ state: 'waiting' });
  }
  const r = await ask({ type, fresh }).catch(bug);
  if (type === 'login') approving = false;
  if (!approving) await setConnection(r.state ? r : { state: r.error, text: r.text });
}
chrome.storage.session.get('connection').then(({ connection }) => {
  if (connection?.state === 'waiting') account('check');
});

const cut = (text, most) => String(text ?? '').slice(0, most).toWellFormed();
const line = (text, most) => cut(String(text ?? '').replace(/\s+/g, ' '), most);
const rows = (list, count, most) => (list || []).slice(0, count).map((x) => line(x, most));
const base64 = (x) => (typeof x === 'string' && x.length < 2e6 && !/[^A-Za-z0-9+/=]/.test(x) ? x : '');
async function fitOf(about) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(about));
  return new Uint8Array(hash).slice(0, 6).join('-');
}

async function request(m) {
  const [{ about = '', gpt }, { connection }] = await Promise.all([
    chrome.storage.local.get(['about', 'gpt']),
    chrome.storage.session.get('connection'),
  ]);
  const { title = m.title, channel, description } = m.info || {};
  const r = await ask({
    type: m.type,
    model: modelOf(gpt, connection?.models),
    about,
    title: line(title, 300),
    channel: line(channel, 200),
    description: line(description, 1200),
    outline: await outlineOf(m.video),
    script: cut(rows(m.script, 3000, 600).join('\n'), 100000),
    before: rows(m.before, 3, 600),
    lines: rows(m.lines, 60, 600),
    after: rows(m.after, 60, 600),
    explained: rows(m.explained, 60, 80),
    named: rows(m.named, 80, 80),
    term: line(m.term, 80),
    note: line(m.note, 200),
    talk: rows(m.talk?.slice(-8), 8, 1500),
    scene: base64(m.scene),
  });
  updateConnection(r);
  if (r.ko) r.ko = r.ko.map((x) => x && cut(x, 400));
  if (r.notes) r.notes = r.notes.map((list) => list.slice(0, 5).map((n) => n.map((x) => cut(x, 200))));
  if (r.more) r.more = cut(r.more, 1500);
  return { ...r, fit: await fitOf(about) };
}
async function updateConnection(r) {
  if (r.error === 'consent') return account('check');
  if (r.stop && !approving) return setConnection({ state: r.error, text: r.text });
  if (!r.ko && !r.more) return;
  const { connection } = await chrome.storage.session.get('connection');
  if (connection?.state !== 'ready') account('check');
}

const isVideo = (id) => /^[\w-]{1,20}$/.test(id);
async function outlineOf(id) {
  if (!isVideo(id)) return '';
  const name = `${id}/outline`;
  return (await chrome.storage.session.get(name))[name] || '';
}
async function makeOutline(m) {
  if (await outlineOf(m.video)) return;
  const { outline } = await request(m);
  if (outline) await chrome.storage.session.set({ [`${m.video}/outline`]: outline });
}
const reading = new Map();
async function outline(m) {
  if (!isVideo(m.video)) return {};
  if (!reading.has(m.video)) reading.set(m.video, makeOutline(m).finally(() => reading.delete(m.video)));
  await reading.get(m.video);
  return {};
}

async function save(id, fit, lines) {
  const kept = chrome.storage.session;
  for (const mine of [false, true]) {
    if (await kept.getBytesInUse(null) < 8e6) break;
    const videos = Object.keys(await kept.get(null)).filter((k) => k.includes('/'));
    await kept.remove(videos.filter((k) => k.startsWith(`${id}/`) === mine));
  }
  await kept.set(Object.fromEntries(Object.entries(lines).map(([k, v]) => [`${id}/${fit}/${k}`, v])));
}
async function load(id) {
  const { about } = await chrome.storage.local.get({ about: '' });
  const name = `${id}/${await fitOf(about)}/`;
  const all = Object.entries(await chrome.storage.session.get(null));
  return Object.fromEntries(all.filter(([k]) => k.startsWith(name)).map(([k, v]) => [k.slice(name.length), v]));
}

function bug(x) {
  console.error('Asterize:', x);
  return { error: 'bug', text: `오류가 발생했습니다(${x.name}).` };
}
function respond(work, reply) {
  work.catch(bug).then(reply);
  return true;
}
chrome.runtime.onMessage.addListener((m, from, reply) => {
  if (m.type === 'translate' || m.type === 'explain') return respond(request(m), reply);
  if (m.type === 'outline') return respond(outline(m), reply);
  if (m.type === 'load') return respond(load(m.id), reply);
  if (m.type === 'save') save(m.id, m.fit, m.save);
  if (m.type === 'panel') chrome.sidePanel.open({ windowId: from.tab.windowId });
  const own = from.url?.startsWith(chrome.runtime.getURL(''));
  if (!own) return;
  if (['check', 'login', 'logout', 'agree'].includes(m.type)) return respond(account(m.type, m.fresh), reply);
  if (m.type === 'cancel' && approving) ask({ type: 'cancel' });
});
