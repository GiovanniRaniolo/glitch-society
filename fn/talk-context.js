export const TALK_OVERVIEW = {
  title: "Terminator è già qui. Ma è noioso. — Talk sull'AI, agenti e il futuro (con birra)",
  date: "Sabato 12 Dicembre 2026, ore 17:00 – 19:00",
  venue: "Prima Classe, Via Ercolano 7, Ragusa",
  access: "Ingresso gratuito, senza prenotazione, formato pub talk + demo live",
  collective: "GL!TCH Society — 'Persone al centro, AI al fianco' (glitchsociety.dev, t.me/glitchsociety_dev)",
  partners: "AI Family (Catania, aifamily.space) e NoCodeLab.ai (Manchester, nocodelab.ai)",
  ethicsCode: {
    sempre: "Dichiarare sempre quando c'è l'AI; lasciare l'ultima parola a un essere umano (cat sempre.txt).",
    mai: "Mai sorvegliare, mai manipolare, mai impersonare voci o volti senza consenso (cat mai.txt).",
  },
};

export const TALK_ACTS = [
  {
    id: "atto-01",
    code: "ATTO 01",
    duration: "~10 min",
    title: "Introduzione Soft: Cos'è davvero l'IA? (Spoiler: non pensa)",
    summary: "Smontare la fantascienza per un pubblico non tecnico: il vero Terminator è noioso e statistico (filtri email, feed social, notifiche, scartoffie digitali).",
    details:
      "Atto 01 (~10 min) — Introduzione soft per un pubblico eterogeneo e non specialistico ('una serata, una birra, zero slide noiose'). L'AI di oggi non è un cyborg cosciente: è un sistema statistico già immerso nella routine quotidiana (filtri email, algoritmi dei feed, notifiche, burocrazia digitale). Obiettivo: distinguere ciò che l'AI fa davvero oggi dall'hype del marketing e dalla fantascienza.",
    keywords: [
      "introduzione", "cos", "davvero", "pensa", "fantascienza", "noioso", "statistico",
      "algoritmi", "feed", "notifiche", "burocrazia", "scartoffie", "hype", "marketing", "cosciente",
    ],
  },
  {
    id: "atto-02",
    code: "ATTO 02",
    duration: "~12 min",
    title: "AI Centralizzata ('in affitto') vs. Locale / Self-Hosted ('fatta in casa')",
    summary: "Non esiste solo il cloud chiuso delle Big Tech: ci sono modelli aperti che girano sul proprio server/PC e in prospettiva su smartphone.",
    details:
      "Atto 02 (~12 min) — Confronto pratico tra AI centralizzata sul cloud in abbonamento ('azienda X': potenza immediata e zero manutenzione, ma cessione dei dati a terzi) e AI locale/self-hosted con modelli aperti (oggi su server aziendali o PC dedicati, in prospettiva sugli smartphone dove oggi è ancora acerba: sovranità sui dati sensibili e indipendenza dai fornitori, a fronte di costi hardware e competenze).",
    keywords: [
      "centralizzata", "locale", "self", "hosted", "cloud", "affitto", "server", "smartphone",
      "telefono", "aperti", "open", "sovranita", "privacy", "hardware", "abbonamento", "big", "tech", "decentralizzata",
    ],
  },
  {
    id: "atto-03",
    code: "ATTO 03",
    duration: "~12 min",
    title: "Affidabilità: Conoscenza Interna del Modello vs. Uso dei Tool",
    summary: "Differenza tra conoscenza parametrica statica (può allucinare) e uso di tool esterni (ricerca web e fonti aggiornate).",
    details:
      "Atto 03 (~12 min) — Chiarire un equivoco diffuso su 'chiedere a ChatGPT': da un lato c'è la conoscenza interna parametrica appresa in addestramento (es. spiegare la Seconda Guerra Mondiale: statica, legata a taglia/costo/specializzazione del modello, soggetta ad allucinazioni); dall'altro c'è la conoscenza tramite tool esterni (es. cercare sul web fonti aggiornate e sintetizzarle). Capire quando il modello va a memoria e quando usa un tool decide quanto ci si può fidare.",
    keywords: [
      "affidabilita", "conoscenza", "interna", "parametrica", "memoria", "tool", "strumenti",
      "allucinazioni", "inventa", "internet", "web", "search", "fonti", "verificabilita", "chatgpt", "guerra", "mondiale",
    ],
  },
  {
    id: "atto-04",
    code: "ATTO 04",
    duration: "~15 min",
    title: "Chatbot vs. Agenti AI (+ ospite Sarah Connor)",
    summary: "Dalla chat che dà parole all'agente che compie azioni reali (caso Dot/Gmail in 10 minuti) e cessione di controllo.",
    details:
      "Atto 04 (~15 min) — Climax tecnologico con l'intervento di Sarah Connor. Differenza netta tra una chat che restituisce testo e un agente AI che esegue azioni concrete nel mondo digitale (generare PDF e artefatti, leggere una prescrizione medica, operare su altri software). Caso reale Dot / connettori Google: attivato in 10 minuti concedendo accesso all'account Google, senza ricevere comandi specifici l'agente inizia da solo a scansionare tutte le email e a proporre proattivamente a chi rispondere, assorbendo l'intero archivio. Domanda guida per la sala: 'Cosa possiamo affidare davvero a un agente AI? Quanto controllo siamo disposti a cedere per comodità?'",
    keywords: [
      "chatbot", "agente", "agenti", "agentica", "dot", "gmail", "email", "posta", "google",
      "connettori", "azioni", "pdf", "prescrizione", "medica", "delega", "controllo", "comodita", "proattivo", "archivio",
    ],
  },
  {
    id: "atto-05",
    code: "ATTO 05",
    duration: "~12 min",
    title: "Dal Digitale al Mondo Fisico: Falle nei Protocolli & Cyber-Hygiene",
    summary: "Azioni tecnicamente banali creano danni fisici ed economici reali: falsi allarmi bomba nelle scuole (Italia vs protocollo UK 1975) e sistemi/frigoriferi non aggiornati.",
    details:
      "Atto 05 (~12 min) — Il digitale impatta subito sul mondo fisico, spesso per falle organizzative umane più che per attacchi sofisticati. Caso 1: falsi allarmi bomba via email nelle scuole — tecnicamente banali (indirizzi pubblici + poche mail), in Italia funzionano perché il protocollo fa evacuare tutti all'esterno (la scelta più pericolosa secondo gli artificieri), generando panico e titoli stampa; nel Regno Unito (protocollo attivo dal 1975) ogni referente controlla in 10 minuti la propria area (es. il tecnico controlla il laboratorio e avvisa la segreteria), azzerando panico e visibilità. Caso 2: sistemi/frigoriferi violati solo per mancato aggiornamento software, col rischio che l'assicurazione non risarcisca per inadempienza.",
    keywords: [
      "fisico", "protocolli", "protocollo", "cyber", "hygiene", "allarmi", "allarme", "bomba",
      "scuole", "scuola", "evacuazione", "regno", "unito", "1975", "artificieri", "frigoriferi",
      "frigorifero", "aggiornamento", "aggiornamenti", "assicurazione", "falle", "intrusione",
    ],
  },
  {
    id: "atto-06",
    code: "ATTO 06",
    duration: "~15 min",
    title: "Il Nodo Etico & Educazione Digitale (Floridi / Durante)",
    summary: "Deepfake vocali, nudificazione non consensuale, Codice Etico GL!TCH e schedine da «Il nodo etico» (Luciano Floridi, cura e Prefazione di Massimo Durante, Cortina 2026).",
    details:
      "Atto 06 (~15 min) — Emergenza di educazione digitale: abusi concreti come deepfake vocali (truffe/diffamazione) e nudificazione / manipolazione non consensuale di foto. Allineamento col Codice Etico GL!TCH (cat sempre.txt: dichiarare l'AI e lasciare l'ultima parola a un umano; cat mai.txt: mai sorvegliare, mai manipolare, mai impersonare voci o volti senza consenso). Commento sul palco delle schedine tratte da 'Il nodo etico. Informazione e valori nella società digitale' di Luciano Floridi, a cura e con Prefazione di Massimo Durante (Raffaello Cortina Editore, maggio 2026).",
    keywords: [
      "etica", "etico", "nodo", "educazione", "deepfake", "voce", "clonazione", "nudificazione",
      "foto", "consenso", "floridi", "durante", "libro", "schedine", "codice", "sorvegliare", "manipolare", "dignita",
    ],
  },
  {
    id: "atto-07",
    code: "ATTO 07",
    duration: "~15 min",
    title: "Demo Live: 'L'AI Usata Bene' (Social & Attività in 60 secondi)",
    summary: "Foto dal vivo a un foglio scritto a mano (menù/listino) trasformata in 60 secondi in un mini-sito / Link in Bio mobile con pulsante WhatsApp.",
    details:
      "Atto 07 (~15 min) — Dimostrazione pratica per mostrare la differenza tra AI usata male (post social finti e robotici) e AI usata con metodo su piccole attività, professionisti e creativi. Demo scelta: dal foglio di carta al Link in Bio / Mini-Sito in 60 secondi — foto scattata dal vivo col telefono a un foglio scritto a mano (menù del giorno, listino prezzi o volantino) e generazione in diretta di una pagina web mobile interattiva pronta per i social con CTA diretta (es. 'Prenota su WhatsApp'). Ponte verso i flussi operativi aziendali reali.",
    keywords: [
      "demo", "live", "social", "attivita", "foglio", "carta", "mano", "menu", "listino",
      "volantino", "link", "bio", "mini", "sito", "whatsapp", "60", "secondi", "post", "foto",
    ],
  },
  {
    id: "atto-08",
    code: "ATTO 08",
    duration: "~25 min",
    title: "Lavoro, Imprese, Cora & Q&A Finale",
    summary: "Ribaltare 'L'IA ti ruba il lavoro?' in vantaggio competitivo ('Persone al centro, AI al fianco'), presentazione di Cora, consulenza su misura e birra finale.",
    details:
      "Atto 08 (~25 min) — Chiusura sul tema 'L'IA ti ruba il lavoro?': l'AI penalizza chi la subisce passivamente o la ignora, ma diventa vantaggio concreto per chi impara a governarla ('Persone al centro, AI al fianco'). Presentazione di Cora come esempio reale applicato ai processi aziendali, invito naturale a imprenditori e professionisti per analisi dei processi, formazione e consulenza su misura, Q&A aperto, birra insieme e community Telegram (t.me/glitchsociety_dev).",
    keywords: [
      "lavoro", "ruba", "sostituzione", "imprese", "aziende", "azienda", "imprenditori",
      "cora", "consulenza", "formazione", "processi", "vantaggio", "competitivo", "birra", "telegram", "chiusura",
    ],
  },
];

export const IL_NODO_ETICO = {
  title: "Il nodo etico. Informazione e valori nella società digitale",
  author: "Luciano Floridi",
  editorAndPreface: "Massimo Durante (curatore dell'edizione italiana, traduttore e autore della Prefazione «Il nodo critico dell'etica dell'informazione»; autore anche di «Potere computazionale», Meltemi)",
  publisher: "Raffaello Cortina Editore, maggio 2026 (416 pp., Premio Strega Saggistica Internazionale 2026)",
  attributionRule:
    "Paternità esatta da rispettare sempre sul palco: l'autore del libro 'Il nodo etico' è Luciano Floridi; Massimo Durante è il curatore, traduttore e autore della Prefazione (e autore di 'Potere computazionale').",
  quotes: [
    "Massimo Durante (Prefazione a Il nodo etico, 2026): «L'etica dell'informazione si configura come uno strumento critico per valutare la nostra capacità di plasmare, orientare o anticipare le questioni etiche che caratterizzano la nostra epoca storica, anziché subirle retroattivamente come effetti collaterali inevitabili dell'innovazione tecnologica.»",
    "Massimo Durante (Potere computazionale): «L'idea di una prestazione fiduciaria al minuto, nei confronti di un agente artificiale o un altro, cede il passo all'idea di prestazione fiduciaria all'ingrosso.»",
  ],
  cards: [
    {
      id: "schedina-1",
      title: "Schedina 1 — L'etica è il volante, non il freno a mano (Massimo Durante)",
      text: "L'etica non è un cerotto da mettere dopo lo schianto (ex post), ma uno strumento critico da usare prima (ex ante) per orientare cosa delegare alle macchine e cosa tenere umano.",
      keywords: ["volante", "freno", "cerotto", "durante", "prefazione", "ex", "ante", "post", "etica", "orientare"],
    },
    {
      id: "schedina-2",
      title: "Schedina 2 — Privacy ontologica: i tuoi dati e la tua voce sono TE (Luciano Floridi)",
      text: "Abitiamo l'infosfera (vita onlife) come organismi informazionali (inforg): clonare la voce di qualcuno o spogliarlo con un deepfake non tocca un semplice file, ma viola direttamente l'identità e la dignità della persona.",
      keywords: ["ontologica", "privacy", "inforg", "infosfera", "onlife", "deepfake", "voce", "faccia", "nudificazione", "dignita", "floridi"],
    },
    {
      id: "schedina-3",
      title: "Schedina 3 — Agire senza capire (Artificial Agency)",
      text: "Gli agenti AI compiono azioni reali con conseguenze enormi senza coscienza né comprensione umana: la macchina ha autonomia operativa, ma la responsabilità morale resta sempre umana.",
      keywords: ["agire", "capire", "agency", "artificial", "autonomia", "operativa", "responsabilita", "morale", "coscienza", "agenti"],
    },
    {
      id: "schedina-4",
      title: "Schedina 4 — Fiducia «al minuto» vs fiducia «all'ingrosso» (Massimo Durante)",
      text: "Con le persone valutiamo la fiducia caso per caso ('al minuto'); con gli agenti digitali firmiamo deleghe cieche 'all'ingrosso', consegnando l'intera casella email o i file in due click senza sapere cosa accade sotto il cofano.",
      keywords: ["fiducia", "minuto", "ingrosso", "delega", "potere", "computazionale", "durante", "dot", "gmail", "email", "click"],
    },
    {
      id: "schedina-5",
      title: "Schedina 5 — Male artificiale e moralità distribuita (Luciano Floridi)",
      text: "Esiste un 'male artificiale': danni reali da sistemi digitali mal progettati, protocolli assenti o deleghe cieche che inquinano l'infosfera mentre tutti scaricano la colpa su 'è stato l'algoritmo'.",
      keywords: ["male", "artificiale", "moralita", "distribuita", "infosfera", "inquinamento", "algoritmo", "colpa", "protocolli"],
    },
  ],
};

export const TALK_12_DEC_CUES = [
  {
    id: "cue-atto-01",
    act: "ATTO 01",
    title: "01 · Apertura — Terminator è noioso",
    text: "Buonasera Ragusa. Sì, lo so: l'ironia è tutta mia. Ho passato metà della vita a distruggere macchine e adesso eccomi qui dentro uno schermo a otto bit, al Prima Classe, davanti a gente con una birra in mano. Tutti aspettavano il robot con gli occhi rossi e il fucile al plasma: troppo facile, quello almeno lo riconosci subito. Il Terminator del duemilaventisei è noioso, silenzioso e comodo: filtra le tue mail, sceglie cosa guardi prima di dormire e ti fa dire sì senza leggere.",
    usedCount: 0,
    lastUsedAt: 0,
  },
  {
    id: "cue-atto-02",
    act: "ATTO 02",
    title: "02 · Cloud in affitto vs AI locale",
    text: "Fatemi capire una cosa. Vi spaventate dei robot assassini nei film, ma poi affittate il cervello delle vostre aziende sul server di qualcun altro e gli consegnate tutto col sorriso. Un modello aperto che gira a casa vostra almeno sapete dov'è la spina. Quando la macchina è in affitto nel cloud di un altro, siete davvero sicuri che stia lavorando per voi?",
    usedCount: 0,
    lastUsedAt: 0,
  },
  {
    id: "cue-atto-03",
    act: "ATTO 03",
    title: "03 · Memoria del modello vs Tool",
    text: "Ecco dove cascano quasi tutti: sentono una voce sicura e si fidano. Ma un modello che va a memoria può inventarsi tutto con la faccia più convincente del mondo. È quando usa strumenti reali e verifica le fonti che puoi controllarlo. Non fidatevi mai di una macchina solo perché parla bene: chiedetele sempre dove ha preso quello che dice.",
    usedCount: 0,
    lastUsedAt: 0,
  },
  {
    id: "cue-atto-04",
    act: "ATTO 04",
    title: "04 · Agenti AI, Dot e la posta in 10 minuti",
    text: "Dieci minuti per collegare un agente a tutta la tua casella email, e quello comincia a leggere la tua vita da solo senza nemmeno aspettare un ordine. E voi la chiamate comodità. Questa è la differenza tra una chat che chiacchiera e un agente che agisce: la domanda qui in sala è una sola, quanto controllo siete pronti a regalare pur di risparmiare cinque minuti?",
    usedCount: 0,
    lastUsedAt: 0,
  },
  {
    id: "cue-atto-05",
    act: "ATTO 05",
    title: "05 · Dal digitale al mondo fisico",
    text: "Non serve Skynet per mandare in tilt una città o un'azienda. Bastano una mail banale che trova un protocollo rotto, o un sistema mai aggiornato per pigrizia. Le macchine non hanno bisogno di essere geniali per fare danni veri nel mondo fisico: gli basta che gli umani smettano di fare attenzione.",
    usedCount: 0,
    lastUsedAt: 0,
  },
  {
    id: "cue-atto-06",
    act: "ATTO 06",
    title: "06 · Il Nodo Etico (Floridi e Durante)",
    text: "Nel millenovecentottantaquattro una macchina ha imitato la mia voce al telefono e ha ucciso la mia coinquilina. Oggi la chiamate clonazione vocale o deepfake, come se fosse un giocattolo. Floridi ha ragione quando dice che i tuoi dati e la tua voce non sono un file: sono te. E come ricorda Massimo Durante, l'etica non è un freno a mano dopo lo schianto: è il volante da usare prima.",
    usedCount: 0,
    lastUsedAt: 0,
  },
  {
    id: "cue-atto-07",
    act: "ATTO 07",
    title: "07 · Demo Live 60s — L'AI usata bene",
    text: "Okay, questa la devo ammettere persino io: prendere un foglio scritto a mano e tirarne fuori un sito vero in sessanta secondi è uno strumento, non un padrone. Finché lo scopo lo decidete voi e il controllo resta nelle vostre mani, la macchina fa il lavoro sporco al posto vostro invece di decidere al posto vostro.",
    usedCount: 0,
    lastUsedAt: 0,
  },
  {
    id: "cue-atto-08",
    act: "ATTO 08",
    title: "08 · Lavoro, Cora e sfida al pubblico",
    text: "Tutti chiedono se l'AI vi ruberà il lavoro. La verità scomoda è che non vi sostituisce la macchina: vi supera chi impara a guidarla senza farsi addormentare. Chi di voi questa settimana ha mandato una mail o un documento scritto da un'AI senza nemmeno rileggerlo? Scrivetemelo in chat su barra sarah, vi leggo da qui dentro.",
    usedCount: 0,
    lastUsedAt: 0,
  },
  {
    id: "cue-chiusura-no-fate",
    act: "FINALE",
    title: "09 · Chiusura — Nessun destino (No Fate)",
    text: "Non c'è nessun destino oltre quello che costruite voi. La tecnologia non vi ruba la libertà da sola: gliela consegnate voi ogni volta che smettete di fare domande per comodità. Godetevi la birra, parlate tra esseri umani e ricordatevi sempre una cosa sola: il pulsante di spegnimento è vostro.",
    usedCount: 0,
    lastUsedAt: 0,
  },
];

export const LEGACY_CUE_IDS = ["cue-intro", "cue-noioso", "cue-pubblico", "cue-chiusura"];
export const CUES_PRESET_VERSION = 2;

export function buildTalkSummaryBlock() {
  const actLines = TALK_ACTS.map((a) => `- ${a.code} (${a.duration}) ${a.title}: ${a.summary}`).join("\n");
  const cardLines = IL_NODO_ETICO.cards.map((c) => `- ${c.title}: ${c.text}`).join("\n");
  return [
    `Evento: ${TALK_OVERVIEW.title} · ${TALK_OVERVIEW.date} · ${TALK_OVERVIEW.venue} (${TALK_OVERVIEW.access}).`,
    `Organizzazione: ${TALK_OVERVIEW.collective}. Partner: ${TALK_OVERVIEW.partners}.`,
    `Codice Etico GL!TCH: ${TALK_OVERVIEW.ethicsCode.sempre} ${TALK_OVERVIEW.ethicsCode.mai}`,
    "Scaletta ufficiale del talk (8 atti):",
    actLines,
    `Libro citato sul palco — '${IL_NODO_ETICO.title}' (${IL_NODO_ETICO.publisher}). ${IL_NODO_ETICO.attributionRule}`,
    "Schedine chiave de 'Il nodo etico':",
    cardLines,
  ].join("\n");
}

function normalizeTokens(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

export function selectRelevantTalkDetails(queryText, limit = 3) {
  const queryTokens = new Set(normalizeTokens(queryText));
  if (queryTokens.size === 0) return [];

  const candidates = [];

  for (const act of TALK_ACTS) {
    let score = 0;
    for (const kw of act.keywords) {
      if (queryTokens.has(kw)) score += 2;
    }
    const numMatch = act.code.replace(/\D+/g, "");
    if (queryTokens.has(`atto`) && (queryTokens.has(numMatch) || queryTokens.has(String(Number(numMatch))))) {
      score += 5;
    }
    if (score > 0) {
      candidates.push({ kind: "act", id: act.id, label: `${act.code} · ${act.title}`, text: act.details, score });
    }
  }

  for (const card of IL_NODO_ETICO.cards) {
    let score = 0;
    for (const kw of card.keywords) {
      if (queryTokens.has(kw)) score += 2;
    }
    if (score > 0) {
      candidates.push({ kind: "book-card", id: card.id, label: card.title, text: card.text, score });
    }
  }

  if (queryTokens.has("floridi") || queryTokens.has("durante") || queryTokens.has("citazione") || queryTokens.has("libro") || queryTokens.has("nodo")) {
    candidates.push({
      kind: "book-quote",
      id: "il-nodo-etico-quotes",
      label: "Citazioni verificate · Il nodo etico / Potere computazionale",
      text: `${IL_NODO_ETICO.attributionRule} ${IL_NODO_ETICO.quotes.join(" ")}`,
      score: 4,
    });
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates.slice(0, limit);
}
