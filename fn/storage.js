import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CUES_PRESET_VERSION, LEGACY_CUE_IDS, TALK_12_DEC_CUES } from "./talk-context.js";

const DEFAULT_CUES = TALK_12_DEC_CUES;

function isLegacyCuePreset(cues) {
  if (!Array.isArray(cues) || cues.length !== LEGACY_CUE_IDS.length) return false;
  return LEGACY_CUE_IDS.every((id, idx) => cues[idx]?.id === id);
}

function uid(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${randomBytes(4).toString("hex")}`;
}

export function normalizeVisitorId(raw) {
  return String(raw || "")
    .trim()
    .replace(/[^a-zA-Z0-9._:-]/g, "")
    .slice(0, 64);
}

export function normalizeNameKey(raw) {
  return String(raw || "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .slice(0, 60);
}

function formatRomeDate(date = new Date()) {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Rome",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function defaultArtifactFilename(date = new Date()) {
  return `trascrizioni/sarah-live-${formatRomeDate(date)}.md`;
}

function defaultBrochureState() {
  return {
    active: false,
    openedAt: 0,
    photo: null,
    photoAnalysis: null,
    status: "idle",
    selectionId: "",
    selectedAt: 0,
    announcement: "",
    selectedPrompts: [],
    runId: "",
    generatedAt: 0,
    lastError: "",
    artifacts: [],
    showcase: {
      mode: "off",
      activeSlot: 1,
      viewport: "desktop",
      updatedAt: 0,
    },
    publicShareReady: false,
  };
}

function defaultState() {
  const now = Date.now();
  return {
    sessionId: uid("live"),
    startedAt: now,
    updatedAt: now,
    revision: 1,
    cuesPresetVersion: CUES_PRESET_VERSION,
    stage: {
      status: "idle",
      subtitle: "",
      speakerLabel: "",
      activeSpeech: null,
      shadesOn: false,
      showTranscript: false,
      showAudience: false,
      killSwitchAt: 0,
    },
    pendingRequest: null,
    transcript: [],
    archivedTranscripts: [],
    cues: DEFAULT_CUES.map((c) => ({ ...c })),
    audience: [],
    bannedUsers: [],
    publicChatEpoch: 1,
    embedClearedAt: 0,
    settings: {
      voice: "Giulia",
      speed: 1.08,
      language: "it",
      sensitivity: "medium",
      autoEvaluate: true,
      autoSaveArtifact: true,
      embedAutoSync: true,
      artifactFolder: "",
      artifactPath: defaultArtifactFilename(),
      soundFx: true,
    },
    artifactSync: {
      lastSavedAt: 0,
      lastVersion: "",
      lastFolder: "",
      lastPath: "",
      lastError: "",
      dirtyCount: 0,
    },
    brochure: defaultBrochureState(),
  };
}

export function formatTranscriptMarkdown(state) {
  const started = new Date(state.startedAt || Date.now()).toISOString();
  const updated = new Date(state.updatedAt || Date.now()).toISOString();
  const lines = [
    "# GL!TCH Society — Trascrizione Live /sarah-live",
    "",
    `- **Sessione:** \`${state.sessionId}\``,
    `- **Inizio:** ${started}`,
    `- **Ultimo aggiornamento:** ${updated}`,
    `- **Battute trascritte:** ${state.transcript.length}`,
    `- **Domande pubblico (/sarah):** ${state.audience.length}`,
    "",
    "## Trascrizione",
    "",
  ];
  if (state.transcript.length === 0) {
    lines.push("_Nessuna trascrizione registrata finora._", "");
  } else {
    for (const item of state.transcript) {
      const hhmmss = new Date(item.ts).toISOString().slice(11, 19);
      const tag = item.role === "sarah" ? "**SARAH CONNOR**" : item.role === "audience" ? `**PUBBLICO (${item.speaker})**` : `**${item.speaker}**`;
      lines.push(`- \`${hhmmss}\` ${tag}: ${item.text}`);
    }
    lines.push("");
  }
  if (state.audience.length > 0) {
    lines.push("## Domande dalla chat /sarah", "");
    for (const q of state.audience) {
      const hhmmss = new Date(q.createdAt).toISOString().slice(11, 19);
      lines.push(`- \`${hhmmss}\` **${q.name || "Ospite"}** [${q.status}]: ${q.question}`);
    }
    lines.push("");
  }
  return lines.join("\n");
}

export class LiveStorage {
  constructor({ dataDir = "", coraApi = "", defaultArtifactFolder = "", fetchImpl = fetch } = {}) {
    this.dataDir = this.resolveDataDir(dataDir);
    this.stateFile = join(this.dataDir, "state.json");
    this.coraApi = String(coraApi || "").replace(/\/+$/, "");
    this.defaultArtifactFolder = String(defaultArtifactFolder || "").trim();
    this.fetchImpl = fetchImpl;
    this.state = this.load();
    if (this.defaultArtifactFolder && !this.state.settings.artifactFolder) {
      this.state.settings.artifactFolder = this.defaultArtifactFolder;
    }
    this.saveTimer = null;
  }

  resolveDataDir(explicit) {
    const candidates = [explicit, "/data", join(process.cwd(), "data")].filter(Boolean);
    for (const dir of candidates) {
      try {
        mkdirSync(dir, { recursive: true });
        const probe = join(dir, ".write-probe");
        writeFileSync(probe, "ok");
        renameSync(probe, join(dir, ".write-probe-ok"));
        return dir;
      } catch {
        // Try next candidate
      }
    }
    throw new Error("Nessuna directory scrivibile per /data.");
  }

  load() {
    if (!existsSync(this.stateFile)) {
      const initial = defaultState();
      this.persist(initial);
      return initial;
    }
    try {
      const raw = JSON.parse(readFileSync(this.stateFile, "utf8"));
      const base = defaultState();
      const shouldMigrateCues =
        Number(raw.cuesPresetVersion || 1) < CUES_PRESET_VERSION &&
        isLegacyCuePreset(raw.cues);
      const next = {
        ...base,
        ...raw,
        cuesPresetVersion: shouldMigrateCues ? CUES_PRESET_VERSION : (raw.cuesPresetVersion || CUES_PRESET_VERSION),
        stage: { ...base.stage, ...(raw.stage || {}), activeSpeech: raw.stage?.activeSpeech || null },
        settings: { ...base.settings, ...(raw.settings || {}) },
        artifactSync: { ...base.artifactSync, ...(raw.artifactSync || {}) },
        transcript: Array.isArray(raw.transcript) ? raw.transcript : [],
        archivedTranscripts: Array.isArray(raw.archivedTranscripts) ? raw.archivedTranscripts : [],
        cues: shouldMigrateCues
          ? base.cues
          : (Array.isArray(raw.cues) && raw.cues.length > 0 ? raw.cues : base.cues),
        audience: Array.isArray(raw.audience) ? raw.audience : [],
        bannedUsers: Array.isArray(raw.bannedUsers) ? raw.bannedUsers : [],
        brochure: {
          ...base.brochure,
          ...(raw.brochure || {}),
          selectedPrompts: Array.isArray(raw.brochure?.selectedPrompts) ? raw.brochure.selectedPrompts : [],
          artifacts: Array.isArray(raw.brochure?.artifacts) ? raw.brochure.artifacts : [],
          showcase: {
            ...base.brochure.showcase,
            ...(raw.brochure?.showcase || {}),
          },
        },
      };
      if (shouldMigrateCues) {
        next.revision = (Number(next.revision) || 1) + 1;
        this.persist(next);
      }
      return next;
    } catch {
      const fallback = defaultState();
      this.persist(fallback);
      return fallback;
    }
  }

  persist(target = this.state) {
    const tmp = `${this.stateFile}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(target, null, 2), "utf8");
    renameSync(tmp, this.stateFile);
  }

  touch() {
    this.state.updatedAt = Date.now();
    this.state.revision += 1;
    this.persist();
    return this.state;
  }

  appendTranscript({ speaker = "Palco", role = "room", text = "", source = "manual" }) {
    const clean = String(text || "")
      .replace(/<(?:end|fin)>/gi, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 2000);
    if (!clean) return null;
    const normalizedRole = ["room", "host", "sarah", "audience"].includes(role) ? role : "room";
    const normalizedSource = String(source || "manual").slice(0, 32);
    const now = Date.now();
    if (normalizedRole === "room" && normalizedSource !== "manual") {
      const normalizedKey = clean.toLowerCase();
      const recent = this.state.transcript.slice(-3);
      for (let i = recent.length - 1; i >= 0; i -= 1) {
        const prev = recent[i];
        if (
          prev.role === "room" &&
          now - Number(prev.ts || 0) < 8000 &&
          String(prev.text || "").replace(/\s+/g, " ").trim().toLowerCase() === normalizedKey
        ) {
          return { ...prev, deduplicated: true };
        }
      }
    }
    const entry = {
      id: uid("tr"),
      ts: now,
      speaker: String(speaker || "Palco").trim().slice(0, 60),
      role: normalizedRole,
      text: clean,
      source: normalizedSource,
    };
    this.state.transcript.push(entry);
    if (this.state.transcript.length > 1200) {
      this.state.transcript = this.state.transcript.slice(-1200);
    }
    this.state.artifactSync.dirtyCount += 1;
    this.touch();
    this.scheduleArtifactSync();
    return entry;
  }

  cancelScheduledArtifactSync() {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
  }

  clearTranscript() {
    this.cancelScheduledArtifactSync();
    const clearedCount = this.state.transcript.length;
    this.state.transcript = [];
    this.state.pendingRequest = null;
    this.state.stage.subtitle = "";
    this.state.stage.liveCaption = null;
    this.state.stage.activeSpeech = null;
    if (["speaking", "requesting_floor", "thinking"].includes(this.state.stage.status)) {
      this.state.stage.status = "idle";
    }
    this.state.artifactSync.dirtyCount = 0;
    this.touch();
    return { clearedCount };
  }

  async listExistingArtifactPaths(dir = "trascrizioni") {
    const taken = new Set();
    const addPath = (raw) => {
      const clean = String(raw || "").trim().replace(/^\/+/, "").toLowerCase();
      if (clean) taken.add(clean);
    };
    addPath(this.state.settings.artifactPath);
    addPath(this.state.artifactSync.lastPath);
    for (const item of this.state.archivedTranscripts || []) {
      addPath(item?.path);
    }
    const exportDir = join(this.dataDir, "exports");
    if (existsSync(exportDir)) {
      try {
        for (const name of readdirSync(exportDir)) {
          addPath(dir ? `${dir}/${name}` : name);
        }
      } catch {
        // ignore local export scan errors
      }
    }
    if (this.coraApi) {
      try {
        const qs = new URLSearchParams();
        if (this.state.settings.artifactFolder) {
          qs.set("folder", this.state.settings.artifactFolder);
        }
        const query = qs.toString();
        const res = await this.fetchImpl(`${this.coraApi}/files${query ? `?${query}` : ""}`, {
          signal: AbortSignal.timeout(5000),
        });
        if (res.ok) {
          const listing = await res.json().catch(() => null);
          const files = Array.isArray(listing?.files) ? listing.files : [];
          for (const file of files) {
            addPath(file?.path);
          }
        }
      } catch {
        // fail open on listing errors; local & state tracking still guard against collisions
      }
    }
    return taken;
  }

  async resolveNextArtifactPath(date = new Date()) {
    const prev = String(this.state.settings.artifactPath || "").trim().replace(/^\/+/, "");
    const slashIdx = prev.lastIndexOf("/");
    const dir = slashIdx > 0 ? prev.slice(0, slashIdx) : "trascrizioni";
    const taken = await this.listExistingArtifactPaths(dir);
    const day = formatRomeDate(date);
    const prefix = dir ? `${dir}/` : "";
    const first = `${prefix}sarah-live-${day}.md`;
    if (!taken.has(first.toLowerCase())) return first;
    for (let i = 2; i < 1000; i += 1) {
      const candidate = `${prefix}sarah-live-${day}-${i}.md`;
      if (!taken.has(candidate.toLowerCase())) return candidate;
    }
    return `${prefix}sarah-live-${day}-${Date.now()}.md`;
  }

  async startNewTranscript({ date = new Date() } = {}) {
    this.cancelScheduledArtifactSync();
    const previousPath = this.state.settings.artifactPath || defaultArtifactFilename(date);
    const previousSessionId = this.state.sessionId;
    const previousCount = this.state.transcript.length;
    let archived = null;

    if (previousCount > 0) {
      const saveRes = await this.saveTranscriptToCora();
      if (this.coraApi && !saveRes.ok) {
        return {
          ok: false,
          error: saveRes.error || "Salvataggio della trascrizione precedente su Cora fallito.",
        };
      }
      archived = {
        saved: true,
        localOnly: Boolean(saveRes.localOnly),
        sessionId: previousSessionId,
        path: previousPath,
        count: previousCount,
        version: String(saveRes.lastVersion || ""),
        folder: String(saveRes.lastFolder || this.state.settings.artifactFolder || (saveRes.localOnly ? "local" : "self")),
        savedAt: Date.now(),
      };
    }

    const nextPath = await this.resolveNextArtifactPath(date);
    if (archived) {
      this.state.archivedTranscripts = [...(this.state.archivedTranscripts || []), archived].slice(-20);
    }

    this.state.sessionId = uid("live");
    this.state.startedAt = Date.now();
    this.state.transcript = [];
    this.state.pendingRequest = null;
    this.state.stage.subtitle = "";
    this.state.stage.liveCaption = null;
    this.state.stage.activeSpeech = null;
    if (["speaking", "requesting_floor", "thinking"].includes(this.state.stage.status)) {
      this.state.stage.status = "idle";
    }
    this.state.settings.artifactPath = nextPath;
    this.state.artifactSync = {
      lastSavedAt: 0,
      lastVersion: "",
      lastFolder: this.state.artifactSync.lastFolder || this.state.settings.artifactFolder || "",
      lastPath: "",
      lastError: "",
      dirtyCount: 0,
    };
    this.touch();

    return {
      ok: true,
      sessionId: this.state.sessionId,
      artifactPath: nextPath,
      archived,
      revision: this.state.revision,
    };
  }

  setPendingRequest(request) {
    if (!request) {
      this.state.pendingRequest = null;
      if (this.state.stage.status === "requesting_floor") {
        this.state.stage.status = "listening";
      }
      this.touch();
      return null;
    }
    const item = {
      id: request.id || uid("req"),
      teaser: String(request.teaser || "Voglio intervenire.").slice(0, 120),
      reason: String(request.reason || "").slice(0, 240),
      speech: String(request.speech || "").slice(0, 1200),
      urgency: request.urgency === "high" ? "high" : "medium",
      triggerSource: request.triggerSource === "audience" ? "audience" : "debate",
      audienceId: request.audienceId || null,
      createdAt: Date.now(),
    };
    this.state.pendingRequest = item;
    if (this.state.stage.status !== "speaking") {
      this.state.stage.status = "requesting_floor";
    }
    this.touch();
    return item;
  }

  emitSpeech({ text, mode = "live", cueId = null, audienceId = null }) {
    const clean = String(text || "").replace(/\s+/g, " ").trim().slice(0, 1200);
    if (!clean) return null;
    const speech = {
      id: uid("sp"),
      text: clean,
      voice: this.state.settings.voice,
      speed: this.state.settings.speed,
      language: this.state.settings.language,
      mode,
      cueId,
      audienceId,
      createdAt: Date.now(),
    };
    this.state.pendingRequest = null;
    this.state.stage.status = "speaking";
    this.state.stage.subtitle = clean;
    this.state.stage.speakerLabel = "SARAH CONNOR";
    this.state.stage.activeSpeech = speech;
    if (cueId) {
      const cue = this.state.cues.find((c) => c.id === cueId);
      if (cue) {
        cue.usedCount = (cue.usedCount || 0) + 1;
        cue.lastUsedAt = Date.now();
      }
    }
    if (audienceId) {
      const q = this.state.audience.find((a) => a.id === audienceId);
      if (q) q.status = "answered";
    }
    this.appendTranscript({ speaker: "Sarah Connor", role: "sarah", text: clean, source: mode === "cue" ? "cue" : "live-reply" });
    return speech;
  }

  killSwitch() {
    this.state.pendingRequest = null;
    this.state.stage.status = "muted";
    this.state.stage.activeSpeech = null;
    this.state.stage.liveCaption = null;
    this.state.stage.subtitle = "";
    this.state.stage.killSwitchAt = Date.now();
    this.touch();
    return this.state.stage;
  }

  updateStage(patch = {}) {
    const allowedStatuses = new Set(["idle", "listening", "thinking", "requesting_floor", "speaking", "muted"]);
    if (patch.status && allowedStatuses.has(patch.status)) {
      this.state.stage.status = patch.status;
      if (patch.status !== "speaking" && patch.clearSpeech !== false && patch.status !== "requesting_floor") {
        this.state.stage.activeSpeech = null;
      }
    }
    if (typeof patch.subtitle === "string") this.state.stage.subtitle = patch.subtitle.slice(0, 600);
    if (patch.liveCaption === null) {
      this.state.stage.liveCaption = null;
    } else if (patch.liveCaption && typeof patch.liveCaption === "object") {
      const capText = String(patch.liveCaption.text || "").replace(/\s+/g, " ").trim().slice(0, 240);
      this.state.stage.liveCaption = capText
        ? {
            role: patch.liveCaption.role === "sarah" ? "sarah" : "room",
            speaker: String(patch.liveCaption.speaker || "Palco").trim().slice(0, 48),
            text: capText,
            updatedAt: Date.now(),
          }
        : null;
    }
    if (typeof patch.speakerLabel === "string") this.state.stage.speakerLabel = patch.speakerLabel.slice(0, 60);
    if (typeof patch.shadesOn === "boolean") this.state.stage.shadesOn = patch.shadesOn;
    if (typeof patch.showTranscript === "boolean") this.state.stage.showTranscript = patch.showTranscript;
    if (typeof patch.showAudience === "boolean") this.state.stage.showAudience = patch.showAudience;
    if (patch.clearSpeech === true) this.state.stage.activeSpeech = null;
    this.touch();
    return this.state.stage;
  }

  updateSettings(patch = {}) {
    if (typeof patch.voice === "string" && patch.voice.trim()) this.state.settings.voice = patch.voice.trim().slice(0, 48);
    if (patch.speed !== undefined) {
      const n = Number(patch.speed);
      if (Number.isFinite(n)) this.state.settings.speed = Number(Math.min(1.3, Math.max(0.7, n)).toFixed(2));
    }
    if (typeof patch.language === "string" && ["it", "en"].includes(patch.language)) this.state.settings.language = patch.language;
    if (typeof patch.sensitivity === "string" && ["low", "medium", "high"].includes(patch.sensitivity)) this.state.settings.sensitivity = patch.sensitivity;
    if (typeof patch.autoEvaluate === "boolean") this.state.settings.autoEvaluate = patch.autoEvaluate;
    if (typeof patch.autoSaveArtifact === "boolean") this.state.settings.autoSaveArtifact = patch.autoSaveArtifact;
    if (typeof patch.embedAutoSync === "boolean") this.state.settings.embedAutoSync = patch.embedAutoSync;
    if (typeof patch.soundFx === "boolean") this.state.settings.soundFx = patch.soundFx;
    if (typeof patch.artifactFolder === "string") this.state.settings.artifactFolder = patch.artifactFolder.trim().replace(/^\/+|\/+$/g, "").slice(0, 120);
    if (typeof patch.artifactPath === "string" && patch.artifactPath.trim()) {
      const cleanPath = patch.artifactPath.trim().replace(/^\/+/, "").replace(/\.\./g, "").slice(0, 120);
      if (cleanPath) this.state.settings.artifactPath = cleanPath;
    }
    this.touch();
    return this.state.settings;
  }

  addCue({ title, text, act = "" }) {
    const t = String(title || "Nuova parte").trim().slice(0, 80);
    const body = String(text || "").trim().slice(0, 1200);
    if (!body) return null;
    const cleanAct = String(act || "").trim().slice(0, 24);
    const cue = { id: uid("cue"), ...(cleanAct ? { act: cleanAct } : {}), title: t || "Nuova parte", text: body, usedCount: 0, lastUsedAt: 0 };
    this.state.cues.push(cue);
    this.touch();
    return cue;
  }

  resetCues() {
    this.state.cues = DEFAULT_CUES.map((c) => ({ ...c }));
    this.state.cuesPresetVersion = CUES_PRESET_VERSION;
    this.touch();
    return this.state.cues;
  }

  resetCueCount(id) {
    const cue = this.state.cues.find((c) => c.id === id);
    if (!cue) return null;
    cue.usedCount = 0;
    cue.lastUsedAt = 0;
    this.touch();
    return cue;
  }

  resetAllCueCounts() {
    for (const cue of this.state.cues) {
      cue.usedCount = 0;
      cue.lastUsedAt = 0;
    }
    this.touch();
    return this.state.cues;
  }

  updateCue(id, patch = {}) {
    const cue = this.state.cues.find((c) => c.id === id);
    if (!cue) return null;
    if (typeof patch.title === "string" && patch.title.trim()) cue.title = patch.title.trim().slice(0, 80);
    if (typeof patch.text === "string" && patch.text.trim()) cue.text = patch.text.trim().slice(0, 1200);
    this.touch();
    return cue;
  }

  deleteCue(id) {
    const before = this.state.cues.length;
    this.state.cues = this.state.cues.filter((c) => c.id !== id);
    if (this.state.cues.length === before) return false;
    this.touch();
    return true;
  }

  addAudienceQuestion({
    externalId = "",
    visitorId = "",
    name = "Ospite",
    question = "",
    sarahChatReply = "",
    source = "manual",
    kind = "",
    createdAt = 0,
  }) {
    const cleanQ = String(question || "").replace(/\s+/g, " ").trim().slice(0, 800);
    if (!cleanQ) return null;
    const cleanReply = String(sarahChatReply || "").trim().slice(0, 800);
    if (externalId) {
      const existing = this.state.audience.find((item) => item.externalId === externalId);
      if (existing) {
        if (!existing.sarahChatReply && cleanReply) {
          existing.sarahChatReply = cleanReply;
          this.touch();
        }
        return null;
      }
    }
    const ts = Number(createdAt);
    const item = {
      id: uid("aud"),
      externalId: externalId || "",
      visitorId: normalizeVisitorId(visitorId),
      name: String(name || "Ospite").trim().slice(0, 60) || "Ospite",
      question: cleanQ,
      sarahChatReply: cleanReply,
      status: "new",
      source: source === "cora-embed" ? "cora-embed" : source === "live-public" ? "live-public" : "manual",
      kind:
        kind === "brochure-prompt"
          ? "brochure-prompt"
          : kind === "question"
            ? "question"
            : this.state.brochure?.active && source !== "cora-embed"
              ? "brochure-prompt"
              : "question",
      createdAt: Number.isFinite(ts) && ts > 0 ? ts : Date.now(),
    };
    this.state.audience.unshift(item);
    if (this.state.audience.length > 200) this.state.audience = this.state.audience.slice(0, 200);
    this.state.artifactSync.dirtyCount += 1;
    this.touch();
    this.scheduleArtifactSync();
    return item;
  }

  clearAudience() {
    this.state.audience = [];
    this.state.publicChatEpoch = (Number(this.state.publicChatEpoch) || 1) + 1;
    this.state.embedClearedAt = Date.now();
    if (this.state.pendingRequest?.audienceId) {
      this.state.pendingRequest = null;
    }
    this.state.artifactSync.dirtyCount += 1;
    this.touch();
    this.scheduleArtifactSync();
    return {
      audience: this.state.audience,
      publicChatEpoch: this.state.publicChatEpoch,
      embedClearedAt: this.state.embedClearedAt,
    };
  }

  reconcileEmbedAudience(activeExternalIds, { completeWindow = true, sinceAt = 0 } = {}) {
    const activeSet = activeExternalIds instanceof Set ? activeExternalIds : new Set(activeExternalIds || []);
    const minTs = Number(sinceAt) || 0;
    const before = this.state.audience.length;
    this.state.audience = this.state.audience.filter((item) => {
      if (item.source !== "cora-embed") return true;
      if (item.externalId && activeSet.has(item.externalId)) return true;
      if (!completeWindow && minTs > 0 && Number(item.createdAt || 0) < minTs) return true;
      return false;
    });
    const removed = before - this.state.audience.length;
    if (removed > 0) {
      if (
        this.state.pendingRequest?.audienceId &&
        !this.state.audience.some((item) => item.id === this.state.pendingRequest.audienceId)
      ) {
        this.state.pendingRequest = null;
      }
      this.state.artifactSync.dirtyCount += 1;
      this.touch();
      this.scheduleArtifactSync();
    }
    return removed;
  }

  updateAudienceStatus(id, status) {
    const allowed = new Set(["new", "highlighted", "answered", "dismissed"]);
    if (!allowed.has(status)) return null;
    const item = this.state.audience.find((q) => q.id === id);
    if (!item) return null;
    if (status === "highlighted") {
      for (const other of this.state.audience) {
        if (other.status === "highlighted" && other.id !== id) other.status = "new";
      }
    }
    item.status = status;
    this.touch();
    return item;
  }

  findBan({ visitorId = "", name = "" } = {}) {
    const list = Array.isArray(this.state.bannedUsers) ? this.state.bannedUsers : [];
    const cleanVid = normalizeVisitorId(visitorId);
    const cleanNameKey = normalizeNameKey(name);
    if (cleanVid) {
      const byVisitor = list.find((entry) => entry.visitorId && entry.visitorId === cleanVid);
      if (byVisitor) return byVisitor;
    }
    if (cleanNameKey) {
      const byNameOnly = list.find((entry) => !entry.visitorId && entry.nameKey && entry.nameKey === cleanNameKey);
      if (byNameOnly) return byNameOnly;
    }
    return null;
  }

  isVisitorBanned({ visitorId = "", name = "" } = {}) {
    return Boolean(this.findBan({ visitorId, name }));
  }

  banAudienceUser({ audienceId = "", visitorId = "", name = "", source = "" } = {}) {
    if (!Array.isArray(this.state.bannedUsers)) {
      this.state.bannedUsers = [];
    }
    const targetItem = audienceId ? this.state.audience.find((q) => q.id === audienceId) : null;
    if (audienceId && !targetItem) return null;

    const resolvedVisitorId = normalizeVisitorId(targetItem?.visitorId || visitorId);
    const resolvedName =
      String(targetItem?.name || name || "Ospite")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 60) || "Ospite";
    const resolvedNameKey = normalizeNameKey(resolvedName);
    if (!resolvedVisitorId && !resolvedNameKey) return null;

    const resolvedSource =
      targetItem?.source ||
      (source === "cora-embed" ? "cora-embed" : source === "live-public" ? "live-public" : "manual");
    const questionPreview = String(targetItem?.question || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120);

    const existing = resolvedVisitorId
      ? this.state.bannedUsers.find((entry) => entry.visitorId && entry.visitorId === resolvedVisitorId)
      : this.state.bannedUsers.find((entry) => !entry.visitorId && entry.nameKey && entry.nameKey === resolvedNameKey);

    let ban = existing;
    if (!ban) {
      ban = {
        id: uid("ban"),
        visitorId: resolvedVisitorId,
        name: resolvedName,
        nameKey: resolvedNameKey,
        source: resolvedSource,
        questionPreview,
        bannedAt: Date.now(),
      };
      this.state.bannedUsers.unshift(ban);
      if (this.state.bannedUsers.length > 500) {
        this.state.bannedUsers = this.state.bannedUsers.slice(0, 500);
      }
    }

    const removedIds = new Set();
    const keptAudience = [];
    for (const item of this.state.audience) {
      const sameTarget = Boolean(targetItem && item.id === targetItem.id);
      const sameVisitor = Boolean(
        resolvedVisitorId && item.visitorId && normalizeVisitorId(item.visitorId) === resolvedVisitorId
      );
      const sameNameOnly = Boolean(
        !resolvedVisitorId && resolvedNameKey && normalizeNameKey(item.name) === resolvedNameKey
      );
      if (sameTarget || sameVisitor || sameNameOnly) {
        removedIds.add(item.id);
      } else {
        keptAudience.push(item);
      }
    }
    this.state.audience = keptAudience;

    if (this.state.pendingRequest?.audienceId && removedIds.has(this.state.pendingRequest.audienceId)) {
      this.state.pendingRequest = null;
      if (this.state.stage.status === "requesting_floor") {
        this.state.stage.status = "listening";
      }
    }

    this.state.artifactSync.dirtyCount += 1;
    this.touch();
    this.scheduleArtifactSync();

    return {
      ban,
      alreadyBanned: Boolean(existing),
      removedCount: removedIds.size,
      audience: this.state.audience,
      bannedUsers: this.state.bannedUsers,
    };
  }

  brochuresDir() {
    const dir = join(this.dataDir, "brochures");
    mkdirSync(dir, { recursive: true });
    return dir;
  }

  ensureBrochureState() {
    if (!this.state.brochure) {
      this.state.brochure = defaultBrochureState();
    }
    if (!this.state.brochure.showcase) {
      this.state.brochure.showcase = defaultBrochureState().showcase;
    }
    return this.state.brochure;
  }

  updateBrochurePhase({ active, publicShareReady, reset = false, clearPhoto = false } = {}) {
    const b = this.ensureBrochureState();
    if (reset) {
      const keptPhoto = clearPhoto ? null : b.photo;
      const keptAnalysis = clearPhoto ? null : b.photoAnalysis;
      const keptActive = typeof active === "boolean" ? active : b.active;
      const keptOpenedAt = keptActive ? (b.openedAt || Date.now()) : 0;
      this.state.brochure = {
        ...defaultBrochureState(),
        active: keptActive,
        openedAt: keptOpenedAt,
        photo: keptPhoto,
        photoAnalysis: keptAnalysis,
      };
      this.touch();
      return this.state.brochure;
    }
    if (typeof active === "boolean") {
      b.active = active;
      if (active) {
        b.openedAt = Date.now();
      }
    }
    if (typeof publicShareReady === "boolean") {
      b.publicShareReady = publicShareReady;
    }
    this.touch();
    return b;
  }

  setBrochurePhoto({ buffer, mimeType, ext, filename = "foglio.jpg", sizeBytes = 0, width = 0, height = 0 }) {
    const b = this.ensureBrochureState();
    const safeExt = ["jpg", "png", "webp"].includes(ext) ? ext : "jpg";
    const fileNameOnDisk = `source-photo.${safeExt}`;
    const fullPath = join(this.brochuresDir(), fileNameOnDisk);
    writeFileSync(fullPath, buffer);
    const uploadedAt = Date.now();
    b.photo = {
      filename: String(filename || fileNameOnDisk).slice(0, 120),
      mimeType: String(mimeType || "image/jpeg"),
      ext: safeExt,
      localFile: fileNameOnDisk,
      sizeBytes: Number(sizeBytes || buffer.length),
      width: Number(width) || 0,
      height: Number(height) || 0,
      coraPath: "",
      publicUrl: `/api/sarah-live/public/brochure/photo?v=${uploadedAt}`,
      uploadedAt,
    };
    b.photoAnalysis = null;
    b.lastError = "";
    this.touch();
    return b.photo;
  }

  readBrochurePhoto() {
    const b = this.ensureBrochureState();
    if (!b.photo?.localFile) return null;
    const safeFile = String(b.photo.localFile).replace(/[^a-zA-Z0-9._-]/g, "");
    const fullPath = join(this.brochuresDir(), safeFile);
    if (!existsSync(fullPath)) return null;
    const buffer = readFileSync(fullPath);
    return {
      buffer,
      mimeType: b.photo.mimeType || "image/jpeg",
      dataUrl: `data:${b.photo.mimeType || "image/jpeg"};base64,${buffer.toString("base64")}`,
    };
  }

  setBrochurePhotoAnalysis(analysis) {
    const b = this.ensureBrochureState();
    b.photoAnalysis = analysis || null;
    this.touch();
    return b.photoAnalysis;
  }

  setBrochureSelection({ selectedPrompts = [], announcement = "", selectionId = "" } = {}) {
    const b = this.ensureBrochureState();
    const normalized = selectedPrompts.slice(0, 3).map((item, idx) => ({
      slot: idx + 1,
      audienceId: String(item.audienceId || ""),
      name: String(item.name || "Ospite").slice(0, 60),
      prompt: String(item.prompt || "").slice(0, 800),
      reason: String(item.reason || "").slice(0, 220),
    }));
    b.selectionId = selectionId || uid("bsel");
    b.selectedAt = Date.now();
    b.selectedPrompts = normalized;
    b.announcement = String(announcement || "").slice(0, 600);
    b.status = normalized.length > 0 ? "selected" : "idle";
    b.lastError = "";
    b.publicShareReady = false;
    b.artifacts = normalized.map((p) => ({
      slot: p.slot,
      audienceId: p.audienceId,
      author: p.name,
      prompt: p.prompt,
      reason: p.reason,
      status: "pending",
      title: "",
      summary: "",
      model: "",
      durationMs: 0,
      error: "",
      localFile: "",
      publicUrl: "",
      coraPath: "",
      generatedAt: 0,
    }));
    this.touch();
    return b;
  }

  updateBrochureManualSelection({ audienceIds = [] } = {}) {
    const ids = (Array.isArray(audienceIds) ? audienceIds : [])
      .map((id) => String(id || "").trim())
      .filter(Boolean);
    const uniqueIds = [...new Set(ids)].slice(0, 3);
    const selectedPrompts = [];
    for (const id of uniqueIds) {
      const q = this.state.audience.find((item) => item.id === id);
      if (!q) continue;
      const existing = this.ensureBrochureState().selectedPrompts.find((p) => p.audienceId === id);
      selectedPrompts.push({
        audienceId: q.id,
        name: q.name || "Ospite",
        prompt: q.question,
        reason: existing?.reason || "Selezionato dalla regia.",
      });
    }
    return this.setBrochureSelection({
      selectedPrompts,
      announcement:
        selectedPrompts.length > 0
          ? `Pronti con ${selectedPrompts.length} prompt scelti: ${selectedPrompts.map((p) => p.name).join(", ")}. Vediamo cosa ne esce.`
          : "",
    });
  }

  startBrochureGenerationRun({ runId = "", slots = null } = {}) {
    const b = this.ensureBrochureState();
    const targetSlots = Array.isArray(slots) && slots.length > 0 ? new Set(slots.map(Number)) : null;
    const activeRunId = targetSlots && b.runId ? b.runId : (runId || uid("brun"));
    b.runId = activeRunId;
    b.status = "generating";
    b.lastError = "";
    if (!Array.isArray(b.artifacts) || b.artifacts.length === 0) {
      b.artifacts = b.selectedPrompts.map((p) => ({
        slot: p.slot,
        audienceId: p.audienceId,
        author: p.name,
        prompt: p.prompt,
        reason: p.reason,
        status: "pending",
        title: "",
        summary: "",
        model: "",
        durationMs: 0,
        error: "",
        localFile: "",
        publicUrl: "",
        coraPath: "",
        generatedAt: 0,
      }));
    }
    for (const art of b.artifacts) {
      if (!targetSlots || targetSlots.has(art.slot)) {
        art.status = "generating";
        art.error = "";
      }
    }
    this.touch();
    return { runId: activeRunId, brochure: b };
  }

  completeBrochureArtifact({ runId, slot, html, title = "", summary = "", model = "", durationMs = 0, coraPath = "" }) {
    const b = this.ensureBrochureState();
    const safeRun = String(runId || b.runId || "").replace(/[^a-zA-Z0-9_-]/g, "");
    const numSlot = Number(slot);
    const runDir = join(this.brochuresDir(), safeRun);
    mkdirSync(runDir, { recursive: true });
    const fileName = `brochure-${numSlot}.html`;
    writeFileSync(join(runDir, fileName), html, "utf8");

    const art = b.artifacts.find((a) => a.slot === numSlot);
    if (art) {
      art.status = "ready";
      art.title = String(title || `Brochure #${numSlot}`).slice(0, 120);
      art.summary = String(summary || "").slice(0, 220);
      art.model = String(model || "").slice(0, 80);
      art.durationMs = Number(durationMs) || 0;
      art.error = "";
      art.localFile = `${safeRun}/${fileName}`;
      art.publicUrl = `/api/sarah-live/public/brochures/${safeRun}/${numSlot}`;
      if (coraPath) art.coraPath = coraPath;
      art.generatedAt = Date.now();
    }
    this.recomputeBrochureRunStatus();
    this.touch();
    return art;
  }

  failBrochureArtifact({ slot, error = "Errore generazione brochure." }) {
    const b = this.ensureBrochureState();
    const numSlot = Number(slot);
    const art = b.artifacts.find((a) => a.slot === numSlot);
    if (art) {
      art.status = "error";
      art.error = String(error || "Errore generazione brochure.").slice(0, 240);
    }
    this.recomputeBrochureRunStatus();
    this.touch();
    return art;
  }

  recomputeBrochureRunStatus() {
    const b = this.ensureBrochureState();
    const stillRunning = b.artifacts.some((a) => a.status === "generating" || a.status === "pending");
    if (stillRunning) {
      b.status = "generating";
      return;
    }
    const readyCount = b.artifacts.filter((a) => a.status === "ready").length;
    if (readyCount > 0) {
      b.status = "ready";
      b.generatedAt = Date.now();
      b.publicShareReady = true;
      const errItems = b.artifacts.filter((a) => a.status === "error");
      b.lastError = errItems.length > 0 ? `${errItems.length} artefatto/i con errore: ${errItems[0].error}` : "";
    } else if (b.artifacts.length > 0) {
      b.status = "error";
      b.lastError = b.artifacts[0]?.error || "Generazione fallita.";
    }
  }

  saveBrochureIndex({ runId, html }) {
    const safeRun = String(runId || "").replace(/[^a-zA-Z0-9_-]/g, "");
    if (!safeRun) return "";
    const runDir = join(this.brochuresDir(), safeRun);
    mkdirSync(runDir, { recursive: true });
    writeFileSync(join(runDir, "index.html"), html, "utf8");
    return `/api/sarah-live/public/brochures/${safeRun}/index`;
  }

  readBrochureHtml(runId, slotOrIndex) {
    const safeRun = String(runId || "").replace(/[^a-zA-Z0-9_-]/g, "");
    if (!safeRun) return null;
    const key = String(slotOrIndex || "").trim().toLowerCase();
    let filename = "";
    if (key === "index" || key === "index.html") {
      filename = "index.html";
    } else if (/^[1-3](?:.html)?$/.test(key)) {
      filename = `brochure-${key[0]}.html`;
    } else {
      return null;
    }
    const fullPath = join(this.brochuresDir(), safeRun, filename);
    if (!existsSync(fullPath)) return null;
    return readFileSync(fullPath, "utf8");
  }

  updateBrochureShowcase({ mode, activeSlot, viewport } = {}) {
    const b = this.ensureBrochureState();
    const validModes = new Set(["off", "photo", "prompts", "grid", "artifact"]);
    if (mode && validModes.has(mode)) {
      b.showcase.mode = mode;
    }
    if (activeSlot !== undefined) {
      const n = Number(activeSlot);
      if (n >= 1 && n <= 3) b.showcase.activeSlot = n;
    }
    if (viewport === "desktop" || viewport === "mobile") {
      b.showcase.viewport = viewport;
    }
    b.showcase.updatedAt = Date.now();
    this.touch();
    return b.showcase;
  }

  async saveBrochureFileToCora(relPath, body, contentType) {
    if (!this.coraApi) return { ok: false, localOnly: true };
    const folder = this.state.settings.artifactFolder;
    const qs = new URLSearchParams();
    if (folder) qs.set("folder", folder);
    qs.set("path", relPath);
    try {
      const res = await this.fetchImpl(`${this.coraApi}/file?${qs.toString()}`, {
        method: "PUT",
        headers: { "Content-Type": contentType },
        body,
        signal: AbortSignal.timeout(15000),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: data.error || `CORA_API HTTP ${res.status}` };
      return { ok: true, path: relPath, version: String(data.version || ""), folder: String(data.folder || folder || "self") };
    } catch (error) {
      return { ok: false, error: String(error?.message || error).slice(0, 180) };
    }
  }

  scheduleArtifactSync() {
    if (!this.coraApi || !this.state.settings.autoSaveArtifact) return;
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.saveTranscriptToCora().catch(() => {});
    }, 15000);
    this.saveTimer.unref?.();
  }

  async saveTranscriptToCora() {
    const markdown = formatTranscriptMarkdown(this.state);
    const exportDir = join(this.dataDir, "exports");
    mkdirSync(exportDir, { recursive: true });
    const baseName = (this.state.settings.artifactPath || defaultArtifactFilename()).split("/").pop() || "sarah-live.md";
    writeFileSync(join(exportDir, baseName), markdown, "utf8");
    writeFileSync(join(exportDir, baseName.replace(/\.md$/i, ".json")), JSON.stringify({
      sessionId: this.state.sessionId,
      startedAt: this.state.startedAt,
      updatedAt: this.state.updatedAt,
      transcript: this.state.transcript,
      audience: this.state.audience,
    }, null, 2), "utf8");

    if (!this.coraApi) {
      this.state.artifactSync = {
        ...this.state.artifactSync,
        lastError: "CORA_API non attivo in locale (salvato in /data/exports).",
      };
      this.touch();
      return { ok: false, localOnly: true, path: join(exportDir, baseName), error: this.state.artifactSync.lastError };
    }

    const folder = this.state.settings.artifactFolder;
    const mdPath = this.state.settings.artifactPath || defaultArtifactFilename();
    const jsonPath = mdPath.endsWith(".md") ? mdPath.replace(/\.md$/i, ".json") : `${mdPath}.json`;

    const putFile = async (relPath, content, contentType) => {
      const qs = new URLSearchParams();
      if (folder) qs.set("folder", folder);
      qs.set("path", relPath);
      const res = await this.fetchImpl(`${this.coraApi}/file?${qs.toString()}`, {
        method: "PUT",
        headers: { "Content-Type": contentType },
        body: content,
        signal: AbortSignal.timeout(15000),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `CORA_API HTTP ${res.status}`);
      return data;
    };

    try {
      const mdRes = await putFile(mdPath, markdown, "text/markdown; charset=utf-8");
      await putFile(
        jsonPath,
        JSON.stringify({
          sessionId: this.state.sessionId,
          startedAt: this.state.startedAt,
          updatedAt: this.state.updatedAt,
          transcript: this.state.transcript,
          audience: this.state.audience,
        }, null, 2),
        "application/json; charset=utf-8"
      );
      this.state.artifactSync = {
        lastSavedAt: Date.now(),
        lastVersion: String(mdRes.version || ""),
        lastFolder: String(mdRes.folder || folder || "self"),
        lastPath: mdPath,
        lastError: "",
        dirtyCount: 0,
      };
      this.touch();
      return { ok: true, ...this.state.artifactSync };
    } catch (error) {
      this.state.artifactSync = {
        ...this.state.artifactSync,
        lastError: String(error.message || error).slice(0, 220),
      };
      this.touch();
      return { ok: false, error: this.state.artifactSync.lastError };
    }
  }
}
