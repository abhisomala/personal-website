// Unified English Braille, grade 1 (uncontracted). One cell = a 6-bit mask, bit k = dot k+1:
//   1 4
//   2 5
//   3 6
// The same masks drive the lit relief, the ink printed under the finger and the Unicode transcription.

const dots = (...d) => d.reduce((m, n) => m | (1 << (n - 1)), 0);

// a–j are the base row. k–t add dot 3. u v x y z add dots 3 and 6. w is the exception.
const LETTERS = {
  a: dots(1), b: dots(1, 2), c: dots(1, 4), d: dots(1, 4, 5), e: dots(1, 5),
  f: dots(1, 2, 4), g: dots(1, 2, 4, 5), h: dots(1, 2, 5), i: dots(2, 4), j: dots(2, 4, 5),
  k: dots(1, 3), l: dots(1, 2, 3), m: dots(1, 3, 4), n: dots(1, 3, 4, 5), o: dots(1, 3, 5),
  p: dots(1, 2, 3, 4), q: dots(1, 2, 3, 4, 5), r: dots(1, 2, 3, 5), s: dots(2, 3, 4), t: dots(2, 3, 4, 5),
  u: dots(1, 3, 6), v: dots(1, 2, 3, 6), w: dots(2, 4, 5, 6), x: dots(1, 3, 4, 6), y: dots(1, 3, 4, 5, 6), z: dots(1, 3, 5, 6),
};
const DIGIT_LETTER = 'jabcdefghi'; // 0 = j, 1 = a … 9 = i

export const CAP = dots(6);              // ⠠ capital letter indicator
export const NUM = dots(3, 4, 5, 6);     // ⠼ numeric indicator
const G1 = dots(5, 6);                   // ⠰ grade 1 symbol indicator (letter a–j right after a digit)

// UEB print symbols used on this site. Multi-cell symbols are arrays.
const PUNCT = {
  '.': [dots(2, 5, 6)], ',': [dots(2)], "'": [dots(3)], ':': [dots(2, 5)], '-': [dots(3, 6)],
  '–': [dots(6), dots(3, 6)], '+': [dots(5), dots(2, 3, 5)], '%': [dots(4, 6), dots(3, 5, 6)],
  '@': [dots(4), dots(1)], '/': [dots(4, 5, 6), dots(3, 4)], '&': [dots(4), dots(1, 2, 3, 4, 6)],
};
const ACUTE = [dots(4, 5), dots(3, 4)]; // ⠘⠌ acute accent modifier, written before the letter

// Each cell carries the ink it stands for, so the finger can print it.
// kind: 'letter' | 'digit' | 'cap' | 'num' | 'sym' | 'space'
export function translate(text) {
  const cells = [];
  const push = (mask, ink, kind) => cells.push({ mask, ink, kind });
  const words = text.split(/(\s+)/);
  let capsRun = 0;
  for (const w of words) {
    if (/^\s+$/.test(w)) { push(0, ' ', 'space'); continue; }
    if (!w) continue;
    const letters = w.normalize('NFD').replace(/[́]/g, '').replace(/[^A-Za-z]/g, '');
    const allCaps = letters.length >= 2 && letters === letters.toUpperCase() && /^[A-Za-zÀ-ÿ]+$/.test(w);
    capsRun = allCaps ? capsRun + 1 : 0;
    // shortcut: no capitals-passage indicator, three or more all-caps words in a row are refused so nothing silently mistranscribes
    if (capsRun >= 3) throw new Error(`UEB: capitals passage not supported: "${text}"`);
    if (allCaps) { push(CAP, 'caps', 'cap'); push(CAP, '', 'cap'); }
    let numeric = false, capsMode = false;
    const chars = [...w];
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const base = ch.normalize('NFD');
      if (/[0-9]/.test(ch)) {
        if (!numeric) { push(NUM, 'number', 'num'); numeric = true; }
        push(LETTERS[DIGIT_LETTER[+ch]], ch, 'digit');
        continue;
      }
      if (numeric && (ch === '.' || ch === ',') && /[0-9]/.test(chars[i + 1] || '')) { push(PUNCT[ch][0], ch, 'sym'); continue; }
      if (base.length > 1 && /[A-Za-z]/.test(base[0])) {
        // accented letter: é → ⠘⠌⠑
        if (!base.includes('́')) throw new Error(`UEB: unsupported accent in "${text}"`);
        const l = base[0];
        if (l !== l.toLowerCase() && !allCaps) push(CAP, 'capital', 'cap');
        push(ACUTE[0], '´', 'sym'); push(ACUTE[1], '', 'sym');
        push(LETTERS[l.toLowerCase()], ch, 'letter');
        numeric = false;
        continue;
      }
      if (/[A-Za-z]/.test(ch)) {
        const l = ch.toLowerCase();
        if (numeric && 'abcdefghij'.includes(l)) push(G1, '', 'sym');
        numeric = false;
        if (ch !== l && !allCaps && !capsMode) {
          // a run of 2+ capitals that ends the word takes the capitals word indicator: CoMSAIL → ⠠⠉⠕⠠⠠⠍⠎⠁⠊⠇
          const rest = chars.slice(i).join('');
          if (/^[A-Z]{2,}$/.test(rest)) { push(CAP, 'caps', 'cap'); push(CAP, '', 'cap'); capsMode = true; }
          else if (/^[A-Z]{2,}[a-z]/.test(rest)) throw new Error(`UEB: capitals terminator not supported: "${text}"`);
          else push(CAP, 'capital', 'cap');
        }
        push(LETTERS[l], ch, 'letter');
        continue;
      }
      const p = PUNCT[ch];
      if (!p) throw new Error(`UEB: no cell for "${ch}" in "${text}"`);
      numeric = false;
      p.forEach((m, k) => push(m, k === 0 ? ch : '', 'sym'));
    }
  }
  return cells;
}

export const toUnicode = (cells) => cells.map((c) => String.fromCharCode(0x2800 + c.mask)).join('');

// Self-check against known cells. Throws on the first mismatch so wrong Braille never renders.
export function selfCheck() {
  const known = [
    ['a', '⠁'], ['b', '⠃'], ['w', '⠺'], ['z', '⠵'],
    ['abcdefghijklmnopqrstuvwxyz', '⠁⠃⠉⠙⠑⠋⠛⠓⠊⠚⠅⠇⠍⠝⠕⠏⠟⠗⠎⠞⠥⠧⠺⠭⠽⠵'],
    ['A', '⠠⠁'], ['1', '⠼⠁'], ['0', '⠼⠚'],
    ['Abhijit Somala', '⠠⠁⠃⠓⠊⠚⠊⠞⠀⠠⠎⠕⠍⠁⠇⠁'],
    ['900ms', '⠼⠊⠚⠚⠍⠎'], ['500ms', '⠼⠑⠚⠚⠍⠎'],
    ['2,500+', '⠼⠃⠂⠑⠚⠚⠐⠖'], ['0.58–0.64', '⠼⠚⠲⠑⠓⠠⠤⠼⠚⠲⠋⠙'], ['0.761', '⠼⠚⠲⠛⠋⠁'],
    ['40%+', '⠼⠙⠚⠨⠴⠐⠖'], ['45k', '⠼⠙⠑⠅'], ['1a', '⠼⠁⠰⠁'],
    ['Résumé', '⠠⠗⠘⠌⠑⠎⠥⠍⠘⠌⠑'], ['OpenSight', '⠠⠕⠏⠑⠝⠠⠎⠊⠛⠓⠞'],
    ['CoMSAIL', '⠠⠉⠕⠠⠠⠍⠎⠁⠊⠇'], ['VT NLP Lab', '⠠⠠⠧⠞⠀⠠⠠⠝⠇⠏⠀⠠⠇⠁⠃'], ['somala.abhi@gmail.com', '⠎⠕⠍⠁⠇⠁⠲⠁⠃⠓⠊⠈⠁⠛⠍⠁⠊⠇⠲⠉⠕⠍'],
  ];
  if (CAP !== 0x20 || NUM !== 0x3c) throw new Error('UEB self-check: indicator masks');
  for (const [ink, cells] of known) {
    const got = toUnicode(translate(ink));
    if (got !== cells) throw new Error(`UEB self-check failed for "${ink}": got ${got}, expected ${cells}`);
  }
  return known.length;
}
