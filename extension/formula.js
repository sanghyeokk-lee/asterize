const FORMULA = /\$\$?([^\s$]|[^\s$][^$]*[^\s$/:_=(-])\$\$?(?!\d)/;

// LaTeX can change these with \gdef, so every call gets a new copy.
const rules = () => ({
  output: 'mathml',
  strict: 'ignore',
  maxSize: 5,
  macros: { '\\,': '\\hspace{.17em}', '\\;': '\\hspace{.28em}' },
});

function formula(tex) {
  const box = document.createElement('span');
  box.className = 'formula';
  try { katex.render(`\\displaystyle ${tex}`, box, rules()); }
  catch { box.textContent = tex; }
  return box;
}

function splitFormulas(text) {
  return text.replace(/\\[([](.+?)\\[)\]]/g, (all, tex) => `$${tex.trim()}$`).split(FORMULA);
}

function withFormulas(line) {
  return splitFormulas(line).map((part, i) => {
    if (i % 2) return formula(part);
    return i && /^\S/.test(part) ? `\u2060${part}` : part;
  });
}

function plain(text) {
  const flat = (tex) => letters(formula(tex))
    .replaceAll('\\', '')
    .replaceAll('\u2061', ' ');
  return splitFormulas(text).map((part, i) => (i % 2 ? flat(part) : part)).join('');
}

function letters(node) {
  const parts = [...node.children].map(letters);
  const [a, b, c] = parts;
  switch (node.tagName) {
    case 'annotation': return '';
    case 'mfrac': return node.getAttribute('linethickness') ? `${a} ${b}` : `(${group(a)}/${group(b)})`;
    case 'msqrt': return `√${group(parts.join(''))}`;
    case 'mroot': return `${small('^', b)}√${group(a)}`;
    case 'mtable': return parts.join('; ');
    case 'mtr': return parts.join(' ');
    case 'msup': return a + small('^', b);
    case 'msub': case 'munder': return a + small('_', b);
    case 'msubsup': case 'munderover': return a + small('_', b) + small('^', c);
    default: return parts.join('') || node.textContent;
  }
}
const group = (text) => (/^(.|[\p{L}\p{N}.]+)$/u.test(text) ? text : `(${text})`);

const SMALL = {
  '^': ['0123456789+−=()niT⊤′', '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱᵀᵀ′'],
  _: ['0123456789+−=()nijkm', '₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₙᵢⱼₖₘ'],
};
function small(mark, text) {
  const [from, to] = SMALL[mark];
  const found = [...text].map((letter) => to[from.indexOf(letter)]);
  return found.includes(undefined) ? mark + group(text) : found.join('');
}
