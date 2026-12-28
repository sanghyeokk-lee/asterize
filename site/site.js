const all = (s) => [...document.querySelectorAll(s)];
const stage = document.querySelector('.stage'), star = stage.querySelector('.star');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const rest = (ms) => new Promise((done) => setTimeout(done, ms));

for (const place of all('span.aster')) {
  const aster = star.firstElementChild.cloneNode(true);
  aster.dataset.act = place.dataset.act || '';
  place.replaceWith(aster);
}

function go(is) {
  stage.dataset.is = is;
  for (const part of stage.querySelectorAll('[data-on]')) part.hidden = !part.dataset.on.split(' ').includes(is);
  star.ariaExpanded = String(is !== 'speaking');
  star.firstElementChild.dataset.act = is === 'speaking' ? '' : 'glasses';
}
function press() {
  star.querySelector('.try')?.remove();
  if (stage.dataset.is !== 'speaking') return go('speaking');
  think('thinking', 'telling');
}
async function think(now, next) {
  go(now);
  await rest(1400);
  if (stage.dataset.is === now) go(next);
}
for (const part of stage.querySelectorAll('[data-press]')) part.addEventListener('click', press);
for (const part of stage.querySelectorAll('.ask, .foot .try')) part.addEventListener('click', (e) => {
  e.stopPropagation();
  think('asking', 'answered');
});

const page = document.documentElement;
document.querySelector('.mode').addEventListener('click', () => {
  const device = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const mode = (page.style.colorScheme || device) === 'dark' ? 'light' : 'dark';
  page.style.colorScheme = mode;
  localStorage.setItem('asterize-theme', mode);
});

const bar = document.querySelector('.grades'), guide = document.querySelector('.guide');
guide.addEventListener('click', () => bar.children[1].click());
bar.addEventListener('click', ({ target }) => {
  if (target === bar) return;
  guide.hidden = true;
  const level = bar.dataset.at = target.textContent;
  for (const b of bar.children) b.ariaPressed = String(b === target);
  for (const part of all('[data-for]')) part.hidden = part.dataset.for !== level;
});

const download = document.querySelector('.download');
fetch('https://api.github.com/repos/sanghyeokk-lee/asterize/releases/latest')
  .then((answer) => answer.json())
  .then(({ assets }) => { download.href = assets[0].browser_download_url; })
  .catch(() => {});

const copy = document.querySelector('.copy');
copy.addEventListener('click', async () => {
  // Chrome blocks links from web pages to chrome:// addresses.
  await navigator.clipboard.writeText('chrome://extensions');
  copy.textContent = '복사했습니다';
  await rest(2000);
  copy.textContent = '주소 복사';
});

addEventListener('pointermove', (e) => {
  for (const aster of all('.aster')) {
    const box = aster.getBoundingClientRect();
    const x = e.clientX - box.left - box.width / 2, y = e.clientY - box.top - box.height / 2;
    const far = Math.hypot(x, y) || 1;
    aster.style.setProperty('--x', `${(x / far) * 4}px`);
    aster.style.setProperty('--y', `${(y / far) * 4}px`);
  }
});

const ACTS = ['wink', 'glasses', 'laugh', 'peek', 'hop'];
async function play(aster) {
  await rest(1600 + Math.random() * 2400);
  const free = ACTS.filter((act) => !document.querySelector(`.voice [data-act="${act}"]`));
  if (!still.matches) aster.dataset.act = free[Math.floor(Math.random() * free.length)];
  await rest(2400);
  aster.dataset.act = '';
  play(aster);
}
for (const [i, aster] of all('.aster').entries()) aster.style.setProperty('--late', `${i * -.5}s`);
for (const aster of all('.voice .aster')) play(aster);
