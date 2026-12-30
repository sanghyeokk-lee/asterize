const stage = document.querySelector('.stage'), star = stage.querySelector('.star');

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

const bar = document.querySelector('.grades'), guide = document.querySelector('.guide');
guide.addEventListener('click', () => bar.children[1].click());
bar.addEventListener('click', ({ target }) => {
  if (target === bar) return;
  guide.hidden = true;
  const level = bar.dataset.at = target.textContent;
  for (const b of bar.children) b.ariaPressed = String(b === target);
  for (const part of all('[data-for]')) part.hidden = part.dataset.for !== level;
});
