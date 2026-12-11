const DEFAULT_API = "https://api.soniox.com";
const DEFAULT_TTS_URL = "https://tts-rt.soniox.com/tts";
const DEFAULT_STT_WS = "wss://stt-rt.soniox.com/transcribe-websocket";
const DEFAULT_TTS_WS = "wss://tts-rt.soniox.com/tts-websocket";
const TTS_SAMPLE_RATE = 24000;
const STT_ASYNC_MODEL = "stt-async-v5";
const STT_RT_MODEL = "stt-rt-v6";
const TTS_MODEL = "tts-rt-v2";
const CACHE_TTL_MS = 60 * 60 * 1000;

export const STT_CONTEXT = {
  general: [
    { key: "event", value: "GL!TCH Society Ragusa Prima Classe" },
    { key: "topic", value: "Intelligenza Artificiale, Terminator, Sarah Connor, etica, delega, privacy, Demo Brochure, regia palco" },
  ],
  terms: [
    "Sarah Connor",
    "Skynet",
    "Terminator",
    "Cyberdyne",
    "GL!TCH Society",
    "Prima Classe",
    "Ragusa",
    "Cora",
    "Radix",
    "Soniox",
    "Demo Brochure",
    "brochure",
    "prompt",
    "Claude",
    "live",
    "regia",
    "palco",
    "mini-jack",
    "John Connor",
    "Kyle Reese",
    "Cameron",
    "John Henry",
    "Miles Dyson",
  ],
};

export const FALLBACK_VOICES = [
  { id: "Giulia", name: "Giulia", gender: "female", language: "it", description: "Italian female voice — clear and measured" },
  { id: "Valeria", name: "Valeria", gender: "female", language: "it", description: "Italian female voice — expressive and firm" },
  { id: "Riccardo", name: "Riccardo", gender: "male", language: "it", description: "Italian male voice" },
  { id: "Alessandro", name: "Alessandro", gender: "male", language: "it", description: "Italian male voice" },
  { id: "Emma", name: "Emma", gender: "female", language: "en", description: "English female voice" },
];

export function cleanForSpeech(text) {
  return String(text || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[*_~#>]/g, " ")
    .replace(/\([^)]{1,40}\)/g, (m) => (/^(ride|sospira|pausa|sorride|ironica|seria)/i.test(m.slice(1, -1).trim()) ? " " : m))
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1200);
}

export class SonioxError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.status = status;
  }
}

export class SonioxClient {
  constructor({ apiKey = "", apiBase = DEFAULT_API, ttsUrl = DEFAULT_TTS_URL, sttWsUrl = DEFAULT_STT_WS, ttsWsUrl = DEFAULT_TTS_WS, fetchImpl = fetch } = {}) {
    this.apiKey = String(apiKey || "").trim();
    this.apiBase = String(apiBase || DEFAULT_API).replace(/\/+$/, "");
    this.ttsUrl = String(ttsUrl || DEFAULT_TTS_URL);
    this.sttWsUrl = String(sttWsUrl || DEFAULT_STT_WS);
    this.ttsWsUrl = String(ttsWsUrl || DEFAULT_TTS_WS);
    this.fetchImpl = fetchImpl;
    this.voicesCache = { items: null, at: 0 };
  }

  get enabled() {
    return this.apiKey.length > 0;
  }

  async request(url, { method = "GET", headers = {}, body, timeoutMs = 45000 } = {}) {
    if (!this.enabled) throw new SonioxError("SONIOX_API_KEY non configurata nella cassaforte Cora.", 503);
    const res = await this.fetchImpl(url, {
      method,
      headers: { Authorization: `Bearer ${this.apiKey}`, ...headers },
      body,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      const detail = (await res.text().catch(() => "")).slice(0, 240);
      throw new SonioxError(`Soniox HTTP ${res.status}${detail ? `: ${detail}` : ""}`, res.status === 401 ? 502 : res.status);
    }
    return res;
  }

  async createRealtimeSttToken({ expiresInSeconds = 3600 } = {}) {
    const ttl = Math.max(60, Math.min(3600, Math.floor(Number(expiresInSeconds) || 3600)));
    const res = await this.request(`${this.apiBase}/v1/auth/temporary-api-key`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        usage_type: "transcribe_websocket",
        expires_in_seconds: ttl,
        client_reference_id: "glitch-sarah-live",
      }),
      timeoutMs: 15000,
    });
    const data = await res.json();
    if (!data?.api_key) throw new SonioxError("Soniox non ha restituito una temporary API key.", 502);
    return {
      apiKey: data.api_key,
      expiresAt: data.expires_at || "",
      wsUrl: this.sttWsUrl,
      model: STT_RT_MODEL,
    };
  }

  async createRealtimeTtsToken({ expiresInSeconds = 300, maxSessionDurationSeconds = 120 } = {}) {
    const ttl = Math.max(60, Math.min(3600, Math.floor(Number(expiresInSeconds) || 300)));
    const maxDur = Math.max(30, Math.min(300, Math.floor(Number(maxSessionDurationSeconds) || 120)));
    const res = await this.request(`${this.apiBase}/v1/auth/temporary-api-key`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        usage_type: "tts_rt",
        expires_in_seconds: ttl,
        max_session_duration_seconds: maxDur,
        client_reference_id: "glitch-sarah-live",
      }),
      timeoutMs: 15000,
    });
    const data = await res.json();
    if (!data?.api_key) throw new SonioxError("Soniox non ha restituito una temporary API key TTS.", 502);
    return {
      apiKey: data.api_key,
      expiresAt: data.expires_at || "",
      wsUrl: this.ttsWsUrl,
      model: TTS_MODEL,
      sampleRate: TTS_SAMPLE_RATE,
      audioFormat: "pcm_s16le",
    };
  }

  async synthesizeStream(text, { voice = "Giulia", language = "it", speed = 1.08, sampleRate = TTS_SAMPLE_RATE } = {}) {
    const spoken = cleanForSpeech(text);
    if (!spoken) throw new SonioxError("Testo da pronunciare vuoto.", 400);
    const clampedSpeed = Math.min(1.3, Math.max(0.7, Number(speed) || 1.08));
    const rate = [16000, 24000, 44100, 48000].includes(Number(sampleRate)) ? Number(sampleRate) : TTS_SAMPLE_RATE;
    const res = await this.request(this.ttsUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: TTS_MODEL,
        language: language || "it",
        voice: voice || "Giulia",
        audio_format: "pcm_s16le",
        sample_rate: rate,
        speed: Number(clampedSpeed.toFixed(2)),
        text: spoken,
      }),
      timeoutMs: 45000,
    });
    return {
      stream: res.body,
      contentType: "audio/pcm",
      sampleRate: rate,
      spokenText: spoken,
    };
  }

  async transcribeChunk(bytes, { filename = "chunk.webm", language = "it", languages } = {}) {
    if (!bytes?.length) throw new SonioxError("Audio vuoto.", 400);
    if (bytes.length > 9 * 1024 * 1024) throw new SonioxError("Chunk audio troppo grande.", 413);
    const primaryLang =
      String(language || (Array.isArray(languages) && languages[0]) || "it")
        .trim()
        .toLowerCase()
        .slice(0, 5) || "it";
    const form = new FormData();
    form.append("file", new Blob([bytes]), filename.replace(/[^\w.-]/g, "_").slice(-60) || "chunk.webm");
    const fileRes = await this.request(`${this.apiBase}/v1/files`, { method: "POST", body: form, timeoutMs: 30000 });
    const file = await fileRes.json();
    let transcription = null;
    try {
      const trRes = await this.request(`${this.apiBase}/v1/transcriptions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: STT_ASYNC_MODEL,
          file_id: file.id,
          language_hints: [primaryLang],
          language_hints_strict: true,
          enable_language_identification: false,
          enable_speaker_diarization: true,
          context: STT_CONTEXT,
          client_reference_id: "glitch-sarah-live",
        }),
        timeoutMs: 30000,
      });
      transcription = await trRes.json();
      const deadline = Date.now() + 45000;
      let state = transcription;
      while (state.status !== "completed") {
        if (state.status === "error") {
          throw new SonioxError(`Trascrizione Soniox fallita: ${state.error_message || "errore"}`, 502);
        }
        if (Date.now() > deadline) throw new SonioxError("Timeout trascrizione Soniox.", 504);
        await new Promise((r) => setTimeout(r, 600));
        const pollRes = await this.request(`${this.apiBase}/v1/transcriptions/${transcription.id}`, { timeoutMs: 15000 });
        state = await pollRes.json();
      }
      const outRes = await this.request(`${this.apiBase}/v1/transcriptions/${transcription.id}/transcript`, { timeoutMs: 20000 });
      const transcript = await outRes.json();
      const tokens = Array.isArray(transcript.tokens) ? transcript.tokens : [];
      const speakers = [...new Set(tokens.map((t) => t.speaker).filter(Boolean))];
      const cleanText = String(transcript.text || "")
        .replace(/<(?:end|fin)>/gi, " ")
        .replace(/\s+/g, " ")
        .trim();
      return {
        text: cleanText,
        speaker: speakers[0] ? `Speaker ${speakers[0]}` : "Palco",
        tokensCount: tokens.length,
      };
    } finally {
      if (transcription?.id) {
        this.request(`${this.apiBase}/v1/transcriptions/${transcription.id}`, { method: "DELETE", timeoutMs: 10000 }).catch(() => {});
      }
      if (file?.id) {
        this.request(`${this.apiBase}/v1/files/${file.id}`, { method: "DELETE", timeoutMs: 10000 }).catch(() => {});
      }
    }
  }

  async synthesize(text, { voice = "Giulia", language = "it", speed = 1.08, format = "mp3" } = {}) {
    const spoken = cleanForSpeech(text);
    if (!spoken) throw new SonioxError("Testo da pronunciare vuoto.", 400);
    const fmt = format === "wav" ? "wav" : "mp3";
    const clampedSpeed = Math.min(1.3, Math.max(0.7, Number(speed) || 1.08));
    const res = await this.request(this.ttsUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: TTS_MODEL,
        language: language || "it",
        voice: voice || "Giulia",
        audio_format: fmt,
        speed: Number(clampedSpeed.toFixed(2)),
        ...(fmt === "wav" ? { sample_rate: 24000 } : {}),
        text: spoken,
      }),
      timeoutMs: 45000,
    });
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length < 100) throw new SonioxError("Audio TTS vuoto da Soniox.", 502);
    return {
      bytes,
      contentType: fmt === "wav" ? "audio/wav" : "audio/mpeg",
      spokenText: spoken,
    };
  }

  async listVoices() {
    if (!this.enabled) return FALLBACK_VOICES;
    if (this.voicesCache.items && Date.now() - this.voicesCache.at < CACHE_TTL_MS) {
      return this.voicesCache.items;
    }
    const accentOf = (description, languages) => {
      const desc = String(description || "");
      if (/\bItalian\b/i.test(desc)) return "it";
      if (/\b(English|American|British|Australian|Irish|Scottish)\b/i.test(desc)) return "en";
      if (/\b(Spanish|Mexican|Argentin\w*|Colombian|Castilian)\b/i.test(desc)) return "es";
      if (/\b(French|Parisian)\b/i.test(desc)) return "fr";
      if (/\b(German|Austrian)\b/i.test(desc)) return "de";
      if (/\b(Portuguese|Brazilian)\b/i.test(desc)) return "pt";
      return (Array.isArray(languages) && languages[0]) || "";
    };
    const normalize = (v, custom = false) => ({
      id: String(v.id || v.name || ""),
      name: String(v.name || v.id || ""),
      gender: String(v.gender || "").toLowerCase(),
      language: accentOf(v.description, v.languages) || (custom ? "custom" : "en"),
      description: String(v.description || (custom ? "Custom voice" : "")).slice(0, 200),
    });

    const byId = new Map();
    try {
      const res = await this.request(`${this.apiBase}/v1/tts-models`, { timeoutMs: 12000 });
      const data = await res.json();
      const models = Array.isArray(data?.models) ? data.models : [];
      const model = models.find((m) => m.id === TTS_MODEL) || models[0];
      const builtIn = Array.isArray(model?.voices) ? model.voices : [];
      for (const v of builtIn) {
        const item = normalize(v, false);
        if (item.id && !byId.has(item.id)) byId.set(item.id, item);
      }
    } catch {
      // Keep fallback below if built-in catalog fails
    }

    try {
      const res = await this.request(`${this.apiBase}/v1/voices`, { timeoutMs: 8000 });
      const data = await res.json();
      const custom = Array.isArray(data?.voices) ? data.voices : Array.isArray(data) ? data : [];
      for (const v of custom) {
        const item = normalize(v, true);
        if (item.id && !byId.has(item.id)) byId.set(item.id, item);
      }
    } catch {
      // Custom voices endpoint is optional
    }

    if (byId.size > 0) {
      const mapped = [...byId.values()];
      mapped.sort((a, b) => {
        const score = (v) =>
          v.id === "Giulia"
            ? 0
            : v.id === "Valeria"
              ? 1
              : v.language === "it" && v.gender === "female"
                ? 2
                : v.language === "it"
                  ? 3
                  : v.language === "custom"
                    ? 4
                    : 5;
        return score(a) - score(b) || a.name.localeCompare(b.name);
      });
      this.voicesCache = { items: mapped, at: Date.now() };
      return mapped;
    }
    return FALLBACK_VOICES;
  }
}
