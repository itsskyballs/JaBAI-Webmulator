/* SPDX-License-Identifier: MIT */
// JaBAI Webmulator — Nokia T9 Predictive & Multi-Tap Text Input Engine

const KEYPAD = {
  '1': '.,!?@-_:/1',
  '2': 'abc2',
  '3': 'def3',
  '4': 'ghi4',
  '5': 'jkl5',
  '6': 'mno6',
  '7': 'pqrs7',
  '8': 'tuv8',
  '9': 'wxyz9',
  '0': ' 0'
};

const CHAR_TO_DIGIT = {};
for (const [d, chars] of Object.entries(KEYPAD)) {
  if (d === '0' || d === '1') continue;
  for (const ch of chars) {
    if (ch >= 'a' && ch <= 'z') CHAR_TO_DIGIT[ch] = d;
  }
}

const COMMON_WORDS = (
  'a about after again all also am an and another any are as ask at away ' +
  'back bad be because been before being best better big book both boy but buy by ' +
  'call came can car care case come could day did do does done down drink ' +
  'each early earth east easy eat end enough even ever every eye ' +
  'face fact family far fast father feel few find fine fire first five food for form found four free friend from full fun ' +
  'game games get give go going good got great group ' +
  'had hand happen hard has have he head hear help her here high him his home hope house how ' +
  'i idea if in into is it its ' +
  'jabai java just keep kind know ' +
  'land large last late laugh learn leave left less let life light like line list little live long look lot love low ' +
  'made make man many may me mean men might mobile more most mother move much must my ' +
  'name near need never new next night no not nothing now number ' +
  'of off often oh ok old on once one only open or order other our out over own ' +
  'page part pass password pay people phone place plan play player point power press put ' +
  'question quick quite ' +
  'read ready real right room run ' +
  'said same saw say school score sea see seem send set she should show side since six small so some son soon sound start state still stop story study such sun sure symbian ' +
  'take talk tell ten test than that the their them then there these they thing think this those though thought three through time to today together told too took top turn two ' +
  'under until up upload us use user uyab ' +
  'very video ' +
  'walk want was water way we week well went were what when where which while white who why will with without word work world would write ' +
  'year yes yet you young your zero'
).split(/\s+/);

const T9_DICT = new Map();
for (const word of COMMON_WORDS) {
  let code = '';
  for (const ch of word) code += CHAR_TO_DIGIT[ch] || '';
  if (!code) continue;
  if (!T9_DICT.has(code)) T9_DICT.set(code, []);
  const list = T9_DICT.get(code);
  if (!list.includes(word)) list.push(word);
}

export function wordToT9Digits(word) {
  let code = '';
  for (const ch of String(word).toLowerCase()) code += CHAR_TO_DIGIT[ch] || '';
  return code;
}

export class T9InputEngine {
  constructor(initialMode = 'T9') {
    this.mode = initialMode; // 'T9' | 'Abc' | '123'
    this.t9Digits = '';
    this.t9Candidates = [];
    this.t9Index = 0;
    this.lastTapKey = '';
    this.lastTapTime = 0;
    this.tapIndex = 0;
    this.composingTap = false;
  }

  cycleMode() {
    const order = ['T9', 'Abc', '123'];
    this.mode = order[(order.indexOf(this.mode) + 1) % order.length];
    this.resetCompose();
    return this.mode;
  }

  resetCompose() {
    this.t9Digits = '';
    this.t9Candidates = [];
    this.t9Index = 0;
    this.lastTapKey = '';
    this.lastTapTime = 0;
    this.tapIndex = 0;
    this.composingTap = false;
  }

  _buildCandidates(digits) {
    const exact = T9_DICT.get(digits) || [];
    const prefix = [];
    if (digits.length >= 1) {
      for (const [k, words] of T9_DICT.entries()) {
        if (k.length > digits.length && k.startsWith(digits)) {
          prefix.push(words[0].slice(0, digits.length));
        }
        if (prefix.length >= 4) break;
      }
    }
    const fallback = [...digits].map(d => (KEYPAD[d] || d)[0]).join('');
    const merged = [...exact];
    for (const p of prefix) if (!merged.includes(p)) merged.push(p);
    if (fallback && !merged.includes(fallback)) merged.push(fallback);
    return merged;
  }

  getComposingWord() {
    if (!this.t9Digits) return '';
    return this.t9Candidates[this.t9Index] || this.t9Digits;
  }

  getDisplayText(baseText = '') {
    const base = String(baseText || '');
    return this.t9Digits ? `${base}${this.getComposingWord()}` : base;
  }

  commit(baseText = '', maxSize = 0) {
    let text = String(baseText || '');
    if (this.t9Digits) {
      text += this.getComposingWord();
      this.t9Digits = '';
      this.t9Candidates = [];
      this.t9Index = 0;
    }
    this.lastTapKey = '';
    this.composingTap = false;
    if (maxSize > 0 && text.length > maxSize) text = text.slice(0, maxSize);
    return text;
  }

  handleKey(key, baseText = '', maxSize = 0, now = Date.now()) {
    let text = String(baseText || '');
    const limit = maxSize > 0 ? maxSize : Infinity;

    if (key === '#') {
      text = this.commit(text, maxSize);
      this.cycleMode();
      return { text, changed: true, mode: this.mode };
    }

    if (key === 'BACKSPACE' || key === 'CLEAR') {
      if (this.t9Digits) {
        this.t9Digits = this.t9Digits.slice(0, -1);
        this.t9Candidates = this.t9Digits ? this._buildCandidates(this.t9Digits) : [];
        this.t9Index = 0;
        return { text, changed: true, mode: this.mode };
      }
      this.lastTapKey = '';
      this.composingTap = false;
      if (text.length > 0) text = text.slice(0, -1);
      return { text, changed: true, mode: this.mode };
    }

    if (key === '*') {
      if (this.mode === 'T9' && this.t9Digits && this.t9Candidates.length > 1) {
        this.t9Index = (this.t9Index + 1) % this.t9Candidates.length;
        return { text, changed: true, mode: this.mode };
      }
      text = this.commit(text, maxSize);
      if (text.length < limit) text += '*';
      return { text, changed: true, mode: this.mode };
    }

    if (this.mode === '123' && /^[0-9]$/.test(key)) {
      text = this.commit(text, maxSize);
      if (text.length < limit) text += key;
      return { text, changed: true, mode: this.mode };
    }

    if (this.mode === 'T9' && /^[2-9]$/.test(key)) {
      if (text.length + this.t9Digits.length < limit) {
        this.t9Digits += key;
        this.t9Candidates = this._buildCandidates(this.t9Digits);
        this.t9Index = 0;
      }
      return { text, changed: true, mode: this.mode };
    }

    if (key === '0') {
      text = this.commit(text, maxSize);
      if (text.length < limit) text += ' ';
      return { text, changed: true, mode: this.mode };
    }

    if (this.mode === 'T9' && key === '1') {
      text = this.commit(text, maxSize);
      if (text.length < limit) text += '.';
      return { text, changed: true, mode: this.mode };
    }

    if (/^[1-9]$/.test(key)) {
      const chars = KEYPAD[key] || key;
      const withinWindow = this.composingTap && this.lastTapKey === key && (now - this.lastTapTime) < 850;
      if (withinWindow && text.length > 0) {
        this.tapIndex = (this.tapIndex + 1) % chars.length;
        text = text.slice(0, -1) + chars[this.tapIndex];
      } else if (text.length < limit) {
        this.tapIndex = 0;
        text += chars[0];
      }
      this.lastTapKey = key;
      this.lastTapTime = now;
      this.composingTap = true;
      return { text, changed: true, mode: this.mode };
    }

    return { text, changed: false, mode: this.mode };
  }

  insertChar(ch, baseText = '', maxSize = 0) {
    let text = this.commit(baseText, maxSize);
    const limit = maxSize > 0 ? maxSize : Infinity;
    if (text.length < limit) text += ch;
    return { text, changed: true, mode: this.mode };
  }
}
