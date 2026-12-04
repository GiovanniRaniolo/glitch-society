import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const CORPUS_STOPWORDS = new Set([
  // English stopwords
  "the", "and", "that", "this", "with", "from", "have", "your", "what", "about",
  "they", "them", "there", "their", "been", "were", "will", "would", "could", "should",
  "into", "just", "like", "then", "than", "when", "where", "which", "while", "some",
  "more", "only", "over", "back", "down", "here", "know", "dont", "cant", "wont",
  "didnt", "isnt", "aint", "youre", "hes", "shes", "theyre", "going", "gonna",
  "yeah", "okay", "right", "well", "look", "come", "take", "make", "want", "need",
  "think", "tell", "said", "says", "very", "much", "good", "time",
  "is", "am", "are", "was", "be", "to", "of", "on", "at", "by", "for", "as", "an",
  "or", "if", "it", "my", "we", "he", "me", "us", "up", "do", "go", "so", "no", "in",
  "not", "you", "she", "him", "her", "his", "our", "out", "all", "but", "can", "did",
  "get", "got", "had", "has", "how", "its", "let", "now", "one", "see", "too", "two",
  "way", "who", "why", "yes", "yet", "off", "own", "any", "has", "was",
  // Italian articles, prepositions, pronouns, conjunctions & common filler verbs
  "il", "lo", "la", "le", "li", "un", "una", "uno", "gli",
  "di", "da", "su", "al", "ai", "de", "ad", "ed", "se", "ma", "ne",
  "mi", "ti", "si", "ci", "vi", "io", "tu", "ha", "ho", "fa", "va", "sa", "so", "ok",
  "del", "dei", "dal", "dai", "nel", "nei", "sul", "sui", "col", "coi", "con", "per",
  "tra", "fra", "che", "chi", "cui", "non", "piu", "mai", "gia", "ora", "poi", "qua",
  "della", "delle", "dello", "degli", "dalla", "dalle", "dallo", "dagli",
  "nella", "nelle", "nello", "negli", "sulla", "sulle", "sullo", "sugli",
  "alla", "alle", "allo", "agli",
  "mio", "mia", "miei", "mie", "tuo", "tua", "tuoi", "tue", "suo", "sua", "suoi", "sue",
  "nostro", "nostra", "nostri", "nostre", "vostro", "vostra", "vostri", "vostre",
  "come", "cosa", "cose", "sono", "siamo", "avete", "hanno", "hai", "era", "ero", "eri",
  "sei", "sia", "fai", "vai", "sta", "sto", "stai", "vuoi", "vuole", "puo", "puoi",
  "deve", "devo", "devi", "questo", "questa", "questi", "queste", "quello", "quella",
  "quelli", "quelle", "perche", "anche", "quando", "dove", "tutto", "tutta", "tutti",
  "tutte", "molto", "molti", "molte", "poco", "pochi", "poche", "sempre", "solo", "sola",
  "stato", "stata", "stati", "state", "essere", "avere", "fare", "dire", "oggi", "qui",
  "noi", "voi", "loro", "erano", "fatto", "fatta", "fatti", "fatte", "detto", "dice",
  "diceva", "dici", "dopo", "prima", "senza", "dentro", "fuori", "sopra", "sotto",
  "verso", "contro", "mentre", "ancora", "proprio", "quindi", "allora", "invece",
  "oppure", "quasi", "ogni", "altro", "altra", "altri", "altre", "stesso", "stessa",
  "abbiamo", "aveva", "avevo", "avevi", "eravamo", "qual", "quale", "quali", "quanto",
  "quanta", "quanti", "quante", "fine", "storia", "parte", "modo", "volta",
  "raccontami", "racconta", "parlami", "parla", "dimmi", "spiegami", "spiega",
  "battuta", "scena", "film", "episodio", "puntata", "copione", "domanda", "risposta",
]);

const IT_TO_EN_EXACT = {
  giudizio: ["judgment", "day", "august"],
  giorno: ["judgment", "day"],
  destino: ["fate", "future", "destiny"],
  futuro: ["future", "2029", "fate"],
  lacrime: ["cry", "tears"],
  fonderia: ["steel", "mill", "molten", "foundry"],
  acciaio: ["steel", "molten", "mill"],
  ospedale: ["pescadero", "hospital", "silberman", "ward"],
  manicomio: ["pescadero", "hospital", "silberman", "asylum"],
  cella: ["cell", "pescadero", "silberman"],
  dottor: ["doctor", "silberman"],
  dottore: ["doctor", "silberman"],
  ossa: ["bones", "215"],
  nastro: ["tape", "tapes", "recorder"],
  nastri: ["tape", "tapes", "recorder"],
  registratore: ["tape", "recorder"],
  segreteria: ["machine", "answering", "ginger", "phone"],
  voce: ["voice", "phone", "imitate", "mimic"],
  deepfake: ["voice", "mimic", "imitate", "phone"],
  parco: ["playground", "dream", "nuclear"],
  incubo: ["nightmare", "dream", "playground"],
  nucleare: ["nuclear", "blast", "august", "judgment"],
  bomba: ["bomb", "blast", "detonator"],
  detonatore: ["detonator", "dyson", "cyberdyne"],
  leucemia: ["leukemia", "baja", "mexico"],
  bara: ["coffin", "casket", "weapons", "vault"],
  ceneri: ["ashes", "mexico", "ocean", "sea"],
  messico: ["mexico", "baja", "enrique"],
  metallo: ["liquid", "metal", "polyalloy", "t1000"],
  liquido: ["liquid", "metal", "polyalloy"],
  braccio: ["arm", "chip", "cyberdyne", "vault"],
  processore: ["chip", "cpu", "processor", "neural", "dyson"],
  fabbrica: ["factory", "cyberdyne", "press", "hydraulic"],
  pressa: ["press", "hydraulic", "crushed"],
  scuola: ["school", "class", "ferguson", "crestview"],
  scuole: ["school", "class", "ferguson", "crestview"],
  classe: ["class", "school", "ferguson", "cameron"],
  banca: ["bank", "vault", "safe", "time"],
  cassetta: ["safe", "deposit", "bank", "vault"],
  tempo: ["time", "displacement", "machine"],
  cameriera: ["waitress", "big", "jeff", "chuck", "carla"],
  ristorante: ["waitress", "big", "jeff", "burger"],
  coinquilina: ["roommate", "ginger", "matt", "pugsley"],
  iguana: ["pugsley", "iguana", "lizard"],
  spalla: ["shoulder", "stitch", "room", "kyle"],
  stanza: ["room", "motel", "tiki", "kyle"],
  motel: ["motel", "room", "tiki", "kyle"],
  casa: ["house", "home"],
  armi: ["weapons", "guns", "shotgun", "rifle", "enrique"],
  fucile: ["shotgun", "rifle", "weapon", "gun"],
  pistola: ["gun", "pistol", "shoot", "trigger"],
  grilletto: ["trigger", "dyson", "shoot", "kill"],
  macchina: ["machine", "terminator", "skynet", "computer"],
  macchine: ["machines", "skynet", "terminator", "war"],
  robot: ["terminator", "cyborg", "machine", "endoskeleton"],
  controllo: ["control", "trust", "skynet", "override"],
  madre: ["mother", "mom", "sarah", "john"],
  figlio: ["son", "john", "boy", "protect"],
  padre: ["father", "dad", "kyle", "dyson"],
  famiglia: ["family", "tarissa", "danny", "dyson"],
  guerra: ["war", "resistance", "skynet", "soldiers"],
  resistenza: ["resistance", "kyle", "reese", "soldiers"],
  soldato: ["soldier", "kyle", "reese", "resistance"],
  scacchi: ["chess", "turk", "miles", "dyson"],
  turco: ["turk", "chess", "andy", "goode"],
  porto: ["port", "oakland", "coltan", "cargo"],
  coltan: ["coltan", "oakland", "park", "endoskeleton"],
  arresto: ["arrest", "aldridge", "prison", "jail", "charges"],
  prigione: ["prison", "jail", "cell", "aldridge"],
  prete: ["priest", "jail", "cell", "aldridge"],
  clinica: ["clinic", "bullet", "leg", "doctor"],
  proiettile: ["bullet", "leg", "wound", "clinic"],
  gamba: ["leg", "bullet", "wound", "clinic"],
  foto: ["photo", "polaroid", "picture"],
  polaroid: ["polaroid", "photo", "picture", "kyle"],
  vecchio: ["old", "obsolete", "pops", "guardian"],
  obsoleto: ["obsolete", "old", "pops"],
  lago: ["lake", "big", "bear", "1973", "pops"],
  deserto: ["desert", "enrique", "salceda", "mexico"],
  torio: ["thorium", "reactor", "grace", "rev9"],
  alcol: ["drink", "drunk", "alcohol", "bottle"],
  ubriacata: ["drunk", "drink", "august"],
  regole: ["rules", "house", "never", "stay"],
  nomi: ["names", "aliases", "jobs", "languages"],
  certificato: ["certificate", "death", "december", "2005"],
  messaggi: ["texts", "coordinates", "carl", "john"],
  coordinate: ["coordinates", "texts", "carl", "john"],
  paura: ["afraid", "scared", "fear"],
  tende: ["drapes", "curtains", "carl"],
  tenda: ["drapes", "curtains", "carl"],
  coltello: ["knife", "table", "fate"],
  tavolo: ["table", "knife", "fate"],
  occhiali: ["sunglasses", "shades"],
  polizia: ["police", "station", "precinct", "cops"],
  commissariato: ["police", "station", "precinct"],
  fiamme: ["fire", "flames", "nuclear"],
  bambini: ["kids", "children", "playground"],
};

const IT_TO_EN_PREFIXES = [
  ["piang", ["cry", "crying", "tears"]],
  ["lacrim", ["cry", "tears"]],
  ["telefon", ["phone", "call", "answering", "ginger"]],
  ["imit", ["mimic", "imitate", "voice", "phone"]],
  ["clon", ["voice", "mimic", "imitate", "phone"]],
  ["uccis", ["kill", "killed", "terminate", "press"]],
  ["uccid", ["kill", "terminate", "shoot", "dyson"]],
  ["spar", ["shoot", "shot", "trigger", "gun"]],
  ["fid", ["trust", "protect", "control"]],
  ["spegn", ["shut", "down", "stop", "switch"]],
  ["ferm", ["stop", "destroy", "shut"]],
  ["scegl", ["choose", "choice", "fate"]],
  ["scelt", ["choice", "choose", "fate"]],
  ["sogn", ["dream", "nightmare", "playground"]],
  ["chiam", ["call", "name"]],
  ["distrugg", ["destroy", "crush", "press"]],
  ["distrutt", ["destroyed", "crush", "press"]],
  ["bruci", ["burn", "fire", "cameron"]],
  ["scapp", ["run", "escape", "flee"]],
  ["fugg", ["escape", "run", "pescadero"]],
  ["dimentic", ["forget", "face", "remember"]],
  ["ricord", ["remember", "memory"]],
  ["morir", ["die", "death", "dead"]],
  ["mort", ["dead", "death", "died"]],
];

function expandItalianToken(tok) {
  const out = [];
  const exact = IT_TO_EN_EXACT[tok];
  if (exact) out.push(...exact);
  for (const [prefix, mapped] of IT_TO_EN_PREFIXES) {
    if (tok.startsWith(prefix)) out.push(...mapped);
  }
  return out;
}

export function tokenizeCorpus(text) {
  const normalized = String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\bt-(800|1000|888|x)\b/g, "t$1")
    .replace(/\brev-9\b/g, "rev9")
    .replace(/\bc-4\b/g, "c4")
    .replace(/[^a-z0-9\s]/g, " ");

  return normalized
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !CORPUS_STOPWORDS.has(w));
}

export function formatCorpusLabel(relPath) {
  const base = String(relPath || "").split("/").pop() || relPath;
  if (base.startsWith("01_the-terminator_1984") && base.includes("sarah-dialogue")) {
    return { label: "The Terminator (1984) · Dialoghi Sarah", boost: 1.25, titleHints: ["terminator", "1984", "t1", "sarah"] };
  }
  if (base.startsWith("01_the-terminator_1984")) {
    return { label: "The Terminator (1984) · Sceneggiatura", boost: 1.05, titleHints: ["terminator", "1984", "t1"] };
  }
  if (base.startsWith("02_t2-judgment-day_1991") && base.includes("sarah-dialogue")) {
    return { label: "Terminator 2 (1991) · Dialoghi Sarah", boost: 1.25, titleHints: ["terminator", "t2", "1991", "judgment", "day"] };
  }
  if (base.startsWith("02_t2-judgment-day_1991")) {
    return { label: "Terminator 2 (1991) · Sceneggiatura", boost: 1.05, titleHints: ["terminator", "t2", "1991", "judgment", "day"] };
  }
  if (base.startsWith("03_t2-judgment-day_1991")) {
    return { label: "Terminator 2 (1991) · Trascrizione", boost: 0.95, titleHints: ["terminator", "t2", "1991", "judgment", "day"] };
  }
  if (base.startsWith("04_t3-rise-of-the-machines_2003")) {
    return { label: "Terminator 3 (2003)", boost: 1.0, titleHints: ["t3", "2003", "rise", "machines"] };
  }
  if (base.startsWith("05_salvation_2009")) {
    return { label: "Terminator Salvation (2009)", boost: 1.05, titleHints: ["salvation", "2009", "t4"] };
  }
  if (base.startsWith("06_genisys_2015")) {
    return { label: "Terminator Genisys (2015)", boost: 1.05, titleHints: ["genisys", "2015"] };
  }
  if (base.startsWith("07_dark-fate_2019")) {
    return { label: "Terminator: Dark Fate (2019)", boost: 1.05, titleHints: ["dark", "fate", "2019"] };
  }
  const tscc = /^tscc_s(\d+)e(\d+)_(.+)\.txt$/i.exec(base);
  if (tscc) {
    const ep = `S${tscc[1]}E${tscc[2]}`;
    const title = tscc[3]
      .replace(/-/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
    const hints = ["tscc", "chronicles", ep.toLowerCase(), ...tokenizeCorpus(title)];
    return { label: `TSCC ${ep} · ${title}`, boost: 1.0, titleHints: hints };
  }
  return { label: base.replace(/\.txt$/i, ""), boost: 1.0, titleHints: tokenizeCorpus(base) };
}

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildFocusedExcerpt(rawText, queryTerms, idfMap, maxLen = 520) {
  const compact = String(rawText || "").replace(/\s*\n\s*/g, " / ").trim();
  if (compact.length <= maxLen) return compact;

  const hits = [];
  for (const [term, weight] of queryTerms.entries()) {
    if (term.length < 2) continue;
    const idf = idfMap ? (idfMap.get(term) || 0) : 1;
    if (idf <= 0.1) continue;
    const importance = weight * idf;
    const re = new RegExp(`\\b${escapeRegExp(term)}\\b`, "gi");
    let m;
    let count = 0;
    while ((m = re.exec(compact)) !== null && count < 8) {
      hits.push({ pos: m.index, term, importance });
      count += 1;
    }
  }

  if (hits.length === 0) {
    return compact.slice(0, maxLen - 3).trimEnd() + "...";
  }

  const candidateStarts = new Set([0]);
  for (const h of hits) {
    candidateStarts.add(Math.max(0, Math.min(compact.length - maxLen, h.pos - Math.floor(maxLen * 0.28))));
    candidateStarts.add(Math.max(0, Math.min(compact.length - maxLen, h.pos - Math.floor(maxLen * 0.5))));
  }

  let bestStart = 0;
  let bestScore = -1;

  for (const start of candidateStarts) {
    const end = start + maxLen;
    const seen = new Map();
    for (const h of hits) {
      if (h.pos >= start && h.pos < end) {
        const prev = seen.get(h.term) || 0;
        if (h.importance > prev) seen.set(h.term, h.importance);
      }
    }
    let score = 0;
    for (const val of seen.values()) score += val;
    if (score > bestScore + 1e-6) {
      bestScore = score;
      bestStart = start;
    }
  }

  let start = bestStart;
  let end = Math.min(compact.length, start + maxLen);

  if (start > 0) {
    const nextSpace = compact.indexOf(" ", start);
    if (nextSpace > start && nextSpace - start < 24) {
      start = nextSpace + 1;
      end = Math.min(compact.length, start + maxLen);
    }
  }
  if (end < compact.length) {
    const lastSpace = compact.lastIndexOf(" ", end);
    if (lastSpace > start + Math.floor(maxLen * 0.7)) {
      end = lastSpace;
    }
  }

  const slice = compact.slice(start, end).trim();
  return (start > 0 ? "..." : "") + slice + (end < compact.length ? "..." : "");
}

function cleanLine(line) {
  return String(line || "").replace(/\t/g, " ").replace(/\s+/g, " ").trim();
}

export function chunkCorpusDocument(rawText, relPath) {
  const { label, boost, titleHints } = formatCorpusLabel(relPath);
  const titleHintSet = new Set(titleHints);
  const text = String(rawText || "").replace(/\r\n/g, "\n");
  const chunks = [];

  if (relPath.includes("sarah-dialogue")) {
    const blocks = text
      .split(/\n-{3,}\n/)
      .map((b) => cleanLine(b))
      .filter(Boolean);
    let buf = [];
    let len = 0;
    for (const block of blocks) {
      if (len > 0 && len + block.length > 620) {
        chunks.push({ file: relPath, label, boost, titleHintSet, text: buf.join(" | "), chunkIndex: chunks.length });
        buf = buf.slice(-2);
        len = buf.reduce((acc, s) => acc + s.length + 3, 0);
      }
      buf.push(block);
      len += block.length + 3;
    }
    if (buf.length > 0) {
      chunks.push({ file: relPath, label, boost, titleHintSet, text: buf.join(" | "), chunkIndex: chunks.length });
    }
    return chunks;
  }

  const lines = text.split("\n").map(cleanLine).filter(Boolean);
  const targetChars = 760;
  const overlapChars = 150;
  let current = [];
  let currentLen = 0;

  for (const line of lines) {
    if (currentLen > 0 && currentLen + line.length + 1 > targetChars) {
      chunks.push({
        file: relPath,
        label,
        boost,
        titleHintSet,
        text: current.join("\n"),
        chunkIndex: chunks.length,
      });
      const tail = [];
      let tailLen = 0;
      for (let i = current.length - 1; i >= 0; i -= 1) {
        if (tailLen >= overlapChars) break;
        tail.unshift(current[i]);
        tailLen += current[i].length + 1;
      }
      current = tail;
      currentLen = tailLen;
    }
    current.push(line);
    currentLen += line.length + 1;
  }

  if (current.length > 0) {
    chunks.push({
      file: relPath,
      label,
      boost,
      titleHintSet,
      text: current.join("\n"),
      chunkIndex: chunks.length,
    });
  }

  return chunks;
}

export class SarahCorpusIndex {
  constructor() {
    this.files = [];
    this.chunks = [];
    this.postings = new Map();
    this.idf = new Map();
    this.avgDocLen = 1;
    this.totalBytes = 0;
    this.source = "none";
  }

  build(documents = [], source = "unknown") {
    this.files = [];
    this.chunks = [];
    this.postings = new Map();
    this.idf = new Map();
    this.totalBytes = 0;
    this.source = source;

    let totalTokenLen = 0;

    for (const doc of documents) {
      const relPath = String(doc.path || "").trim();
      const content = String(doc.content || "");
      if (!relPath || !content) continue;
      this.files.push(relPath);
      this.totalBytes += Buffer.byteLength(content, "utf8");

      const docChunks = chunkCorpusDocument(content, relPath);
      for (const ch of docChunks) {
        const tokens = tokenizeCorpus(ch.text);
        if (tokens.length === 0) continue;
        const tf = new Map();
        for (const tok of tokens) {
          tf.set(tok, (tf.get(tok) || 0) + 1);
        }
        const idx = this.chunks.length;
        this.chunks.push({
          file: ch.file,
          label: ch.label,
          boost: ch.boost,
          titleHintSet: ch.titleHintSet,
          chunkIndex: ch.chunkIndex,
          text: ch.text,
          len: tokens.length,
        });
        totalTokenLen += tokens.length;
        for (const [tok, count] of tf.entries()) {
          let list = this.postings.get(tok);
          if (!list) {
            list = [];
            this.postings.set(tok, list);
          }
          list.push({ idx, tf: count });
        }
      }
    }

    const n = this.chunks.length;
    this.avgDocLen = n > 0 ? totalTokenLen / n : 1;
    for (const [tok, list] of this.postings.entries()) {
      const df = list.length;
      this.idf.set(tok, Math.log(1 + (n - df + 0.5) / (df + 0.5)));
    }
    return this.summary();
  }

  summary() {
    return {
      filesCount: this.files.length,
      chunksCount: this.chunks.length,
      totalBytes: this.totalBytes,
      source: this.source,
    };
  }

  search(queryText, { limit = 4, boostTerms = [], minScore = 3.5 } = {}) {
    if (this.chunks.length === 0) return [];

    const weightedTerms = new Map();
    const termConcepts = new Map();
    const addWeight = (term, w, conceptKey = null) => {
      const prev = weightedTerms.get(term) || 0;
      if (w > prev) weightedTerms.set(term, w);
      if (conceptKey) {
        let set = termConcepts.get(term);
        if (!set) {
          set = new Set();
          termConcepts.set(term, set);
        }
        set.add(conceptKey);
      }
    };

    const directTokens = tokenizeCorpus(queryText);
    const directSet = new Set(directTokens);
    for (const tok of directTokens) {
      addWeight(tok, 1.0, tok);
      for (const en of expandItalianToken(tok)) addWeight(en, 0.85, tok);
    }

    for (const rawTerm of boostTerms) {
      for (const tok of tokenizeCorpus(rawTerm)) {
        if (tok === "sarah" || tok === "john" || tok === "connor" || tok === "terminator") continue;
        addWeight(tok, 0.16, null);
        for (const en of expandItalianToken(tok)) addWeight(en, 0.12, null);
      }
    }

    if (weightedTerms.size === 0) return [];

    const k1 = 1.2;
    const b = 0.75;
    const scores = new Map();
    const matchedConcepts = new Map();

    for (const [term, weight] of weightedTerms.entries()) {
      const list = this.postings.get(term);
      if (!list) continue;
      const idf = this.idf.get(term) || 0;
      if (idf <= 0.1) continue;
      const concepts = termConcepts.get(term);
      for (const { idx, tf } of list) {
        const doc = this.chunks[idx];
        const denom = tf + k1 * (1 - b + b * (doc.len / this.avgDocLen));
        const bm25 = idf * ((tf * (k1 + 1)) / denom);
        scores.set(idx, (scores.get(idx) || 0) + bm25 * weight);
        if (concepts) {
          let cset = matchedConcepts.get(idx);
          if (!cset) {
            cset = new Set();
            matchedConcepts.set(idx, cset);
          }
          for (const c of concepts) cset.add(c);
        }
      }
    }

    if (scores.size === 0) return [];

    const effectiveMinScore = Math.min(minScore, Math.max(0.8, Math.log(1 + this.chunks.length) * 0.45));
    const ranked = [];
    for (const [idx, baseScore] of scores.entries()) {
      const doc = this.chunks[idx];
      const uniqueConcepts = matchedConcepts.get(idx)?.size || 0;
      const coverageBonus = uniqueConcepts >= 2 ? 1 + Math.min(0.85, (uniqueConcepts - 1) * 0.28) : 1;
      let titleMatches = 0;
      for (const tok of directSet) {
        if (tok !== "terminator" && tok !== "sarah" && doc.titleHintSet.has(tok)) {
          titleMatches += 1;
        }
      }
      const titleMultiplier = titleMatches > 0 ? 1 + Math.min(0.8, titleMatches * 0.4) : 1;
      const finalScore = baseScore * doc.boost * coverageBonus * titleMultiplier;
      if (finalScore >= effectiveMinScore) {
        ranked.push({ idx, score: finalScore, doc });
      }
    }

    ranked.sort((a, b) => b.score - a.score);

    const results = [];
    const perFile = new Map();
    const pickedChunksByFile = new Map();

    for (const item of ranked) {
      if (results.length >= limit) break;
      const file = item.doc.file;
      const count = perFile.get(file) || 0;
      if (count >= 2) continue;

      const prevIndices = pickedChunksByFile.get(file) || [];
      if (prevIndices.some((ci) => Math.abs(ci - item.doc.chunkIndex) <= 1)) continue;

      perFile.set(file, count + 1);
      prevIndices.push(item.doc.chunkIndex);
      pickedChunksByFile.set(file, prevIndices);

      const excerpt = buildFocusedExcerpt(item.doc.text, weightedTerms, this.idf, 520);

      results.push({
        file: item.doc.file,
        label: item.doc.label,
        score: Number(item.score.toFixed(2)),
        excerpt,
      });
    }

    return results;
  }
}

export async function loadCorpusFromCoraApi({ coraApi, folder, fetchImpl = fetch, concurrency = 8 }) {
  const listUrl = `${coraApi}/files?folder=${encodeURIComponent(folder)}`;
  const listRes = await fetchImpl(listUrl, { signal: AbortSignal.timeout(10000) });
  if (!listRes.ok) return null;
  const listing = await listRes.json();
  const files = Array.isArray(listing?.files) ? listing.files : [];
  const corpusPaths = files
    .map((f) => String(f?.path || ""))
    .filter((p) => p.startsWith("corpus/") && p.endsWith(".txt"))
    .sort();

  if (corpusPaths.length === 0) return null;

  const docs = new Array(corpusPaths.length);
  let cursor = 0;

  async function worker() {
    while (cursor < corpusPaths.length) {
      const i = cursor;
      cursor += 1;
      const relPath = corpusPaths[i];
      const fileUrl = `${coraApi}/file?folder=${encodeURIComponent(folder)}&path=${encodeURIComponent(relPath)}`;
      try {
        const res = await fetchImpl(fileUrl, { signal: AbortSignal.timeout(12000) });
        if (res.ok) {
          const content = await res.text();
          docs[i] = { path: relPath, content };
        }
      } catch {
        // Skip unreadable file rather than failing entire corpus load
      }
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, corpusPaths.length) }, () => worker());
  await Promise.all(workers);

  const loaded = docs.filter(Boolean);
  return loaded.length > 0 ? loaded : null;
}

export function loadCorpusFromLocalDir(corpusDir) {
  if (!corpusDir || !existsSync(corpusDir)) return null;
  let names = [];
  try {
    names = readdirSync(corpusDir)
      .filter((n) => n.endsWith(".txt"))
      .sort();
  } catch {
    return null;
  }
  if (names.length === 0) return null;
  const docs = [];
  for (const name of names) {
    try {
      const content = readFileSync(join(corpusDir, name), "utf8");
      docs.push({ path: `corpus/${name}`, content });
    } catch {
      // Skip unreadable file
    }
  }
  return docs.length > 0 ? docs : null;
}
