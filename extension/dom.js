function el(tag, cls, ...kids) {
  const e = document.createElement(tag);
  e.className = cls;
  e.append(...kids);
  return e;
}
function svg(tag, set, ...kids) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in set) e.setAttribute(k, set[k]);
  e.append(...kids);
  return e;
}

const logo = () => svg('svg', { viewBox: '16 8 100 100', 'aria-hidden': 'true' },
  svg('circle', { cx: 30, cy: 97, r: 8.5 }),
  svg('circle', { cx: 54, cy: 74, r: 12.5 }),
  svg('circle', { class: 'dot', cx: 86, cy: 42, r: 17 }),
  svg('path', { class: 'star', d: 'M88 12v56M63.8 26l48.4 28M112.2 26L63.8 54' }));

const ARMS = 'M50 15v70M19.7 32.5l60.6 35M80.3 32.5L19.7 67.5';
const ASTER = `<svg xmlns="http://www.w3.org/2000/svg" class="aster" aria-hidden="true" viewBox="0 0 100 100" fill="none" stroke-linecap="round" stroke-linejoin="round"><g class="body">
  <g class="arms">
    <path d="${ARMS}" stroke="#0d0d0d" stroke-width="30"/><circle cx="50" cy="50" r="32" fill="#0d0d0d"/>
    <path d="${ARMS}" stroke="var(--color)" stroke-width="22.5"/><circle class="fill" cx="50" cy="50" r="28.5" fill="var(--color)"/>
  </g>
  <g class="face" stroke="#0d0d0d" stroke-width="4">
    <g fill="#ff9d5c" stroke="none" opacity=".8"><ellipse cx="29.5" cy="57" rx="4.6" ry="3"/><ellipse cx="70.5" cy="57" rx="4.6" ry="3"/></g>
    <g class="glasses"><g fill="#fff" fill-opacity=".6" stroke-width="3.2"><circle cx="37.5" cy="46.5" r="11"/><circle cx="62.5" cy="46.5" r="11"/></g><path d="M48.2 44.5q1.8-1.6 3.6 0M26.6 45l-5-2.5M73.4 45l5-2.5"/></g>
    <g class="calm">
      <g class="look"><g class="eyes" stroke="none"><g fill="#0d0d0d"><ellipse cx="38.5" cy="47" rx="5" ry="6.4"/><ellipse cx="61.5" cy="47" rx="5" ry="6.4"/></g><g fill="#fff"><circle cx="40.3" cy="44.5" r="1.9"/><circle cx="63.3" cy="44.5" r="1.9"/></g></g></g>
      <path class="smile" d="M44.5 58.5q5.5 5 11 0"/>
    </g>
    <g class="sleep"><path d="M32.5 49q5.5 5.5 11 0M56.5 49q5.5 5.5 11 0"/><ellipse cx="50" cy="60.5" rx="3" ry="2.6" fill="#0d0d0d" stroke="none"/></g>
    <g class="talk" stroke="none"><path d="M43 56.5h14q0 10-7 10t-7-10z" fill="#0d0d0d"/><path d="M46.5 64q3.5-3 7 0-1.5 2.5-3.5 2.5t-3.5-2.5z" fill="#ff8a5c"/></g>
    <g class="laugh"><path d="M33 49q5.5-7.5 11 0M56 49q5.5-7.5 11 0"/><g stroke="none"><path d="M41 55.5h18q0 13-9 13t-9-13z" fill="#0d0d0d"/><path d="M45 65q5-4 10 0-2 3.5-5 3.5t-5-3.5z" fill="#ff7a70"/></g></g>
    <g class="wink"><g stroke="none"><ellipse cx="38.5" cy="47" rx="5" ry="6.4" fill="#0d0d0d"/><circle cx="40.3" cy="44.5" r="1.9" fill="#fff"/></g><path d="M56 48.5q5.5-6 11 0"/><path d="M49.5 60v5.5a4 4 0 0 0 8 0V59z" fill="#ff7a70" stroke-width="2.4"/><path d="M42.5 57.5q7.5 5.5 15 0"/></g>
    <g class="cry"><path d="M32.5 41l8-4M67.5 41l-8-4" stroke-width="3.2"/><path d="M33 46.5q5.5 5 11 0M56 46.5q5.5 5 11 0"/><path d="M42.5 67q0-10 7.5-10t7.5 10z" fill="#0d0d0d"/><g class="tears" fill="#7cd0ff" stroke-width="1.8"><path d="M36 51q5 6 5 9.5a5 5 0 0 1-10 0Q31 57 36 51z"/><path d="M64 51q5 6 5 9.5a5 5 0 0 1-10 0Q59 57 64 51z"/></g></g>
    <path class="mustache" d="M50 58c-5-4-14-2.5-19 8 7 2 15 1.5 19-3.5 4 5 12 5.5 19 3.5-5-10.5-14-12-19-8z" fill="#0d0d0d" stroke="none"/>
  </g>
</g></svg>`;
const aster = () => new DOMParser().parseFromString(ASTER, 'image/svg+xml').documentElement;
