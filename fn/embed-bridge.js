export class EmbedBridge {
  constructor({ feedUrl = "", feedToken = "", storage, fetchImpl = fetch } = {}) {
    this.feedUrl = String(feedUrl || "").trim();
    this.feedToken = String(feedToken || "").trim();
    this.storage = storage;
    this.fetchImpl = fetchImpl;
    this.lastPollAt = 0;
    this.lastError = "";
    this.importedCount = 0;
  }

  get configured() {
    return this.feedUrl.length > 0;
  }

  status() {
    return {
      configured: this.configured,
      lastPollAt: this.lastPollAt,
      lastError: this.lastError,
      importedCount: this.importedCount,
    };
  }

  async sync() {
    if (!this.configured) {
      return { ok: false, configured: false, imported: 0, error: "Feed Embed /sarah non collegato." };
    }
    try {
      const headers = { Accept: "application/json" };
      if (this.feedToken) headers.Authorization = `Bearer ${this.feedToken}`;
      const res = await this.fetchImpl(this.feedUrl, { headers, signal: AbortSignal.timeout(12000) });
      if (!res.ok) throw new Error(`Embed feed HTTP ${res.status}`);
      const data = await res.json();
      const items = Array.isArray(data?.messages) ? data.messages : Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
      let imported = 0;
      for (const item of items) {
        if (item.role && item.role !== "visitor") continue;
        const text = String(item.question || item.content || item.text || "").trim();
        if (!text) continue;
        const externalId = String(item.id || `${item.visitor || item.visitorId || "v"}:${item.at || item.createdAt || text.slice(0, 32)}`);
        const added = this.storage.addAudienceQuestion({
          externalId,
          visitorId: item.visitor || item.visitorId || "",
          name: item.name || item.visitorName || "Pubblico /sarah",
          question: text,
          sarahChatReply: item.reply || item.sarahChatReply || "",
          source: "cora-embed",
        });
        if (added) imported += 1;
      }
      this.lastPollAt = Date.now();
      this.lastError = "";
      this.importedCount += imported;
      return { ok: true, configured: true, imported };
    } catch (error) {
      this.lastPollAt = Date.now();
      this.lastError = String(error.message || error).slice(0, 180);
      return { ok: false, configured: true, imported: 0, error: this.lastError };
    }
  }
}
