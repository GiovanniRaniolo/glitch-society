import { buildSarahStageSystemPrompt } from "./sarah-memories.js";
import { cleanForSpeech } from "./soniox.js";

const DEFAULT_BASE_URL = "https://api.deepseek.com/v1";
const DEFAULT_MODEL = "deepseek-chat";

export class BrainError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.status = status;
  }
}

function extractJsonObject(text) {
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

  async chatCompletion({ system, user, temperature = 0.7, maxTokens = 320, jsonMode = false }) {
    if (!this.enabled) {
      throw new BrainError("Chiave LLM (GLITCH_DEEPSEEK_API_KEY) non configurata nella cassaforte Cora.", 503);
    }
    const isMartllm = /martllm/i.test(this.baseUrl);
    const body = {
      model: this.model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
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
      signal: AbortSignal.timeout(35000),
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

  async evaluateIntervention({ transcript = [], audienceQueue = [], sensitivity = "medium", force = false } = {}) {
    const recent = transcript.slice(-14);
    const sarahSpoken = transcript.filter((e) => e.role === "sarah").slice(-6);
    const pendingAudience = audienceQueue.filter((q) => q.status === "new" || q.status === "highlighted").slice(-5);

    if (!force && recent.length === 0 && pendingAudience.length === 0) {
      return { wantsToSpeak: false, reason: "Nessun contesto recente da valutare." };
    }

    const queryText = [
      ...recent.map((r) => r.text),
      ...pendingAudience.map((q) => q.question),
    ].join(" ");
    const context = this.memoryBank.selectContext(queryText, { memoryLimit: 16, corpusLimit: 4, talkLimit: 3 });
    const system = buildSarahStageSystemPrompt(context);

    const sensitivityGuide = {
      low: "Soglia ALTA: chiedi la parola SOLO se ti chiamano per nome ('Sarah'), se dicono una grossa ingenuità sulla fiducia nell'AI/automazione, o se c'è una domanda forte dal pubblico in chat.",
      medium: "Soglia MEDIA: chiedi la parola quando c'è un aggancio concreto su delega, algoritmi, controllo, privacy, Terminator o una domanda interessante dal pubblico in chat.",
      high: "Soglia BASSA (attiva): intervieni volentieri appena c'è uno spunto vivo nel dibattito o nella chat del pubblico su cui fare una battuta tagliente o una domanda scomoda.",
    }[sensitivity] || "Soglia MEDIA.";

    const recentText = recent.length
      ? recent.map((e) => `[${e.speaker}] ${e.text}`).join("\n")
      : "(nessuna battuta trascritta finora)";
    const audienceText = pendingAudience.length
      ? pendingAudience.map((q) => `- (id:${q.id}) ${q.name || "Ospite"}: "${q.question}"`).join("\n")
      : "(nessuna nuova domanda dalla chat /sarah)";
    const prevText = sarahSpoken.length
      ? sarahSpoken.map((e) => `- ${e.text}`).join("\n")
      : "(nessuno)";

    const user = [
      "Stai ascoltando dal vivo il dibattito al Prima Classe e la chat del pubblico su /sarah.",
      force
        ? "La regia ti chiede esplicitamente uno spunto per intervenire ADESSO: imposta wantsToSpeak=true e prepara un intervento tagliente, breve e parlato."
        : `Valuta se vuoi chiedere la parola (far lampeggiare il tuo schermo per chiedere al moderatore di darti il microfono). ${sensitivityGuide}`,
      "",
      "## Ultime frasi dal microfono in sala",
      recentText,
      "",
      "## Nuove domande del pubblico dalla chat /sarah",
      audienceText,
      "",
      "## Tuoi interventi già fatti (NON ripeterli)",
      prevText,
      "",
      "Rispondi SOLO con un oggetto JSON valido con questi campi:",
      '{"wantsToSpeak": boolean, "urgency": "high"|"medium", "triggerSource": "debate"|"audience", "audienceId": string|null, "teaser": "max 8 parole per il blink sullo schermo", "reason": "motivo sintetico per la regia", "speech": "1-2 frasi secche e dirette (10-35 parole) in italiano parlato, zero preamboli, zero markdown, pronte per Soniox TTS"}',
    ].join("\n");

    const raw = await this.chatCompletion({ system, user, temperature: 0.7, maxTokens: 1000, jsonMode: true });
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
    const matchedAudience = parsed.audienceId ? pendingAudience.find((q) => q.id === parsed.audienceId) : null;

    return {
      wantsToSpeak: true,
      urgency: parsed.urgency === "high" ? "high" : "medium",
      triggerSource,
      audienceId: matchedAudience ? matchedAudience.id : (triggerSource === "audience" ? pendingAudience[0]?.id || null : null),
      teaser: String(parsed.teaser || "Ho qualcosa da dire su questo.").replace(/\s+/g, " ").trim().slice(0, 110),
      reason: String(parsed.reason || "Spunto rilevante nel dibattito.").replace(/\s+/g, " ").trim().slice(0, 220),
      speech,
    };
  }

  async generateReply({ prompt = "", speaker = "Palco", transcript = [], audienceQuestion = null } = {}) {
    const recent = transcript.slice(-12);
    const contextText = [
      prompt,
      audienceQuestion?.question || "",
      ...recent.map((e) => e.text),
    ].join(" ");
    const context = this.memoryBank.selectContext(contextText, { memoryLimit: 18, corpusLimit: 5, talkLimit: 3 });
    const system = buildSarahStageSystemPrompt(context);

    const parts = [];
    if (recent.length > 0) {
      parts.push("## Trascrizione recente dal palco\n" + recent.map((e) => `[${e.speaker}] ${e.text}`).join("\n"));
    }
    if (audienceQuestion) {
      parts.push(
        `## Domanda del pubblico dalla chat /sarah\n${audienceQuestion.name || "Qualcuno in sala"} ha chiesto: "${audienceQuestion.question}"` +
        (audienceQuestion.sarahChatReply ? `\n(In chat gli avevi già accennato: "${audienceQuestion.sarahChatReply}")` : "")
      );
    }
    if (prompt) {
      parts.push(`## Richiesta diretta da ${speaker}\n${prompt}`);
    }
    parts.push("Rispondi subito al microfono in 1-2 frasi secche e dirette (max 35 parole; 1 sola frase corta da 8-18 parole se è un saluto o una battuta). Vai dritta al punto, zero preamboli, zero prediche, italiano parlato naturale, zero Markdown o simboli.");

    const raw = await this.chatCompletion({
      system,
      user: parts.join("\n\n"),
      temperature: 0.72,
      maxTokens: 260,
      jsonMode: false,
    });
    const speech = cleanForSpeech(raw);
    if (!speech) throw new BrainError("Risposta vuota da Sarah.", 502);
    return speech;
  }
}
