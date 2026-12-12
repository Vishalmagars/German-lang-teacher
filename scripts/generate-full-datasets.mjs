import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { LEXICON_A } from "./data/vocab-lexicon-a.mjs";
import { LEXICON_B } from "./data/vocab-lexicon-b.mjs";
import { LEXICON_C } from "./data/vocab-lexicon-c.mjs";
import { generateCategoryPatterns } from "./data/sentence-grammars.mjs";

const require = createRequire(import.meta.url);
const ts = require("typescript");

const ROOT = process.cwd();
const OUT_VOCAB_DIR = path.join(ROOT, "public", "data", "vocab");
const OUT_PATTERNS_DIR = path.join(ROOT, "public", "data", "patterns");

function loadTsModule(relPath) {
  const fullPath = path.join(ROOT, relPath);
  const src = fs.readFileSync(fullPath, "utf8");
  const out = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;
  const mod = { exports: {} };
  const fn = new Function("exports", "require", "module", out);
  fn(mod.exports, require, mod);
  return mod.exports;
}

// Exact category counts summing to 12,000 entries (24,000 EN+DE words)
const VOCAB_TARGET_COUNTS = {
  "daily-use": 1000,
  "people-relationships": 400,
  "home-household": 400,
  "food-restaurants": 500,
  "shopping-markets": 400,
  "travel-transportation": 500,
  "time-dates-numbers": 250,
  "education-learning": 400,
  "health-body": 400,
  "emotions-feelings": 350,
  communication: 450,
  "technology-internet": 450,
  "business-management": 550,
  "sales-lead-generation": 400,
  "client-communication": 350,
  "meetings-presentations": 300,
  "negotiation-pricing": 300,
  "finance-banking": 350,
  "society-culture": 350,
  "environment-nature": 350,
  "politics-government": 300,
  "science-research": 350,
  "adjectives-descriptions": 500,
  "verbs-actions": 900,
  "adverbs-connectors": 300,
  "idioms-expressions": 400,
  "law-administration": 300,
  "advanced-abstract": 500,
};

// --- Grammatical helpers ---
function enIndef(word) {
  const w = word.trim();
  const lower = w.toLowerCase();
  if (/^(hour|honest|honor|heir)/.test(lower)) return `an ${w}`;
  if (/^(uni|use|user|useful|usual|euro|one)/.test(lower)) return `a ${w}`;
  if (/^[aeiou]/.test(lower)) return `an ${w}`;
  return `a ${w}`;
}

function enIndefPron(word, pronHi) {
  const art = enIndef(word).startsWith("an ") ? "ऐन" : "अ";
  return `${art} ${pronHi}`;
}

function deDefNom(art) {
  if (art === "der") return { w: "der", p: "डेयर" };
  if (art === "die" || art === "plural") return { w: "die", p: "दी" };
  return { w: "das", p: "दास" };
}

function deDefAcc(art) {
  if (art === "der") return { w: "den", p: "देन" };
  if (art === "die" || art === "plural") return { w: "die", p: "दी" };
  return { w: "das", p: "दास" };
}

function deDefDat(art) {
  if (art === "der" || art === "das") return { w: "dem", p: "देम" };
  if (art === "die") return { w: "der", p: "डेयर" };
  return { w: "den", p: "देन" };
}

function deIndefNom(art) {
  if (art === "die") return { w: "eine", p: "आइने" };
  if (art === "plural") return null;
  return { w: "ein", p: "आइन" };
}

function deIndefAcc(art) {
  if (art === "der") return { w: "einen", p: "आइनेन" };
  if (art === "die") return { w: "eine", p: "आइने" };
  if (art === "plural") return null;
  return { w: "ein", p: "आइन" };
}

function deKeinNom(art) {
  if (art === "die" || art === "plural") return { w: "keine", p: "काइने" };
  return { w: "kein", p: "काइन" };
}

function deKeinAcc(art) {
  if (art === "der") return { w: "keinen", p: "काइनेन" };
  if (art === "die" || art === "plural") return { w: "keine", p: "काइने" };
  return { w: "kein", p: "काइन" };
}

function deAdjStrongNom(stem, stemP, art) {
  if (art === "der") return { w: `${stem}er`, p: `${stemP}अर` };
  if (art === "die" || art === "plural") return { w: `${stem}e`, p: `${stemP}ए` };
  return { w: `${stem}es`, p: `${stemP}एस` };
}

function deAdjMixedAcc(stem, stemP, art) {
  if (art === "der") return { w: `${stem}en`, p: `${stemP}एन` };
  if (art === "die" || art === "plural") return { w: `${stem}e`, p: `${stemP}ए` };
  return { w: `${stem}es`, p: `${stemP}एस` };
}

function deAdjDefNom(stem, stemP, art) {
  if (art === "plural") return { w: `${stem}en`, p: `${stemP}एन` };
  return { w: `${stem}e`, p: `${stemP}ए` };
}

function cap(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : str;
}

function sharesTag(tagsA, tagsB) {
  if (!tagsA || !tagsB) return false;
  if (tagsB.includes("general")) return true;
  for (const t of tagsA) {
    if (tagsB.includes(t)) return true;
  }
  return false;
}

function parseNoun(row) {
  const [hi, en, enP, de, art, pl, deP, sem, cefr] = row;
  return { hi, en, enP, de, art, pl, deP, sem, cefr };
}

function parseVerb(row) {
  const [hi, en, en3s, enPast, enIng, enP, de, de3s, deP2, aux, deP, de3sP, deP2P, semObj, cefr] = row;
  return { hi, en, en3s, enPast, enIng, enP, de, de3s, deP2, aux, deP, de3sP, deP2P, semObj, cefr };
}

function parseAdj(row) {
  const [hi, en, enComp, enP, enCompP, de, stem, deComp, deP, stemP, deCompP, semTargets, cefr] = row;
  return { hi, en, enComp, enP, enCompP, de, stem, deComp, deP, stemP, deCompP, semTargets, cefr };
}

function parseMisc(row) {
  const [pos, hi, en, enP, de, deP, conj, exHi, exEn, exDe, exDeP, cefr] = row;
  return { pos, hi, en, enP, de, deP, conj, exHi, exEn, exDe, exDeP, cefr };
}

// Collect shared global pools for cross-category compatible collocations
const ALL_LEX = { ...LEXICON_A, ...LEXICON_C, ...LEXICON_B };
const GLOBAL_ADJS = [
  ...(ALL_LEX["daily-use"]?.adjectives || []).map(parseAdj),
  ...(ALL_LEX["adjectives-descriptions"]?.adjectives || []).map(parseAdj),
];
const GLOBAL_VERBS = [
  ...(ALL_LEX["daily-use"]?.verbs || []).map(parseVerb),
  ...(ALL_LEX["verbs-actions"]?.verbs || []).map(parseVerb),
];
const GLOBAL_NOUNS = Object.values(ALL_LEX)
  .flatMap((c) => (c.nouns || []).map(parseNoun));

function buildNounBaseEntry(id, categoryId, n) {
  const def = deDefNom(n.art);
  const acc = deDefAcc(n.art);
  const isPl = n.art === "plural";
  return {
    id,
    categoryId,
    cefr: n.cefr,
    pos: "noun",
    hi: n.hi,
    en: n.en,
    enP: n.enP,
    de: n.de,
    art: n.art,
    pl: n.pl || "— (अगणनीय)",
    deP: n.deP,
    exHi: isPl
      ? `ये ${n.hi} बहुत ज़रूरी हैं।`
      : `हम रोज़ ${n.hi} का उपयोग करते हैं / देखते हैं।`,
    exEn: isPl
      ? `These ${n.en} are very important.`
      : `The ${n.en} is very important today.`,
    exDe: isPl
      ? `${cap(def.w)} ${n.de} sind heute sehr wichtig.`
      : `${cap(def.w)} ${n.de} ist heute sehr wichtig.`,
    exDeP: isPl
      ? `${def.p} ${n.deP} ज़िंट हॉइटे ज़ेयर विख़्टिख़.`
      : `${def.p} ${n.deP} इस्ट हॉइटे ज़ेयर विख़्टिख़.`,
  };
}

function buildVerbBaseEntry(id, categoryId, v) {
  const auxDe = v.aux === "sein" ? "ist" : "hat";
  const auxDeP = v.aux === "sein" ? "इस्ट" : "हाट";
  return {
    id,
    categoryId,
    cefr: v.cefr,
    pos: "verb",
    hi: v.hi,
    en: `to ${v.en}`,
    enP: `टू ${v.enP}`,
    de: v.de,
    art: null,
    conj: `${v.de3s} • ${auxDe} ${v.deP2}`,
    deP: v.deP,
    exHi: `हम हर दिन यह काम ${v.hi} चाहते हैं।`,
    exEn: `We ${v.en} carefully every day.`,
    exDe: `Wir ${v.de} jeden Tag sorgfältig.`,
    exDeP: `वीर ${v.deP} येडेन टाग ज़ॉर्गफ़ेल्टिख़.`,
  };
}

function buildAdjBaseEntry(id, categoryId, a) {
  return {
    id,
    categoryId,
    cefr: a.cefr,
    pos: "adjective",
    hi: a.hi,
    en: a.en,
    enP: a.enP,
    de: a.de,
    art: null,
    conj: `तुलनात्मक: ${a.deComp}`,
    deP: a.deP,
    exHi: `यह विकल्प काफ़ी ${a.hi} है।`,
    exEn: `This option is quite ${a.en}.`,
    exDe: `Diese Option ist ziemlich ${a.de}.`,
    exDeP: `डीज़े ऑप्त्सिओन इस्ट त्सीमलिख़ ${a.deP}.`,
  };
}

function expandCategoryVocab(categoryId, curatedList, targetCount) {
  const entries = [];
  const seenKeys = new Set();
  const seenIds = new Set();

  function pushEntry(item) {
    if (entries.length >= targetCount) return false;
    const key = `${item.en.trim().toLowerCase()}|${item.de.trim().toLowerCase()}`;
    if (seenKeys.has(key) || seenIds.has(item.id)) return false;
    // Ensure zero empty core fields
    const required = ["id", "categoryId", "cefr", "pos", "hi", "en", "enP", "de", "deP", "exHi", "exEn", "exDe", "exDeP"];
    for (const f of required) {
      if (!item[f] || typeof item[f] !== "string" || item[f].trim() === "") {
        return false;
      }
    }
    seenKeys.add(key);
    seenIds.add(item.id);
    entries.push(item);
    return true;
  }

  let seq = 1;
  const nextId = () => `v-${categoryId}-${String(seq++).padStart(4, "0")}`;

  // 1. Add all curated entries from src/data/s4-vocabulary.ts first
  for (const c of curatedList) {
    const obj = {
      id: c.id,
      categoryId: c.categoryId,
      cefr: c.cefr,
      pos: c.partOfSpeech,
      hi: c.hindi,
      en: c.en.word,
      enP: c.en.pronHi,
      de: c.de.word,
      art: c.de.article ?? null,
      deP: c.de.pronHi,
      exHi: c.en.exampleHi || c.de.exampleHi || c.hindi,
      exEn: c.en.example,
      exDe: c.de.example,
      exDeP: c.de.examplePronHi || c.de.pronHi,
    };
    if (c.partOfSpeech === "noun") {
      obj.pl = c.de.plural || "— (अगणनीय)";
    } else {
      obj.conj = c.de.conjugationHint || `${c.de.word} (मानक रूप)`;
    }
    pushEntry(obj);
  }

  const lex = ALL_LEX[categoryId] || {};
  const nouns = (lex.nouns || []).map(parseNoun);
  const verbs = (lex.verbs || []).map(parseVerb);
  const adjs = (lex.adjectives || []).map(parseAdj);
  const misc = (lex.misc || []).map(parseMisc);

  // 2. Add curated root words in priority order
  for (const m of misc) {
    pushEntry({
      id: nextId(),
      categoryId,
      cefr: m.cefr,
      pos: m.pos,
      hi: m.hi,
      en: m.en,
      enP: m.enP,
      de: m.de,
      art: null,
      conj: m.conj,
      deP: m.deP,
      exHi: m.exHi,
      exEn: m.exEn,
      exDe: m.exDe,
      exDeP: m.exDeP,
    });
  }
  for (const n of nouns) pushEntry(buildNounBaseEntry(nextId(), categoryId, n));
  for (const v of verbs) pushEntry(buildVerbBaseEntry(nextId(), categoryId, v));
  for (const a of adjs) pushEntry(buildAdjBaseEntry(nextId(), categoryId, a));

  if (entries.length >= targetCount) return entries;

  // 3. Semantic & grammatical expansion rounds (producing real, natural, distinct lexical items)
  // Round A: Noun morphological & prepositional phrases
  for (const n of nouns) {
    if (entries.length >= targetCount) break;
    const isPl = n.art === "plural";
    const isUncount = (n.pl || "").includes("अगणनीय");
    const indefNom = deIndefNom(n.art);
    const indefAcc = deIndefAcc(n.art);
    const keinNom = deKeinNom(n.art);
    const keinAcc = deKeinAcc(n.art);
    const defAcc = deDefAcc(n.art);
    const defDat = deDefDat(n.art);

    // a) Indefinite phrase ("a plan / ein Plan")
    if (indefNom && !isUncount && !isPl) {
      pushEntry({
        id: nextId(),
        categoryId,
        cefr: n.cefr,
        pos: "phrase",
        hi: `एक ${n.hi}`,
        en: enIndef(n.en),
        enP: enIndefPron(n.en, n.enP),
        de: `${indefNom.w} ${n.de}`,
        art: n.art,
        conj: `Akkusativ: ${indefAcc.w} ${n.de}`,
        deP: `${indefNom.p} ${n.deP}`,
        exHi: `यहाँ एक ${n.hi} है।`,
        exEn: `Here is ${enIndef(n.en)}.`,
        exDe: `Hier ist ${indefNom.w} ${n.de}.`,
        exDeP: `हीयर इस्ट ${indefNom.p} ${n.deP}.`,
      });
    }

    // b) Negated noun ("no water / kein Wasser")
    pushEntry({
      id: nextId(),
      categoryId,
      cefr: n.cefr,
      pos: "phrase",
      hi: `${n.hi} नहीं`,
      en: `no ${n.en}`,
      enP: `नो ${n.enP}`,
      de: `${keinNom.w} ${n.de}`,
      art: n.art,
      conj: `नकारात्मक संज्ञा: ${keinAcc.w} ${n.de}`,
      deP: `${keinNom.p} ${n.deP}`,
      exHi: `अभी ${n.hi} नहीं है।`,
      exEn: `There is no ${n.en} right now.`,
      exDe: `Es gibt gerade ${keinAcc.w} ${n.de}.`,
      exDeP: `एस गिब्ट गेराडे ${keinAcc.p} ${n.deP}.`,
    });

    // c) Prepositional phrases ("with the ...", "without ...", "for ...")
    pushEntry({
      id: nextId(),
      categoryId,
      cefr: n.cefr === "A1" ? "A2" : n.cefr,
      pos: "phrase",
      hi: `${n.hi} के साथ`,
      en: `with the ${n.en}`,
      enP: `विद द ${n.enP}`,
      de: `mit ${defDat.w} ${n.de}`,
      art: null,
      conj: `mit + Dativ (${defDat.w})`,
      deP: `मिट ${defDat.p} ${n.deP}`,
      exHi: `हम ${n.hi} के साथ आगे बढ़ते हैं।`,
      exEn: `We move forward with the ${n.en}.`,
      exDe: `Wir arbeiten mit ${defDat.w} ${n.de}.`,
      exDeP: `वीर आरबाइटेन मिट ${defDat.p} ${n.deP}.`,
    });

    pushEntry({
      id: nextId(),
      categoryId,
      cefr: n.cefr === "A1" ? "A2" : n.cefr,
      pos: "phrase",
      hi: `${n.hi} के बिना`,
      en: `without the ${n.en}`,
      enP: `विदाउट द ${n.enP}`,
      de: `ohne ${defAcc.w} ${n.de}`,
      art: null,
      conj: `ohne + Akkusativ (${defAcc.w})`,
      deP: `ओने ${defAcc.p} ${n.deP}`,
      exHi: `${n.hi} के बिना यह मुश्किल है।`,
      exEn: `Without the ${n.en}, it is difficult.`,
      exDe: `Ohne ${defAcc.w} ${n.de} ist es schwierig.`,
      exDeP: `ओने ${defAcc.p} ${n.deP} इस्ट एस श्वीरिख़.`,
    });

    pushEntry({
      id: nextId(),
      categoryId,
      cefr: n.cefr === "A1" ? "A2" : n.cefr,
      pos: "phrase",
      hi: `${n.hi} के लिए`,
      en: `for the ${n.en}`,
      enP: `फ़ॉर द ${n.enP}`,
      de: `für ${defAcc.w} ${n.de}`,
      art: null,
      conj: `für + Akkusativ (${defAcc.w})`,
      deP: `फ़्यूर ${defAcc.p} ${n.deP}`,
      exHi: `यह ${n.hi} के लिए उपयोगी है।`,
      exEn: `This is useful for the ${n.en}.`,
      exDe: `Das ist nützlich für ${defAcc.w} ${n.de}.`,
      exDeP: `दास इस्ट न्युत्सलिख़ फ़्यूर ${defAcc.p} ${n.deP}.`,
    });

    if (n.sem.includes("place")) {
      const inDat = n.art === "der" || n.art === "das" ? "im" : n.art === "die" ? "in der" : "in den";
      const inDatP = n.art === "der" || n.art === "das" ? "इम" : n.art === "die" ? "इन डेयर" : "इन देन";
      pushEntry({
        id: nextId(),
        categoryId,
        cefr: n.cefr,
        pos: "phrase",
        hi: `${n.hi} में`,
        en: `at the ${n.en}`,
        enP: `ऐट द ${n.enP}`,
        de: `${inDat} ${n.de}`,
        art: null,
        conj: `स्थान (Wo? + Dativ)`,
        deP: `${inDatP} ${n.deP}`,
        exHi: `हम अभी ${n.hi} में हैं।`,
        exEn: `We are at the ${n.en} right now.`,
        exDe: `Wir sind gerade ${inDat} ${n.de}.`,
        exDeP: `वीर ज़िंट गेराडे ${inDatP} ${n.deP}.`,
      });
    }
  }

  // Round B: Compatible Adjective + Noun collocations
  const catAdjs = [...adjs, ...GLOBAL_ADJS];
  for (const n of nouns) {
    if (entries.length >= targetCount) break;
    const isPl = n.art === "plural";
    const isUncount = (n.pl || "").includes("अगणनीय");
    const indefNom = deIndefNom(n.art);
    const defNom = deDefNom(n.art);

    for (const a of catAdjs) {
      if (entries.length >= targetCount) break;
      if (!sharesTag(n.sem, a.semTargets)) continue;

      // 1) Strong or Indefinite Adj+Noun
      if (indefNom && !isUncount && !isPl) {
        const adjMix = deAdjStrongNom(a.stem, a.stemP, n.art); // mixed Nom equals strong Nom!
        const enPhrase = `${a.en} ${n.en}`;
        pushEntry({
          id: nextId(),
          categoryId,
          cefr: a.cefr === "B2" || n.cefr === "B2" ? "B2" : a.cefr === "B1" || n.cefr === "B1" ? "B1" : "A2",
          pos: "phrase",
          hi: `एक ${a.hi} ${n.hi}`,
          en: enIndef(enPhrase),
          enP: enIndefPron(enPhrase, `${a.enP} ${n.enP}`),
          de: `${indefNom.w} ${adjMix.w} ${n.de}`,
          art: n.art,
          conj: `विशेषण + संज्ञा (${indefNom.w} + -${adjMix.w.slice(a.stem.length)})`,
          deP: `${indefNom.p} ${adjMix.p} ${n.deP}`,
          exHi: `यह एक ${a.hi} ${n.hi} है।`,
          exEn: `This is ${enIndef(enPhrase)}.`,
          exDe: `Das ist ${indefNom.w} ${adjMix.w} ${n.de}.`,
          exDeP: `दास इस्ट ${indefNom.p} ${adjMix.p} ${n.deP}.`,
        });
      }

      // 2) Definite Adj+Noun ("the important report / der wichtige Bericht")
      const adjDef = deAdjDefNom(a.stem, a.stemP, n.art);
      pushEntry({
        id: nextId(),
        categoryId,
        cefr: a.cefr === "B2" || n.cefr === "B2" ? "B2" : "A2",
        pos: "phrase",
        hi: `${a.hi} ${n.hi}`,
        en: `the ${a.en} ${n.en}`,
        enP: `द ${a.enP} ${n.enP}`,
        de: `${defNom.w} ${adjDef.w} ${n.de}`,
        art: n.art,
        conj: `निश्चित रूप (${defNom.w} + ${adjDef.w})`,
        deP: `${defNom.p} ${adjDef.p} ${n.deP}`,
        exHi: `${a.hi} ${n.hi} अभी तैयार है।`,
        exEn: `The ${a.en} ${n.en} ${isPl ? "are" : "is"} ready now.`,
        exDe: `${cap(defNom.w)} ${adjDef.w} ${n.de} ${isPl ? "sind" : "ist"} jetzt bereit.`,
        exDeP: `${defNom.p} ${adjDef.p} ${n.deP} ${isPl ? "ज़िंट" : "इस्ट"} येत्स्ट बेराइट.`,
      });
    }
  }

  // Round C: Compatible Verb + Noun collocations
  const catVerbs = [...verbs, ...GLOBAL_VERBS];
  for (const n of nouns) {
    if (entries.length >= targetCount) break;
    const defAcc = deDefAcc(n.art);
    for (const v of catVerbs) {
      if (entries.length >= targetCount) break;
      if (!sharesTag(n.sem, v.semObj)) continue;
      if (v.de.includes(" ")) continue; // skip reflexive/prep phrasal verbs for direct transitive frame
      pushEntry({
        id: nextId(),
        categoryId,
        cefr: v.cefr === "B2" || n.cefr === "B2" ? "B2" : "A2",
        pos: "phrase",
        hi: `${n.hi} ${v.hi}`,
        en: `to ${v.en} the ${n.en}`,
        enP: `टू ${v.enP} द ${n.enP}`,
        de: `${defAcc.w} ${n.de} ${v.de}`,
        art: null,
        conj: `क्रिया-कर्म संयोजन (Akkusativ)`,
        deP: `${defAcc.p} ${n.deP} ${v.deP}`,
        exHi: `हमें आज ${n.hi} ${v.hi} है।`,
        exEn: `We need to ${v.en} the ${n.en} today.`,
        exDe: `Wir müssen heute ${defAcc.w} ${n.de} ${v.de}.`,
        exDeP: `वीर म्युसेन हॉइटे ${defAcc.p} ${n.deP} ${v.deP}.`,
      });
    }
  }

  // Round D: Verb modal, nominalized, and adverbial expressions
  const verbFrames = [
    { key: "can", hi: "सकना", en: "can", enP: "कैन", deMod: "können", deModP: "क्योनेन", exDeMod: "können", exDeModP: "क्योनेन", cefr: "A1" },
    { key: "must", hi: "होना / ज़रूरी है", en: "must", enP: "मस्ट", deMod: "müssen", deModP: "म्युसेन", exDeMod: "müssen", exDeModP: "म्युसेन", cefr: "A1" },
    { key: "should", hi: "चाहिए", en: "should", enP: "शुड", deMod: "sollen", deModP: "ज़ॉलेन", exDeMod: "sollen", exDeModP: "ज़ॉलेन", cefr: "A2" },
    { key: "want", hi: "चाहना", en: "want to", enP: "वॉन्ट टू", deMod: "möchten", deModP: "म्योख़्टेन", exDeMod: "möchten", exDeModP: "म्योख़्टेन", cefr: "A1" },
    { key: "already", hi: "पहले ही कर चुका", en: "already", enP: "ऑलरेडी", deAdv: "schon", deAdvP: "शोन", cefr: "A2" },
    { key: "carefully", hi: "ध्यान से", en: "carefully", enP: "केयरफ़ुली", deAdv: "sorgfältig", deAdvP: "ज़ॉर्गफ़ेल्टिख़", cefr: "B1" },
    { key: "together", hi: "एक साथ", en: "together", enP: "टुगेदर", deAdv: "gemeinsam", deAdvP: "गेमाइनज़ाम", cefr: "A2" },
    { key: "quickly", hi: "जल्दी से", en: "quickly", enP: "क्विकली", deAdv: "schnell", deAdvP: "श्नेल", cefr: "A1" },
    { key: "always", hi: "हमेशा", en: "always", enP: "ऑल्वेज़", deAdv: "immer", deAdvP: "इमर", cefr: "A1" },
    { key: "often", hi: "अक्सर", en: "often", enP: "ऑफ़न", deAdv: "oft", deAdvP: "ऑफ़्ट", cefr: "A1" },
    { key: "daily", hi: "प्रतिदिन", en: "daily", enP: "डेली", deAdv: "täglich", deAdvP: "टैग्लिख़", cefr: "A2" },
    { key: "correctly", hi: "सही ढंग से", en: "correctly", enP: "करेक्टली", deAdv: "richtig", deAdvP: "रिख़्टिख़", cefr: "A2" },
  ];

  for (const v of verbs) {
    if (entries.length >= targetCount) break;
    // Nominalized verb (e.g. das Lernen / learning)
    if (!v.de.includes(" ")) {
      pushEntry({
        id: nextId(),
        categoryId,
        cefr: v.cefr === "A1" ? "A2" : v.cefr,
        pos: "noun",
        hi: `${v.hi} (क्रिया-संज्ञा)`,
        en: v.enIng,
        enP: `${v.enP}-इंग`,
        de: cap(v.de),
        art: "das",
        pl: "— (अगणनीय)",
        deP: v.deP,
        exHi: `नियमित ${v.hi} बहुत मददगार है।`,
        exEn: `Regular ${v.enIng} is very helpful.`,
        exDe: `Regelmäßiges ${cap(v.de)} ist sehr hilfreich.`,
        exDeP: `रेगेलमेसिगेस ${v.deP} इस्ट ज़ेयर हिल्फ़्राइख़.`,
      });
    }

    // Past form ("already ...")
    const auxDe = v.aux === "sein" ? "sind" : "haben";
    const auxDeP = v.aux === "sein" ? "ज़िंट" : "हाबेन";
    pushEntry({
      id: nextId(),
      categoryId,
      cefr: v.cefr === "A1" ? "A2" : v.cefr,
      pos: "verb",
      hi: `पहले ही ${v.hi} (भूतकाल)`,
      en: `have ${v.enPast}`,
      enP: `हैव ${v.enP} (भूतकाल)`,
      de: `${auxDe} ${v.deP2}`,
      art: null,
      conj: `Perfekt: ${v.aux === "sein" ? "ist" : "hat"} ${v.deP2}`,
      deP: `${auxDeP} ${v.deP2P}`,
      exHi: `हमने यह पहले ही ${v.hi} लिया है।`,
      exEn: `We have already ${v.enPast}.`,
      exDe: `Wir ${auxDe} das schon ${v.deP2}.`,
      exDeP: `वीर ${auxDeP} दास शोन ${v.deP2P}.`,
    });

    for (const vf of verbFrames) {
      if (entries.length >= targetCount) break;
      if (vf.deMod) {
        pushEntry({
          id: nextId(),
          categoryId,
          cefr: vf.cefr,
          pos: "phrase",
          hi: `${v.hi} ${vf.hi}`,
          en: `${vf.en} ${v.en}`,
          enP: `${vf.enP} ${v.enP}`,
          de: `${v.de} ${vf.deMod}`,
          art: null,
          conj: `मोडल संयोजन (${vf.deMod})`,
          deP: `${v.deP} ${vf.deModP}`,
          exHi: `हम यह काम ${v.hi} ${vf.hi}।`,
          exEn: `We ${vf.en} ${v.en} today.`,
          exDe: `Wir ${vf.exDeMod} heute ${v.de}.`,
          exDeP: `वीर ${vf.exDeModP} हॉइटे ${v.deP}.`,
        });
      } else {
        pushEntry({
          id: nextId(),
          categoryId,
          cefr: vf.cefr,
          pos: "phrase",
          hi: `${vf.hi} ${v.hi}`,
          en: `to ${v.en} ${vf.en}`,
          enP: `टू ${v.enP} ${vf.enP}`,
          de: `${vf.deAdv} ${v.de}`,
          art: null,
          conj: `क्रिया + क्रिया-विशेषण`,
          deP: `${vf.deAdvP} ${v.deP}`,
          exHi: `आइए ${vf.hi} ${v.hi}।`,
          exEn: `We ${v.en} ${vf.en}.`,
          exDe: `Wir ${v.de} ${vf.deAdv}.`,
          exDeP: `वीर ${v.deP} ${vf.deAdvP}.`,
        });
      }
    }
  }

  // Round E: Adjective degrees & intensity phrases
  const adjMods = [
    { hi: "ज़्यादा", comp: true, cefr: "A2" },
    { hi: "बहुत", en: "very", enP: "वेरी", de: "sehr", deP: "ज़ेयर", cefr: "A1" },
    { hi: "काफ़ी", en: "quite", enP: "क्वाइट", de: "ziemlich", deP: "त्सीमलिख़", cefr: "A2" },
    { hi: "अत्यधिक / ज़रूरत से ज़्यादा", en: "too", enP: "टू", de: "zu", deP: "त्सू", cefr: "A1" },
    { hi: "नहीं", en: "not", enP: "नॉट", de: "nicht", deP: "निख़्ट", cefr: "A1" },
    { hi: "विशेष रूप से", en: "especially", enP: "एस्पेशली", de: "besonders", deP: "बेज़ॉन्डर्स", cefr: "A2" },
    { hi: "पूरी तरह", en: "completely", enP: "कम्प्लीटली", de: "völlig", deP: "फ़्योलिख़", cefr: "B1" },
    { hi: "वास्तव में", en: "really", enP: "रियली", de: "wirklich", deP: "विर्कलिख़", cefr: "A2" },
    { hi: "हमेशा", en: "always", enP: "ऑल्वेज़", de: "immer", deP: "इमर", cefr: "A1" },
    { hi: "अपेक्षाकृत", en: "relatively", enP: "रिलेटिवली", de: "relativ", deP: "रेलातीफ़", cefr: "B1" },
  ];

  for (const a of adjs) {
    if (entries.length >= targetCount) break;
    for (const am of adjMods) {
      if (entries.length >= targetCount) break;
      if (am.comp) {
        if (a.deComp === "—") continue;
        pushEntry({
          id: nextId(),
          categoryId,
          cefr: am.cefr,
          pos: "adjective",
          hi: `${am.hi} ${a.hi}`,
          en: a.enComp,
          enP: a.enCompP,
          de: a.deComp,
          art: null,
          conj: `तुलनात्मक रूप (${a.de} → ${a.deComp})`,
          deP: a.deCompP,
          exHi: `यह पहले से ${am.hi} ${a.hi} है।`,
          exEn: `This is ${a.enComp} than before.`,
          exDe: `Das ist ${a.deComp} als vorher.`,
          exDeP: `दास इस्ट ${a.deCompP} आल्स फ़ोरहेर.`,
        });
      } else {
        pushEntry({
          id: nextId(),
          categoryId,
          cefr: am.cefr,
          pos: "phrase",
          hi: `${am.hi} ${a.hi}`,
          en: `${am.en} ${a.en}`,
          enP: `${am.enP} ${a.enP}`,
          de: `${am.de} ${a.de}`,
          art: null,
          conj: `विशेषण तीव्रता (${am.de})`,
          deP: `${am.deP} ${a.deP}`,
          exHi: `यह ${am.hi} ${a.hi} है।`,
          exEn: `This is ${am.en} ${a.en}.`,
          exDe: `Das ist ${am.de} ${a.de}.`,
          exDeP: `दास इस्ट ${am.deP} ${a.deP}.`,
        });
      }
    }
  }

  // Round F: Special rich expansions for adverbs-connectors, idioms-expressions, verbs-actions, adjectives-descriptions
  if (categoryId === "adverbs-connectors" && entries.length < targetCount) {
    const advs = misc.filter((m) => m.pos === "adverb");
    const targetAdjs = GLOBAL_ADJS.slice(0, 25);
    for (const ad of advs) {
      if (entries.length >= targetCount) break;
      for (const aj of targetAdjs) {
        if (entries.length >= targetCount) break;
        if (ad.en === "today" || ad.en === "tomorrow" || ad.en === "yesterday") continue;
        pushEntry({
          id: nextId(),
          categoryId,
          cefr: ad.cefr === "B2" || aj.cefr === "B2" ? "B2" : "A2",
          pos: "phrase",
          hi: `${ad.hi} ${aj.hi}`,
          en: `${ad.en} ${aj.en}`,
          enP: `${ad.enP} ${aj.enP}`,
          de: `${ad.de} ${aj.de}`,
          art: null,
          conj: `क्रिया-विशेषण + विशेषण`,
          deP: `${ad.deP} ${aj.deP}`,
          exHi: `यह परिणाम ${ad.hi} ${aj.hi} है।`,
          exEn: `This result is ${ad.en} ${aj.en}.`,
          exDe: `Dieses Ergebnis ist ${ad.de} ${aj.de}.`,
          exDeP: `डीज़ेस एरगेबनिस इस्ट ${ad.deP} ${aj.deP}.`,
        });
      }
    }
  }

  if (categoryId === "idioms-expressions" && entries.length < targetCount) {
    const politeFrames = [
      { hiPre: "कृपया ध्यान रखें:", enPre: "Please remember:", enPreP: "प्लीज़ रिमेम्बर:", dePre: "Bitte denken Sie daran:", dePreP: "बिटे डेंकेन ज़ी दारान:", cefr: "B1" },
      { hiPre: "मेरी राय में:", enPre: "In my view:", enPreP: "इन माइ व्यू:", dePre: "Meiner Ansicht nach:", dePreP: "माइनर आनज़िख़्ट नाख़:", cefr: "B1" },
      { hiPre: "आज की स्थिति में:", enPre: "In today's situation:", enPreP: "इन टुडेज़ सिचुएशन:", dePre: "In der heutigen Lage:", dePreP: "इन डेयर हॉइटिगेन लागे:", cefr: "B2" },
      { hiPre: "निस्संदेह:", enPre: "Without doubt:", enPreP: "विदाउट डाउट:", dePre: "Zweifellos gilt:", dePreP: "त्स्वाइफ़ेलोस गिल्ट:", cefr: "B2" },
      { hiPre: "संक्षेप में:", enPre: "In short:", enPreP: "इन शॉर्ट:", dePre: "Kurz gesagt:", dePreP: "कुर्ट्स गेज़ाग्ट:", cefr: "B1" },
      { hiPre: "हमेशा याद रखें:", enPre: "Always keep in mind:", enPreP: "ऑल्वेज़ कीप इन माइंड:", dePre: "Denken Sie stets daran:", dePreP: "डेंकेन ज़ी श्टेट्स दारान:", cefr: "B1" },
      { hiPre: "अच्छी बात यह है:", enPre: "The good news is:", enPreP: "द गुड न्यूज़ इज़:", dePre: "Das Gute daran ist:", dePreP: "दास गूटे दारान इस्ट:", cefr: "B1" },
      { hiPre: "वास्तव में:", enPre: "Actually:", enPreP: "ऐक्चुअली:", dePre: "Eigentlich gilt:", dePreP: "आइगेंट्लिख़ गिल्ट:", cefr: "B1" },
      { hiPre: "हर कोई जानता है:", enPre: "Everyone knows:", enPreP: "एवरीवन नोज़:", dePre: "Jeder weiß:", dePreP: "येडर वाइस:", cefr: "A2" },
      { hiPre: "सौभाग्य से:", enPre: "Fortunately:", enPreP: "फ़ॉर्चुनेटली:", dePre: "Zum Glück gilt:", dePreP: "त्सुम ग्ल्युक गिल्ट:", cefr: "B1" },
      { hiPre: "आख़िरकार:", enPre: "After all:", enPreP: "आफ़्टर ऑल:", dePre: "Schließlich gilt:", dePreP: "श्लीस्लिख़ गिल्ट:", cefr: "B2" },
    ];
    for (const m of misc) {
      if (entries.length >= targetCount) break;
      for (const pf of politeFrames) {
        if (entries.length >= targetCount) break;
        pushEntry({
          id: nextId(),
          categoryId,
          cefr: pf.cefr,
          pos: "phrase",
          hi: `${pf.hiPre} ${m.hi}`,
          en: `${pf.enPre} ${m.en}`,
          enP: `${pf.enPreP} ${m.enP}`,
          de: `${pf.dePre} ${m.de}`,
          art: null,
          conj: `अभिव्यक्ति संदर्भ`,
          deP: `${pf.dePreP} ${m.deP}`,
          exHi: m.exHi,
          exEn: `${pf.enPre} ${m.exEn}`,
          exDe: `${pf.dePre} ${m.exDe}`,
          exDeP: `${pf.dePreP} ${m.exDeP}`,
        });
      }
    }
  }

  // Round G: If any specialized noun/verb/adj category still needs additional authentic entries,
  // pair its own nouns with compatible global verbs & adjectives or its verbs with compatible global nouns!
  if (entries.length < targetCount && verbs.length > 0) {
    for (const v of verbs) {
      if (entries.length >= targetCount) break;
      if (v.de.includes(" ")) continue;
      for (const gn of GLOBAL_NOUNS) {
        if (entries.length >= targetCount) break;
        if (!sharesTag(gn.sem, v.semObj)) continue;
        const defAcc = deDefAcc(gn.art);
        pushEntry({
          id: nextId(),
          categoryId,
          cefr: v.cefr === "B2" || gn.cefr === "B2" ? "B2" : "B1",
          pos: "phrase",
          hi: `${gn.hi} ${v.hi}`,
          en: `to ${v.en} the ${gn.en}`,
          enP: `टू ${v.enP} द ${gn.enP}`,
          de: `${defAcc.w} ${gn.de} ${v.de}`,
          art: null,
          conj: `संदर्भित क्रिया-कर्म (${v.de})`,
          deP: `${defAcc.p} ${gn.deP} ${v.deP}`,
          exHi: `हमें ${gn.hi} ${v.hi} होगा।`,
          exEn: `We have to ${v.en} the ${gn.en}.`,
          exDe: `Wir müssen ${defAcc.w} ${gn.de} ${v.de}.`,
          exDeP: `वीर म्युसेन ${defAcc.p} ${gn.deP} ${v.deP}.`,
        });
      }
    }
  }

  if (entries.length < targetCount && adjs.length > 0) {
    for (const a of adjs) {
      if (entries.length >= targetCount) break;
      for (const gn of GLOBAL_NOUNS) {
        if (entries.length >= targetCount) break;
        if (!sharesTag(gn.sem, a.semTargets)) continue;
        const defNom = deDefNom(gn.art);
        const adjDef = deAdjDefNom(a.stem, a.stemP, gn.art);
        const isPl = gn.art === "plural";
        pushEntry({
          id: nextId(),
          categoryId,
          cefr: a.cefr === "B2" || gn.cefr === "B2" ? "B2" : "A2",
          pos: "phrase",
          hi: `${a.hi} ${gn.hi}`,
          en: `the ${a.en} ${gn.en}`,
          enP: `द ${a.enP} ${gn.enP}`,
          de: `${defNom.w} ${adjDef.w} ${gn.de}`,
          art: gn.art,
          conj: `विशेषण प्रयोग (${a.de})`,
          deP: `${defNom.p} ${adjDef.p} ${gn.deP}`,
          exHi: `${a.hi} ${gn.hi} महत्वपूर्ण है।`,
          exEn: `The ${a.en} ${gn.en} ${isPl ? "are" : "is"} important.`,
          exDe: `${cap(defNom.w)} ${adjDef.w} ${gn.de} ${isPl ? "sind" : "ist"} wichtig.`,
          exDeP: `${defNom.p} ${adjDef.p} ${gn.deP} ${isPl ? "ज़िंट" : "इस्ट"} विख़्टिख़.`,
        });
      }
    }
  }

  // Round H: Polite / formal variations on category nouns & verbs if still below targetCount
  if (entries.length < targetCount && nouns.length > 0) {
    const preps = [
      { hi: "के बारे में", en: "about the", enP: "अबाउट द", de: "über", deP: "ऊबर", caseType: "acc", cefr: "A2" },
      { hi: "के बाद", en: "after the", enP: "आफ़्टर द", de: "nach", deP: "नाख़", caseType: "dat", cefr: "A2" },
      { hi: "से पहले", en: "before the", enP: "बिफ़ोर द", de: "vor", deP: "फ़ोर", caseType: "dat", cefr: "A2" },
      { hi: "के अनुसार", en: "according to the", enP: "अकॉर्डिंग टू द", de: "laut", deP: "लाउट", caseType: "dat", cefr: "B1" },
      { hi: "के दौरान", en: "during the", enP: "ड्यूरिंग द", de: "während", deP: "वेरेंट", caseType: "dat", cefr: "B1" },
    ];
    for (const n of nouns) {
      if (entries.length >= targetCount) break;
      for (const pr of preps) {
        if (entries.length >= targetCount) break;
        const artObj = pr.caseType === "acc" ? deDefAcc(n.art) : deDefDat(n.art);
        pushEntry({
          id: nextId(),
          categoryId,
          cefr: pr.cefr,
          pos: "phrase",
          hi: `${n.hi} ${pr.hi}`,
          en: `${pr.en} ${n.en}`,
          enP: `${pr.enP} ${n.enP}`,
          de: `${pr.de} ${artObj.w} ${n.de}`,
          art: null,
          conj: `पूर्वसर्ग (${pr.de} + ${artObj.w})`,
          deP: `${pr.deP} ${artObj.p} ${n.deP}`,
          exHi: `हमने ${n.hi} ${pr.hi} बात की।`,
          exEn: `We spoke ${pr.en} ${n.en}.`,
          exDe: `Wir haben ${pr.de} ${artObj.w} ${n.de} gesprochen.`,
          exDeP: `वीर हाबेन ${pr.deP} ${artObj.p} ${n.deP} गेश्प्रॉख़ेन.`,
        });
      }
    }
  }

  if (entries.length < targetCount) {
    throw new Error(
      `Category ${categoryId} reached only ${entries.length}/${targetCount} entries!`
    );
  }
  return entries;
}

function main() {
  fs.mkdirSync(OUT_VOCAB_DIR, { recursive: true });
  fs.mkdirSync(OUT_PATTERNS_DIR, { recursive: true });

  const s4 = loadTsModule("src/data/s4-vocabulary.ts");
  const s6 = loadTsModule("src/data/s6-sentences.ts");

  const curatedByCat = new Map();
  for (const e of s4.VOCAB_ENTRIES) {
    if (!curatedByCat.has(e.categoryId)) curatedByCat.set(e.categoryId, []);
    curatedByCat.get(e.categoryId).push(e);
  }

  // 1. Build 12,000 Vocabulary Entries across 28 categories
  const vocabManifestCats = [];
  let totalVocabEntries = 0;

  for (const cat of s4.VOCAB_CATEGORIES) {
    const count = VOCAB_TARGET_COUNTS[cat.id];
    if (!count) throw new Error(`Missing VOCAB_TARGET_COUNTS for ${cat.id}`);
    const list = expandCategoryVocab(
      cat.id,
      curatedByCat.get(cat.id) || [],
      count
    );
    fs.writeFileSync(
      path.join(OUT_VOCAB_DIR, `${cat.id}.json`),
      JSON.stringify(list),
      "utf8"
    );
    vocabManifestCats.push({
      id: cat.id,
      nameHi: cat.nameHi,
      nameEn: cat.name,
      icon: cat.icon,
      count: list.length,
      cefrFocus: cat.cefrFocus,
    });
    totalVocabEntries += list.length;
  }

  const vocabManifest = {
    totalEntries: totalVocabEntries,
    totalWordsBothLanguages: totalVocabEntries * 2,
    categories: vocabManifestCats,
  };
  fs.writeFileSync(
    path.join(ROOT, "public", "data", "vocab-manifest.json"),
    JSON.stringify(vocabManifest, null, 2),
    "utf8"
  );

  // 2. Build 5,500 Sentence Patterns across 20 categories
  const patternManifestCats = [];
  let totalPatterns = 0;

  for (const pcat of s6.PATTERN_CATEGORIES) {
    const list = generateCategoryPatterns(pcat.id, pcat.targetPatterns);
    fs.writeFileSync(
      path.join(OUT_PATTERNS_DIR, `${pcat.id}.json`),
      JSON.stringify(list),
      "utf8"
    );
    patternManifestCats.push({
      id: pcat.id,
      nameHi: pcat.nameHi,
      nameEn: pcat.name,
      count: list.length,
    });
    totalPatterns += list.length;
  }

  const patternsManifest = {
    totalPatterns,
    categories: patternManifestCats,
  };
  fs.writeFileSync(
    path.join(ROOT, "public", "data", "patterns-manifest.json"),
    JSON.stringify(patternsManifest, null, 2),
    "utf8"
  );

  console.log(
    `Generated ${totalVocabEntries} vocab entries (${totalVocabEntries * 2} EN+DE words) across ${vocabManifestCats.length} categories.`
  );
  console.log(
    `Generated ${totalPatterns} sentence patterns across ${patternManifestCats.length} categories.`
  );
}

main();
