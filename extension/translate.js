const EVERYDAY = new Set(RULES.everyday);
const rowsOf = (text) => String(text || '').split(/\r\n|[\n\r\v\f\x1c-\x1e\x85\u2028\u2029]/);
const list = (all, empty, by) => (all?.length ? all : [empty]).join(by);
const videoOf = (msg) => `Video: ${msg.title ?? ''}\nChannel: ${msg.channel || '(unknown)'}\nDescription:\n${msg.description || '(none)'}\n\n`;
function rulesFor(rules, msg) {
  const about = rowsOf(msg.about).map((x) => x.trim()).filter(Boolean).join('; ');
  return rules.replaceAll('{viewer}', () => [...about].slice(0, 1500).join('') || RULES.viewer);
}

async function translateLines(msg, answer) {
  const lines = msg.lines.slice(0, 60).map((x) => String(x).replace(/\s+/g, ' '));
  const rest = msg.outline ? '' : rowsOf(msg.script).join(' / ');
  const ask = videoOf(msg)
    + `Notes on the whole video: ${msg.outline || '(none)'}\n`
    + (rest && `The rest of the captions (context only, do not output): ${rest}\n`)
    + `Already explained: ${list(msg.explained, '(none)', ', ')}\n`
    + `Already named in Korean: ${list(msg.named, '(none)', ', ')}\n`
    + `Just before (context only, do not output):\n${list(msg.before, '(none)', '\n')}\n\n`
    + `Translate:\n${lines.map((t, i) => `${i + 1}|${t}`).join('\n')}`;
  const [text, use] = await answer(msg.model, rulesFor(RULES.system, msg), ask);
  if (text === null) return use;
  return { ...readLines(text, lines.length), use };
}
function readLines(text, count) {
  const ko = Array(count).fill(null);
  const notes = ko.map(() => []);
  const asked = (n) => n >= 1 && n <= count;
  for (const long of rowsOf(text)) {
    const row = long.replace(/\s+/g, ' ').slice(0, 1000);
    const [, n, korean] = /^\s*(\d+)\s*\|\s*(.+)/.exec(row) || [];
    if (asked(n)) ko[n - 1] = korean.trim();
    const [, k, note] = /^\s*(\d+)\s*\*\s*\|(.+)/.exec(row) || [];
    if (!asked(k)) continue;
    const [term, meaning] = splitNote(note);
    if (term && meaning && !EVERYDAY.has(term.toLowerCase())) notes[k - 1].push([term, meaning]);
  }
  const isIn = (line, term) => line?.toLowerCase().includes(term.toLowerCase());
  const fitted = notes.map((list, i) => list.map(([term, meaning]) => [isIn(ko[i], term) ? term : bare(term), meaning]));
  return { ko, notes: fitted };
}
const bare = (term) => term.replace(/\s*(?<!\\)\([^()]*\)/g, '') || term;
const isOpen = (text) => text.split(/[([{]/).length > text.split(/[)\]}]/).length;
function splitNote(note) {
  const bars = [...note.matchAll(/\|/g)].map((m) => m.index);
  const at = bars.find((i) => !isOpen(note.slice(0, i))) ?? bars[0] ?? note.length;
  const term = note.slice(0, at).replace(/\s*(?<!\\)\([^()]*[가-힣][^()]*\)/g, '');
  return [term.trim(), note.slice(at + 1).trim()];
}

async function outlineVideo(msg, answer) {
  const ask = `${videoOf(msg)}Captions:\n${msg.script}`;
  const [text, use] = await answer(msg.model, RULES.outline, ask);
  if (text === null) return use;
  const rows = rowsOf(text).map((row) => row.trim()).filter(Boolean).slice(0, 16);
  while (rows.join(' / ').length > 2000) rows.pop();
  return { outline: rows.join(' / '), use };
}

const talkOf = (talk) => talk.map((x, i) => `${i % 2 ? 'Viewer' : 'You'}: ${x}`).join('\n');
async function explainMore(msg, answer) {
  const asked = !!msg.talk?.length;
  const ask = videoOf(msg)
    + `Term: ${msg.term || '(none)'}\nFootnote they have already read: ${msg.note || '(none)'}\n\n`
    + `What the speaker just said (they paused at the last line):\n${msg.lines.join('\n')}\n\n`
    + `After the pause (the viewer has not heard this yet):\n${list(msg.after, '(none)', '\n')}`
    + (asked ? `\n\nConversation since the pause:\n${talkOf(msg.talk)}` : '');
  const system = rulesFor(asked ? RULES.explain + RULES.question : RULES.explain, msg);
  let { scene } = msg;
  let [text, use] = await answer(msg.model, system, ask, scene);
  if (text === null && scene && !use.stop && use.error !== 'slow') {
    if (!use.passing) scene = '';
    [text, use] = await answer(msg.model, system, ask, scene);
  }
  if (text === null) return { ...use, text: use.text.replace('번역에 실패', '설명에 실패') };
  const more = text
    .replace(/^[ \t]*[-•*][ \t]+/gm, '')
    .replace(/(?<![\w)\]*])\*\*(?=[^\s/])(.+?)(?<=[^\s/])\*\*(?![\w*])/g, '$1')
    .replaceAll('`', '')
    .trim();
  return more ? { more, seen: !!scene, use } : { error: 'empty', text: '설명을 받지 못했습니다.', use };
}
