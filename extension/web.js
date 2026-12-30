const all = (s) => [...document.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const rest = (ms) => new Promise((done) => setTimeout(done, ms));

const page = document.documentElement, mode = document.querySelector('.mode');
page.style.colorScheme = localStorage.getItem('asterize-theme') || '';
mode.hidden = location.protocol === 'chrome-extension:';
mode.addEventListener('click', () => {
  const device = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const next = (page.style.colorScheme || device) === 'dark' ? 'light' : 'dark';
  page.style.colorScheme = next;
  localStorage.setItem('asterize-theme', next);
});

for (const place of all('span.aster')) {
  const drawn = aster();
  drawn.dataset.act = place.dataset.act || '';
  place.replaceWith(drawn);
}
addEventListener('pointermove', (e) => {
  for (const star of all('.aster')) {
    const box = star.getBoundingClientRect();
    const x = e.clientX - box.left - box.width / 2, y = e.clientY - box.top - box.height / 2;
    const far = Math.hypot(x, y) || 1;
    star.style.setProperty('--x', `${(x / far) * 4}px`);
    star.style.setProperty('--y', `${(y / far) * 4}px`);
  }
});

const ACTS = ['wink', 'glasses', 'laugh', 'peek', 'hop'];
async function play(star) {
  await rest(1600 + Math.random() * 2400);
  const free = ACTS.filter((act) => !document.querySelector(`.voice [data-act="${act}"]`));
  if (!still.matches) star.dataset.act = free[Math.floor(Math.random() * free.length)];
  await rest(2400);
  star.dataset.act = '';
  play(star);
}
for (const [i, star] of all('.aster').entries()) star.style.setProperty('--late', `${i * -.5}s`);
for (const star of all('.voice .aster')) play(star);
