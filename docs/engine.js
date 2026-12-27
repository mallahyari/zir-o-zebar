// Puts vowels on Persian text. Two small networks: which reading an unclear word has, and which words take an ezafe.
// Works in the browser and in node (test_web.mjs). Must stay in step with features() in net.py and ezafe.py.
const FIX = {"ي": "ی", "ك": "ک", "ى": "ی", "ۀ": "ه", "ة": "ه"};
const MARK = {a: "\u064e", e: "\u0650", o: "\u064f", n: "\u064b", s: "\u0651", A: "\u0651\u064e", E: "\u0651\u0650", O: "\u0651\u064f", "-": ""};
const TYPED = {"\u064e": "a", "\u0650": "e", "\u064f": "o", "\u064b": "n"};
const LETTERS = "آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهیءئأؤإيكىۀة";
const CORE = new RegExp(`[${LETTERS}][${LETTERS}\u064b-\u0655\u0670\u0640\u200c]*`, "g");
const SURE = 0.8, EZ = globalThis.EZ ?? 0.7;
const soft = c => ({A: "a", E: "e", O: "o", s: "-"})[c] || c;

const table = new Int32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const utf8 = new TextEncoder();
function hash(s, size) {
  let c = -1;
  for (const b of utf8.encode(s)) c = table[(c ^ b) & 255] ^ (c >>> 8);
  return ((c ^ -1) >>> 0) % size;
}

function unpack(p) {
  const s = atob(p.data), d = new Int8Array(s.length);
  for (let i = 0; i < s.length; i++) d[i] = s.charCodeAt(i);
  return {d, scale: p.scale, dim: p.scale.length, rows: p.rows};
}

/** Latin letters for a word known only by its marks. */
const ONE = {"ب": "b", "پ": "p", "ت": "t", "ط": "t", "ث": "s", "س": "s", "ص": "s", "ج": "j", "چ": "ch", "ح": "h", "خ": "kh", "د": "d", "ذ": "z", "ز": "z", "ض": "z", "ظ": "z", "ر": "r", "ژ": "zh", "ش": "sh", "غ": "gh", "ق": "gh", "ف": "f", "ک": "k", "گ": "g", "ل": "l", "م": "m", "ن": "n", "ه": "h"};
export function spell(w, m) {
  let out = "";
  for (let i = 0; i < w.length; i++) {
    const c = w[i], v = {a: "a", e: "e", o: "o"}[soft(m[i])] || "", before = i ? soft(m[i - 1]) : "-", next = w[i + 1] || "", nextV = "aeo".includes(soft(m[i + 1] || "-"));
    if (m[i] === "n") { out += c === "ا" ? "an" : (ONE[c] || "'") + "an"; continue; }
    if (c === "آ") out += "ā";
    else if (c === "ا") out += !i ? v || (next === "ی" || next === "و" ? "" : "ā") : v ? "'" + v : "ā";
    else if (c === "و" && before === "o" && !v) out += "";
    else if (c === "و" && w[i - 1] === "خ" && next === "ا") out += "";
    else if (c === "ی" && !v && i && ("اآ".includes(w[i - 1]) || (w[i - 1] === "و" && next && /u$/.test(out)))) out += "y";
    else if (c === "و" || c === "ی") {
      const cons = v || !i || "اآ".includes(next || "-") || before !== "-";
      out += cons ? (c === "و" ? "v" : (i && !v && before === "-" && !"اآو".includes(w[i - 1]) ? "iy" : "y")) + v : c === "و" ? "u" : /[āu]$/.test(out) && i < w.length - 1 && nextV ? "y" : "i";
    } else if (c === "ه" && i === w.length - 1 && before !== "-") out += "";
    else { const s = ONE[c] || (i ? "'" : ""); out += (/[sAEO]/.test(m[i]) ? s : "") + s + v; }
  }
  return out;
}

export function makeReader(words, net, endings) {
  words = Object.assign(Object.create(null), words);
  // «تفاوتش» is not in the list, «تفاوت» is: read it as word + ending, with what the word list taught about endings
  const kind = c => ("اوهی".includes(c) ? c : ".");
  const plain = w => { const e = words[w]; return e?.b !== undefined && !e.made ? [e.r[e.b].split("|")[0], 1] : null; };
  function build(w, deep = true) {
    let best = null;
    const stem = s => plain(s) || (deep ? build(s, false) : null), better = x => { if (!best || x[1] > best[1]) best = x; };
    for (let k = 1; k <= 4 && w.length - k >= 3; k++) {
      const s = w.slice(0, -k), e = endings?.end[`${w.slice(-k)}|${kind(s.at(-1))}`], r = e && stem(s);
      if (r) better([r[0].slice(0, -1) + e[0] + e[1], r[1] * e[2]]);
      const t = w.slice(k), b = k <= 3 && endings?.begin[`${w.slice(0, k)}|${kind(t[0])}`], q = b && stem(t);
      if (q) better([b[0] + q[0], q[1] * b[1]]);
    }
    return best;
  }
  function find(w) {
    if (words[w] === undefined) {
      const x = w.length > 3 ? build(w) : null;
      words[w] = x ? {r: [`${x[0]}|${spell(w, x[0])}`], b: 0, made: true} : null;
    }
    return words[w];
  }

  const W = {E: unpack(net.word.E), U: unpack(net.word.U), b: net.word.b};
  const Z = {E: unpack(net.ezafe.E), u: net.ezafe.u, b: net.ezafe.b};

  function hidden(E, feats) {
    const h = new Float64Array(E.dim);
    for (const f of feats) { const r = hash(f, E.rows) * E.dim; for (let k = 0; k < E.dim; k++) h[k] += E.d[r + k]; }
    for (let k = 0; k < E.dim; k++) h[k] = Math.tanh(h[k] * E.scale[k]);
    return h;
  }

  // what each network looks at, as [feature, places of the words it comes from]
  function clues(ws, i) {
    const f = [];
    for (const k of [-3, -2, -1, 1, 2, 3]) {
      const x = ws[i + k] ?? "#", at = [i + k];
      f.push([`${k}|${x}`, at]);
      if (Math.abs(k) < 3) f.push([`${k}<${x.slice(0, 3)}`, at], [`${k}>${x.slice(-3)}`, at], [`${k}>>${x.slice(-2)}`, at]);
    }
    for (let j = Math.max(0, i - 6); j < Math.min(ws.length, i + 7); j++) if (j !== i) f.push(["~" + ws[j], [j]]);
    return f;
  }
  function ezafeClues(ws, i) {
    const at = k => ws[i + k] ?? "#";
    const f = [[`p|${at(0)}|${at(1)}`, [i, i + 1]], [`q|${at(1)}|${at(2)}`, [i + 1, i + 2]], [`r|${at(-1)}|${at(0)}`, [i - 1, i]]];
    for (const k of [-2, -1, 0, 1, 2, 3]) { const x = at(k); for (const s of [`${k}|${x}`, `${k}>${x.slice(-3)}`, `${k}>>${x.slice(-2)}`, `${k}<${x.slice(0, 3)}`]) f.push([s, [i + k]]); }
    return f;
  }
  const names = f => f.map(x => x[0]);

  /** The inside of a network for the word at place i, for drawing it: what each word adds to the hidden neurons, their values, and what they add to each answer. */
  function look(ws, i, kind) {
    const E = (kind === "ezafe" ? Z : W).E, f = kind === "ezafe" ? ezafeClues(ws, i) : clues(ws, i), from = new Map();
    for (const [s, places] of f) for (const j of places) {
      const at = j < 0 ? -1 : j >= ws.length ? ws.length : j, r = hash(s, E.rows) * E.dim;
      if (!from.has(at)) from.set(at, new Array(E.dim).fill(0));
      from.get(at).forEach((_, k, a) => { a[k] += E.d[r + k] * E.scale[k] / places.length; });
    }
    const inner = [...hidden(E, names(f))], e = words[ws[i]];
    const out = kind === "ezafe" ? [inner.map((v, k) => v * Z.u[k])] : e.r.slice(0, e.n ?? count(e)).map((_, r) => inner.map((v, k) => v * W.U.d[(e.u + r) * E.dim + k] * W.U.scale[k]));
    return {from: [...from].sort((a, b) => a[0] - b[0]), inner, out};
  }

  /** How likely each known reading of the word at place i is. */
  function choose(ws, i, e) {
    const n = e.to?.length || e.n, h = hidden(W.E, names(clues(ws, i))), s = [];
    for (let r = 0; r < n; r++) {
      let v = W.b[e.u + r];
      for (let k = 0; k < h.length; k++) v += h[k] * W.U.d[(e.u + r) * h.length + k] * W.U.scale[k];
      s.push(v);
    }
    const top = Math.max(...s), x = s.map(v => Math.exp(v - top)), sum = x.reduce((a, b) => a + b);
    const out = new Array(e.r.length).fill(0);
    x.forEach((v, r) => { out[e.to ? e.to[r] : r] += v / sum; });
    return out;
  }

  function ezafe(ws, i) {
    const h = hidden(Z.E, names(ezafeClues(ws, i)));
    let v = Z.b;
    for (let k = 0; k < h.length; k++) v += h[k] * Z.u[k];
    return 1 / (1 + Math.exp(-v));
  }

  /** One line of text -> [{space}|{other}|{parts, ez, ezP, key}], parts: {w, typed, r: readings, p: chances, pick, sure, half}. */
  function read(line) {
    const out = [];
    let last = 0;
    const rest = s => { for (const x of s.match(/\s+|\S+/g) || []) out.push(/^\s/.test(x) ? {space: x} : {other: x}); };
    for (const m of line.matchAll(CORE)) {
      rest(line.slice(last, m.index));
      last = m.index + m[0].length;
      const tok = {parts: [], ez: false, typedEz: false};
      for (const piece of m[0].split("\u200c")) {
        let w = "", typed = [];
        for (const c of piece) {
          if (LETTERS.includes(c)) { w += FIX[c] || c; typed.push(""); if (c === "ۀ") tok.typedEz = true; }
          else if (c === "\u0654") { if (w.endsWith("ه")) tok.typedEz = true; }
          else if (TYPED[c] && w) typed[typed.length - 1] = TYPED[c];
        }
        if (w) tok.parts.push({w, typed});
        else if (tok.parts.length) tok.parts.at(-1).open = true;
      }
      if (tok.parts.length) out.push(tok); else rest(m[0]);
    }
    rest(line.slice(last));

    // sentences: words without their punctuation, as the networks saw them
    let ws = [], places = [];
    const flush = () => {
      for (const [tok, k, i] of places) {
        const part = tok.parts[k], e = find(part.w), alone = k === 0;
        Object.assign(part, {r: [], p: [], pick: -1, sure: false});
        if (!e) {
          if (part.typed.some((c, j) => c && (c !== "e" || j < part.w.length - 1))) { // an unknown word with its vowels typed
            const m = part.typed.map((c, j) => (j === part.w.length - 1 && c === "e" && part.w.length > 1 ? "-" : c || "-")).join("");
            Object.assign(part, {r: [{m, la: spell(part.w, m)}], p: [1], pick: 0, sure: true});
          }
          continue;
        }
        part.r = e.r.map(x => { const [m, la] = x.split("|"); return {m, la}; });
        let usual = !alone && e.h !== undefined ? e.h : e.b, guess = false;
        if (!alone && e.h === undefined && part.r.length > 1) { // «می‌رسم» is read like «میرسم»
          const joined = words[tok.parts[k - 1].w + part.w], m = joined?.b !== undefined && joined.r[joined.b].split("|")[0].slice(-part.w.length);
          const r = m ? part.r.findIndex(x => [...x.m].map(soft).join("") === [...m].map(soft).join("")) : -1;
          if (r >= 0) usual = r;
          else { // after «می» a word with its usual ending: rasam, not rasm
            guess = true;
            const c = part.w, e1 = endings?.end[`${c.at(-1)}|${kind(c.at(-2) || "ا")}`];
            const fit = e1 ? part.r.findIndex(x => soft(x.m.at(-2)) === e1[0]) : -1;
            if (c.length > 2 && fit >= 0 && soft(part.r[usual ?? 0].m.at(-2)) !== e1[0]) usual = fit;
          }
        }
        if (alone && e.u !== undefined) {
          part.p = choose(ws, i, {...e, n: e.n ?? (e.n = count(e))});
          if (e.b !== undefined) { part.p = part.p.map((v, r) => v * (r === e.b ? 3 : 1)); const s = part.p.reduce((a, b) => a + b); part.p = part.p.map(v => v / s); }
        } else part.p = part.r.map((_, r) => (r === usual ? 1 : 0));
        let fits = part.r.map((_, r) => r);
        const inner = part.typed.slice(); if (inner.length > 1 && inner.at(-1) === "e") inner[inner.length - 1] = "";
        if (inner.some(Boolean)) {
          fits = fits.filter(r => inner.every((c, j) => !c || soft(part.r[r].m[j]) === c));
          if (!fits.length) { const m = inner.map(c => c || "-").join(""); Object.assign(part, {r: [{m, la: spell(part.w, m)}], p: [1], pick: 0, sure: true}); continue; }
        }
        part.pick = fits.reduce((a, b) => (part.p[b] > part.p[a] ? b : a));
        const mass = fits.reduce((a, r) => a + part.p[r], 0) || 1;
        // formal and spoken forms of one word (delash, delesh) are both right
        const same = r => part.w.length > 2 && "شتم".includes(part.w.at(-1)) && part.r[r].m.slice(0, -2) === part.r[part.pick].m.slice(0, -2) && "ae".includes(soft(part.r[r].m.at(-2))) && "ae".includes(soft(part.r[part.pick].m.at(-2)));
        const good = fits.reduce((a, r) => a + (r === part.pick || same(r) ? part.p[r] : 0), 0);
        part.sure = (good / mass >= SURE && !guess) || (fits.length === 1 && !e.made);
      }
      for (const [tok, k, i] of places) {
        if (k !== tok.parts.length - 1) continue;
        const w = tok.parts[k].w;
        tok.ownEz = k > 0 && w === "ی"; // خانه‌ی: the ezafe is already written
        tok.ezP = tok.next && !tok.ownEz && !/[اآ]$/.test(w) && w !== "و" ? ezafe(ws, i) : 0;
        tok.ez = tok.typedEz || tok.ezP > EZ || (w.length > 1 && tok.parts[k].typed.at(-1) === "e");
        tok.key = `${ws[i - k - 1] ?? ""}|${tok.parts.map(x => x.w).join("\u200c")}|${ws[i + 1] ?? ""}`;
      }
      ws = []; places = [];
    };
    out.forEach((tok, n) => {
      if (tok.other) {
        if (/[.!?؟:؛…«»"()\[\]]/.test(tok.other)) { if (/[.!?؟:؛…]/.test(tok.other)) flush(); }
        const w = tok.other.replace(/[^\p{L}\p{N}]/gu, "");
        if (w) ws.push(w);
      } else if (tok.parts) {
        tok.next = !!(out[n + 1]?.space && (out[n + 2]?.parts || /^[\p{L}\p{N}«"(]/u.test(out[n + 2]?.other || "")));
        tok.parts.forEach((part, k) => { places.push([tok, k, ws.length]); ws.push(part.w); });
      }
    });
    flush();
    return out;
  }
  const starts = Object.values(words).filter(e => e.u !== undefined).map(e => e.u).sort((a, b) => a - b);
  const after = new Map(starts.map((u, i) => [u, starts[i + 1] ?? W.U.rows]));
  const count = e => after.get(e.u) - e.u;
  return {read, look};
}

/** The word with its vowel marks. */
export function vowelled(tok) {
  return tok.parts.map((part, k) => {
    const end = k === tok.parts.length - 1, r = part.r[part.pick];
    const m = r ? [...r.m] : part.typed.map(c => c || "-");
    let t = [...part.w].map((c, i) => c + (MARK[m[i]] || "")).join("");
    if (end && tok.ez) {
      const c = part.w.at(-1), la = r?.la || "";
      if (c === "ه" && !/h$/.test(la)) t += "\u0654";
      else if (c === "و" ? /v$/.test(la) : m.at(-1) !== "e") t += "\u0650";
    }
    return t + (part.open ? "\u200c" : "");
  }).join("\u200c").replace(/\u200c+/g, "\u200c");
}

/** The word in Latin letters, or "" if a part of it is unknown. */
export function latin(tok) {
  const s = tok.parts.map(part => part.r[part.pick]?.la);
  if (s.some(x => x === undefined)) return "";
  if (tok.ownEz) return s.slice(0, -1).join("") + "-ye";
  const t = s.join("");
  if (!tok.ez) return t;
  return /[āu]y$/.test(t) ? t.slice(0, -1) + "-ye" : t + (/[āeiou]$/.test(t) ? "-ye" : "-e");
}
