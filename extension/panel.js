const root = document.getElementById('screen');
const USAGE = 'https://chatgpt.com/settings/usage';
const SITE = 'https://sanghyeokk-lee.github.io/asterize/';
const tell = (type, more) => chrome.runtime.sendMessage({ type, ...more }).catch(() => {});

function press(e, work) {
  e.addEventListener('click', () => work(e));
  return e;
}
const button = (cls, text, work) => press(el('button', cls, text), work);
const big = (text, work, cls = '') => button(`big ${cls}`, text, work);
const link = (cls, text, href) => Object.assign(el('a', cls, text), { href, target: '_blank' });
const bottom = (...kids) => el('footer', '', ...kids);
const pair = (korean, english) => el('span', 'pair', korean, ' ', el('small', '', english));
const title = (text, more) => [el('h1', '', text), ...(more ? [el('p', 'sub', more)] : [])];
function line(tag, image, main, { name, more } = {}) {
  const words = el('span', '', el('b', '', main));
  if (name) words.prepend(el('small', '', name));
  if (more) words.append(el('small', '', more));
  return el(tag, 'line', ...(image ? [icon(image)] : []), words);
}
const opens = (image, text, href, more) => Object.assign(line('a', image, text, more), { href, target: '_blank' });
function usage() {
  const row = opens('', 'ChatGPT 구독 사용 중', USAGE, { more: 'Using ChatGPT plan' });
  row.classList.add('usage', 'chatgpt');
  row.append(el('span', '', el('b', '', '사용량 관리'), el('small', '', 'Manage usage')));
  return row;
}
function named(name, e) {
  e.dataset.name = name;
  return e;
}
function choices(list, picked, work, nameOf = (x) => x) {
  return el('div', 'choices', ...Object.entries(list).map(([x, image]) => {
    const b = press(line('button', image, nameOf(x)), () => work(x));
    b.ariaPressed = x === picked;
    return b;
  }));
}

const FIELDS = ['수학', '통계', '프로그래밍', '컴퓨터 과학', '머신러닝', '경제'];
const ASK = {
  field: {
    name: '분야별 수준', image: 'cap', why: '처음인 분야일수록 각주가 많아집니다.',
    short: ({ know, fresh }) => (know.length + fresh.length ? `${know.length + fresh.length}개 분야 설정됨` : '설정하기'),
  },
  want: {
    name: '전문 용어 표시', image: 'Aa', cards: { 영어로: 'A', 한국어로: '가' },
    short: ({ want }) => want,
  },
  more: {
    name: '요청사항', image: 'chat', why: '번역과 설명에 반영할 내용을 적습니다.',
    short: ({ more }) => (more.trim() ? '입력됨' : '입력하기'),
  },
};
const ORDER = Object.keys(ASK);
const meOf = (all) => ({ know: [], fresh: [], want: '영어로', more: all.about || '', ...all.me });
const textOf = (me) => [
  me.know.length && `잘 아는 것: ${[...me.know].sort().join(', ')}`,
  me.fresh.length && `처음인 것: ${[...me.fresh].sort().join(', ')}`,
  me.want === '한국어로' && '용어는 한국어로 써 주십시오',
  me.more.trim(),
].filter(Boolean).join('\n');

const KEYS = ['A', 'Q', 'E', 'G', 'R', 'X', 'Z'];
const SIZES = {
  line: { name: '자막 크기', min: 0.7, max: 1.6, step: 0.05, usual: 1 },
  note: { name: '설명 크기', min: 0.8, max: 1.6, step: 0.05, usual: 1 },
  shade: { name: '자막 배경 진하기', min: 0.3, max: 1, step: 0.02, usual: 0.72 },
};
const COLORS = { 노란색: '#ffd84a', 초록색: '#92e6a7', 하늘색: '#8fd3ff', 보라색: '#cdb8ff', 분홍색: '#ffa9c6' };
const percent = (x) => `${Math.round(x * 100)}%`;

let all = {};
let account = null;
let page = 'home';
let asking = false;
let me = meOf(all);
let edit = {};
let checking = false;

const models = () => account?.models || [];
const modelName = (id) => models().find((m) => m.id === id)?.name || id;
const saved = () => ({
  view: {
    ...Object.fromEntries(Object.keys(SIZES).map((k) => [k, all.view?.[k] ?? SIZES[k].usual])),
    color: all.view?.color ?? COLORS.노란색,
  },
  gpt: modelOf(all.gpt, models()),
  buddyOff: !!all.buddyOff,
  buddyKey: all.buddyKey ?? KEYS[0],
});
const now = () => ({ ...saved(), ...edit });

function go(next, { back, ask = false } = {}) {
  page = next;
  asking = ask;
  me = meOf(all);
  edit = {};
  draw(back ? 'back' : 'next');
}
function step(next, back) {
  page = next;
  draw(back ? 'back' : 'next');
}
const home = () => go('home', { back: true });
function keep(some) {
  Object.assign(all, some);
  drawn = seen();
  return chrome.storage.local.set(some);
}
const putBack = (text, name) => button('quiet', text, (b) => {
  chrome.storage.local.remove(name);
  b.remove();
});
const saveMe = () => keep({ me, about: textOf(me) });
function save() {
  const b = big('저장', unless(async () => {
    await (page in ASK ? saveMe() : keep(edit));
    home();
  }));
  b.disabled = unchanged();
  return bottom(b);
}
function unchanged() {
  if (page in ASK) return textOf(me) === (all.about || '') && !document.getElementById('own')?.value.trim();
  return JSON.stringify(now()) === JSON.stringify(saved());
}
function light() {
  if (!asking) root.querySelector('footer .big').disabled = unchanged();
}

function where() {
  const { state } = account || { state: 'wait' };
  if (state === 'ready' && !all.welcomed) return 'hello';
  return ['wait', 'consent', 'login', 'waiting', 'plan'].includes(state) ? state : page;
}

const PAGES = {
  wait: () => [el('p', 'sub', '확인하는 중')],
  consent: () => [
    aster(), ...title(account.text, account.more),
    el('section', '', ...account.short.map(([image, what, more]) => line('div', image, what, { more }))),
    el('details', '',
      el('summary', '', '자세히 보기'),
      el('ul', '',
        ...account.items.map((x) => el('li', '', x)))),
    bottom(big('동의하고 시작', () => tell('agree')), link('quiet', '개인정보 처리방침', 'privacy.html')),
  ],
  login: () => [
    aster(), ...title('ChatGPT 로그인', '내 ChatGPT 구독(Plus, Pro)으로 번역하며, Asterize 이용료는 없습니다. 비밀번호는 OpenAI 페이지에서만 입력합니다.'),
    ...(account.failed ? [el('p', 'note', account.failed)] : []),
    ...(account.last ? [el('p', 'note', `최근 로그인한 계정: ${account.last}`)] : []),
    bottom(
      big('Continue with ChatGPT', () => tell('login'), 'chatgpt'),
      ...(account.last ? [button('quiet', '다른 계정으로 로그인', () => tell('login', { fresh: true }))] : [])),
    help(),
  ],
  waiting: () => [
    aster(), ...title('연결 승인 대기 중', '열린 페이지에서 연결을 승인해 주십시오. 승인하면 자동으로 넘어갑니다.'),
    bottom(big('취소', () => tell('cancel'), 'soft')),
    help(),
  ],
  plan: () => [
    aster(), ...title('이용할 수 없는 계정', account.text),
    bottom(big('다른 계정으로 로그인', () => tell('login', { fresh: true }), 'ink')),
    help(),
  ],
  hello: () => [
    aster(), ...title(pair('ChatGPT 구독 사용 중', "You're using your ChatGPT plan"), '번역과 설명에 ChatGPT 구독을 사용합니다. 사용량은 ChatGPT 설정에서 관리할 수 있습니다.'),
    bottom(big(pair('확인', 'Got it'), async () => {
      await keep({ welcomed: true });
      go(ORDER[0], { ask: true });
    })),
  ],
  done: () => [
    ...title('준비 완료', '유튜브 영상 오른쪽 아래의 점 세 개 버튼이나 키보드의 A를 누르면 한국어 자막이 나옵니다.'),
    player(),
    bottom(big('확인', () => go('home'), 'soft')),
  ],

  home: () => [
    ...(account.state === 'ready' ? [] : [trouble()]),
    el('section', 'turn', player(), how()),
    el('section', '', el('h2', '', '나에 대해'), ...ORDER.map((k) => {
      const { image, name, short } = ASK[k];
      return named(name, press(line('button', image, short(meOf(all)), { name }), () => go(k)));
    })),
    el('div', 'tiles',
      tile('가', '자막 스타일', percent(now().view.line), 'size'),
      tile('chip', '번역 모델', modelName(now().gpt), 'model'),
      tile('star', '애스터', now().buddyOff ? '꺼짐' : '켜짐', 'buddy')),
    voice(),
    share(),
    el('nav', '', button('quiet', 'OpenAI 계정 설정', () => go('account'))),
  ],
  size: () => [
    ...title('자막 스타일'),
    scene('보통'),
    el('section', 'sliders', colors(), ...Object.keys(SIZES).map(slider)),
    ...(all.pos ? [putBack('자막 위치 초기화', 'pos')] : []),
    save(),
  ],
  model: () => {
    const list = Object.fromEntries(models().map((m) => [m.id, '']));
    const pick = (id) => {
      edit.gpt = id;
      draw();
    };
    return [
      ...title('번역 모델'),
      ...(models().length
        ? [choices(list, now().gpt, pick, modelName), el('section', '', usage())]
        : [el('p', 'sub', 'ChatGPT에 연결하면 선택할 수 있습니다.')]),
      save(),
    ];
  },
  buddy: () => {
    const flip = press(line('button', '', '영상 위에 표시'), () => {
      edit.buddyOff = !now().buddyOff;
      show();
      light();
    });
    const video = scene('보통');
    const show = () => {
      flip.ariaChecked = !now().buddyOff;
      video.classList.toggle('off', now().buddyOff);
    };
    flip.role = 'switch';
    show();
    const keys = [...KEYS, ''].map((k) => {
      const b = button('', k || '사용 안 함', () => {
        edit.buddyKey = k;
        draw();
      });
      b.ariaPressed = k === now().buddyKey;
      return b;
    });
    return [
      ...title('애스터', '애스터를 누르면 영상을 멈추고 지금 화면을 자세히 설명합니다.'),
      video,
      el('section', '', flip),
      el('section', '',
        el('h2', '', '단축키'),
        el('p', 'sub', '자막이 꺼져 있으면 켜고, 켜져 있으면 설명을 요청합니다.'),
        el('div', 'keys', ...keys)),
      ...(all.buddyAt ? [putBack('애스터 위치 초기화', 'buddyAt')] : []),
      save(),
    ];
  },
  account: () => [
    ...title('OpenAI 계정 설정', account.email),
    el('section', '',
      usage(),
      press(line('button', 'leave', '로그아웃'), () => {
        page = 'home';
        tell('logout');
      })),
    el('section', '',
      opens('help', '이용 방법', 'guide.html'),
      opens('shield', '개인정보 처리방침', 'privacy.html')),
  ],
  mail: () => [
    ...title('의견 보내기', '메일 앱이 열립니다. 직접 보내기 전에는 아무것도 전송되지 않습니다.'),
    el('section', '', line('div', 'mail', MAIL, { name: '받는 사람' })),
    news(),
    bottom(link('big', '메일 쓰기', letter()), button('quiet', '이메일 주소 복사', copyMail)),
  ],
};
for (const k of ORDER) PAGES[k] = () => question(k);

const MAIL = 'asterize.ai@gmail.com';
const INVITE = '불편한 점이나 바라는 점을 알려 주세요. 하나하나 읽고 계속 고쳐 나갈게요.';
const voice = () => el('section', 'voice',
  Object.assign(el('p', '', INVITE), { role: 'status' }), aster(),
  big('의견 보내기', () => go('mail'), 'ink'));
async function copyMail(b) {
  await navigator.clipboard.writeText(MAIL);
  b.textContent = '복사 완료';
}
const LINE = '영어라서 미뤄 뒀던 유튜브 영상, 이제 한국어로 보는 중';
const POSTS = {
  x: { name: 'X에 공유', page: 'https://x.com/intent/tweet' },
  threads: { name: 'Threads에 공유', page: 'https://www.threads.com/intent/post' },
};
function share() {
  const filled = `?text=${encodeURIComponent(LINE)}&url=${encodeURIComponent(SITE)}`;
  const label = (name, e) => Object.assign(e, { ariaLabel: name, title: name });
  return el('section', 'share',
    el('b', '', '친구에게 공유'),
    label('링크 복사', button('', icon('link'), copyLink)),
    ...Object.entries(POSTS).map(([image, { name, page }]) =>
      label(name, link('', icon(image), page + filled))));
}
async function copyLink() {
  await navigator.clipboard.writeText(SITE);
  const bubble = root.querySelector('.voice p');
  bubble.textContent = '링크를 복사했어요. 원하는 곳에 붙여넣어 주세요.';
  await rest(4000);
  bubble.textContent = INVITE;
}
const NEWS = {
  '0.43': '링크 복사, X, Threads로 친구에게 공유',
  '0.42': '보고 있는 곳의 앞뒤 5분을 미리 번역',
  '0.41': '라이브 다시보기(youtube.com/live 주소)에서도 자막 번역',
};
function news() {
  const { name, version } = chrome.runtime.getManifest();
  const stage = name.split(' ')[1];
  return el('section', 'news',
    el('header', '', el('h2', '', '최근 업데이트'), el('small', '', version), ...(stage ? [el('i', '', stage)] : [])),
    el('ul', '', ...Object.entries(NEWS).map(([v, what]) => el('li', '', el('small', '', v), ' ', what))));
}
function letter() {
  const { name, version } = chrome.runtime.getManifest();
  return `mailto:${MAIL}?subject=${encodeURIComponent(`${name} ${version} 의견`)}`;
}
const help = () => el('nav', '', link('quiet', '이용 방법', 'guide.html'), link('quiet', '의견 보내기', letter()));

function tile(image, name, value, to) {
  return named(name, press(el('button', 'tile', icon(image), el('small', '', name), el('b', '', value)), () => go(to)));
}
function trouble() {
  const [first, ...rest] = account.text.split(/(?<=\.) /);
  const head = first.replace(/\.$/, '');
  const limit = account.state === 'limit';
  const again = big(checking ? '확인하는 중' : '다시 확인', check, 'soft');
  again.disabled = checking;
  return el('section', 'trouble',
    limit ? el('h2', 'chatgpt', pair(head, 'Usage limit reached')) : el('h2', '', head),
    el('p', 'sub', rest.join(' ')),
    ...(limit ? [link('big', pair('사용량 관리', 'Manage usage'), USAGE)] : []),
    again);
}

const unless = (work) => () => (addField() ? draw() : work());
function question(k) {
  const q = ASK[k];
  const body = {
    field: () => [sample(gradeOf(me, TOPIC)), fields()],
    want: () => [scene(), choices(q.cards, me.want, pick)],
    more: essay,
  }[k]();
  return [...title(q.name, q.why), ...body, asking ? onward(ORDER.indexOf(k)) : save()];
}
function pick(want) {
  me.want = want;
  draw();
}
function onward(at) {
  if (at === ORDER.length - 1) {
    return bottom(big('완료', async () => {
      await saveMe();
      go('done');
    }));
  }
  const next = big('다음', unless(() => step(ORDER[at + 1])));
  return at ? bottom(next) : bottom(next, button('quiet', '나중에', () => go('done')));
}

const GRADES = { 처음: 'fresh', 보통: '', 익숙함: 'know' };
const MOST = 14;
const fieldsOf = () => [...new Set([...FIELDS, ...me.know, ...me.fresh])];
function gradeOf(who, x) {
  if (who.fresh.includes(x)) return '처음';
  return who.know.includes(x) ? '익숙함' : '보통';
}
function grade(x, to) {
  for (const k of ['know', 'fresh']) me[k] = me[k].filter((y) => y !== x);
  if (to) me[to].push(x);
}
function addField() {
  const text = document.getElementById('own');
  const x = text?.value.trim();
  if (!x) return false;
  text.value = '';
  if (![...me.know, ...me.fresh].includes(x)) grade(x, 'fresh');
  return true;
}
function field(x) {
  const bar = el('div', 'grades', ...Object.keys(GRADES).map((name) => {
    const b = button('', name, () => {
      grade(x, GRADES[name]);
      show();
      light();
      root.querySelector('.scene').replaceWith(sample(name));
    });
    b.ariaLabel = `${x} ${name}`;
    return b;
  }));
  const show = () => {
    bar.dataset.at = gradeOf(me, x);
    for (const b of bar.children) b.ariaPressed = b.textContent === bar.dataset.at;
  };
  show();
  return el('div', 'field', el('b', '', x), bar);
}
function fields() {
  const rows = fieldsOf().map(field);
  const text = Object.assign(el('input', ''), {
    id: 'own',
    placeholder: '다른 분야 직접 입력',
    ariaLabel: '다른 분야 직접 입력',
    maxLength: 30,
    autocomplete: 'off',
    required: true,
  });
  const form = el('form', 'own', text, el('button', '', '추가'));
  text.addEventListener('input', light);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    addField();
    draw();
    document.getElementById('own')?.focus();
  });
  return el('section', '', ...rows, rows.length < MOST ? form : el('p', 'sub small', '나머지는 요청사항에 입력해 주십시오.'));
}
function essay() {
  const text = Object.assign(el('textarea', '', me.more), {
    placeholder: '예: 데이터 분석가 준비 중. 수식은 말로 풀어서 설명해 주십시오.',
    ariaLabel: ASK.more.name,
    maxLength: 700,
  });
  text.addEventListener('input', () => {
    me.more = text.value;
    light();
  });
  return [text, el('p', 'sub small', 'OpenAI로 전송됩니다. 이름, 연락처, 건강 정보처럼 민감한 정보는 입력하지 마십시오.')];
}

function player() {
  const video = Object.assign(el('img', ''), { src: 'player.svg', alt: '플레이어 오른쪽 아래의 점 세 개 버튼' });
  const subtitle = el('p', '', el('span', '', '원하는 정보를 빠르게 찾는 방법입니다.'));
  const cursor = svg('svg', { class: 'cursor', viewBox: '0 0 24 24', 'aria-hidden': 'true' },
    svg('path', { d: 'M2 2v16.5l4.3-4 2.7 6.2 3-1.3-2.7-6.1h5.9z' }));
  subtitle.ariaHidden = 'true';
  return el('div', 'player', video, ...(now().buddyOff ? [] : [aster()]), subtitle, el('i', '', logo()), cursor);
}
function how() {
  const key = now().buddyKey;
  const dots = Object.assign(el('kbd', '', logo()), { role: 'img', ariaLabel: '점 세 개 버튼' });
  return el('div', 'how', el('b', '', '유튜브에서 자막 켜기'), dots, ...(key ? ['또는', el('kbd', '', key)] : []));
}

const EXAMPLES = {
  영어로: {
    line: ['index(색인)', '가 없으면 ', 'database', '는 모든 row를 읽습니다.'],
    처음: [['index', '찾는 값이 어디에 있는지 미리 적어 둔 목록'], ['database', '정보를 저장하고 필요할 때 찾을 수 있게 정리한 모음']],
    보통: [['index', '찾는 값이 어느 행에 있는지 미리 적어 둔 목록']],
    익숙함: [],
  },
  한국어로: {
    line: ['색인', '이 없으면 ', '데이터베이스', '는 모든 행을 읽습니다.'],
    처음: [['색인', '찾는 값이 어디에 있는지 미리 적어 둔 목록'], ['데이터베이스', '정보를 저장하고 필요할 때 찾아 쓸 수 있게 정리한 모음']],
    보통: [['색인', '찾는 값이 어느 행에 있는지 빠르게 확인하는 자료 구조']],
    익숙함: [],
  },
};
const TOPIC = '컴퓨터 과학';
function scene(level = gradeOf(me, TOPIC), ...above) {
  const example = EXAMPLES[me.want];
  const notes = example[level];
  const mark = (i) => el('i', '', `\u2060*${notes.length > 1 ? '¹²'[i] : ''}`);
  const under = (term) => el('u', '', term);
  const subtitle = example.line.flatMap((words, i) => {
    const term = notes[i / 2]?.[0];
    return term ? [under(term), words.slice(term.length), mark(i / 2)] : [words];
  });
  const cards = notes.map(([term, meaning], i) => {
    const number = notes.length > 1 ? [mark(i), ' '] : [];
    return el('div', 'say', el('b', '', ...number, under(term)), meaning);
  });
  const video = el('div', 'scene', ...above, el('div', 'cards', ...cards), aster(), el('p', '', el('span', '', ...subtitle)));
  for (const k in SIZES) video.style.setProperty(`--${k}`, now().view[k]);
  video.classList.toggle('off', now().buddyOff);
  video.ariaHidden = 'true';
  return video;
}
const SAMPLES = { 처음: '처음인 분야의 예', 보통: '보통인 분야의 예', 익숙함: '익숙한 분야의 예' };
const sample = (level) => scene(level, el('small', '', SAMPLES[level]));
function restyle(k, value) {
  edit.view = { ...now().view, [k]: value };
  light();
}
const paint = () => root.style.setProperty('--color', now().view.color);
function colors() {
  const value = el('output', '');
  const dots = Object.entries(COLORS).map(([name, color]) => {
    const b = button('', '', () => {
      restyle('color', color);
      paint();
      show();
    });
    b.ariaLabel = `각주 색 ${name}`;
    b.style.backgroundColor = color;
    return b;
  });
  const show = () => {
    const at = Object.values(COLORS).indexOf(now().view.color);
    value.textContent = Object.keys(COLORS)[at];
    dots.forEach((b, i) => { b.ariaPressed = i === at; });
  };
  show();
  return el('div', 'colors', '각주 색', value, el('div', '', ...dots));
}
function slider(k) {
  const { name, min, max, step } = SIZES[k];
  const value = el('output', '');
  const bar = Object.assign(el('input', ''), { type: 'range', min, max, step, value: now().view[k] });
  const show = () => {
    value.textContent = percent(bar.value);
    bar.style.setProperty('--at', (bar.value - min) / (max - min));
    bar.ariaValueText = percent(bar.value);
  };
  bar.addEventListener('input', () => {
    restyle(k, Number(bar.value));
    root.querySelector('.scene').style.setProperty(`--${k}`, bar.value);
    show();
  });
  show();
  return el('label', 'slider', name, value, bar);
}

let drawn = '';
function seen() {
  const kept = ['me', 'about', 'welcomed', 'buddyOff', 'buddyKey', 'gpt'].map((k) => all[k]);
  return JSON.stringify([account, checking, kept, !!all.buddyAt]);
}
function draw(way = '') {
  drawn = seen();
  const name = where();
  const same = root.dataset.page === name;
  const nameOf = (e) => e.dataset.name || e.ariaLabel || e.textContent;
  const held = document.activeElement.matches('button') && nameOf(document.activeElement);
  const hasHeader = name === page && !['home', 'done'].includes(name);
  root.className = way;
  root.dataset.page = name;
  paint();
  root.replaceChildren(...(hasHeader ? [header()] : []), ...PAGES[name]());
  look();
  if (same) return [...root.querySelectorAll('button')].find((b) => nameOf(b) === held)?.focus();
  const head = root.querySelector('h1, h2');
  if (head) head.tabIndex = -1;
  head?.focus();
  scrollTo(0, 0);
}
function header() {
  const n = ORDER.indexOf(page);
  const arrow = button('arrow', '', () => (asking ? step(ORDER[n - 1], true) : home()));
  arrow.ariaLabel = '뒤로';
  if (!asking) return el('header', '', arrow);
  const progress = Object.assign(el('progress', ''), { max: ORDER.length, value: n + 1, ariaLabel: '진행 정도' });
  return n ? el('header', '', arrow, progress) : el('header', '', progress);
}

let turn = 0;
async function load() {
  const mine = ++turn;
  const [kept, { connection }] = await Promise.all([
    chrome.storage.local.get(null),
    chrome.storage.session.get('connection'),
  ]);
  if (mine !== turn) return;
  all = kept;
  account = connection;
  const editing = root.dataset.page === where() && root.querySelector('input, textarea');
  if (!editing && seen() !== drawn) draw();
}
async function check() {
  checking = true;
  await Promise.all([load(), tell('check')]);
  checking = false;
  load();
}
async function follow() {
  const disconnected = ['login', 'offline'].includes(account?.state) && !account.failed;
  if (disconnected && document.visibilityState === 'visible') await tell('check');
  setTimeout(follow, 3000);
}
let mouse = null;
function look() {
  if (!mouse) return;
  for (const star of root.querySelectorAll('.aster')) {
    const box = star.getBoundingClientRect();
    const x = mouse.clientX - box.left - box.width / 2;
    const y = mouse.clientY - box.top - box.height / 2;
    const far = Math.hypot(x, y) || 1;
    star.style.setProperty('--x', `${(x / far) * 4}px`);
    star.style.setProperty('--y', `${(y / far) * 4}px`);
  }
}
addEventListener('pointermove', (e) => {
  mouse = e;
  look();
});
const ACTS = ['glasses', 'laugh', 'wink', 'cry', 'peek', 'hop'];
const ACT = 2400;
const REST = 1600;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const rest = (ms) => new Promise((done) => setTimeout(done, ms));
async function play(last) {
  await rest(REST);
  const others = ACTS.filter((x) => x !== last);
  const act = others[Math.floor(Math.random() * others.length)];
  const star = root.querySelector('.voice .aster');
  if (star && !still.matches) {
    star.dataset.act = act;
    await rest(ACT);
    delete star.dataset.act;
  }
  play(act);
}
chrome.storage.onChanged.addListener((changes, area) => {
  for (const k in changes) delete edit[k];
  if (area === 'local' || changes.connection) load();
});
check().then(follow);
play();
