import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createAuth } from "./auth.js";
import { SarahBrain, BrainError, isDirectCallToSarah } from "./brain.js";
import {
  BROCHURE_HTML_CSP,
  BrochureError,
  BrochureGenerator,
  buildShowcaseIndexHtml,
  parsePhotoDataUrl,
} from "./brochure.js";
import { EmbedBridge } from "./embed-bridge.js";
import { SarahMemoryBank } from "./sarah-memories.js";
import { IL_NODO_ETICO, TALK_ACTS, TALK_OVERVIEW } from "./talk-context.js";
import { SonioxClient, SonioxError } from "./soniox.js";
import { formatTranscriptMarkdown, LiveStorage, normalizeVisitorId } from "./storage.js";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

const MAX_JSON_BYTES = 256 * 1024;
const MAX_PHOTO_JSON_BYTES = 6 * 1024 * 1024;
const MAX_AUDIO_BYTES = 9 * 1024 * 1024;
const PUBLIC_QUESTION_MAX_CHARS = 800;
const PUBLIC_NAME_MAX_CHARS = 40;
const PUBLIC_RATE_WINDOW_MS = 60_000;
const PUBLIC_SARAH_ORIGINS = new Set([
  "https://glitchsociety.dev",
  "https://www.glitchsociety.dev",
  "https://glitchsociety--notseb.usecora.space",
]);


function normalizeOrigin(raw) {
  if (!raw) return "";
  try {
    return new URL(String(raw).trim()).origin.toLowerCase();
  } catch {
    return "";
  }
}

function parseAllowedOrigins(raw) {
  const list = Array.isArray(raw) ? raw : String(raw || "").split(",");
  const set = new Set();
  for (const item of list) {
    const norm = normalizeOrigin(item);
    if (norm) set.add(norm);
  }
  return set;
}

function isLoopbackAddress(addr) {
  const ip = String(addr || "");
  return ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1";
}

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders,
  });
  res.end(body);
}

async function readBody(req, limitBytes) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limitBytes) {
      const err = new Error("Payload troppo grande.");
      err.status = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function readJson(req, limitBytes = MAX_JSON_BYTES) {
  const buf = await readBody(req, limitBytes);
  if (!buf.length) return {};
  try {
    return JSON.parse(buf.toString("utf8"));
  } catch {
    const err = new Error("JSON non valido.");
    err.status = 400;
    throw err;
  }
}

export function createSarahLiveApp(options = {}) {
  const env = options.env || process.env;
  const fetchImpl = options.fetchImpl || fetch;
  const here = dirname(fileURLToPath(import.meta.url));
  const staticDir =
    options.staticDir ||
    (existsSync(join(here, "..", "dist", "index.html"))
      ? join(here, "..", "dist")
      : existsSync(join(here, "..", "index.html"))
        ? join(here, "..")
        : here);

  const allowedOrigins = parseAllowedOrigins(options.allowedOrigins ?? env.SARAH_LIVE_ALLOWED_ORIGINS ?? "");
  const publicRateLimitMax = Math.max(1, Number(options.publicRateLimitMax ?? env.SARAH_LIVE_PUBLIC_RATE_LIMIT ?? 12));
  const publicHitsByIp = new Map();

  function consumePublicRateLimit(ip, now = Date.now()) {
    const key = ip || "anon";
    const cutoff = now - PUBLIC_RATE_WINDOW_MS;
    const recent = (publicHitsByIp.get(key) || []).filter((ts) => ts > cutoff);
    if (recent.length >= publicRateLimitMax) {
      publicHitsByIp.set(key, recent);
      return false;
    }
    recent.push(now);
    publicHitsByIp.set(key, recent);
    if (publicHitsByIp.size > 500) {
      for (const [k, arr] of publicHitsByIp.entries()) {
        if (!arr.some((ts) => ts > cutoff)) publicHitsByIp.delete(k);
      }
    }
    return true;
  }

  const auth = createAuth({
    password: options.password ?? env.SARAH_LIVE_PASSWORD ?? "",
    secret: options.sessionSecret ?? env.SARAH_LIVE_SESSION_SECRET ?? "",
    allowUnprotected: Boolean(options.allowUnprotected ?? (env.SARAH_LIVE_ALLOW_UNPROTECTED === "1")),
  });

  function evaluateOrigin(req, pathname) {
    const reqOrigin = normalizeOrigin(req.headers.origin);
    const refererOrigin = normalizeOrigin(req.headers.referer);
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
    const proto = String(req.headers["x-forwarded-proto"] || (req.socket?.encrypted ? "https" : "http")).split(",")[0].trim().toLowerCase();
    const selfOrigin = host ? normalizeOrigin(`${proto}://${host}`) : "";
    const secFetchSite = String(req.headers["sec-fetch-site"] || "").toLowerCase();
    const crossOrigin = Boolean(reqOrigin && selfOrigin && reqOrigin !== selfOrigin);

    const corsHeaders = (origin) => ({
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Credentials": "true",
      "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-Sarah-Password, Authorization",
      Vary: "Origin",
    });

    if (pathname.startsWith("/api/sarah-live/public/")) {
      const publicCors = (origin) => ({
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        Vary: "Origin",
      });
      if (!reqOrigin || (selfOrigin && reqOrigin === selfOrigin)) {
        return { allowed: true, cors: { Vary: "Origin" }, crossOrigin: false };
      }
      if (PUBLIC_SARAH_ORIGINS.has(reqOrigin) || allowedOrigins.has(reqOrigin)) {
        return { allowed: true, cors: publicCors(reqOrigin), crossOrigin: true };
      }
      return { allowed: false, cors: {}, crossOrigin: true };
    }

    if (allowedOrigins.size > 0) {
      if (reqOrigin) {
        if (!allowedOrigins.has(reqOrigin)) return { allowed: false, cors: {}, crossOrigin };
        return { allowed: true, cors: crossOrigin ? corsHeaders(reqOrigin) : { Vary: "Origin" }, crossOrigin };
      }
      if (refererOrigin) {
        if (!allowedOrigins.has(refererOrigin)) return { allowed: false, cors: {}, crossOrigin: false };
        return { allowed: true, cors: { Vary: "Origin" }, crossOrigin: false };
      }
      if (selfOrigin && allowedOrigins.has(selfOrigin) && secFetchSite !== "cross-site") {
        return { allowed: true, cors: { Vary: "Origin" }, crossOrigin: false };
      }
      if (pathname === "/api/sarah-live/health" && isLoopbackAddress(req.socket?.remoteAddress) && secFetchSite !== "cross-site") {
        return { allowed: true, cors: { Vary: "Origin" }, crossOrigin: false };
      }
      return { allowed: false, cors: {}, crossOrigin: false };
    }

    // Default when SARAH_LIVE_ALLOWED_ORIGINS is not explicitly locked yet: same-origin + trusted GL!TCH Society origins (never wildcard *)
    if (reqOrigin && selfOrigin && reqOrigin !== selfOrigin) {
      if (PUBLIC_SARAH_ORIGINS.has(reqOrigin)) {
        return { allowed: true, cors: corsHeaders(reqOrigin), crossOrigin: true };
      }
      return { allowed: false, cors: {}, crossOrigin: true };
    }
    return { allowed: true, cors: { Vary: "Origin" }, crossOrigin: false };
  }

  const coraApi = options.coraApi ?? env.CORA_API ?? "";
  const storage = new LiveStorage({
    dataDir: options.dataDir ?? env.DATA_DIR ?? "",
    coraApi,
    defaultArtifactFolder: options.artifactFolder ?? env.TRANSCRIPT_ARTIFACT_FOLDER ?? "",
    fetchImpl,
  });

  const memoryBank = new SarahMemoryBank({
    coraApi,
    localCopioniPath: options.localCopioniPath ?? env.SARAH_COPIONI_PATH ?? "",
    localCorpusDir: options.localCorpusDir ?? env.SARAH_CORPUS_DIR ?? "",
    fetchImpl,
  });

  const sonioxKey =
    options.sonioxApiKey ??
    env.GLITCH_SONIOX_API_KEY ??
    env.CORA_SONIOX_API_KEY ??
    env.SONIOX_API_KEY ??
    env.EARENDIL_SONIOX_API_KEY ??
    "";

  const soniox = new SonioxClient({
    apiKey: sonioxKey,
    apiBase: options.sonioxApiBase ?? env.SONIOX_API ?? undefined,
    ttsUrl: options.sonioxTtsUrl ?? env.SONIOX_TTS_URL ?? undefined,
    sttWsUrl: options.sonioxSttWsUrl ?? env.SONIOX_STT_WS_URL ?? undefined,
    fetchImpl,
  });

  const deepseekKey = env.GLITCH_DEEPSEEK_API_KEY || env.CORA_DEEPSEEK_API_KEY || env.DEEPSEEK_API_KEY || "";
  const martllmKey = env.GLITCH_MARTLLM_API_KEY || env.MARTLLM_BUZZ_KEY || env.CORA_MARTLLM_API_KEY || env.MARTLLM_API_KEY || "";
  const resolvedLlm = options.llmApiKey !== undefined
    ? {
        provider: options.llmProvider || "custom",
        apiKey: options.llmApiKey,
        baseUrl: options.llmBaseUrl ?? env.SARAH_LLM_BASE_URL ?? "https://api.deepseek.com/v1",
        model: options.llmModel ?? env.SARAH_LLM_MODEL ?? "deepseek-flash",
      }
    : deepseekKey
      ? {
          provider: "deepseek",
          apiKey: deepseekKey,
          baseUrl: options.llmBaseUrl ?? env.SARAH_LLM_BASE_URL ?? "https://api.deepseek.com/v1",
          model: options.llmModel ?? env.SARAH_LLM_MODEL ?? "deepseek-flash",
        }
      : martllmKey
        ? {
            provider: "martllm",
            apiKey: martllmKey,
            baseUrl: options.llmBaseUrl ?? env.SARAH_LLM_BASE_URL ?? "https://api.martllm.com/v1",
            model: options.llmModel ?? env.SARAH_LLM_MODEL ?? "deepseek/deepseek-v4.1-flash",
          }
        : {
            provider: "none",
            apiKey: "",
            baseUrl: options.llmBaseUrl ?? env.SARAH_LLM_BASE_URL ?? "https://api.deepseek.com/v1",
            model: options.llmModel ?? env.SARAH_LLM_MODEL ?? "deepseek-flash",
          };

  let evaluateInFlight = false;
  let lastAutoEvaluateAt = 0;

  const brain = new SarahBrain({
    apiKey: resolvedLlm.apiKey,
    baseUrl: resolvedLlm.baseUrl,
    model: resolvedLlm.model,
    memoryBank,
    fetchImpl,
  });

  const brochureApiKey =
    options.brochureApiKey ??
    env.OPENROUTER_CORA_KEY ??
    env.GLITCH_OPENROUTER_API_KEY ??
    env.BROCHURE_LLM_API_KEY ??
    "";
  const brochureGenerator = new BrochureGenerator({
    apiKey: brochureApiKey,
    baseUrl: options.brochureBaseUrl ?? env.SARAH_BROCHURE_BASE_URL ?? undefined,
    models: options.brochureModels ?? env.SARAH_BROCHURE_MODELS ?? undefined,
    fetchImpl,
  });
  let brochureJobPromise = null;

  async function runBrochureGenerationJob({ runId, targetSlots = null }) {
    const photoData = storage.readBrochurePhoto();
    if (!photoData) {
      throw new BrochureError("Carica prima la foto del foglio di carta.", 400);
    }

    let analysis = storage.state.brochure?.photoAnalysis || null;
    if (!analysis) {
      try {
        analysis = await brochureGenerator.analyzePhoto({ dataUrl: photoData.dataUrl });
        storage.setBrochurePhotoAnalysis(analysis);
      } catch {
        analysis = null;
      }
    }

    const allSelected = storage.state.brochure?.selectedPrompts || [];
    const itemsToBuild = Array.isArray(targetSlots) && targetSlots.length > 0
      ? allSelected.filter((p) => targetSlots.includes(p.slot))
      : allSelected;

    await Promise.allSettled(
      itemsToBuild.map(async (item) => {
        const others = allSelected.filter((o) => o.slot !== item.slot).map((o) => o.prompt);
        try {
          const generated = await brochureGenerator.generateBrochureArtifact({
            dataUrl: photoData.dataUrl,
            photoAnalysis: analysis,
            author: item.name,
            prompt: item.prompt,
            slot: item.slot,
            otherPrompts: others,
          });
          const coraRel = `demo-brochure/${runId}/brochure-${item.slot}.html`;
          storage.completeBrochureArtifact({
            runId,
            slot: item.slot,
            html: generated.html,
            title: generated.title,
            summary: generated.summary,
            model: generated.model,
            durationMs: generated.durationMs,
            coraPath: coraApi ? coraRel : "",
          });
          if (coraApi) {
            storage.saveBrochureFileToCora(coraRel, generated.html, "text/html; charset=utf-8").catch(() => {});
          }
        } catch (err) {
          storage.failBrochureArtifact({
            slot: item.slot,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      })
    );

    const brochure = storage.ensureBrochureState();
    const indexHtml = buildShowcaseIndexHtml({
      runId,
      photoUrl: brochure.photo?.publicUrl || "/api/sarah-live/public/brochure/photo",
      photoAnalysis: brochure.photoAnalysis,
      artifacts: brochure.artifacts,
    });
    storage.saveBrochureIndex({ runId, html: indexHtml });
    if (coraApi) {
      storage
        .saveBrochureFileToCora(`demo-brochure/${runId}/index.html`, indexHtml, "text/html; charset=utf-8")
        .catch(() => {});
    }
    return storage.state.brochure;
  }

  const embedBridge = new EmbedBridge({
    feedUrl: options.embedFeedUrl ?? env.CORA_EMBED_FEED_URL ?? "",
    feedToken: options.embedFeedToken ?? env.CORA_EMBED_FEED_TOKEN ?? "",
    coraApi,
    embedToken: options.embedToken ?? env.SARAH_LIVE_EMBED_TOKEN ?? "e2jyuVd9GHKM4fxwi6fBXQ5F",
    storage,
    fetchImpl,
  });

  const ready = memoryBank.refresh();

  let pollTimer = null;
  if (embedBridge.configured && options.enablePoller !== false) {
    if (storage.state.settings.embedAutoSync) {
      embedBridge.sync().catch(() => {});
    }
    pollTimer = setInterval(() => {
      if (embedBridge.shouldAutoPoll()) {
        embedBridge.sync().catch(() => {});
      }
    }, 8000);
    pollTimer.unref?.();
  }

  function capabilities() {
    return {
      soniox: soniox.enabled,
      llm: brain.enabled,
      llmProvider: resolvedLlm.provider,
      brochureVision: brochureGenerator.enabled,
      brochureModel: brochureGenerator.primaryModel,
      coraApi: Boolean(coraApi),
      passwordProtected: auth.isProtected(),
      passwordConfigured: auth.isConfigured(),
      originLock: [...allowedOrigins],
      embedFeed: embedBridge.status(),
      memories: memoryBank.summary(),
    };
  }

  function serveStatic(req, res, pathname) {
    if (!existsSync(staticDir)) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Build frontend mancante (esegui npm run build).");
    }
    const rel = normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, "").replace(/^\/+/, "");
    let full = rel ? join(staticDir, rel) : join(staticDir, "index.html");
    if (full.startsWith(staticDir) && existsSync(full) && statSync(full).isDirectory()) {
      const dirIndex = join(full, "index.html");
      if (existsSync(dirIndex)) full = dirIndex;
    }
    if (!full.startsWith(staticDir) || !existsSync(full) || statSync(full).isDirectory()) {
      full = join(staticDir, "index.html");
    }
    if (!existsSync(full)) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Not found");
    }
    const ext = extname(full).toLowerCase();
    const content = readFileSync(full);
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=3600",
    });
    res.end(req.method === "HEAD" ? undefined : content);
  }

  async function handleApi(req, res, url) {
    const path = url.pathname;
    const method = req.method || "GET";
    const originCheck = evaluateOrigin(req, path);
    if (!originCheck.allowed) {
      return sendJson(res, 403, { error: "Origine non autorizzata." }, { Vary: "Origin" });
    }
    const cors = originCheck.cors;
    if (method === "OPTIONS") {
      res.writeHead(204, { ...cors, "Access-Control-Max-Age": "600" });
      return res.end();
    }
    for (const [k, v] of Object.entries(cors)) {
      res.setHeader(k, v);
    }

    if (path === "/api/sarah-live/health" && method === "GET") {
      await ready;
      return sendJson(res, 200, { ok: true, capabilities: capabilities() });
    }

    if (path === "/api/sarah-live/public/status" && method === "GET") {
      const liveStageOnly = Boolean(storage.state.settings.embedAutoSync);
      const visitorId = normalizeVisitorId(url.searchParams.get("visitorId") || "");
      const ban = visitorId ? storage.findBan({ visitorId }) : null;
      const b = storage.ensureBrochureState();
      const readyArtifacts = (b.publicShareReady ? b.artifacts : [])
        .filter((a) => a.status === "ready" && a.publicUrl)
        .map((a) => ({
          slot: a.slot,
          author: a.author,
          title: a.title || `Brochure #${a.slot}`,
          prompt: a.prompt,
          url: a.publicUrl,
        }));
      return sendJson(res, 200, {
        liveStageOnly,
        mode: liveStageOnly ? "stage-only" : "embed",
        chatEpoch: Number(storage.state.publicChatEpoch) || 1,
        banned: Boolean(ban),
        ...(ban ? { bannedAt: ban.bannedAt } : {}),
        brochure: {
          active: Boolean(b.active),
          hasPhoto: Boolean(b.photo),
          status: b.status || "idle",
          runId: b.runId || "",
          selectedCount: Array.isArray(b.selectedPrompts) ? b.selectedPrompts.length : 0,
          indexUrl: b.runId && readyArtifacts.length > 0 ? `/api/sarah-live/public/brochures/${b.runId}/index` : "",
          readyArtifacts,
        },
        updatedAt: storage.state.updatedAt,
      });
    }

    if (path === "/api/sarah-live/public/brochure/photo" && (method === "GET" || method === "HEAD")) {
      const photoData = storage.readBrochurePhoto();
      if (!photoData) return sendJson(res, 404, { error: "Nessuna foto caricata." });
      res.writeHead(200, {
        "Content-Type": photoData.mimeType,
        "Cache-Control": "no-cache",
        "Cross-Origin-Resource-Policy": "cross-origin",
        "X-Robots-Tag": "noindex",
      });
      return res.end(method === "HEAD" ? undefined : photoData.buffer);
    }

    const pubBrochureMatch = /^\/api\/sarah-live\/public\/brochures\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9._-]+)$/.exec(path);
    if (pubBrochureMatch && (method === "GET" || method === "HEAD")) {
      const runId = pubBrochureMatch[1];
      const slotKey = pubBrochureMatch[2];
      const html = storage.readBrochureHtml(runId, slotKey);
      if (!html) return sendJson(res, 404, { error: "Brochure non trovata." });
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=120",
        "Content-Security-Policy": BROCHURE_HTML_CSP,
        "Cross-Origin-Resource-Policy": "cross-origin",
        "X-Robots-Tag": "noindex",
      });
      return res.end(method === "HEAD" ? undefined : html);
    }

    if (path === "/api/sarah-live/public/question" && method === "POST") {
      if (!storage.state.settings.embedAutoSync) {
        return sendJson(res, 409, {
          error: "Il canale palco non è attivo in questo momento.",
          liveStageOnly: false,
        });
      }
      const clientKey = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "anon")
        .split(",")[0]
        .trim();
      if (!consumePublicRateLimit(clientKey)) {
        return sendJson(res, 429, {
          error: "Hai inviato troppe domande in un minuto. Aspetta qualche secondo e riprova.",
        });
      }
      const body = await readJson(req, 4096);
      const providedVisitorId = normalizeVisitorId(body.visitorId || "");
      const cleanName = String(body.name || "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, PUBLIC_NAME_MAX_CHARS);
      const existingBan = storage.findBan({ visitorId: providedVisitorId, name: cleanName });
      if (existingBan) {
        return sendJson(res, 403, {
          error: "Sei stato bannato dalla regia e non puoi più inviare domande in questa sessione.",
          banned: true,
          bannedAt: existingBan.bannedAt,
        });
      }
      if (!cleanName) {
        return sendJson(res, 400, {
          error: "Inserisci il tuo nome prima di inviare la domanda al palco.",
        });
      }
      const cleanQuestion = String(body.question || "").replace(/\s+/g, " ").trim();
      if (!cleanQuestion) {
        return sendJson(res, 400, { error: "Scrivi una domanda prima di inviare." });
      }
      if (cleanQuestion.length > PUBLIC_QUESTION_MAX_CHARS) {
        return sendJson(res, 400, {
          error: `La domanda può avere al massimo ${PUBLIC_QUESTION_MAX_CHARS} caratteri.`,
        });
      }
      const visitorId = providedVisitorId || `pub_${randomBytes(8).toString("hex")}`;
      const item = storage.addAudienceQuestion({
        visitorId,
        name: cleanName,
        question: cleanQuestion,
        source: "live-public",
      });
      if (!item) {
        return sendJson(res, 400, { error: "Domanda non valida." });
      }
      return sendJson(res, 201, {
        ok: true,
        delivered: true,
        id: item.id,
        visitorId: item.visitorId,
        name: item.name,
        question: item.question,
        createdAt: item.createdAt,
      });
    }

    if (path === "/api/sarah-live/auth/status" && method === "GET") {
      return sendJson(res, 200, {
        protected: auth.isProtected(),
        configured: auth.isConfigured(),
        authenticated: auth.isAuthenticated(req),
      });
    }

    if (path === "/api/sarah-live/auth/login" && method === "POST") {
      const body = await readJson(req, 4096);
      const result = auth.login(req, body.password, { crossOrigin: originCheck.crossOrigin });
      if (!result.ok) return sendJson(res, result.status, { error: result.error });
      return sendJson(
        res,
        200,
        { ok: true, authenticated: true, ...(result.token ? { token: result.token } : {}) },
        result.cookie ? { "Set-Cookie": result.cookie } : {}
      );
    }

    if (path === "/api/sarah-live/auth/logout" && method === "POST") {
      return sendJson(res, 200, { ok: true }, { "Set-Cookie": auth.logout(req, { crossOrigin: originCheck.crossOrigin }) });
    }

    if (!auth.isAuthenticated(req)) {
      return sendJson(res, 401, { error: "Autenticazione richiesta." });
    }

    await ready;

    if (path === "/api/sarah-live/state" && method === "GET") {
      return sendJson(res, 200, {
        state: storage.state,
        capabilities: capabilities(),
      });
    }

    if (path === "/api/sarah-live/settings" && method === "PATCH") {
      const body = await readJson(req, 16384);
      const prevAutoSync = Boolean(storage.state.settings.embedAutoSync);
      const settings = storage.updateSettings(body);
      if (body.embedAutoSync === true && !prevAutoSync && embedBridge.configured) {
        await embedBridge.sync({ force: true }).catch(() => {});
      }
      return sendJson(res, 200, {
        settings,
        embedFeed: embedBridge.status(),
        revision: storage.state.revision,
      });
    }

    if (path === "/api/sarah-live/stage" && method === "PATCH") {
      const body = await readJson(req, 16384);
      const stage = storage.updateStage(body);
      return sendJson(res, 200, { stage, revision: storage.state.revision });
    }

    if (path === "/api/sarah-live/kill" && method === "POST") {
      const stage = storage.killSwitch();
      return sendJson(res, 200, { ok: true, stage, revision: storage.state.revision });
    }

    if (path === "/api/sarah-live/stt/token" && method === "POST") {
      const token = await soniox.createRealtimeSttToken();
      return sendJson(res, 200, token);
    }

    if (path === "/api/sarah-live/stt/transcribe" && method === "POST") {
      const audio = await readBody(req, MAX_AUDIO_BYTES);
      const filename = String(url.searchParams.get("filename") || "chunk.webm");
      const language = storage.state.settings.language || "it";
      const result = await soniox.transcribeChunk(audio, { filename, language });
      let entry = null;
      if (result.text) {
        entry = storage.appendTranscript({
          speaker: result.speaker,
          role: "room",
          text: result.text,
          source: "soniox-async",
        });
      }
      return sendJson(res, 200, {
        text: result.text,
        speaker: result.speaker,
        entry,
        appended: Boolean(entry),
        deduplicated: Boolean(entry?.deduplicated),
        revision: storage.state.revision,
      });
    }

    if (path === "/api/sarah-live/transcript" && method === "POST") {
      const body = await readJson(req, 32768);
      const entry = storage.appendTranscript({
        speaker: body.speaker || "Palco",
        role: body.role || "room",
        text: body.text || "",
        source: body.source || "soniox-rt",
      });
      if (!entry) return sendJson(res, 400, { error: "Testo trascrizione vuoto." });
      return sendJson(res, entry.deduplicated ? 200 : 201, {
        entry,
        deduplicated: Boolean(entry.deduplicated),
        revision: storage.state.revision,
      });
    }

    if (path === "/api/sarah-live/transcript" && method === "DELETE") {
      const result = storage.clearTranscript();
      return sendJson(res, 200, {
        ok: true,
        clearedCount: result.clearedCount,
        state: storage.state,
        revision: storage.state.revision,
      });
    }

    if (path === "/api/sarah-live/transcript/new" && method === "POST") {
      const result = await storage.startNewTranscript();
      if (!result.ok) {
        return sendJson(res, 502, {
          ok: false,
          error: result.error || "Salvataggio della trascrizione precedente fallito.",
          revision: storage.state.revision,
        });
      }
      return sendJson(res, 200, {
        ...result,
        state: storage.state,
      });
    }

    if (path === "/api/sarah-live/artifact/save" && method === "POST") {
      const result = await storage.saveTranscriptToCora();
      return sendJson(res, result.ok ? 200 : 202, result);
    }

    if (path === "/api/sarah-live/artifact/export" && method === "GET") {
      const md = formatTranscriptMarkdown(storage.state);
      const name = (storage.state.settings.artifactPath || "sarah-live.md").split("/").pop();
      res.writeHead(200, {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${name}"`,
        "Cache-Control": "no-store",
      });
      return res.end(md);
    }

    if (path === "/api/sarah-live/debate/evaluate" && method === "POST") {
      const body = await readJson(req, 16384);
      const force = Boolean(body.force);
      const lastRoom = [...storage.state.transcript].reverse().find((t) => t.role !== "sarah");
      const directCall = Boolean(lastRoom && isDirectCallToSarah(lastRoom.text) && Date.now() - (lastRoom.ts || 0) < 25_000);
      const cooldownMs = directCall ? 4000 : 12000;
      if (!force && (evaluateInFlight || Date.now() - lastAutoEvaluateAt < cooldownMs)) {
        return sendJson(res, 200, {
          wantsToSpeak: false,
          skipped: true,
          reason: evaluateInFlight ? "Valutazione già in corso." : "Cooldown valutazione attivo.",
          revision: storage.state.revision,
        });
      }
      if (!force) lastAutoEvaluateAt = Date.now();
      evaluateInFlight = true;
      const prevStatus = storage.state.stage.status;
      if (prevStatus !== "speaking") storage.updateStage({ status: "thinking" });
      try {
        const decision = await brain.evaluateIntervention({
          transcript: storage.state.transcript,
          audienceQueue: storage.state.audience,
          sensitivity: body.sensitivity || storage.state.settings.sensitivity,
          force: Boolean(body.force),
          sessionStartedAt: storage.state.startedAt,
        });
        if (decision.wantsToSpeak) {
          const pendingRequest = storage.setPendingRequest(decision);
          return sendJson(res, 200, { wantsToSpeak: true, pendingRequest, revision: storage.state.revision });
        }
        if (storage.state.stage.status === "thinking") {
          storage.updateStage({ status: prevStatus === "idle" ? "idle" : "listening" });
        }
        return sendJson(res, 200, { wantsToSpeak: false, reason: decision.reason, revision: storage.state.revision });
      } catch (error) {
        if (storage.state.stage.status === "thinking") {
          storage.updateStage({ status: prevStatus === "idle" ? "idle" : "listening" });
        }
        throw error;
      } finally {
        evaluateInFlight = false;
      }
    }

    if (path === "/api/sarah-live/request/trigger" && method === "POST") {
      const body = await readJson(req, 16384);
      if (!String(body.speech || "").trim()) return sendJson(res, 400, { error: "Testo intervento mancante." });
      const pendingRequest = storage.setPendingRequest({
        teaser: body.teaser || "Ho qualcosa da dire.",
        reason: body.reason || "Richiesta manuale da regia",
        speech: body.speech,
        urgency: body.urgency || "high",
        triggerSource: body.triggerSource || "debate",
        audienceId: body.audienceId || null,
      });
      return sendJson(res, 201, { pendingRequest, revision: storage.state.revision });
    }

    if (path === "/api/sarah-live/request/grant" && method === "POST") {
      const body = await readJson(req, 16384);
      const pending = storage.state.pendingRequest;
      const speechText = String(body.speech || pending?.speech || "").trim();
      if (!speechText) return sendJson(res, 400, { error: "Nessuna richiesta di parola attiva." });
      const activeSpeech = storage.emitSpeech({
        text: speechText,
        mode: "live-intervention",
        audienceId: body.audienceId || pending?.audienceId || null,
      });
      return sendJson(res, 200, { activeSpeech, revision: storage.state.revision });
    }

    if (path === "/api/sarah-live/request/dismiss" && method === "POST") {
      storage.setPendingRequest(null);
      return sendJson(res, 200, { ok: true, revision: storage.state.revision });
    }

    if (path === "/api/sarah-live/sarah/reply" && method === "POST") {
      const body = await readJson(req, 16384);
      const audienceQuestion = body.audienceId ? storage.state.audience.find((q) => q.id === body.audienceId) || null : null;
      const prompt = String(body.prompt || "").trim();
      if (!prompt && !audienceQuestion && storage.state.transcript.length === 0) {
        return sendJson(res, 400, { error: "Scrivi un prompt o seleziona una domanda." });
      }
      if (prompt && body.logPrompt !== false) {
        storage.appendTranscript({ speaker: body.speaker || "Regia", role: "host", text: prompt, source: "manual" });
      }
      const prevStatus = storage.state.stage.status;
      storage.updateStage({ status: "thinking" });
      try {
        const speech = await brain.generateReply({
          prompt,
          speaker: body.speaker || "Palco",
          transcript: storage.state.transcript,
          audienceQuestion,
        });
        if (body.mode === "blink") {
          const pendingRequest = storage.setPendingRequest({
            teaser: audienceQuestion ? `Risposta a ${audienceQuestion.name}` : "Pronta a rispondere.",
            reason: prompt || audienceQuestion?.question || "Risposta richiesta da regia",
            speech,
            urgency: "high",
            triggerSource: audienceQuestion ? "audience" : "debate",
            audienceId: audienceQuestion?.id || null,
          });
          return sendJson(res, 200, { speech, pendingRequest, revision: storage.state.revision });
        }
        const activeSpeech = storage.emitSpeech({
          text: speech,
          mode: "direct-reply",
          audienceId: audienceQuestion?.id || null,
        });
        return sendJson(res, 200, { speech, activeSpeech, revision: storage.state.revision });
      } catch (error) {
        if (storage.state.stage.status === "thinking") storage.updateStage({ status: prevStatus });
        throw error;
      }
    }

    if (path === "/api/sarah-live/tts/token" && method === "POST") {
      const token = await soniox.createRealtimeTtsToken();
      return sendJson(res, 200, token);
    }

    if (path === "/api/sarah-live/tts/stream" && method === "POST") {
      const body = await readJson(req, 16384);
      const text = String(body.text || "").trim();
      const result = await soniox.synthesizeStream(text, {
        voice: body.voice || storage.state.settings.voice,
        language: body.language || storage.state.settings.language,
        speed: body.speed ?? storage.state.settings.speed,
        sampleRate: 24000,
      });
      res.writeHead(200, {
        "Content-Type": result.contentType,
        "X-Sample-Rate": String(result.sampleRate),
        "Cache-Control": "no-store",
        "X-Accel-Buffering": "no",
      });
      if (!result.stream) return res.end();
      const reader = result.stream.getReader();
      let aborted = false;
      req.on("close", () => {
        aborted = true;
        reader.cancel().catch(() => {});
      });
      try {
        while (!aborted) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value?.length && !res.writableEnded) {
            res.write(Buffer.from(value));
          }
        }
      } finally {
        if (!res.writableEnded) res.end();
      }
      return;
    }

    if (path === "/api/sarah-live/tts/voices" && method === "GET") {
      const voices = await soniox.listVoices();
      return sendJson(res, 200, { voices, sonioxEnabled: soniox.enabled });
    }

    if (path === "/api/sarah-live/tts/speak" && method === "POST") {
      const body = await readJson(req, 16384);
      const text = String(body.text || "").trim();
      const result = await soniox.synthesize(text, {
        voice: body.voice || storage.state.settings.voice,
        language: body.language || storage.state.settings.language,
        speed: body.speed ?? storage.state.settings.speed,
        format: body.format || "mp3",
      });
      res.writeHead(200, {
        "Content-Type": result.contentType,
        "Content-Length": String(result.bytes.length),
        "Cache-Control": "no-store",
      });
      return res.end(result.bytes);
    }

    if (path === "/api/sarah-live/talk" && method === "GET") {
      return sendJson(res, 200, { overview: TALK_OVERVIEW, acts: TALK_ACTS, book: IL_NODO_ETICO });
    }

    if (path === "/api/sarah-live/corpus/search" && method === "GET") {
      const q = String(url.searchParams.get("q") || "").trim();
      const limit = Math.min(8, Math.max(1, Number(url.searchParams.get("limit") || 4) || 4));
      const ctx = memoryBank.selectContext(q, { memoryLimit: 8, corpusLimit: limit, talkLimit: 3 });
      return sendJson(res, 200, {
        query: q,
        scriptExcerpts: ctx.scriptExcerpts,
        talkDetails: ctx.talkDetails,
        memories: ctx.memories.slice(0, 6),
        summary: memoryBank.summary(),
      });
    }

    if (path === "/api/sarah-live/cues/reset" && method === "POST") {
      const cues = storage.resetCues();
      return sendJson(res, 200, { cues, revision: storage.state.revision });
    }

    if (path === "/api/sarah-live/cues/reset-counts" && method === "POST") {
      const cues = storage.resetAllCueCounts();
      return sendJson(res, 200, { cues, revision: storage.state.revision });
    }

    if (path === "/api/sarah-live/cues" && method === "GET") {
      return sendJson(res, 200, { cues: storage.state.cues });
    }

    if (path === "/api/sarah-live/cues" && method === "POST") {
      const body = await readJson(req, 16384);
      const cue = storage.addCue(body);
      if (!cue) return sendJson(res, 400, { error: "Testo della parte obbligatorio." });
      return sendJson(res, 201, { cue, cues: storage.state.cues, revision: storage.state.revision });
    }

    const cueMatch = /^\/api\/sarah-live\/cues\/([^/]+)(?:\/(speak|reset-count))?$/.exec(path);
    if (cueMatch) {
      const cueId = decodeURIComponent(cueMatch[1]);
      if (cueMatch[2] === "speak" && method === "POST") {
        const cue = storage.state.cues.find((c) => c.id === cueId);
        if (!cue) return sendJson(res, 404, { error: "Parte non trovata." });
        const activeSpeech = storage.emitSpeech({ text: cue.text, mode: "cue", cueId: cue.id });
        return sendJson(res, 200, { cue, activeSpeech, revision: storage.state.revision });
      }
      if (cueMatch[2] === "reset-count" && method === "POST") {
        const cue = storage.resetCueCount(cueId);
        if (!cue) return sendJson(res, 404, { error: "Parte non trovata." });
        return sendJson(res, 200, { cue, cues: storage.state.cues, revision: storage.state.revision });
      }
      if (!cueMatch[2] && method === "PATCH") {
        const body = await readJson(req, 16384);
        const cue = storage.updateCue(cueId, body);
        if (!cue) return sendJson(res, 404, { error: "Parte non trovata." });
        return sendJson(res, 200, { cue, cues: storage.state.cues, revision: storage.state.revision });
      }
      if (!cueMatch[2] && method === "DELETE") {
        if (!storage.deleteCue(cueId)) return sendJson(res, 404, { error: "Parte non trovata." });
        return sendJson(res, 200, { ok: true, cues: storage.state.cues, revision: storage.state.revision });
      }
    }

    if (path === "/api/sarah-live/audience" && method === "GET") {
      return sendJson(res, 200, {
        audience: storage.state.audience,
        bannedUsers: storage.state.bannedUsers,
        embedFeed: embedBridge.status(),
      });
    }

    if (path === "/api/sarah-live/audience" && method === "POST") {
      const body = await readJson(req, 16384);
      const item = storage.addAudienceQuestion({
        name: body.name || "Ospite",
        question: body.question || "",
        sarahChatReply: body.sarahChatReply || "",
        source: "manual",
      });
      if (!item) return sendJson(res, 400, { error: "Domanda vuota." });
      return sendJson(res, 201, { item, audience: storage.state.audience, revision: storage.state.revision });
    }

    if (path === "/api/sarah-live/audience/sync" && method === "POST") {
      const result = await embedBridge.sync({ force: true });
      return sendJson(res, result.ok ? 200 : 202, { ...result, audience: storage.state.audience, revision: storage.state.revision });
    }

    if (path === "/api/sarah-live/audience/clear" && method === "POST") {
      const cleared = storage.clearAudience();
      return sendJson(res, 200, { ok: true, ...cleared, revision: storage.state.revision });
    }

    const audMatch = /^\/api\/sarah-live\/audience\/([^/]+)(?:\/(answer|ban))?$/.exec(path);
    if (audMatch) {
      const audId = decodeURIComponent(audMatch[1]);
      if (!audMatch[2] && method === "PATCH") {
        const body = await readJson(req, 4096);
        const item = storage.updateAudienceStatus(audId, body.status);
        if (!item) return sendJson(res, 404, { error: "Domanda non trovata o stato non valido." });
        return sendJson(res, 200, { item, revision: storage.state.revision });
      }
      if (audMatch[2] === "ban" && method === "POST") {
        const result = storage.banAudienceUser({ audienceId: audId });
        if (!result) return sendJson(res, 404, { error: "Domanda non trovata." });
        return sendJson(res, 200, {
          ok: true,
          ban: result.ban,
          alreadyBanned: result.alreadyBanned,
          removedCount: result.removedCount,
          audience: result.audience,
          bannedUsers: result.bannedUsers,
          revision: storage.state.revision,
        });
      }
      if (audMatch[2] === "answer" && method === "POST") {
        const body = await readJson(req, 8192);
        const item = storage.state.audience.find((q) => q.id === audId);
        if (!item) return sendJson(res, 404, { error: "Domanda non trovata." });
        storage.updateAudienceStatus(audId, "highlighted");
        const prevStatus = storage.state.stage.status;
        storage.updateStage({ status: "thinking" });
        try {
          const speech = await brain.generateReply({
            prompt: body.prompt || "",
            speaker: "Pubblico (/sarah)",
            transcript: storage.state.transcript,
            audienceQuestion: item,
          });
          if (body.mode === "blink") {
            const pendingRequest = storage.setPendingRequest({
              teaser: `Domanda da ${item.name} su /sarah`,
              reason: item.question,
              speech,
              urgency: "high",
              triggerSource: "audience",
              audienceId: item.id,
            });
            return sendJson(res, 200, { speech, pendingRequest, revision: storage.state.revision });
          }
          const activeSpeech = storage.emitSpeech({ text: speech, mode: "audience-reply", audienceId: item.id });
          return sendJson(res, 200, { speech, activeSpeech, revision: storage.state.revision });
        } catch (error) {
          if (storage.state.stage.status === "thinking") storage.updateStage({ status: prevStatus });
          throw error;
        }
      }
    }

    // === DEMO BROCHURE PHASE ===
    if (path === "/api/sarah-live/brochure/phase" && method === "PATCH") {
      const body = await readJson(req, 8192);
      if (body.active === true && body.autoEnableLive !== false && !storage.state.settings.embedAutoSync) {
        storage.updateSettings({ embedAutoSync: true });
      }
      const brochure = storage.updateBrochurePhase({
        active: typeof body.active === "boolean" ? body.active : undefined,
        publicShareReady: typeof body.publicShareReady === "boolean" ? body.publicShareReady : undefined,
        reset: Boolean(body.reset),
        clearPhoto: Boolean(body.clearPhoto),
      });
      return sendJson(res, 200, {
        ok: true,
        brochure,
        settings: storage.state.settings,
        revision: storage.state.revision,
      });
    }

    if (path === "/api/sarah-live/brochure/photo" && method === "POST") {
      const body = await readJson(req, MAX_PHOTO_JSON_BYTES);
      const parsed = parsePhotoDataUrl(body.dataUrl || "");
      const photo = storage.setBrochurePhoto({
        buffer: parsed.buffer,
        mimeType: parsed.mimeType,
        ext: parsed.ext,
        filename: body.filename || `foglio.${parsed.ext}`,
        sizeBytes: parsed.sizeBytes,
        width: body.width || 0,
        height: body.height || 0,
      });
      if (coraApi) {
        const coraRel = `demo-brochure/source-photo.${parsed.ext}`;
        storage.saveBrochureFileToCora(coraRel, parsed.buffer, parsed.mimeType).then((r) => {
          if (r.ok && storage.state.brochure?.photo) {
            storage.state.brochure.photo.coraPath = coraRel;
            storage.persist();
          }
        }).catch(() => {});
      }
      let photoAnalysis = null;
      if (body.analyze === true && brochureGenerator.enabled) {
        try {
          photoAnalysis = await brochureGenerator.analyzePhoto({ dataUrl: parsed.dataUrl });
          storage.setBrochurePhotoAnalysis(photoAnalysis);
        } catch {
          photoAnalysis = null;
        }
      }
      return sendJson(res, 201, {
        ok: true,
        photo,
        photoAnalysis,
        brochure: storage.state.brochure,
        revision: storage.state.revision,
      });
    }

    if (path === "/api/sarah-live/brochure/analyze" && method === "POST") {
      const photoData = storage.readBrochurePhoto();
      if (!photoData) return sendJson(res, 400, { error: "Carica prima una foto del foglio di carta." });
      const analysis = await brochureGenerator.analyzePhoto({ dataUrl: photoData.dataUrl });
      storage.setBrochurePhotoAnalysis(analysis);
      return sendJson(res, 200, {
        ok: true,
        photoAnalysis: analysis,
        brochure: storage.state.brochure,
        revision: storage.state.revision,
      });
    }

    if (path === "/api/sarah-live/brochure/select" && method === "POST") {
      const body = await readJson(req, 8192);
      const scope = body.scope === "all" ? "all" : "phase";
      const brochure = storage.ensureBrochureState();
      const nonDismissed = storage.state.audience.filter((q) => q.status !== "dismissed");
      let candidates;
      if (scope === "phase") {
        const phaseOnly = nonDismissed.filter(
          (q) => q.kind === "brochure-prompt" || (brochure.openedAt > 0 && (Number(q.createdAt) || 0) >= brochure.openedAt && q.source !== "cora-embed")
        );
        candidates = phaseOnly.length > 0 ? phaseOnly : nonDismissed.filter((q) => q.source !== "cora-embed");
        if (candidates.length === 0) candidates = nonDismissed;
      } else {
        candidates = nonDismissed;
      }
      if (candidates.length === 0) {
        return sendJson(res, 400, { error: "Nessun prompt del pubblico in coda da far scegliere a Sarah." });
      }
      const prevBrochureStatus = brochure.status;
      brochure.status = "selecting";
      storage.touch();
      try {
        const picked = await brain.selectBrochurePrompts({
          candidates,
          photoAnalysis: brochure.photoAnalysis,
          count: Math.min(3, Math.max(1, Number(body.count) || 3)),
        });
        const updated = storage.setBrochureSelection({
          selectedPrompts: picked.selectedPrompts,
          announcement: picked.announcement,
        });
        let activeSpeech = null;
        if (body.announce === true && picked.announcement) {
          activeSpeech = storage.emitSpeech({
            text: picked.announcement,
            mode: "brochure-selection",
          });
        }
        return sendJson(res, 200, {
          ok: true,
          brochure: updated,
          announcement: picked.announcement,
          ...(activeSpeech ? { activeSpeech } : {}),
          revision: storage.state.revision,
        });
      } catch (err) {
        brochure.status = prevBrochureStatus === "selecting" ? "idle" : prevBrochureStatus;
        brochure.lastError = err instanceof Error ? err.message : String(err);
        storage.touch();
        throw err;
      }
    }

    if (path === "/api/sarah-live/brochure/selection" && method === "PATCH") {
      const body = await readJson(req, 8192);
      const updated = storage.updateBrochureManualSelection({
        audienceIds: body.audienceIds || [],
      });
      return sendJson(res, 200, {
        ok: true,
        brochure: updated,
        revision: storage.state.revision,
      });
    }

    if (path === "/api/sarah-live/brochure/generate" && method === "POST") {
      const body = await readJson(req, 8192);
      const brochure = storage.ensureBrochureState();
      if (!storage.readBrochurePhoto()) {
        return sendJson(res, 400, { error: "Carica prima la foto del foglio di carta." });
      }
      if (!Array.isArray(brochure.selectedPrompts) || brochure.selectedPrompts.length === 0) {
        return sendJson(res, 400, { error: "Fai prima scegliere i 3 prompt a Sarah (o selezionali dalla coda)." });
      }
      if (!brochureGenerator.enabled) {
        return sendJson(res, 503, { error: "Chiave Vision/Coding (OPENROUTER_CORA_KEY) non configurata." });
      }
      if (brochureJobPromise) {
        return sendJson(res, 409, { error: "Generazione brochure già in corso.", brochure });
      }
      const singleSlot = body.slot !== undefined ? Number(body.slot) : null;
      const targetSlots = singleSlot && singleSlot >= 1 && singleSlot <= 3 ? [singleSlot] : null;
      const { runId, brochure: started } = storage.startBrochureGenerationRun({ slots: targetSlots });

      const job = runBrochureGenerationJob({ runId, targetSlots })
        .catch((err) => {
          const b = storage.ensureBrochureState();
          b.status = "error";
          b.lastError = err instanceof Error ? err.message : String(err);
          storage.touch();
        })
        .finally(() => {
          if (brochureJobPromise === job) brochureJobPromise = null;
        });
      brochureJobPromise = job;

      if (body.wait === true) {
        await job;
        return sendJson(res, 200, {
          ok: true,
          runId,
          brochure: storage.state.brochure,
          revision: storage.state.revision,
        });
      }

      return sendJson(res, 202, {
        ok: true,
        accepted: true,
        runId,
        brochure: started,
        revision: storage.state.revision,
      });
    }

    if (path === "/api/sarah-live/brochure/showcase" && method === "PATCH") {
      const body = await readJson(req, 4096);
      const showcase = storage.updateBrochureShowcase({
        mode: body.mode,
        activeSlot: body.activeSlot,
        viewport: body.viewport,
      });
      return sendJson(res, 200, {
        ok: true,
        showcase,
        brochure: storage.state.brochure,
        revision: storage.state.revision,
      });
    }

    return sendJson(res, 404, { error: "Endpoint non trovato." });
  }

  const server = createServer((req, res) => {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    if (url.pathname.startsWith("/api/")) {
      handleApi(req, res, url).catch((error) => {
        if (res.headersSent) return res.destroy();
        const status = error instanceof SonioxError || error instanceof BrainError || error instanceof BrochureError ? error.status : (error.status || 500);
        sendJson(res, status, { error: String(error.message || "Errore interno").slice(0, 300) });
      });
      return;
    }
    serveStatic(req, res, url.pathname);
  });

  function close() {
    if (pollTimer) clearInterval(pollTimer);
    if (storage.saveTimer) clearTimeout(storage.saveTimer);
    return new Promise((resolve) => server.close(() => resolve()));
  }

  return { server, storage, memoryBank, soniox, brain, brochureGenerator, embedBridge, ready, close };
}

const isEntry = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isEntry) {
  const port = Number(process.env.PORT || 8080);
  const app = createSarahLiveApp();
  app.server.listen(port, "0.0.0.0", () => {
    console.log(`sarah-live listening on 0.0.0.0:${port}`);
  });
}
