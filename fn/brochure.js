import { extractJsonObject } from "./brain.js";

const DEFAULT_OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";
const DEFAULT_VISION_MODELS = [
  "google/gemini-3-flash-preview",
  "google/gemini-3.8-flash",
  "anthropic/claude-haiku-4.5",
];

const MAX_PHOTO_DECODED_BYTES = 4 * 1024 * 1024;
const ALLOWED_MIME_EXT = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export const BROCHURE_HTML_CSP = [
  "default-src 'none'",
  "style-src 'unsafe-inline' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com data:",
  "script-src 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "connect-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

export class BrochureError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.status = status;
  }
}

export function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function parsePhotoDataUrl(dataUrl) {
  const raw = String(dataUrl || "").trim();
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i.exec(raw);
  if (!match) {
    throw new BrochureError("Formato immagine non supportato. Usa JPG, PNG o WebP.", 400);
  }
  const mimeRaw = match[1].toLowerCase();
  const mimeType = mimeRaw === "image/jpg" ? "image/jpeg" : mimeRaw;
  const ext = ALLOWED_MIME_EXT[mimeType];
  const cleanB64 = match[2].replace(/\s+/g, "");
  const buffer = Buffer.from(cleanB64, "base64");
  if (buffer.length < 32) {
    throw new BrochureError("Immagine vuota o non valida.", 400);
  }
  if (buffer.length > MAX_PHOTO_DECODED_BYTES) {
    throw new BrochureError("Immagine troppo grande (massimo 4 MB).", 413);
  }
  return {
    buffer,
    mimeType,
    ext,
    sizeBytes: buffer.length,
    dataUrl: `data:${mimeType};base64,${buffer.toString("base64")}`,
  };
}

export function extractAndSanitizeBrochureHtml(rawText, { fallbackTitle = "Brochure Live", author = "Pubblico" } = {}) {
  let text = String(rawText || "").trim();
  const fenced = /```(?:html)?\s*([\s\S]*?)```/i.exec(text);
  if (fenced && fenced[1] && /<html|<body|<!doctype/i.test(fenced[1])) {
    text = fenced[1].trim();
  }

  const docStart = text.search(/<!doctype\s+html|<html[\s>]/i);
  if (docStart > 0) {
    text = text.slice(docStart);
  }
  const htmlEnd = text.lastIndexOf("</html>");
  if (htmlEnd > 0) {
    text = text.slice(0, htmlEnd + "</html>".length);
  }

  // Strip potentially dangerous base tags
  text = text.replace(/<base\b[^>]*>/gi, "");

  if (!/<body[\s>]/i.test(text) || text.length < 250) {
    throw new BrochureError("HTML generato incompleto o non valido.", 502);
  }

  if (!/<!doctype\s+html/i.test(text)) {
    text = `<!DOCTYPE html>\n${text}`;
  }

  if (!/<meta[^>]+name=["']viewport["']/i.test(text)) {
    text = text.replace(
      /<head([^>]*)>/i,
      '<head$1>\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">'
    );
  }

  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(text);
  const title = (titleMatch ? titleMatch[1] : fallbackTitle)
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100) || fallbackTitle;

  const metaDescMatch = /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i.exec(text);
  const summary = metaDescMatch
    ? metaDescMatch[1].replace(/\s+/g, " ").trim().slice(0, 180)
    : `Brochure navigabile dal prompt di ${author}`;

  return { html: text, title, summary };
}

export function buildShowcaseIndexHtml({ runId = "", photoUrl = "", photoAnalysis = null, artifacts = [] } = {}) {
  const readyCount = artifacts.filter((a) => a.status === "ready").length;
  const sheetTitle = photoAnalysis?.title || "Dal foglio di carta alla brochure navigabile";
  const sheetSummary = photoAnalysis?.summary || "Tre interpretazioni generate dal vivo dai prompt scelti da Sarah Connor.";

  const cardsHtml = artifacts
    .map((art) => {
      const href = art.publicUrl || `./brochure-${art.slot}.html`;
      const isReady = art.status === "ready";
      const badge = isReady ? "PRONTA · NAVIGABILE" : art.status === "error" ? "ERRORE" : "IN GENERAZIONE";
      const badgeColor = isReady ? "#3BFF14" : art.status === "error" ? "#FF29B8" : "#FF6A38";
      return `
      <article class="card">
        <div class="card-top">
          <span class="slot">[ 0${art.slot} ]</span>
          <span class="status" style="color:${badgeColor};border-color:${badgeColor}">${badge}</span>
        </div>
        <h2 class="card-title">${escapeHtml(art.title || `Brochure #${art.slot}`)}</h2>
        <div class="meta">Prompt di <strong>${escapeHtml(art.author || "Pubblico")}</strong></div>
        <p class="prompt">«${escapeHtml(art.prompt || "")}»</p>
        ${art.reason ? `<p class="reason"><span class="sarah-tag">SARAH:</span> ${escapeHtml(art.reason)}</p>` : ""}
        ${
          isReady
            ? `<div class="actions"><a class="btn-primary" href="${escapeHtml(href)}">APRI BROCHURE NAVIGABILE →</a></div>`
            : `<div class="actions"><span class="btn-disabled">${escapeHtml(art.error || "In preparazione…")}</span></div>`
        }
      </article>`;
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>GL!TCH Society — 3 Brochure Live (${escapeHtml(sheetTitle)})</title>
  <style>
    :root { --bg:#000; --card:#0f0f0f; --sec:#1a1a1a; --fg:#ebebeb; --mut:#a6a6a6; --pri:#ff6a38; --pink:#ff29b8; --green:#3bff14; --bd:#333; }
    * { box-sizing: border-box; }
    body { margin:0; background:var(--bg); color:var(--fg); font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; line-height:1.5; }
    .wrap { max-width: 1180px; margin: 0 auto; padding: 28px 18px 56px; }
    header { border-bottom: 1px solid var(--bd); padding-bottom: 18px; margin-bottom: 24px; display:flex; flex-wrap:wrap; align-items:flex-end; justify-content:space-between; gap:14px; }
    .eyebrow { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: var(--pri); letter-spacing: .08em; }
    h1 { margin: 6px 0 6px; font-size: clamp(22px, 4vw, 34px); line-height:1.15; }
    .lead { margin:0; color:var(--mut); max-width:68ch; font-size:15px; }
    .badge { font-family: ui-monospace, monospace; font-size:12px; border:1px solid var(--green); color:var(--green); padding:4px 10px; }
    .source { display:grid; grid-template-columns: 220px 1fr; gap:18px; border:1px solid var(--bd); background:var(--card); padding:16px; margin-bottom:24px; align-items:center; }
    .source img { width:100%; max-height:200px; object-fit:contain; background:#050505; border:1px solid var(--bd); }
    .source h2 { margin:0 0 6px; font-size:16px; color:var(--pri); font-family: ui-monospace, monospace; }
    .source p { margin:0; font-size:14px; color:var(--fg); }
    .grid { display:grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap:18px; }
    .card { border:1px solid var(--bd); background:var(--card); padding:18px; display:flex; flex-direction:column; gap:10px; }
    .card-top { display:flex; justify-content:space-between; align-items:center; gap:8px; font-family: ui-monospace, monospace; font-size:11px; }
    .slot { color:var(--pri); font-weight:700; }
    .status { border:1px solid; padding:2px 6px; font-size:10px; }
    .card-title { margin:0; font-size:20px; line-height:1.2; }
    .meta { font-family: ui-monospace, monospace; font-size:12px; color:var(--mut); }
    .meta strong { color:var(--pink); }
    .prompt { margin:0; background:#050505; border-left:2px solid var(--pink); padding:10px 12px; font-size:14px; color:var(--fg); }
    .reason { margin:0; font-size:13px; color:var(--mut); }
    .sarah-tag { font-family: ui-monospace, monospace; color:var(--pri); font-weight:700; }
    .actions { margin-top:auto; padding-top:8px; }
    .btn-primary { display:inline-block; width:100%; text-align:center; background:var(--pri); color:#000; font-family: ui-monospace, monospace; font-size:12px; font-weight:700; text-decoration:none; padding:11px 14px; border:1px solid var(--pri); box-shadow: 4px 4px 0 #333; }
    .btn-primary:hover { transform: translate(-1px,-1px); box-shadow: 5px 5px 0 var(--pink); }
    .btn-disabled { display:block; text-align:center; border:1px solid var(--bd); color:var(--mut); padding:10px; font-family: ui-monospace, monospace; font-size:12px; }
    footer { margin-top:34px; border-top:1px solid var(--bd); padding-top:14px; font-family: ui-monospace, monospace; font-size:11px; color:var(--mut); display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; }
    @media (max-width: 680px) { .source { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <div class="eyebrow">GL!TCH SOCIETY // DEMO LIVE BROCHURE · RUN ${escapeHtml(runId)}</div>
        <h1>${escapeHtml(sheetTitle)}</h1>
        <p class="lead">${escapeHtml(sheetSummary)}</p>
      </div>
      <div class="badge">${readyCount}/${artifacts.length} ARTEFATTI PRONTI</div>
    </header>
    ${
      photoUrl
        ? `<section class="source">
            <img src="${escapeHtml(photoUrl)}" alt="Foto originale del foglio scritto a mano">
            <div>
              <h2>FOGLIO ORIGINALE SCATTATO DAL VIVO</h2>
              <p>${escapeHtml(photoAnalysis?.extractedText ? (photoAnalysis.extractedText.length > 400 ? photoAnalysis.extractedText.slice(0, 400).replace(/\s+\S*$/, "") + "…" : photoAnalysis.extractedText) : sheetSummary)}</p>
            </div>
          </section>`
        : ""
    }
    <section class="grid">${cardsHtml}</section>
    <footer>
      <span>GL!TCH Society · 12 Dicembre 2026 · Ragusa</span>
      <span>Scelti da Sarah Connor · Generati live dalla foto del foglio</span>
    </footer>
  </div>
</body>
</html>`;
}

export class BrochureGenerator {
  constructor({
    apiKey = "",
    baseUrl = DEFAULT_OPENROUTER_BASE_URL,
    models = DEFAULT_VISION_MODELS,
    fetchImpl = fetch,
  } = {}) {
    this.apiKey = String(apiKey || "").trim();
    this.baseUrl = String(baseUrl || DEFAULT_OPENROUTER_BASE_URL).replace(/\/+$/, "");
    const list = Array.isArray(models)
      ? models
      : String(models || "")
          .split(",")
          .map((m) => m.trim())
          .filter(Boolean);
    this.models = list.length > 0 ? list : DEFAULT_VISION_MODELS;
    this.fetchImpl = fetchImpl;
  }

  get enabled() {
    return this.apiKey.length > 0;
  }

  get primaryModel() {
    return this.models[0] || DEFAULT_VISION_MODELS[0];
  }

  async callMultimodal({ messages, maxTokens = 4000, temperature = 0.6, jsonMode = false, timeoutMs = 65000 }) {
    if (!this.enabled) {
      throw new BrochureError("Chiave Vision/Coding (OPENROUTER_CORA_KEY) non configurata nella cassaforte Cora.", 503);
    }

    let lastError = null;
    for (const model of this.models) {
      const startedAt = Date.now();
      const isGemini3 = /^google\/gemini-3/i.test(model);
      const isOpenRouter = /openrouter\.ai/i.test(this.baseUrl);
      const body = {
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
        ...(isOpenRouter && isGemini3 ? { reasoning: { effort: "minimal" } } : {}),
        ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      };
      try {
        const res = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://glitchsociety.dev",
            "X-Title": "GL!TCH Society Live Brochure Demo",
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (!res.ok) {
          const detail = (await res.text().catch(() => "")).slice(0, 220);
          lastError = new BrochureError(`Vision LLM (${model}) HTTP ${res.status}${detail ? `: ${detail}` : ""}`, res.status === 401 ? 502 : res.status);
          if (res.status === 401 || res.status === 403) throw lastError;
          continue;
        }
        const data = await res.json();
        const content = data?.choices?.[0]?.message?.content;
        if (!content) {
          lastError = new BrochureError(`Risposta vuota da ${model}.`, 502);
          continue;
        }
        return {
          content: String(content).trim(),
          model: String(data.model || model),
          durationMs: Date.now() - startedAt,
        };
      } catch (err) {
        if (err instanceof BrochureError && (err.status === 401 || err.status === 403)) throw err;
        lastError = err instanceof BrochureError ? err : new BrochureError(String(err?.message || err), 502);
      }
    }

    throw lastError || new BrochureError("Tutti i modelli Vision/Coding hanno fallito.", 502);
  }

  async analyzePhoto({ dataUrl }) {
    const messages = [
      {
        role: "system",
        content:
          "Sei un lettore OCR/visione esperto di fogli scritti a mano, menu, listini, locandine e bozze cartacee italiane. Estrai fedelmente ogni testo, voce, prezzo, orario, indirizzo, contatto e dettaglio visivo senza inventare dati mancanti. Rispondi SOLO in JSON valido.",
      },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: [
              "Analizza con attenzione questa foto di un foglio di carta e restituisci SOLO un oggetto JSON valido con questa struttura:",
              '{"title": "titolo o nome attività letto sul foglio", "businessType": "tipo attività o evento", "summary": "sintesi in 1-2 frasi del contenuto del foglio", "extractedText": "trascrizione fedele e leggibile di tutto ciò che è scritto sul foglio", "items": [{"name": "voce/prodotto/servizio", "detail": "eventuale descrizione", "price": "eventuale prezzo o stringa vuota"}], "contacts": ["eventuali indirizzi, orari, telefoni, social letti sul foglio"], "visualNotes": "eventuali disegni, frecce, layout o sottolineature presenti sul foglio"}',
            ].join("\n"),
          },
          {
            type: "image_url",
            image_url: { url: dataUrl },
          },
        ],
      },
    ];

    const res = await this.callMultimodal({
      messages,
      maxTokens: 2000,
      temperature: 0.2,
      jsonMode: true,
      timeoutMs: 45000,
    });

    const parsed = extractJsonObject(res.content);
    if (!parsed) {
      return {
        title: "Foglio dal vivo",
        businessType: "Attività",
        summary: res.content.slice(0, 260),
        extractedText: res.content.slice(0, 1800),
        items: [],
        contacts: [],
        visualNotes: "",
        model: res.model,
        analyzedAt: Date.now(),
      };
    }

    return {
      title: String(parsed.title || "Foglio dal vivo").trim().slice(0, 120),
      businessType: String(parsed.businessType || "").trim().slice(0, 80),
      summary: String(parsed.summary || "").trim().slice(0, 320),
      extractedText: String(parsed.extractedText || "").trim().slice(0, 3000),
      items: Array.isArray(parsed.items)
        ? parsed.items.slice(0, 40).map((it) => ({
            name: String(it?.name || "").trim().slice(0, 120),
            detail: String(it?.detail || "").trim().slice(0, 200),
            price: String(it?.price || "").trim().slice(0, 40),
          })).filter((it) => it.name)
        : [],
      contacts: Array.isArray(parsed.contacts)
        ? parsed.contacts.map((c) => String(c || "").trim().slice(0, 140)).filter(Boolean).slice(0, 12)
        : [],
      visualNotes: String(parsed.visualNotes || "").trim().slice(0, 400),
      model: res.model,
      analyzedAt: Date.now(),
    };
  }

  async generateBrochureArtifact({ dataUrl, photoAnalysis = null, author = "Pubblico", prompt = "", slot = 1, otherPrompts = [] }) {
    const analysisBlock = photoAnalysis
      ? [
          `Titolo letto: ${photoAnalysis.title || "(vedi foto)"}`,
          photoAnalysis.businessType ? `Tipo attività: ${photoAnalysis.businessType}` : "",
          photoAnalysis.summary ? `Sintesi: ${photoAnalysis.summary}` : "",
          photoAnalysis.extractedText ? `Testo integrale letto dal foglio:\n${photoAnalysis.extractedText}` : "",
          Array.isArray(photoAnalysis.items) && photoAnalysis.items.length > 0
            ? `Voci/Prezzi letti:\n${photoAnalysis.items.map((i) => `- ${i.name}${i.detail ? ` (${i.detail})` : ""}${i.price ? `: ${i.price}` : ""}`).join("\n")}`
            : "",
          Array.isArray(photoAnalysis.contacts) && photoAnalysis.contacts.length > 0
            ? `Contatti/Orari letti:\n${photoAnalysis.contacts.map((c) => `- ${c}`).join("\n")}`
            : "",
        ]
          .filter(Boolean)
          .join("\n\n")
      : "(Leggi tutti i testi e i dettagli direttamente dalla foto allegata.)";

    const contrastBlock =
      Array.isArray(otherPrompts) && otherPrompts.length > 0
        ? `\nGli altri artefatti della stessa demo usano questi altri prompt (${otherPrompts.map((p) => `"${p.slice(0, 90)}"`).join(" | ")}): assicurati che la TUA palette, tipografia e impaginazione siano nettamente diverse e fedeli al prompt assegnato a te.`
        : "";

    const system = [
      "Sei un creative frontend designer e sviluppatore esperto che trasforma un foglio scritto a mano in una piccola brochure web INTERATTIVA e NAVIGABILE di qualità da studio di design.",
      "Devi restituire ESCLUSIVAMENTE il codice HTML5 completo (un unico file autosufficiente da `<!DOCTYPE html>` a `</html>`, con CSS e JavaScript inline), SENZA spiegazioni fuori dal codice.",
      "Requisiti inderogabili:",
      "1. FEDELTÀ AI CONTENUTI REALI DEL FOGLIO: includi tutti i nomi, le voci, i prezzi, gli orari, gli indirizzi e le note leggibili nella foto. Mai placeholder 'Lorem ipsum' né dati finti inventati che contraddicano il foglio.",
      "2. ADERENZA TOTALE AL PROMPT DELLO SPETTATORE: interpreta a fondo lo stile visivo, il tono di voce, il target e le funzioni richieste nel prompt dell'utente.",
      "3. VERAMENTE NAVIGABILE E INTERATTIVA: crea una vera esperienza da brochure navigabile (es. barra di navigazione / tab / sezioni switchabili o scorrevoli, filtri o schede espandibili per le voci del foglio, e almeno un'azione pratica funzionante in JS puro — es. compositore prenotazione/ordine con riepilogo live, anteprima messaggio WhatsApp, copia contatti con feedback inline, filtro categoria o ricerca). MAI usare alert(), confirm() o prompt().",
      "4. DESIGN CURATO E DISTINTIVO: palette coerente (mai template generico), ottima leggibilità e contrasto, gerarchia tipografica forte (puoi importare Google Fonts con fallback pulito), SVG inline sobri e coerenti (zero URL di immagini esterne che possano risultare rotti).",
      "5. RESPONSIVE PERFETTO: deve vedersi bene sia su smartphone (390px) sia sul maxischermo desktop (1280px), zero overflow orizzontale.",
      "6. ZERO DIPENDENZE ESTERNE JS/CSS (no Tailwind CDN, no Bootstrap CDN, no icone esterne): tutto CSS + SVG + Vanilla JS inline, 0 errori in console.",
      "7. Nel footer aggiungi una riga discreta: 'Brochure generata live · GL!TCH Society · Prompt di <autore>'.",
    ].join("\n");

    const userText = [
      `## ARTEFATTO #${slot} — PROMPT SCELTO DAL PUBBLICO`,
      `Autore: ${author}`,
      `Prompt richiesto dallo spettatore: "${prompt}"`,
      contrastBlock,
      "",
      "## CONTENUTO REALE LETTO DALLA FOTO DEL FOGLIO",
      analysisBlock,
      "",
      "Genera ora il file HTML5 singolo completo (`<!DOCTYPE html>...</html>`) pronto per essere navigato subito sul maxischermo e su smartphone.",
    ].join("\n");

    const messages = [
      { role: "system", content: system },
      {
        role: "user",
        content: [
          { type: "text", text: userText },
          ...(dataUrl ? [{ type: "image_url", image_url: { url: dataUrl } }] : []),
        ],
      },
    ];

    const res = await this.callMultimodal({
      messages,
      maxTokens: 10000,
      temperature: 0.65,
      jsonMode: false,
      timeoutMs: 80000,
    });

    const parsed = extractAndSanitizeBrochureHtml(res.content, {
      fallbackTitle: photoAnalysis?.title ? `${photoAnalysis.title} — ${author}` : `Brochure #${slot} · ${author}`,
      author,
    });

    return {
      html: parsed.html,
      title: parsed.title,
      summary: parsed.summary,
      model: res.model,
      durationMs: res.durationMs,
    };
  }
}
