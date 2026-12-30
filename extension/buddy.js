buddy = (() => {
  const STAY = 20;
  const BEFORE = 60;
  const AFTER = 30;
  const LATE = 8;
  const REST = 3;
  const WIDE = 1280;
  const NARROW = 280;
  const SMALL = 420;
  const MARGIN = 4;

  let state = { is: 'asleep' };
  const go = (next) => (state = { ...next, was: state.is });
  const held = () => !!state.about;

  const SEND = '애스터에게 묻기. 영상을 멈추고, 이 영상 화면과 앞뒤 자막을 AI에 보내';
  const MORE = `${SEND} 더 자세히 설명합니다`;
  const SHUT = '애스터의 설명 닫기';
  const THINK = '애스터가 영상 화면과 앞뒤 자막을 보며 생각하고 있습니다. 누르면 취소됩니다';
  const name = (n, notes) => [notes.length > 1 ? `${asterisk(n, notes)} ` : '', word(n[0])];
  const saying = ({ notes }) => ({
    term: name(notes[0], notes),
    text: notes[0][1],
    hint: '자세히',
    rest: notes.slice(1).map((n) => el('div', 'card', el('div', 'term', ...name(n, notes)), n[1])),
  });
  const guide = ({ text, stuck }) => ({ text, stuck, busy: Object.values(BUSY).includes(text) });
  const topic = ({ about, question }) => ({
    term: [about.note ? word(about.note[0]) : '방금 한 말'],
    known: !question && about.note?.[1],
    question,
  });
  const wait = (x) => ({
    ...(x.question && topic(x)),
    text: x.late ? 'Aster is still thinking' : 'Aster is thinking',
    busy: true,
  });
  const story = (x) => ({
    ...topic(x),
    text: x.text,
    from: !x.seen && '화면을 볼 수 없어서 자막만 보고 설명했습니다',
    done: true,
    draft: '',
  });
  const failure = (x) => ({
    ...topic(x),
    question: '',
    text: x.text,
    stuck: x.stuck,
    done: true,
    draft: x.question,
  });
  const LOOK = {
    asleep: { face: 'sleep', label: `${SEND} 방금 한 말을 설명합니다` },
    awake: { face: 'awake', label: MORE },
    speaking: { face: 'talk', label: MORE, bubble: saying },
    guiding: { face: 'talk', label: '애스터가 번역 상태를 알려 주고 있습니다', bubble: guide },
    thinking: { face: 'think', label: THINK, bubble: wait },
    telling: { face: 'think', label: SHUT, bubble: story },
    failed: { face: 'awake', label: SHUT, bubble: failure },
  };

  const KEY = 'A';
  let off = true;
  let hotkey = '';
  let spot = null;
  let grip = null;
  chrome.storage.local.get(['buddyOff', 'buddyAt', 'buddyKey']).then((all) => {
    off = !!all.buddyOff;
    spot = all.buddyAt || null;
    hotkey = all.buddyKey ?? KEY;
  });
  chrome.storage.onChanged.addListener((c, area) => {
    if (area !== 'local') return;
    if (c.buddyAt) spot = c.buddyAt.newValue || null;
    if (c.buddyKey) {
      hotkey = c.buddyKey.newValue ?? KEY;
      shown = null;
    }
    if (c.buddyOff) off = !!c.buddyOff.newValue;
    if (c.buddyOff && off) leave();
  });

  let told = null;
  let job = null;
  function renew() {
    if (job === s.job) return;
    job = s.job;
    told = new Map();
    go({ is: 'asleep' });
  }
  function tell(about) {
    const kept = told;
    if (!kept.has(about.key)) {
      kept.set(about.key, request(about, []).then((r) => {
        if (!r.more) kept.delete(about.key);
        return r;
      }));
    }
    return kept.get(about.key);
  }
  async function request({ note, lines, after, scene }, talk) {
    const ask = {
      type: 'explain', video: s.id, title: videoTitle(), info: s.info,
      term: note?.[0], note: note?.[1], lines, after, talk, scene,
    };
    try {
      return await chrome.runtime.sendMessage(ask) || {};
    } catch {
      return { text: '연결이 끊겼습니다. 페이지를 새로고침해 주십시오.' };
    }
  }

  function frame(v) {
    if (!v.videoWidth) return '';
    const k = Math.min(1, WIDE / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement('canvas');
    const pen = c.getContext('2d');
    c.width = Math.round(v.videoWidth * k);
    c.height = Math.round(v.videoHeight * k);
    try {
      pen.drawImage(v, 0, 0, c.width, c.height);
      // Copy-protected videos draw as a black frame.
      const pixels = pen.getImageData(0, 0, c.width, c.height).data;
      if (!pixels.some((x, i) => x > 24 && i % 4 < 3)) return '';
      return c.toDataURL('image/jpeg', 0.8).split(',')[1];
    } catch {
      return '';
    }
  }

  const showing = () => !!video() && !player().classList.contains('ad-showing');
  const ready = () => showing() && s.units.length > 0;
  const recent = (t) => t >= state.since && t - state.since <= STAY;
  const same = (a, b) => a.some((n) => b.includes(n));

  function hear(notes, notice) {
    if (off) return false;
    renew();
    if (!showing()) {
      hide();
      return false;
    }
    listen(notes, notice, video());
    queueMicrotask(lay);
    return !(held() && notes.length > 1);
  }
  function listen(notes, notice, v) {
    if (held() && v.paused) return;
    if (held()) shut(false);
    const { notes: last, since } = state;
    if (notice) {
      if (state.text !== notice) go({ is: 'guiding', text: notice, stuck: s.stuck, notes: last, since });
      return;
    }
    const t = v.currentTime;
    const known = !!last && same(last, notes);
    const again = known && (state.is === 'awake' || state.again);
    if (notes.length && (!again || notes.some((n) => termKey(n) === pointed))) {
      if (state.is !== 'speaking' || !known || last.length !== notes.length) go({ is: 'speaking', notes, again });
      state.since = t;
    } else if (state.is === 'speaking' || state.is === 'guiding') go({ is: 'awake', notes: last, since });
    if (state.is === 'awake' && !recent(t)) go({ is: 'asleep' });
  }

  function aboutNow(t, picked) {
    const i = Math.max(0, at(s.units, t));
    const notes = state.about?.notes || (recent(t) ? state.notes : []);
    const note = picked || notes.find((n) => termKey(n) === pointed) || notes[0];
    const said = (from, to) => s.units.slice(from, to + 1).map((u) => u.t);
    return {
      key: `${i}/${note ? termKey(note) : ''}`,
      note,
      notes,
      lines: said(Math.min(i, at(s.units, t - BEFORE) + 1), i),
      after: said(i + 1, at(s.units, t + AFTER)),
    };
  }
  async function press(picked) {
    renew();
    if (!ready()) return;
    if (held() && (!picked || picked === state.about.note)) return shut(true);
    const v = video();
    const about = aboutNow(v.currentTime, picked);
    const resume = state.resume ?? !v.paused;
    v.pause();
    about.scene = frame(v);
    think({ about, resume, talk: [] });
  }
  function askMore() {
    const { about, resume, talk } = state;
    const question = ui.ask.value.trim();
    if (question) think({ about, resume, talk, question });
  }
  async function think(asked) {
    const { about, talk, question } = asked;
    const mine = go({ ...asked, is: 'thinking' });
    lay();
    setTimeout(() => {
      if (state !== mine) return;
      mine.late = true;
      shown = null;
      lay();
    }, LATE * 1000);
    const r = await (question ? request(about, [...talk, question]) : tell(about));
    if (state !== mine) return;
    if (r.more) {
      const longer = question ? [...talk, question, r.more] : [r.more];
      go({ ...asked, is: 'telling', talk: longer, text: r.more, seen: r.seen });
    } else {
      go({ ...asked, is: 'failed', text: r.text || '설명을 받지 못했습니다.', stuck: r.stop });
    }
    lay();
  }
  function explain(note) {
    if (off || !ready()) return false;
    press(note);
    return true;
  }
  function shut(play) {
    const { about: { notes }, resume } = state;
    const v = video();
    go(notes.length ? { is: 'awake', notes, since: v.currentTime } : { is: 'asleep' });
    if (play && resume) v.play().catch(() => {});
    lay();
  }
  function solved() {
    if (held() && state.stuck) shut(true);
  }

  const dots = () => el('span', 'dots', ...[1, 2, 3].map(() => el('i', '', '.')));
  function newField() {
    const ask = el('input', 'ask');
    ask.type = 'text';
    ask.maxLength = 300;
    ask.autocomplete = 'off';
    ask.placeholder = '더 궁금한 점 물어보기';
    ask.setAttribute('aria-label', ask.placeholder);
    const arrow = svg('path', { d: 'M12 19V5M5.5 11.5L12 5l6.5 6.5' });
    const send = el('button', 'send', svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, arrow));
    send.setAttribute('aria-label', '질문 전송');
    return { ask, send, field: el('div', 'field', ask, send) };
  }
  let ui = null;
  function build() {
    ui = {
      button: el('button', 'star', aster()),
      quit: el('button', 'quit', '×'),
      term: el('div', 'term'),
      hint: el('span', 'hint'),
      known: el('div', 'known'),
      question: el('div', 'question'),
      text: el('div', 'text'),
      from: el('div', 'from'),
      open: el('button', 'open'),
      done: el('button', 'done'),
      ...newField(),
    };
    for (const b of [ui.button, ui.quit, ui.send, ui.open, ui.done]) b.type = 'button';
    const head = el('div', 'head', ui.term, ui.hint);
    const foot = el('div', 'foot', ui.field, ui.done);
    ui.card = el('div', 'card', head, ui.known, ui.question, ui.text, ui.from, ui.open, foot);
    ui.star = el('div', '', ui.button, ui.quit);
    ui.bubble = el('div', '', ui.card);
    ui.layer = el('div', '', ui.star, ui.bubble);
    ui.layer.id = 'asterize-layer';
    ui.star.id = 'asterize-buddy';
    ui.bubble.id = 'asterize-bubble';
    ui.bubble.setAttribute('role', 'status');
  }
  function hide() {
    if (ui) ui.layer.style.display = 'none';
  }
  function leave() {
    ui?.layer.remove();
    grip = null;
    state = { is: 'asleep' };
  }

  let shown = null;
  function dress() {
    if (shown === state) return;
    shown = state;
    const { face, label, bubble } = LOOK[state.is];
    const b = bubble?.(state);
    Object.assign(ui.star.dataset, { is: state.is, was: state.was || '', face });
    ui.button.title = hotkey ? `${label} (단축키 ${hotkey})` : label;
    ui.quit.title = `애스터 끄기. ${hotkey ? `단축키(${hotkey})나 ` : ''}사이드 패널에서 다시 켤 수 있습니다`;
    ui.quit.setAttribute('aria-label', ui.quit.title);
    ui.bubble.dataset.is = state.is;
    ui.bubble.classList.toggle('busy', !!b?.busy);
    ui.hint.dataset.key = ui.done.dataset.key = hotkey;
    ui.term.replaceChildren(...(b?.term || []));
    for (const k of ['hint', 'known', 'question', 'from']) ui[k].textContent = b?.[k] || '';
    const lines = (b?.text || '').split('\n').filter((x) => x.trim());
    const words = state.is === 'telling' ? withFormulas : (line) => [line];
    ui.text.replaceChildren(...lines.map((x) => el('div', '', ...words(x))));
    if (b?.busy) ui.text.append(dots());
    ui.bubble.replaceChildren(ui.card, ...(b?.rest || []));
    ui.field.style.display = b?.draft === undefined ? 'none' : '';
    ui.ask.value = b?.draft || '';
    ui.open.textContent = b?.stuck ? '여기를 눌러 주십시오' : '';
    ui.done.textContent = b?.done ? (state.resume ? '이어서 보기' : '닫기') : '';
    ui.text.scrollTop = ui.bubble.scrollTop = 0;
  }

  function lay() {
    if (off || !s) return;
    if (!showing()) return hide();
    if (!ui) build();
    const p = player();
    const r = p.getBoundingClientRect();
    const size = fit(r.height * 0.08, 34, 64);
    const star = { ...place(r, size), size };
    attach(p, r, star.out);
    dress();
    look(r, star);
    Object.assign(ui.star.style, {
      left: `${star.x - size / 2}px`,
      top: `${star.y - size / 2}px`,
      width: `${size}px`,
      height: `${size}px`,
    });
    ui.star.classList.toggle('held', !!grip?.moved);
    ui.bubble.style.display = LOOK[state.is].bubble ? '' : 'none';
    if (LOOK[state.is].bubble) speak(p, star, r);
  }
  let mouse = { x: 0, y: 0, at: 0 };
  function look(r, star) {
    const looking = state.is !== 'thinking' && Date.now() - mouse.at < REST * 1000;
    ui.star.classList.toggle('looking', looking);
    if (!looking) return;
    const x = mouse.x - r.left - star.x;
    const y = mouse.y - r.top - star.y;
    const distance = Math.hypot(x, y);
    ui.star.style.setProperty('--x', x / (distance + star.size / 2));
    ui.star.style.setProperty('--y', y / (distance + star.size / 2));
    ui.star.style.setProperty('--far', distance / (distance + star.size * 4));
  }
  function attach(p, r, out) {
    const free = out || (grip?.moved && !document.fullscreenElement);
    const home = free ? document.documentElement : p;
    if (ui.layer.parentNode !== home) home.append(ui.layer);
    ui.layer.classList.toggle('out', !!out);
    Object.assign(ui.layer.style, {
      display: '',
      left: free ? `${r.left + scrollX}px` : '0',
      top: free ? `${r.top + scrollY}px` : '0',
    });
  }

  function sight(r) {
    const { clientWidth, clientHeight } = document.documentElement;
    const head = document.getElementById('masthead-container')?.offsetHeight || 0;
    return { left: -r.left, top: head - r.top, right: clientWidth - r.left, bottom: clientHeight - r.top };
  }
  function place(r, size) {
    const edge = size / 2 + 2;
    const usual = { x: 1 - Math.max(edge, Math.min(r.width * 0.025, size / 2 + 12)) / r.width, y: 0.7 };
    const { x, y } = grip?.at || spot || usual;
    const at = { x: x * r.width, y: y * r.height };
    const inside = { x: fit(at.x, edge, r.width - edge), y: fit(at.y, edge, r.height - edge) };
    const beyond = (c) => c.x < 0 || c.x > r.width || c.y < 0 || c.y > r.height;
    if (document.fullscreenElement || !beyond(at)) return inside;
    const page = sight(r);
    if (!grip?.moved) {
      page.top -= scrollY;
      page.bottom = document.documentElement.scrollHeight - scrollY - r.top;
    }
    const kept = { x: fit(at.x, page.left + edge, page.right - edge), y: fit(at.y, page.top + edge, page.bottom - edge) };
    return beyond(kept) ? { ...kept, out: true } : inside;
  }

  const widthOf = (x) => x.right - x.left - MARGIN * 2;
  const heightOf = (x) => x.bottom - x.top - MARGIN * 2;
  function measure(font, width) {
    ui.bubble.style.maxWidth = `${Math.floor(Math.min(Math.max(NARROW, font * 18.5), width))}px`;
    for (const x of ui.text.querySelectorAll('.formula:not(.wide)')) {
      x.classList.toggle('wide', x.offsetWidth > x.parentElement.clientWidth);
    }
    const hidden = (x) => x.scrollHeight - x.clientHeight;
    return ui.bubble.offsetHeight + hidden(ui.bubble) + hidden(ui.text);
  }
  function speak(p, star, r) {
    const long = held();
    const font = noteSize(r.height);
    ui.bubble.style.fontSize = `${font}px`;
    ui.bubble.classList.toggle('tight', r.height < SMALL);
    const most = long ? Math.floor(r.height * 0.85) : Infinity;
    const strip = strips(star, r).find((x) => Math.min(measure(font, widthOf(x)), most) <= heightOf(x));
    const inside = { left: 0, top: 0, right: r.width, bottom: r.height };
    const room = strip || (star.out ? around(star, r) : inside);
    const full = measure(font, strip ? widthOf(strip) : r.width * (long ? 0.44 : 0.34));
    const threeLines = full - Math.max(0, ui.text.scrollHeight - font * 4.5);
    const put = (avoid) => beside(star, ui.bubble.offsetWidth, strip ? full : Math.min(full, most), room, avoid);
    const ways = long ? [others(p, r), others(p, r, '.line span'), []] : [others(p, r)];
    const places = ways.map(put);
    const b = places.find((x) => x.height >= threeLines) || places.at(-1);
    Object.assign(ui.bubble.style, {
      left: `${b.left}px`,
      top: `${b.top}px`,
      maxHeight: b.height < full ? `${b.height}px` : '',
    });
    const cards = [...ui.bubble.children];
    const rolls = cards.length > 1 && b.height < full;
    ui.bubble.classList.toggle('rolls', rolls);
    const tail = star.y - b.top;
    const level = cards.some((x) => tail > x.offsetTop + 10 && tail < x.offsetTop + x.offsetHeight - 10);
    ui.bubble.style.setProperty('--tail', `${tail}px`);
    ui.bubble.dataset.side = level && !rolls ? b.side : '';
  }
  function around(star, r) {
    const seen = sight(r);
    const reach = star.size / 2 + MARGIN;
    return { ...seen, top: Math.min(seen.top, star.y - reach), bottom: Math.max(seen.bottom, star.y + reach) };
  }
  function strips(star, r) {
    const all = around(star, r);
    return [
      star.x > r.width && { ...all, left: r.width },
      star.x < 0 && { ...all, right: 0 },
      star.y > r.height && { ...all, top: r.height },
      star.y < 0 && { ...all, bottom: 0 },
    ].filter((x) => x && x.right - x.left >= NARROW);
  }
  function others(p, r, words = 'span') {
    const bar = p.classList.contains('ytp-autohide') ? [] : p.querySelectorAll('.ytp-chrome-bottom');
    const list = [...(subs()?.querySelectorAll(words) || []), ...p.querySelectorAll('.caption-window'), ...bar];
    const boxes = list.map((e) => e.getBoundingClientRect()).filter((c) => c.width && c.height);
    return boxes.map((c) => ({
      left: c.left - r.left,
      right: c.right - r.left,
      top: c.top - r.top,
      bottom: c.bottom - r.top,
    }));
  }
  function beside(star, w, h, room, others) {
    const half = star.size / 2;
    const gap = half + 9;
    const side = star.x - room.left > room.right - star.x ? 'left' : 'right';
    const near = side === 'left' ? star.x - gap - w : star.x + gap;
    const left = Math.round(fit(near, room.left + MARGIN, room.right - w - MARGIN));
    const want = star.y > (room.top + room.bottom) / 2 ? star.y + half - h : star.y - half;
    const self = { left: star.x - half, right: star.x + half, top: star.y - half, bottom: star.y + half };
    const avoid = [...others, self].filter((o) => o.left < left + w + MARGIN && o.right > left - MARGIN);
    const free = freeSpans(avoid, room);
    const tops = free.filter(([a, b]) => b - a >= h).map(([a, b]) => fit(want, a, b - h));
    if (tops.length) {
      const top = tops.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a));
      return { side, left, top: Math.round(top), height: h };
    }
    const [a, b] = free.reduce((x, y) => (y[1] - y[0] > x[1] - x[0] ? y : x));
    return { side, left, top: Math.ceil(a), height: Math.floor(b - a) };
  }
  function freeSpans(avoid, room) {
    const free = [];
    let from = room.top + MARGIN;
    for (const o of avoid.sort((a, b) => a.top - b.top)) {
      free.push([from, o.top - MARGIN]);
      from = Math.max(from, o.bottom + MARGIN);
    }
    return [...free, [from, room.bottom - MARGIN]];
  }

  const within = (e) => !!ui && ui.layer.contains(e.target);
  draggable({
    inside: within,
    holder: () => ui.button,
    grab(e) {
      if (e.button || e.ctrlKey || !ui.button.contains(e.target)) return false;
      const r = player().getBoundingClientRect();
      const { x, y } = place(r, ui.star.offsetWidth);
      grip = { x: r.left + x - e.clientX, y: r.top + y - e.clientY, at: { x: x / r.width, y: y / r.height } };
      return true;
    },
    move(dx, dy, e) {
      const r = player().getBoundingClientRect();
      grip.moved = true;
      grip.at = { x: (e.clientX + grip.x - r.left) / r.width, y: (e.clientY + grip.y - r.top) / r.height };
      lay();
    },
    drop(keep, moved) {
      if (!grip) return;
      const r = player().getBoundingClientRect();
      const { x, y } = place(r, ui.star.offsetWidth);
      grip = null;
      if (keep && moved) {
        spot = { x: x / r.width, y: y / r.height };
        chrome.storage.local.set({ buddyAt: spot });
      }
      lay();
    },
    mousedown(e) {
      if (held() && (ui.text.contains(e.target) || ui.ask === e.target)) return;
      e.preventDefault();
      if (ui.star.contains(document.activeElement)) document.activeElement.blur();
    },
    click(e) {
      const isOn = (part) => part.contains(e.target);
      if (isOn(ui.quit)) return quit();
      if (isOn(ui.open)) return openPanel();
      if (isOn(ui.send)) return askMore();
      if (isOn(ui.done)) {
        shut(true);
        if (!e.detail) ui.button.focus();
        return;
      }
      if (e.detail > 1) return;
      if (isOn(ui.button)) return press();
      const card = [...ui.bubble.children].findIndex(isOn);
      if (state.is === 'speaking' && card >= 0) press(state.notes[card]);
    },
  });
  function quit() {
    if (held()) shut(true);
    chrome.storage.local.set({ buddyOff: true });
  }
  window.addEventListener('pointermove', (e) => {
    mouse = { x: e.clientX, y: e.clientY, at: Date.now() };
  }, { capture: true, passive: true });
  window.addEventListener('wheel', (e) => {
    if (within(e)) e.stopImmediatePropagation();
  }, { capture: true, passive: true });
  for (const type of ['keydown', 'keypress', 'keyup']) {
    window.addEventListener(type, (e) => {
      if (!within(e) || !(typing(e) || /^(Enter| )$/.test(e.key))) return;
      e.stopImmediatePropagation();
      if (type === 'keydown' && e.target === ui.ask) write(e);
    }, true);
  }
  function write(e) {
    if (!e.isTrusted || e.isComposing) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      askMore();
    }
    if (e.key === 'Escape') ui.ask.blur();
  }

  function typing(e) {
    const box = e.composedPath()[0];
    return box.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(box.tagName);
  }
  window.addEventListener('keydown', (e) => {
    // With Korean input on, e.key is "ㅁ" for the A key, so this checks e.code.
    if (e.code !== `Key${hotkey}` || !e.isTrusted || e.repeat) return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const usable = s ? ready() : videoId() && showing();
    if (!usable || typing(e)) return;
    e.stopImmediatePropagation();
    if (!s) return turnOn();
    if (off) {
      off = false;
      tick();
      chrome.storage.local.set({ buddyOff: false });
    }
    press();
  }, true);

  return { hear, explain, solved, leave, key: () => hotkey };
})();
