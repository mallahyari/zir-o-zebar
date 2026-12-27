// node test/test.mjs
import fs from "node:fs";
import {makeReader, vowelled, latin} from "../docs/engine.js";
const J = n => JSON.parse(fs.readFileSync(new URL(`../docs/${n}.json`, import.meta.url)));
const R = makeReader(J("words"), J("net"), J("endings"));
const lat = s => R.read(s).filter(t => t.parts).map(latin).join(" ");
const cases = [
  ["دلش می‌خواست در حیاط بازی کند", "delesh mikhāst dar hayāt bāzi konad"],
  ["من یک ابر می‌کشم، تو یک درخت بکش", "man yek abr mikesham to yek derakht bekesh"],
  ["فقط یکم دیر می‌رسم", "faghat yekam dir miresam"],
  ["پدرش سال پیش مرد", "pedarash sāl-e pish mord"],
  ["آن مرد خندید", "ān mard khandid"],
  ["کِرم", "kerm"], ["کَرَم", "karam"], ["کتابِ من", "ketāb-e man"], ["خانه‌ی ما", "khāne-ye mā"],
  ["جدولش", "jadvalash"], ["", ""], ["Hello 123 !؟", ""],
];
let bad = 0;
for (const [s, want] of cases) { const got = lat(s); if (got !== want) { bad++; console.log(`✗ ${s}\n  got  ${got}\n  want ${want}`); } }
// taking the marks away must give the text back
const text = fs.readFileSync(new URL("../README.fa.md", import.meta.url), "utf8").replace(/[\u064b-\u0655]/g, "");
for (const l of text.split("\n")) {
  const back = R.read(l).map(t => t.space || t.other || vowelled(t)).join("").replace(/[\u064b-\u0655]/g, "");
  if (back !== l) { bad++; console.log("✗ text changed:", l, "→", back); }
}
console.log(bad ? `${bad} failed` : `all ${cases.length} readings and ${text.split("\n").length} lines are right`);
process.exit(bad ? 1 : 0);
