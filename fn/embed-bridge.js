const DEFAULT_SARAH_EMBED_TOKEN = "e2jyuVd9GHKM4fxwi6fBXQ5F";
const UNSUPPORTED_RETRY_MS = 60_000;
const EMBED_POLL_LIMIT = 200;

export class EmbedBridge {
  constructor({
    feedUrl = "",
    feedToken = "",
    coraApi = "",
    embedToken = DEFAULT_SARAH_EMBED_TOKEN,
    storage,
    fetchImpl = fetch,
  } = {}) {
    this.feedUrl = String(feedUrl || "").trim();
    this.feedToken = String(feedToken || "").trim();
    this.coraApi = String(coraApi || "").trim().replace(/\/+$/, "");
    this.embedToken = String(embedToken || "").trim();
    this.storage = storage;
    this.fetchImpl = fetchImpl;
    this.lastPollAt = 0;
    this.lastError = "";
    this.importedCount = 0;
    this.removedCount = 0;
    this.ready = Boolean(this.feedUrl);
    this.unsupportedUntil = 0;
  }

  get source() {
    if (this.feedUrl) return "external";
    if (this.coraApi && this.embedToken) return "cora-api";
    return "none";
  }

  get configured() {
    return this.source !== "none";
  }

  shouldAutoPoll(now = Date.now()) {
    if (!this.configured) return false;
    if (!this.storage?.state?.settings?.embedAutoSync) return false;
    if (this.unsupportedUntil && now < this.unsupportedUntil) return false;
    return true;
  }

  status() {
    return {
      configured: this.configured,
      ready: this.ready,
      source: this.source,
      autoSync: Boolean(this.storage?.state?.settings?.embedAutoSync),
      lastPollAt: this.lastPollAt,
      lastError: this.lastError,
      importedCount: this.importedCount,
      removedCount: this.removedCount,
    };
  }

  resolveRequest() {
    if (this.feedUrl) {
      const headers = { Accept: "application/json" };
      if (this.feedToken) headers.Authorization = `Bearer ${this.feedToken}`;
      return { url: this.feedUrl, headers };
    }
    if (this.coraApi && this.embedToken) {
      const qs = new URLSearchParams({ embed: this.embedToken, limit: String(EMBED_POLL_LIMIT) });
      return {
        url: `${this.coraApi}/embed/messages?${qs.toString()}`,
        headers: { Accept: "application/json" },
      };
    }
    return null;
  }

  async sync({ force = false } = {}) {
    const target = this.resolveRequest();
    if (!target) {
      this.ready = false;
      this.lastError = "Feed Embed /sarah non configurato.";
      return { ok: false, configured: false, ready: false, imported: 0, removed: 0, error: this.lastError };
    }
    const now = Date.now();
    if (!force && this.unsupportedUntil && now < this.unsupportedUntil) {
      return { ok: false, configured: true, ready: false, imported: 0, removed: 0, error: this.lastError };
    }
    try {
      const res = await this.fetchImpl(target.url, {
        headers: target.headers,
        signal: AbortSignal.timeout(12000),
      });
      if (this.source === "cora-api" && (res.status === 404 || res.status === 403)) {
        this.ready = false;
        this.lastPollAt = Date.now();
        this.unsupportedUntil = this.lastPollAt + UNSUPPORTED_RETRY_MS;
        this.lastError =
          res.status === 404
            ? "Endpoint /embed/messages non ancora esposto da questa versione di Cora."
            : "Accesso /embed/messages non autorizzato per questa Funzione.";
        return { ok: false, configured: true, ready: false, imported: 0, removed: 0, error: this.lastError };
      }
      if (!res.ok) throw new Error(`Embed feed HTTP ${res.status}`);
      const data = await res.json();
      const items = Array.isArray(data?.messages)
        ? data.messages
        : Array.isArray(data?.items)
          ? data.items
          : Array.isArray(data)
            ? data
            : [];
      let imported = 0;
      const activeExternalIds = new Set();
      let oldestAt = 0;
      const latestVisitorExternalId = new Map();
      const pairedReplies = new Map();
      const clearedAt = Number(this.storage?.state?.embedClearedAt || 0);
      for (const item of items) {
        const ts = Number(item.at || item.createdAt || 0);
        if (clearedAt > 0 && Number.isFinite(ts) && ts > 0 && ts <= clearedAt) continue;
        if (Number.isFinite(ts) && ts > 0 && (oldestAt === 0 || ts < oldestAt)) oldestAt = ts;
        const visitorKey = String(item.visitor || item.visitorId || "").trim();
        const visitorName = item.name || item.visitorName || "Pubblico /sarah";
        const role = String(item.role || "visitor").trim().toLowerCase();
        if (role === "visitor") {
          if (this.storage.isVisitorBanned?.({ visitorId: visitorKey, name: visitorName })) continue;
          const text = String(item.question || item.content || item.text || "").trim();
          if (!text) continue;
          const externalId = String(
            item.id ?? `${visitorKey || "v"}:${item.at || item.createdAt || text.slice(0, 32)}`
          );
          activeExternalIds.add(externalId);
          if (visitorKey) latestVisitorExternalId.set(visitorKey, externalId);
        } else if (role === "agent" && visitorKey) {
          const replyText = String(item.content || item.text || "").trim();
          const lastQuestionId = latestVisitorExternalId.get(visitorKey);
          if (replyText && lastQuestionId && !pairedReplies.has(lastQuestionId)) {
            pairedReplies.set(lastQuestionId, replyText);
          }
        }
      }
      for (const item of items) {
        if (item.role && item.role !== "visitor") continue;
        const ts = Number(item.at || item.createdAt || 0);
        if (clearedAt > 0 && Number.isFinite(ts) && ts > 0 && ts <= clearedAt) continue;
        const text = String(item.question || item.content || item.text || "").trim();
        if (!text) continue;
        const visitorKey = String(item.visitor || item.visitorId || "").trim();
        const visitorName = item.name || item.visitorName || "Pubblico /sarah";
        if (this.storage.isVisitorBanned?.({ visitorId: visitorKey, name: visitorName })) continue;
        const externalId = String(
          item.id ?? `${visitorKey || "v"}:${item.at || item.createdAt || text.slice(0, 32)}`
        );
        const added = this.storage.addAudienceQuestion({
          externalId,
          visitorId: visitorKey,
          name: item.name || item.visitorName || "Pubblico /sarah",
          question: text,
          sarahChatReply: item.reply || item.sarahChatReply || pairedReplies.get(externalId) || "",
          source: "cora-embed",
          createdAt: Number(item.at || item.createdAt || 0),
        });
        if (added) imported += 1;
      }
      const completeWindow = items.length < EMBED_POLL_LIMIT;
      const removed = this.storage.reconcileEmbedAudience(activeExternalIds, {
        completeWindow,
        sinceAt: oldestAt,
      });
      this.ready = true;
      this.unsupportedUntil = 0;
      this.lastPollAt = Date.now();
      this.lastError = "";
      this.importedCount += imported;
      this.removedCount += removed;
      return { ok: true, configured: true, ready: true, imported, removed };
    } catch (error) {
      this.lastPollAt = Date.now();
      this.lastError = String(error.message || error).slice(0, 180);
      if (this.source === "cora-api") this.ready = false;
      return { ok: false, configured: true, ready: this.ready, imported: 0, removed: 0, error: this.lastError };
    }
  }
}
