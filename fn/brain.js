import { buildSarahStageSystemPrompt } from "./sarah-memories.js";
import { cleanForSpeech } from "./soniox.js";

const DEFAULT_BASE_URL = "https://api.deepseek.com/v1";
const DEFAULT_MODEL = "deepseek-chat";

const FILLER_REGEX =
  /^(?:mh+|mhm+|ehm+|uh+|uhm+|ah+|eh+|oh+|ok|okay|s[ìi]|no|boh|mah|vabb[èe]|allora|vediamo|aspetta|aspettate|senti|senta|scusa|grazie|prego|esatto|appunto|gi[àa]|certo|bene|perfetto|capito|niente|nulla|cio[èe]|quindi|comunque)[\s.,!…—-]*$/i;

const DIRECT_SARAH_REGEX = /\b(?:sarah|sara)\b/i;

export class BrainError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.status = status;
  }
}

export function extractJsonObject(text) {
  const raw = String(text || "").trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(raw);
  const candidate = fenced ? fenced[1].trim() : raw;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}

export function isDirectCallToSarah(text) {
  return DIRECT_SARAH_REGEX.test(String(text || ""));
}

export function isFillerUtterance(text) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return true;
  if (clean.includes("?") || isDirectCallToSarah(clean)) return false;
  if (FILLER_REGEX.test(clean)) return true;
  const words = clean.replace(/[^\p{L}\p{N}\s]/gu, " ").trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1 && clean.length <= 6) return true;
  return false;
}

export function coalesceTranscriptTurns(transcript = [], { maxRaw = 60, maxTurns = 14, mergeGapMs = 20_000 } = {}) {
  const raw = Array.isArray(transcript) ? transcript.slice(-maxRaw) : [];
  const merged = [];

  for (const item of raw) {
    const text = String(item?.text || "").replace(/\s+/g, " ").trim();
    if (!text) continue;
    const role = item?.role === "sarah" ? "sarah" : item?.role === "audience" ? "audience" : item?.role === "host" ? "host" : "room";
    const speaker = String(item?.speaker || (role === "sarah" ? "Sarah Connor" : "Palco")).trim() || "Palco";
    const ts = Number(item?.ts) || 0;
    const source = String(item?.source || "");
    const prev = merged[merged.length - 1];

    const canMerge =
      prev &&
      role !== "sarah" &&
      prev.role === role &&
      prev.speaker === speaker &&
      source !== "cue" &&
      prev.source !== "cue" &&
      (ts === 0 || prev.ts === 0 || Math.abs(ts - prev.ts) <= mergeGapMs) &&
      prev.text.length + text.length < 480;

    if (canMerge) {
      const prevEndsDash = /[—-]$/.test(prev.text);
      const sep = prevEndsDash ? " " : /[.!?…]$/.test(prev.text) ? " " : " ";
      prev.text = `${prev.text.replace(/[—-]+$/, "").trim()}${sep}${text}`.replace(/\s+/g, " ").trim();
      prev.ts = ts || prev.ts;
    } else {
      merged.push({
        id: item?.id || "",
        role,
        speaker,
        text,
        ts,
        source,
      });
    }
  }

  const pruned = merged.filter((turn, idx) => {
    if (turn.role === "sarah") return true;
    if (idx === merged.length - 1) return true;
    return !isFillerUtterance(turn.text);
  });

  return pruned.slice(-maxTurns);
}

export function selectEligibleLiveAudience(
  audienceQueue = [],
  { sessionStartedAt = 0, now = Date.now(), maxAgeMs = 3 * 60 * 1000, limit = 3 } = {}
) {
  if (!Array.isArray(audienceQueue) || audienceQueue.length === 0) return [];
  const eligible = audienceQueue.filter((q) => {
    if (!q || (q.status !== "new" && q.status !== "highlighted")) return false;
    if (q.source === "cora-embed") return false;
    const createdAt = Number(q.createdAt) || 0;
    if (createdAt > 0) {
      if (sessionStartedAt > 0 && createdAt < sessionStartedAt - 60_000) return false;
      if (maxAgeMs > 0 && now - createdAt > maxAgeMs) return false;
    }
    return Boolean(String(q.question || "").trim());
  });
  eligible.sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
  return eligible.slice(0, limit);
}

export function buildConversationMessages({ system, turns = [], finalUserPrompt = "" }) {
  const messages = [{ role: "system", content: system }];
  const history = [];

  for (const turn of turns) {
    const role = turn.role === "sarah" ? "assistant" : "user";
    const content = role === "assistant" ? turn.text : `[${turn.speaker}]: ${turn.text}`;
    const prev = history[history.length - 1];
    if (prev && prev.role === role) {
      prev.content = `${prev.content}\n${content}`;
    } else {
      history.push({ role, content });
    }
  }

  // Ensure history does not start with an orphan assistant message
  if (history.length > 0 && history[0].role === "assistant") {
    history.unshift({ role: "user", content: "[Palco]: (inizio della conversazione sul palco)" });
  }

  if (finalUserPrompt) {
    const prev = history[history.length - 1];
    if (prev && prev.role === "user") {
      prev.content = `${prev.content}\n\n${finalUserPrompt}`;
    } else {
      history.push({ role: "user", content: finalUserPrompt });
    }
  }

  if (history.length === 0) {
    history.push({ role: "user", content: finalUserPrompt || "Rispondi in breve al palco." });
  }

  return [...messages, ...history];
}

export class SarahBrain {
  constructor({ apiKey = "", baseUrl = DEFAULT_BASE_URL, model = DEFAULT_MODEL, memoryBank, fetchImpl = fetch } = {}) {
    this.apiKey = String(apiKey || "").trim();
    this.baseUrl = String(baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.model = String(model || DEFAULT_MODEL).trim() || DEFAULT_MODEL;
    this.memoryBank = memoryBank;
    this.fetchImpl = fetchImpl;
  }

  get enabled() {
    return this.apiKey.length > 0;
  }

  async chatCompletion({
    system,
    user,
    messages = null,
    temperature = 0.55,
    maxTokens = 320,
    jsonMode = false,
    timeoutMs = 35000,
  }) {
    if (!this.enabled) {
      throw new BrainError("Chiave LLM (GLITCH_DEEPSEEK_API_KEY) non configurata nella cassaforte Cora.", 503);
    }
    const isMartllm = /martllm/i.test(this.baseUrl);
    const finalMessages = Array.isArray(messages) && messages.length > 0
      ? messages
      : [
          { role: "system", content: system },
          { role: "user", content: user },
        ];
    const body = {
      model: this.model,
      messages: finalMessages,
      temperature,
      max_tokens: maxTokens,
      ...(isMartllm ? { reasoning_effort: "none" } : {}),
      ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
    };
    const res = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      const detail = (await res.text().catch(() => "")).slice(0, 220);
      throw new BrainError(`LLM HTTP ${res.status}${detail ? `: ${detail}` : ""}`, res.status === 401 ? 502 : res.status);
    }
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) throw new BrainError("Risposta vuota dal modello.", 502);
    return String(content).trim();
  }

  async evaluateIntervention({
    transcript = [],
    audienceQueue = [],
    sensitivity = "medium",
    force = false,
    sessionStartedAt = 0,
    now = Date.now(),
  } = {}) {
    const turns = coalesceTranscriptTurns(transcript, { maxRaw: 60, maxTurns: 14 });
    const latestTurn = turns[turns.length - 1] || null;
    const latestRoomTurn = [...turns].reverse().find((t) => t.role !== "sarah") || null;
    const lastSarahTurn = [...turns].reverse().find((t) => t.role === "sarah") || null;

    const stageHasFreshSpeech = Boolean(
      latestRoomTurn &&
        !isFillerUtterance(latestRoomTurn.text) &&
        (!latestRoomTurn.ts || now - latestRoomTurn.ts <= 90_000)
    );
    const latestIsRoom = Boolean(latestTurn && latestTurn.role !== "sarah");
    const addressedToSarah = Boolean(latestRoomTurn && isDirectCallToSarah(latestRoomTurn.text));

    // Strict channel isolation: when the stage microphone is actively speaking, NEVER pull
    // unrelated or old /sarah chat questions into the microphone reply.
    const pendingAudience =
      stageHasFreshSpeech || addressedToSarah
        ? []
        : selectEligibleLiveAudience(audienceQueue, { sessionStartedAt, now, maxAgeMs: 3 * 60 * 1000, limit: 3 });

    if (!force && turns.length === 0 && pendingAudience.length === 0) {
      return { wantsToSpeak: false, reason: "Nessun contesto recente da valutare." };
    }

    if (!force && pendingAudience.length === 0) {
      if (!latestIsRoom || !latestTurn || isFillerUtterance(latestTurn.text)) {
        return { wantsToSpeak: false, reason: "Nessuna frase significativa nuova dal palco." };
      }
    }

    const focusTurns = turns.slice(-3);
    const queryText = [
      ...focusTurns.map((r) => r.text),
      ...pendingAudience.map((q) => q.question),
    ].join(" ");
    const context = this.memoryBank.selectContext(queryText, {
      memoryLimit: 6,
      corpusLimit: 2,
      talkLimit: 2,
      strictRelevance: true,
    });
    const system = buildSarahStageSystemPrompt(context);

    const sensitivityGuide = {
      low: "Soglia ALTA: chiedi la parola SOLO se ti chiamano per nome ('Sarah'), se ti fanno una domanda diretta o commentano una tua frase, oppure se dicono una grossa ingenuità sull'AI.",
      medium: "Soglia MEDIA: chiedi la parola se ti chiamano per nome, se reagiscono a ciò che hai appena detto, o se c'è uno spunto chiaro e concreto nel discorso attuale.",
      high: "Soglia BASSA (attiva): intervieni volentieri appena c'è uno spunto vivo o una battuta su cui rispondere rimanendo perfettamente in tema con ciò che hanno appena detto.",
    }[sensitivity] || "Soglia MEDIA.";

    const instructionLines = [
      "[REGIA · VALUTAZIONE INTERVENTO DAL VIVO]",
      force
        ? "La regia ti chiede esplicitamente di rispondere ADESSO a ciò che è stato appena detto nella conversazione sopra: imposta wantsToSpeak=true e prepara una risposta 100% aderente all'ultimo turno."
        : `Valuta se vuoi chiedere la parola ora rispetto alla conversazione qui sopra. ${sensitivityGuide}`,
    ];

    if (latestRoomTurn) {
      instructionLines.push(`ULTIMO TURNO DAL PALCO a cui rispondere: [${latestRoomTurn.speaker}]: "${latestRoomTurn.text}"`);
    }
    if (lastSarahTurn) {
      instructionLines.push(`TUA BATTUTA PRECEDENTE (mantieni coerenza se si riferiscono a questa): "${lastSarahTurn.text}"`);
    }

    if (pendingAudience.length > 0) {
      instructionLines.push(
        "",
        "## Domande fresche dal pubblico in sala (/sarah LIVE — usale SOLO se il palco è in pausa e citando sempre nome e tema)",
        ...pendingAudience.map((q) => `- (id:${q.id}) ${q.name || "Ospite"}: "${q.question}"`)
      );
    }

    instructionLines.push(
      "",
      "REGOLE OBBLIGATORIE DI CONTESTO:",
      "1. Rispondi ESATTAMENTE all'ultimo turno dal palco qui sopra (es. se chiedono 'Sarah, ci ascolti?', conferma che li senti; se chiedono 'Ma sei convinta di quello che stai dicendo?', difendi o chiarisci proprio la tua battuta precedente).",
      "2. NON cambiare argomento, NON pescare domande non presenti qui sopra e NON recitare slogan su Terminator/comodità/delega se non c'entrano con la frase esatta.",
      "3. Se l'ultimo turno sono solo frammenti confusi o prove senza senso e non è forzato, imposta wantsToSpeak=false.",
      "4. Se invece scegli una domanda dalla lista pubblico qui sopra, nella frase parlata cita esplicitamente chi l'ha fatta e di cosa parla.",
      "",
      "Rispondi SOLO con un oggetto JSON valido con questi campi:",
      '{"wantsToSpeak": boolean, "urgency": "high"|"medium", "triggerSource": "debate"|"audience", "audienceId": string|null, "teaser": "max 8 parole coerenti con la risposta", "reason": "a cosa stai rispondendo in 1 riga per la regia", "speech": "1-2 frasi secche e dirette (10-35 parole) in italiano parlato, 100% coerenti col contesto sopra, zero preamboli, zero markdown, pronte per Soniox TTS"}'
    );

    const messages = buildConversationMessages({
      system,
      turns,
      finalUserPrompt: instructionLines.join("\n"),
    });

    const raw = await this.chatCompletion({
      messages,
      temperature: 0.5,
      maxTokens: 1000,
      jsonMode: true,
    });
    const parsed = extractJsonObject(raw);
    if (!parsed) throw new BrainError("Impossibile leggere la decisione JSON di Sarah.", 502);

    const wantsToSpeak = force ? true : Boolean(parsed.wantsToSpeak);
    const speech = cleanForSpeech(parsed.speech || "");
    if (!wantsToSpeak || !speech) {
      return {
        wantsToSpeak: false,
        reason: String(parsed.reason || "In ascolto, nessun intervento necessario ora.").slice(0, 180),
      };
    }

    const triggerSource = parsed.triggerSource === "audience" && pendingAudience.length > 0 ? "audience" : "debate";
    const matchedAudience =
      triggerSource === "audience" && parsed.audienceId
        ? pendingAudience.find((q) => q.id === parsed.audienceId) || null
        : null;

    return {
      wantsToSpeak: true,
      urgency: parsed.urgency === "high" || addressedToSarah ? "high" : "medium",
      triggerSource: matchedAudience ? "audience" : "debate",
      audienceId: matchedAudience ? matchedAudience.id : null,
      teaser: String(parsed.teaser || "Ho qualcosa da dire su questo.").replace(/\s+/g, " ").trim().slice(0, 110),
      reason: String(parsed.reason || "Risposta diretta al discorso sul palco.").replace(/\s+/g, " ").trim().slice(0, 220),
      speech,
    };
  }

  async generateReply({ prompt = "", speaker = "Palco", transcript = [], audienceQuestion = null } = {}) {
    const turns = coalesceTranscriptTurns(transcript, { maxRaw: 50, maxTurns: 12 });
    const focusTurns = turns.slice(-3);
    const contextText = [
      prompt,
      audienceQuestion?.question || "",
      ...focusTurns.map((e) => e.text),
    ].join(" ");
    const context = this.memoryBank.selectContext(contextText, {
      memoryLimit: 8,
      corpusLimit: 3,
      talkLimit: 3,
      strictRelevance: true,
    });
    const system = buildSarahStageSystemPrompt(context);

    const parts = [];
    if (audienceQuestion) {
      parts.push(
        `## Domanda del pubblico dalla chat /sarah\n${audienceQuestion.name || "Qualcuno in sala"} ha chiesto: "${audienceQuestion.question}"` +
          (audienceQuestion.sarahChatReply ? `\n(In chat gli avevi già accennato: "${audienceQuestion.sarahChatReply}")` : "")
      );
    }
    if (prompt) {
      parts.push(`## Richiesta diretta da ${speaker}\n${prompt}`);
    }
    parts.push(
      "Rispondi subito al microfono in 1-2 frasi secche e dirette (max 35 parole; 1 sola frase corta da 8-18 parole se è un saluto o una battuta). Rimani 100% aderente alla richiesta/conversazione sopra senza cambiare argomento né recitare slogan scollegati. Italiano parlato naturale, zero preamboli, zero Markdown o simboli."
    );

    const messages = buildConversationMessages({
      system,
      turns: audienceQuestion ? turns.slice(-4) : turns,
      finalUserPrompt: parts.join("\n\n"),
    });

    const raw = await this.chatCompletion({
      messages,
      temperature: 0.55,
      maxTokens: 260,
      jsonMode: false,
    });
    const speech = cleanForSpeech(raw);
    if (!speech) throw new BrainError("Risposta vuota da Sarah.", 502);
    return speech;
  }

  async selectBrochurePrompts({ candidates = [], photoAnalysis = null, count = 3 } = {}) {
    const cleanCandidates = (Array.isArray(candidates) ? candidates : [])
      .filter((c) => c && c.id && String(c.question || "").trim().length > 0)
      .slice(0, 60);

    if (cleanCandidates.length === 0) {
      throw new BrainError("Nessun prompt del pubblico disponibile da scegliere.", 400);
    }

    const targetCount = Math.min(Math.max(1, Number(count) || 3), cleanCandidates.length);
    const photoBlock = photoAnalysis?.summary
      ? `Contenuto letto dal foglio di carta fotografato: ${photoAnalysis.title ? `"${photoAnalysis.title}" — ` : ""}${photoAnalysis.summary}`
      : "Un foglio di carta scritto a mano fotografato dal vivo sul palco da trasformare in una piccola brochure web navigabile.";

    const system = [
      "Sei Sarah Jeanette Connor sul palco dell'evento GL!TCH Society a Ragusa.",
      "Nella demo live dal vivo il pubblico ha inviato prompt su /sarah per trasformare la foto di un foglio di carta in una piccola brochure web navigabile.",
      "Devi scegliere i prompt più interessanti, creativi e DIVERSI tra loro (stile, tono, pubblico o funzionalità differenti) così i 3 artefatti finali mostrino quanto cambia il risultato in base a come si guida l'AI.",
      "Scarta spam, doppioni, frasi vuote o richieste offensive. Rispondi SOLO in JSON valido.",
    ].join("\n");

    const listText = cleanCandidates
      .map((c, idx) => `${idx + 1}. id="${c.id}" · autore="${c.name || "Ospite"}" · prompt="${String(c.question).replace(/"/g, "'")}"`)
      .join("\n");

    const user = [
      photoBlock,
      "",
      `Seleziona esattamente ${targetCount} prompt diversi tra loro dalla lista qui sotto (usa gli "id" ESATTI, senza inventarli):`,
      listText,
      "",
      "Restituisci SOLO un oggetto JSON valido con questa struttura:",
      `{"selected": [{"id": "id_esatto", "reason": "1 frase secca in stile Sarah (max 18 parole) sul perché lo hai scelto"}], "announcement": "Annuncio vocale breve per il palco (2-3 frasi, 20-50 parole, italiano parlato naturale, zero markdown) in cui citi i nomi degli autori scelti e l'idea di ciascuno prima di generare le brochure."}`,
    ].join("\n");

    const raw = await this.chatCompletion({
      system,
      user,
      temperature: 0.45,
      maxTokens: 900,
      jsonMode: true,
    });
    const parsed = extractJsonObject(raw);
    if (!parsed || !Array.isArray(parsed.selected)) {
      throw new BrainError("Impossibile leggere la selezione dei 3 prompt da Sarah.", 502);
    }

    const byId = new Map(cleanCandidates.map((c) => [c.id, c]));
    const picked = [];
    const seen = new Set();

    for (const entry of parsed.selected) {
      const id = String(entry?.id || "").trim();
      if (!id || seen.has(id) || !byId.has(id)) continue;
      seen.add(id);
      const item = byId.get(id);
      picked.push({
        slot: picked.length + 1,
        audienceId: item.id,
        name: item.name || "Ospite",
        prompt: item.question,
        reason: String(entry.reason || "Direzione chiara e ben distinta dalle altre.").replace(/\s+/g, " ").trim().slice(0, 180),
      });
      if (picked.length >= targetCount) break;
    }

    // Guarantee exact targetCount even if LLM returned fewer valid IDs
    for (const item of cleanCandidates) {
      if (picked.length >= targetCount) break;
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      picked.push({
        slot: picked.length + 1,
        audienceId: item.id,
        name: item.name || "Ospite",
        prompt: item.question,
        reason: "Prompt concreto per mettere alla prova un altro taglio della brochure.",
      });
    }

    const fallbackAnnounce =
      picked.length === 1
        ? `Ho scelto il prompt di ${picked[0].name}. Vediamo cosa tira fuori la macchina dal vostro foglio.`
        : `Ho scelto ${picked.length} prompt: ${picked.map((p) => p.name).join(", ")}. Ognuno porta il foglio in una direzione diversa: vediamo i risultati.`;

    const announcement = cleanForSpeech(parsed.announcement || "") || fallbackAnnounce;

    return {
      selectedPrompts: picked,
      announcement,
    };
  }
}
