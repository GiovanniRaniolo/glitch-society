import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { SarahBrain, coalesceTranscriptTurns, selectEligibleLiveAudience } from "../fn/brain.js";
import { SarahMemoryBank, buildSarahStageSystemPrompt } from "../fn/sarah-memories.js";
import { createSarahLiveApp } from "../fn/server.js";
import { planRealtimeDrop } from "../src/sarah-live/lib/sttReconnect.ts";

function startMockServer(handler) {
  return new Promise((resolve) => {
    const srv = createServer(handler);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      resolve({
        url: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise((r) => srv.close(() => r())),
      });
    });
  });
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks);
}

test("sarah-live full backend integration: auth, 67 memories, Soniox STT/TTS, blink flow, cues, $CORA_API and embed bridge", async (t) => {
  const dataDir = mkdtempSync(join(tmpdir(), "sarah-live-test-"));
  const writtenArtifacts = new Map();
  const copioniMemories = Array.from({ length: 40 }, (_, i) => `Copione memoria #${i + 1}: Cyberdyne, Cameron e John Henry nella saga Terminator.`);

  // 1. Mock $CORA_API server
  const coraMock = await startMockServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    if (url.pathname === "/file" && req.method === "GET") {
      if (url.searchParams.get("folder") === "progetti/glitch-society/copioni" && url.searchParams.get("path") === "memorie/memories.json") {
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(JSON.stringify(copioniMemories));
      }
      res.writeHead(404);
      return res.end(JSON.stringify({ error: "not found" }));
    }
    if (url.pathname === "/file" && req.method === "PUT") {
      const body = await readBody(req);
      const folder = url.searchParams.get("folder") || "progetti/glitch-society/sarah-live";
      const filePath = url.searchParams.get("path");
      writtenArtifacts.set(`${folder}/${filePath}`, body.toString("utf8"));
      res.writeHead(201, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ published: true, folder, path: filePath, version: "c_test1234" }));
    }
    res.writeHead(404);
    res.end("{}");
  });

  // 2. Mock Soniox API (temp token, async STT, TTS, voices)
  const sonioxMock = await startMockServer(async (req, res) => {
    assert.equal(req.headers.authorization, "Bearer test-soniox-key");
    const url = new URL(req.url, "http://127.0.0.1");
    if (url.pathname === "/v1/auth/temporary-api-key" && req.method === "POST") {
      const body = JSON.parse((await readBody(req)).toString("utf8"));
      assert.equal(body.usage_type, "transcribe_websocket");
      res.writeHead(201, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ api_key: "temp_ws_key_123", expires_at: "2026-12-12T19:00:00Z" }));
    }
    if (url.pathname === "/v1/files" && req.method === "POST") {
      await readBody(req);
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ id: "file_99" }));
    }
    if (url.pathname === "/v1/transcriptions" && req.method === "POST") {
      await readBody(req);
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ id: "tr_99", status: "completed" }));
    }
    if (url.pathname === "/v1/transcriptions/tr_99/transcript" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ text: "Oggi deleghiamo anche le email agli agenti AI.", tokens: [{ text: "Oggi", speaker: "1" }] }));
    }
    if (req.method === "DELETE") {
      res.writeHead(200);
      return res.end("{}");
    }
    if (url.pathname === "/tts" && req.method === "POST") {
      const body = JSON.parse((await readBody(req)).toString("utf8"));
      assert.equal(body.model, "tts-rt-v2");
      assert.equal(body.voice, "Giulia");
      const fakeMp3 = Buffer.concat([Buffer.from("ID3"), Buffer.alloc(512, 0xaa)]);
      res.writeHead(200, { "Content-Type": "audio/mpeg" });
      return res.end(fakeMp3);
    }
    if (url.pathname === "/v1/tts-models" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(
        JSON.stringify({
          models: [
            {
              id: "tts-rt-v2",
              voices: [
                { id: "Riccardo", name: "Riccardo", gender: "male", description: "Italian male voice" },
                { id: "Valeria", name: "Valeria", gender: "female", description: "Italian female voice" },
                { id: "Giulia", name: "Giulia", gender: "female", description: "Italian female voice" },
              ],
            },
          ],
        })
      );
    }
    if (url.pathname === "/v1/voices" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ voices: [{ id: "custom-voice-1", name: "Giovanni", gender: "", description: "" }] }));
    }
    res.writeHead(404);
    res.end("{}");
  });

  // 3. Mock LLM (DeepSeek-compatible)
  const llmMock = await startMockServer(async (req, res) => {
    assert.equal(req.headers.authorization, "Bearer test-llm-key");
    const body = JSON.parse((await readBody(req)).toString("utf8"));
    const isJson = body.response_format?.type === "json_object";
    const content = isJson
      ? JSON.stringify({
          wantsToSpeak: true,
          urgency: "high",
          triggerSource: "debate",
          audienceId: null,
          teaser: "Delegare le email è esattamente l'inizio.",
          reason: "Sul palco hanno parlato di delegare email agli agenti AI.",
          speech: "Sento parlare di email scritte da sole. Nessuno vi costringe, ma quando un agente sbaglia chi ci mette la faccia?",
        })
      : "Non mi sono mai fidata davvero di Cameron. Proteggeva John, ma restava una macchina col dito sul grilletto.";
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { content } }] }));
  });

  // 4. Mock Cora Embed feed
  const embedMock = await startMockServer(async (req, res) => {
    assert.equal(req.headers.authorization, "Bearer feed-secret");
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      messages: [
        { id: "msg_1", role: "visitor", visitor: "vis_a", name: "Marco", content: "Di Cameron ti sei mai fidata davvero?", reply: "Mai fino in fondo." },
        { id: "msg_2", role: "agent", visitor: "vis_a", content: "Mai fino in fondo." },
      ],
    }));
  });

  const app = createSarahLiveApp({
    dataDir,
    password: "stage-password-2026",
    coraApi: coraMock.url,
    sonioxApiKey: "test-soniox-key",
    sonioxApiBase: sonioxMock.url,
    sonioxTtsUrl: `${sonioxMock.url}/tts`,
    llmApiKey: "test-llm-key",
    llmBaseUrl: llmMock.url,
    embedFeedUrl: `${embedMock.url}/feed`,
    embedFeedToken: "feed-secret",
    enablePoller: false,
  });

  const baseUrl = await new Promise((resolve) => {
    app.server.listen(0, "127.0.0.1", () => {
      resolve(`http://127.0.0.1:${app.server.address().port}`);
    });
  });

  t.after(async () => {
    await app.close();
    await coraMock.close();
    await sonioxMock.close();
    await llmMock.close();
    await embedMock.close();
    rmSync(dataDir, { recursive: true, force: true });
  });

  // Health works without auth and reports all 67 memories loaded from $CORA_API
  const health = await (await fetch(`${baseUrl}/api/sarah-live/health`)).json();
  assert.equal(health.ok, true);
  assert.equal(health.capabilities.memories.totalCount, 67);
  assert.equal(health.capabilities.memories.baseCount, 27);
  assert.equal(health.capabilities.memories.copioniCount, 40);
  assert.equal(health.capabilities.soniox, true);
  assert.equal(health.capabilities.llm, true);

  // Unauthenticated access to state is refused 401
  const unauthRes = await fetch(`${baseUrl}/api/sarah-live/state`);
  assert.equal(unauthRes.status, 401);

  // Wrong password rejected 401
  const badLogin = await fetch(`${baseUrl}/api/sarah-live/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "wrong" }),
  });
  assert.equal(badLogin.status, 401);

  // Valid login issues HttpOnly session cookie
  const goodLogin = await fetch(`${baseUrl}/api/sarah-live/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "stage-password-2026" }),
  });
  assert.equal(goodLogin.status, 200);
  const cookie = goodLogin.headers.get("set-cookie").split(";")[0];
  assert.match(cookie, /^sarah_live_session=/);
  const authHeaders = { Cookie: cookie, "Content-Type": "application/json" };

  // Temporary Soniox WebSocket STT key
  const sttToken = await (await fetch(`${baseUrl}/api/sarah-live/stt/token`, { method: "POST", headers: { Cookie: cookie } })).json();
  assert.equal(sttToken.apiKey, "temp_ws_key_123");
  assert.equal(sttToken.model, "stt-rt-v6");

  // Chunked STT fallback transcribes and appends to transcript
  const chunkRes = await (await fetch(`${baseUrl}/api/sarah-live/stt/transcribe?filename=room.webm`, {
    method: "POST",
    headers: { Cookie: cookie, "Content-Type": "audio/webm" },
    body: Buffer.from("fake-webm-audio"),
  })).json();
  assert.match(chunkRes.text, /deleghiamo anche le email/i);
  assert.ok(chunkRes.entry.id);

  // Debate evaluation triggers BLINK pendingRequest
  const evalRes = await (await fetch(`${baseUrl}/api/sarah-live/debate/evaluate`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({}),
  })).json();
  assert.equal(evalRes.wantsToSpeak, true);
  assert.equal(evalRes.pendingRequest.urgency, "high");
  assert.match(evalRes.pendingRequest.teaser, /Delegare le email/);

  // Verify stage entered requesting_floor
  let st = await (await fetch(`${baseUrl}/api/sarah-live/state`, { headers: { Cookie: cookie } })).json();
  assert.equal(st.state.stage.status, "requesting_floor");

  // Grant floor -> emits activeSpeech + appends Sarah line to transcript + clears pendingRequest
  const grantRes = await (await fetch(`${baseUrl}/api/sarah-live/request/grant`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({}),
  })).json();
  assert.ok(grantRes.activeSpeech.id);
  assert.match(grantRes.activeSpeech.text, /chi ci mette la faccia/);

  // Synthesize speech via Soniox TTS
  const ttsRes = await fetch(`${baseUrl}/api/sarah-live/tts/speak`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({ text: grantRes.activeSpeech.text }),
  });
  assert.equal(ttsRes.status, 200);
  assert.equal(ttsRes.headers.get("content-type"), "audio/mpeg");
  const audioBytes = Buffer.from(await ttsRes.arrayBuffer());
  assert.ok(audioBytes.length > 200);

  // Kill switch immediately cuts signal
  const killRes = await (await fetch(`${baseUrl}/api/sarah-live/kill`, { method: "POST", headers: { Cookie: cookie } })).json();
  assert.equal(killRes.stage.status, "muted");
  assert.equal(killRes.stage.activeSpeech, null);

  // Cue deck CRUD & verbatim speak
  const cueCreated = await (await fetch(`${baseUrl}/api/sarah-live/cues`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({ title: "Test Cue", text: "Nessun destino oltre quello che costruiamo noi." }),
  })).json();
  assert.ok(cueCreated.cue.id);
  const cueSpeak = await (await fetch(`${baseUrl}/api/sarah-live/cues/${cueCreated.cue.id}/speak`, {
    method: "POST",
    headers: { Cookie: cookie },
  })).json();
  assert.equal(cueSpeak.activeSpeech.text, "Nessun destino oltre quello che costruiamo noi.");
  assert.equal(cueSpeak.activeSpeech.mode, "cue");

  // Audience Embed feed sync imports visitor question and ignores agent turn
  const syncRes = await (await fetch(`${baseUrl}/api/sarah-live/audience/sync`, { method: "POST", headers: { Cookie: cookie } })).json();
  assert.equal(syncRes.ok, true);
  assert.equal(syncRes.imported, 1);
  const audId = syncRes.audience[0].id;
  assert.equal(syncRes.audience[0].name, "Marco");

  // Have Sarah answer audience question live
  const ansRes = await (await fetch(`${baseUrl}/api/sarah-live/audience/${audId}/answer`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({ mode: "speak" }),
  })).json();
  assert.match(ansRes.activeSpeech.text, /Cameron/);

  // Save transcript to Cora Artifact via $CORA_API
  const saveRes = await (await fetch(`${baseUrl}/api/sarah-live/artifact/save`, { method: "POST", headers: { Cookie: cookie } })).json();
  assert.equal(saveRes.ok, true);
  assert.equal(saveRes.lastVersion, "c_test1234");
  const mdKey = [...writtenArtifacts.keys()].find((k) => k.endsWith(".md"));
  assert.ok(mdKey, "Markdown artifact written");
  const mdBody = writtenArtifacts.get(mdKey);
  assert.match(mdBody, /GL!TCH Society/);
  assert.match(mdBody, /SARAH CONNOR/);
  assert.match(mdBody, /Marco/);

  // Logout clears auth
  const logoutRes = await fetch(`${baseUrl}/api/sarah-live/auth/logout`, { method: "POST", headers: { Cookie: cookie } });
  assert.equal(logoutRes.status, 200);
});

test("sarah-live persistence across restart, 503 when keys missing, and password brute-force throttle", async (t) => {
  const dataDir = mkdtempSync(join(tmpdir(), "sarah-live-persist-"));
  t.after(() => rmSync(dataDir, { recursive: true, force: true }));

  const app1 = createSarahLiveApp({ dataDir, password: "secret", enablePoller: false });
  const url1 = await new Promise((r) => app1.server.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${app1.server.address().port}`)));

  // Missing Soniox & LLM keys return explicit 503, never crash
  const tts503 = await fetch(`${url1}/api/sarah-live/tts/speak`, {
    method: "POST",
    headers: { "X-Sarah-Password": "secret", "Content-Type": "application/json" },
    body: JSON.stringify({ text: "Ciao" }),
  });
  assert.equal(tts503.status, 503);

  const eval503 = await fetch(`${url1}/api/sarah-live/debate/evaluate`, {
    method: "POST",
    headers: { "X-Sarah-Password": "secret", "Content-Type": "application/json" },
    body: JSON.stringify({ force: true }),
  });
  assert.equal(eval503.status, 503);

  // Append transcript + cue, close server, reopen on same dataDir
  const tr = await fetch(`${url1}/api/sarah-live/transcript`, {
    method: "POST",
    headers: { "X-Sarah-Password": "secret", "Content-Type": "application/json" },
    body: JSON.stringify({ speaker: "Sebastiano", text: "Test persistenza al riavvio." }),
  });
  assert.equal(tr.status, 201);

  // Trigger brute-force lockout (10 bad logins -> 11th returns 429)
  for (let i = 0; i < 10; i++) {
    const fail = await fetch(`${url1}/api/sarah-live/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: "nope" }),
    });
    assert.equal(fail.status, 401);
  }
  const throttled = await fetch(`${url1}/api/sarah-live/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "secret" }),
  });
  assert.equal(throttled.status, 429);
  await app1.close();

  // Reopen and verify transcript survived
  const app2 = createSarahLiveApp({ dataDir, password: "secret", enablePoller: false });
  const url2 = await new Promise((r) => app2.server.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${app2.server.address().port}`)));
  t.after(() => app2.close());

  const st = await (await fetch(`${url2}/api/sarah-live/state`, { headers: { "X-Sarah-Password": "secret" } })).json();
  assert.equal(st.state.transcript.length, 1);
  assert.equal(st.state.transcript[0].text, "Test persistenza al riavvio.");
});

test("sarah-live strict origin lock restricts backend to glitchsociety.dev", async (t) => {
  const dataDir = mkdtempSync(join(tmpdir(), "sarah-live-origin-"));
  t.after(() => rmSync(dataDir, { recursive: true, force: true }));

  const app = createSarahLiveApp({
    dataDir,
    password: "stage-password",
    allowedOrigins: "https://glitchsociety.dev,https://www.glitchsociety.dev",
    enablePoller: false,
  });
  const url = await new Promise((r) => app.server.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${app.server.address().port}`)));
  t.after(() => app.close());

  // 1. Disallowed cross-origin -> 403 and no CORS header
  const evil = await fetch(`${url}/api/sarah-live/auth/status`, {
    headers: { Origin: "https://evil.example" },
  });
  assert.equal(evil.status, 403);
  assert.equal(evil.headers.get("access-control-allow-origin"), null);

  // 2. Direct call without Origin/Referer from non-whitelisted host -> 403
  const direct = await fetch(`${url}/api/sarah-live/auth/status`);
  assert.equal(direct.status, 403);

  // 3. Preflight OPTIONS from glitchsociety.dev -> 204 + exact CORS origin
  const pre = await fetch(`${url}/api/sarah-live/auth/login`, {
    method: "OPTIONS",
    headers: { Origin: "https://glitchsociety.dev", "X-Forwarded-Proto": "https" },
  });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get("access-control-allow-origin"), "https://glitchsociety.dev");
  assert.equal(pre.headers.get("access-control-allow-credentials"), "true");

  // 4. Login from glitchsociety.dev over forwarded HTTPS issues SameSite=None; Secure cookie
  const login = await fetch(`${url}/api/sarah-live/auth/login`, {
    method: "POST",
    headers: {
      Origin: "https://glitchsociety.dev",
      "X-Forwarded-Proto": "https",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ password: "stage-password" }),
  });
  assert.equal(login.status, 200);
  assert.equal(login.headers.get("access-control-allow-origin"), "https://glitchsociety.dev");
  const setCookie = login.headers.get("set-cookie") || "";
  assert.match(setCookie, /SameSite=None/);
  assert.match(setCookie, /Secure/);
  assert.match(setCookie, /HttpOnly/);

  // 5. Authenticated state call with glitchsociety.dev Origin succeeds and exposes originLock
  const cookie = setCookie.split(";")[0];
  const stRes = await fetch(`${url}/api/sarah-live/state`, {
    headers: { Origin: "https://glitchsociety.dev", Cookie: cookie },
  });
  assert.equal(stRes.status, 200);
  const st = await stRes.json();
  assert.deepEqual(st.capabilities.originLock, ["https://glitchsociety.dev", "https://www.glitchsociety.dev"]);
});


test("sarah-live fails closed when SARAH_LIVE_PASSWORD is unset and auto-detects MartLLM + CORA_SONIOX_API_KEY", async (t) => {
  const dataDir = mkdtempSync(join(tmpdir(), "sarah-live-failclosed-"));
  t.after(() => rmSync(dataDir, { recursive: true, force: true }));

  const app = createSarahLiveApp({
    dataDir,
    env: {
      MARTLLM_BUZZ_KEY: "test-martllm-key",
      CORA_SONIOX_API_KEY: "test-soniox-key",
    },
    enablePoller: false,
  });
  const url = await new Promise((r) => app.server.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${app.server.address().port}`)));
  t.after(() => app.close());

  const statusRes = await fetch(`${url}/api/sarah-live/auth/status`);
  assert.equal(statusRes.status, 200);
  const status = await statusRes.json();
  assert.deepEqual(status, { protected: true, configured: false, authenticated: false });

  const stateRes = await fetch(`${url}/api/sarah-live/state`);
  assert.equal(stateRes.status, 401);

  const loginRes = await fetch(`${url}/api/sarah-live/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "anything" }),
  });
  assert.equal(loginRes.status, 503);

  const health = await (await fetch(`${url}/api/sarah-live/health`)).json();
  assert.equal(health.ok, true);
  assert.equal(health.capabilities.passwordProtected, true);
  assert.equal(health.capabilities.passwordConfigured, false);
  assert.equal(health.capabilities.soniox, true);
  assert.equal(health.capabilities.llm, true);
  assert.equal(health.capabilities.llmProvider, "martllm");
  assert.equal(app.brain.baseUrl, "https://api.martllm.com/v1");
  assert.equal(app.brain.model, "deepseek/deepseek-v4.1-flash");
});


test("sarah-live sends reasoning_effort=none on MartLLM and deduplicates auto debate/evaluate", async (t) => {
  const dataDir = mkdtempSync(join(tmpdir(), "sarah-live-martllm-"));
  t.after(() => rmSync(dataDir, { recursive: true, force: true }));

  const seenBodies = [];
  const fakeFetch = async (url, init) => {
    seenBodies.push({ url: String(url), body: JSON.parse(String(init.body || "{}")) });
    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                wantsToSpeak: false,
                reason: "In ascolto",
              }),
            },
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };

  const app = createSarahLiveApp({
    dataDir,
    env: {
      SARAH_LIVE_PASSWORD: "secret-pass",
      MARTLLM_BUZZ_KEY: "test-martllm-key",
    },
    fetchImpl: fakeFetch,
    enablePoller: false,
  });
  const url = await new Promise((r) => app.server.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${app.server.address().port}`)));
  t.after(() => app.close());

  const login = await fetch(`${url}/api/sarah-live/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "secret-pass" }),
  });
  const cookie = login.headers.get("set-cookie").split(";")[0];

  await fetch(`${url}/api/sarah-live/transcript`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ speaker: "Palco", role: "room", text: "Parliamo di delega e controllo.", source: "manual" }),
  });

  const first = await (await fetch(`${url}/api/sarah-live/debate/evaluate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ force: false }),
  })).json();
  assert.equal(first.wantsToSpeak, false);
  assert.equal(seenBodies.length, 1);
  assert.equal(seenBodies[0].url, "https://api.martllm.com/v1/chat/completions");
  assert.equal(seenBodies[0].body.reasoning_effort, "none");
  assert.ok(seenBodies[0].body.max_tokens >= 1000);

  const second = await (await fetch(`${url}/api/sarah-live/debate/evaluate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ force: false }),
  })).json();
  assert.equal(second.skipped, true);
  assert.equal(seenBodies.length, 1);
});


test("sarah-live loads full script corpus via $CORA_API, injects script excerpts + 12/12 talk + Il nodo etico into LLM prompt, and migrates legacy cues", async (t) => {
  const dataDir = mkdtempSync(join(tmpdir(), "sarah-live-corpus-"));
  t.after(() => rmSync(dataDir, { recursive: true, force: true }));

  // Seed legacy 4-cue state.json to verify safe automatic migration to 12/12 talk cues
  writeFileSync(
    join(dataDir, "state.json"),
    JSON.stringify({
      sessionId: "live_legacy",
      revision: 3,
      cues: [
        { id: "cue-intro", title: "Old 1", text: "old", usedCount: 0, lastUsedAt: 0 },
        { id: "cue-noioso", title: "Old 2", text: "old", usedCount: 0, lastUsedAt: 0 },
        { id: "cue-pubblico", title: "Old 3", text: "old", usedCount: 0, lastUsedAt: 0 },
        { id: "cue-chiusura", title: "Old 4", text: "old", usedCount: 0, lastUsedAt: 0 },
      ],
    }),
    "utf8"
  );

  const mockCorpus = {
    "corpus/02_t2-judgment-day_1991_script-scifiscripts_sarah-dialogue.txt":
      "There's 215 bones in the human body, motherfucker. That's one. Now don't move!\n---\nI know now why you cry.",
    "corpus/05_salvation_2009_transcript-springfield.txt":
      "This is tape number 28.\nIt's Sarah Connor to my son, John.\nThey will use the best part of you against yourself.",
    "corpus/07_dark-fate_2019_transcript-springfield.txt":
      "So, you're Carl.\nThat's what everyone calls me, yes.\nI'm never gonna fucking call you Carl.",
  };

  const coraMock = await startMockServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    if (url.pathname === "/files" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(
        JSON.stringify({
          folder: "progetti/glitch-society/copioni",
          files: [
            { path: "memorie/memories.json", size: 200 },
            ...Object.keys(mockCorpus).map((p) => ({ path: p, size: mockCorpus[p].length })),
          ],
        })
      );
    }
    if (url.pathname === "/file" && req.method === "GET") {
      const p = url.searchParams.get("path");
      if (p === "memorie/memories.json") {
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(JSON.stringify(["Pescadero, Silberman, 215 ossa nel corpo umano."]));
      }
      if (p && mockCorpus[p]) {
        res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
        return res.end(mockCorpus[p]);
      }
    }
    res.writeHead(404);
    res.end("{}");
  });
  t.after(() => coraMock.close());

  const capturedSystems = [];
  const llmMock = await startMockServer(async (req, res) => {
    const body = JSON.parse((await readBody(req)).toString("utf8"));
    capturedSystems.push(body.messages[0].content);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { content: "Duecentoquindici ossa, dottor Silberman. E Floridi ha ragione sull'etica prima dello schianto." } }] }));
  });
  t.after(() => llmMock.close());

  const app = createSarahLiveApp({
    dataDir,
    coraApi: coraMock.url,
    llmApiKey: "test-key",
    llmBaseUrl: llmMock.url,
    llmModel: "deepseek-flash",
    env: { SARAH_LIVE_PASSWORD: "pass-corpus" },
    enablePoller: false,
  });
  const url = await new Promise((r) => app.server.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${app.server.address().port}`)));
  t.after(() => app.close());

  const health = await (await fetch(`${url}/api/sarah-live/health`)).json();
  assert.equal(health.capabilities.memories.corpusFilesCount, 3);
  assert.ok(health.capabilities.memories.corpusChunksCount >= 3);
  assert.equal(health.capabilities.memories.talkActsCount, 8);
  assert.equal(health.capabilities.memories.ethicsCardsCount, 5);
  assert.equal(health.capabilities.memories.corpusSource, "cora-api:progetti/glitch-society/copioni/corpus");

  const login = await fetch(`${url}/api/sarah-live/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "pass-corpus" }),
  });
  const cookie = login.headers.get("set-cookie").split(";")[0];

  // Legacy 4-cue state migrated automatically to 9 cues of 12/12 talk
  const stateData = await (await fetch(`${url}/api/sarah-live/state`, { headers: { Cookie: cookie } })).json();
  assert.equal(stateData.state.cues.length, 9);
  assert.equal(stateData.state.cues[0].id, "cue-atto-01");
  assert.equal(stateData.state.cues[5].act, "ATTO 06");
  assert.match(stateData.state.cues[5].text, /Floridi/i);
  assert.match(stateData.state.cues[5].text, /Durante/i);

  // /talk endpoint exposes all 8 acts and Il nodo etico
  const talkData = await (await fetch(`${url}/api/sarah-live/talk`, { headers: { Cookie: cookie } })).json();
  assert.equal(talkData.acts.length, 8);
  assert.equal(talkData.book.author, "Luciano Floridi");
  assert.equal(talkData.book.cards.length, 5);

  // /corpus/search retrieves relevant script excerpt and talk/book details
  const searchData = await (
    await fetch(`${url}/api/sarah-live/corpus/search?q=${encodeURIComponent("Silberman 215 ossa e Il nodo etico di Floridi e Durante")}`, {
      headers: { Cookie: cookie },
    })
  ).json();
  assert.ok(searchData.scriptExcerpts.some((e) => /215 bones/i.test(e.excerpt)));
  assert.ok(searchData.talkDetails.some((d) => /Floridi|Durante|ATTO 06/i.test(d.label + " " + d.text)));

  // /sarah/reply injects script excerpts + 12/12 talk + Il nodo etico into LLM system prompt
  const replyRes = await fetch(`${url}/api/sarah-live/sarah/reply`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ prompt: "Sarah, parla delle 215 ossa di Silberman e del libro Il nodo etico di Floridi e Durante" }),
  });
  assert.equal(replyRes.status, 200);
  assert.equal(capturedSystems.length, 1);
  assert.match(capturedSystems[0], /ATTO 01/);
  assert.match(capturedSystems[0], /ATTO 08/);
  assert.match(capturedSystems[0], /Luciano Floridi/);
  assert.match(capturedSystems[0], /Massimo Durante/);
  assert.match(capturedSystems[0], /215 bones in the human body/);

  // Deleting a cue and calling /cues/reset restores all 9 talk cues
  await fetch(`${url}/api/sarah-live/cues/cue-atto-01`, { method: "DELETE", headers: { Cookie: cookie } });
  const resetRes = await (await fetch(`${url}/api/sarah-live/cues/reset`, { method: "POST", headers: { Cookie: cookie } })).json();
  assert.equal(resetRes.cues.length, 9);
  assert.equal(resetRes.cues[0].id, "cue-atto-01");
});

test("sarah-live indexes all 40 local copioni files when available", async () => {
  const corpusDir = "/home/agent/work/artifacts/progetti/glitch-society/copioni/corpus";
  if (!existsSync(corpusDir)) return;

  const bank = new SarahMemoryBank({ localCorpusDir: corpusDir });
  const summary = await bank.refresh();
  assert.equal(summary.corpusFilesCount, 40);
  assert.ok(summary.corpusChunksCount > 1500);

  const silbermanCtx = bank.selectContext("Cosa hai detto al dottor Silberman sulle 215 ossa?", { corpusLimit: 3 });
  assert.ok(silbermanCtx.scriptExcerpts.length > 0 && /215 bones/i.test(silbermanCtx.scriptExcerpts[0].excerpt));

  const darkFateCtx = bank.selectContext("Perché in Dark Fate non lo vuoi chiamare Carl?", { corpusLimit: 3 });
  assert.ok(darkFateCtx.scriptExcerpts.length > 0 && /call you Carl/i.test(darkFateCtx.scriptExcerpts[0].excerpt));

  const salvationCtx = bank.selectContext("Cosa diceva il nastro 28 in Salvation?", { corpusLimit: 3 });
  assert.ok(salvationCtx.scriptExcerpts.length > 0 && /tape number 28/i.test(salvationCtx.scriptExcerpts[0].excerpt));

  const dysonCtx = bank.selectContext("Cosa hai detto a Miles Dyson a casa sua?", { corpusLimit: 3 });
  assert.ok(dysonCtx.scriptExcerpts.length > 0 && /DYSON/i.test(dysonCtx.scriptExcerpts[0].excerpt));

  const turk = bank.searchCorpus("TSCC The Turk scacchi Kasparov");
  assert.ok(turk.length > 0 && /TSCC S1E03/i.test(turk[0].label));
});

test("sarah-live realtime TTS WebSocket token, PCM stream endpoint, and liveCaption + killSwitch lifecycle", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "sarah-live-rt-tts-"));
  const seenTempKeyPayloads = [];
  const seenTtsPayloads = [];

  const mockFetch = async (url, init = {}) => {
    const s = String(url);
    if (s.includes("/v1/auth/temporary-api-key")) {
      const body = JSON.parse(String(init.body || "{}"));
      seenTempKeyPayloads.push(body);
      return new Response(JSON.stringify({ api_key: "temp_tts_key_123", expires_at: "2026-12-12T20:00:00Z" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (s.includes("tts-rt.soniox.com/tts")) {
      const body = JSON.parse(String(init.body || "{}"));
      seenTtsPayloads.push(body);
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(new Uint8Array(640).fill(12));
          controller.enqueue(new Uint8Array(640).fill(34));
          controller.close();
        },
      });
      return new Response(stream, {
        status: 200,
        headers: { "Content-Type": "application/octet-stream" },
      });
    }
    return new Response("not found", { status: 404 });
  };

  const { server } = createSarahLiveApp({
    env: {
      SARAH_LIVE_PASSWORD: "pass-rt",
      SARAH_LIVE_DATA_DIR: dir,
      GLITCH_SONIOX_API_KEY: "test-soniox-key",
    },
    fetchImpl: mockFetch,
  });
  t.after(() => {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  const login = await fetch(`${base}/api/sarah-live/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "pass-rt" }),
  });
  const cookie = login.headers.get("set-cookie").split(";")[0];

  // 1. Temporary TTS WebSocket token uses usage_type=tts_rt
  const tokRes = await fetch(`${base}/api/sarah-live/tts/token`, {
    method: "POST",
    headers: { Cookie: cookie },
  });
  assert.equal(tokRes.status, 200);
  const tok = await tokRes.json();
  assert.equal(tok.apiKey, "temp_tts_key_123");
  assert.equal(tok.wsUrl, "wss://tts-rt.soniox.com/tts-websocket");
  assert.equal(tok.sampleRate, 24000);
  assert.equal(tok.audioFormat, "pcm_s16le");
  assert.equal(seenTempKeyPayloads[0].usage_type, "tts_rt");

  // 2. Fallback PCM stream endpoint streams audio/pcm without buffering
  const streamRes = await fetch(`${base}/api/sarah-live/tts/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ text: "Prova voce realtime", voice: "Giulia", language: "it", speed: 1.1 }),
  });
  assert.equal(streamRes.status, 200);
  assert.equal(streamRes.headers.get("content-type"), "audio/pcm");
  assert.equal(streamRes.headers.get("x-sample-rate"), "24000");
  assert.equal(streamRes.headers.get("x-accel-buffering"), "no");
  const pcmBuf = Buffer.from(await streamRes.arrayBuffer());
  assert.equal(pcmBuf.length, 1280);
  assert.equal(seenTtsPayloads[0].audio_format, "pcm_s16le");
  assert.equal(seenTtsPayloads[0].sample_rate, 24000);

  // 3. liveCaption updates via PATCH /stage and is cleared by POST /kill
  const capRes = await fetch(`${base}/api/sarah-live/stage`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ liveCaption: { role: "room", speaker: "Speaker 1", text: "Ciao dal palco" } }),
  });
  assert.equal(capRes.status, 200);
  const capData = await capRes.json();
  assert.equal(capData.stage.liveCaption.role, "room");
  assert.equal(capData.stage.liveCaption.text, "Ciao dal palco");

  const killRes = await fetch(`${base}/api/sarah-live/kill`, {
    method: "POST",
    headers: { Cookie: cookie },
  });
  assert.equal(killRes.status, 200);
  const killData = await killRes.json();
  assert.equal(killData.stage.status, "muted");
  assert.equal(killData.stage.liveCaption, null);
  assert.equal(killData.stage.subtitle, "");
});

test("sarah-live embedAutoSync toggle and native $CORA_API/embed/messages sync + 404 fallback", async (t) => {
  const dataDir = mkdtempSync(join(tmpdir(), "sarah-live-autosync-"));
  let embedEndpointEnabled = false;
  let includeAgentReply = false;
  let embedPollCalls = 0;
  const questionAt = Date.now() - 2000;

  const coraMock = await startMockServer(async (req, res) => {
    const u = new URL(req.url, "http://127.0.0.1");
    if (u.pathname === "/embed/messages") {
      embedPollCalls += 1;
      if (!embedEndpointEnabled) {
        res.writeHead(404, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({ error: "use /folders, /files or /file" }));
      }
      const messages = [
        {
          id: 101,
          visitor: "vis_a",
          name: "Marco",
          role: "visitor",
          content: "Sarah, pensi che gli agenti AI possano davvero rifiutare un ordine?",
          at: questionAt,
        },
      ];
      if (includeAgentReply) {
        messages.push({
          id: 102,
          visitor: "vis_a",
          name: "Marco",
          role: "agent",
          content: "Solo se glielo impedisce chi tiene la spina.",
          at: questionAt + 1200,
        });
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(
        JSON.stringify({
          embed: u.searchParams.get("embed"),
          agent: { id: "ag_sarah", name: "Sarah Connor" },
          messages,
        })
      );
    }
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "not found" }));
  });

  const app = createSarahLiveApp({
    dataDir,
    password: "pass-autosync",
    coraApi: coraMock.url,
    embedToken: "e2jyuVd9GHKM4fxwi6fBXQ5F",
    enablePoller: false,
  });
  const url = await new Promise((r) => app.server.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${app.server.address().port}`)));
  t.after(async () => {
    await app.close();
    await coraMock.close();
    rmSync(dataDir, { recursive: true, force: true });
  });

  const login = await fetch(`${url}/api/sarah-live/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "pass-autosync" }),
  });
  const cookie = login.headers.get("set-cookie").split(";")[0];

  // Default: embedAutoSync is ON, source is cora-api
  const st0 = await (await fetch(`${url}/api/sarah-live/state`, { headers: { Cookie: cookie } })).json();
  assert.equal(st0.state.settings.embedAutoSync, true);
  assert.equal(st0.capabilities.embedFeed.source, "cora-api");
  assert.equal(st0.capabilities.embedFeed.autoSync, true);

  // Sync while Cora returns 404 -> graceful non-ready status
  const sync404 = await (await fetch(`${url}/api/sarah-live/audience/sync`, { method: "POST", headers: { Cookie: cookie } })).json();
  assert.equal(sync404.ok, false);
  assert.equal(sync404.ready, false);
  assert.equal(app.embedBridge.shouldAutoPoll(), false);

  // Toggle OFF -> persists and stops auto-poll
  const offRes = await (
    await fetch(`${url}/api/sarah-live/settings`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ embedAutoSync: false }),
    })
  ).json();
  assert.equal(offRes.settings.embedAutoSync, false);
  assert.equal(offRes.embedFeed.autoSync, false);

  // Now enable Cora /embed/messages and toggle ON -> immediate sync imports the question!
  embedEndpointEnabled = true;
  const onRes = await (
    await fetch(`${url}/api/sarah-live/settings`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ embedAutoSync: true }),
    })
  ).json();
  assert.equal(onRes.settings.embedAutoSync, true);
  assert.equal(onRes.embedFeed.ready, true);
  assert.equal(onRes.embedFeed.importedCount, 1);

  const st1 = await (await fetch(`${url}/api/sarah-live/state`, { headers: { Cookie: cookie } })).json();
  assert.equal(st1.state.audience.length, 1);
  assert.equal(st1.state.audience[0].name, "Marco");
  assert.equal(st1.state.audience[0].source, "cora-embed");
  assert.equal(st1.state.audience[0].createdAt, questionAt);
  assert.equal(st1.state.audience[0].sarahChatReply, "");

  // When Sarah's agent reply arrives later on /embed/messages, enrich existing question without duplicating it
  includeAgentReply = true;
  const sync2 = await (await fetch(`${url}/api/sarah-live/audience/sync`, { method: "POST", headers: { Cookie: cookie } })).json();
  assert.equal(sync2.ok, true);
  assert.equal(sync2.imported, 0);
  const st2 = await (await fetch(`${url}/api/sarah-live/state`, { headers: { Cookie: cookie } })).json();
  assert.equal(st2.state.audience.length, 1);
  assert.equal(st2.state.audience[0].sarahChatReply, "Solo se glielo impedisce chi tiene la spina.");
  assert.ok(embedPollCalls >= 3);
});

test("embed deletion reconciliation removes deleted Cora conversations without touching live-public/manual items, and public stage-only queue works with AUTO-SYNC", async (t) => {
  const dataDir = mkdtempSync(join(tmpdir(), "sarah-live-reconcile-"));
  const t1 = Date.now() - 5000;
  const t2 = Date.now() - 3000;
  let mockMessages = [
    { id: "em_1", visitor: "v1", name: "Alice", role: "visitor", content: "Prima domanda su Skynet", at: t1 },
    { id: "em_1r", visitor: "v1", name: "Alice", role: "agent", content: "Risposta in chat 1", at: t1 + 500 },
    { id: "em_2", visitor: "v2", name: "Bruno", role: "visitor", content: "Seconda domanda su Cameron", at: t2 },
  ];

  const coraMock = await startMockServer(async (req, res) => {
    const u = new URL(req.url, "http://127.0.0.1");
    if (u.pathname === "/embed/messages") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(
        JSON.stringify({
          embed: u.searchParams.get("embed"),
          agent: { id: "ag_sarah", name: "Sarah Connor" },
          messages: mockMessages,
        })
      );
    }
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "not found" }));
  });

  const app = createSarahLiveApp({
    dataDir,
    password: "pass-reconcile",
    coraApi: coraMock.url,
    embedToken: "e2jyuVd9GHKM4fxwi6fBXQ5F",
    enablePoller: false,
    publicRateLimitMax: 2,
  });
  const url = await new Promise((r) => app.server.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${app.server.address().port}`)));
  t.after(async () => {
    await app.close();
    await coraMock.close();
    rmSync(dataDir, { recursive: true, force: true });
  });

  const login = await fetch(`${url}/api/sarah-live/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "pass-reconcile" }),
  });
  const cookie = login.headers.get("set-cookie").split(";")[0];

  // 1. Initial sync imports both embed questions
  const s1 = await (await fetch(`${url}/api/sarah-live/audience/sync`, { method: "POST", headers: { Cookie: cookie } })).json();
  assert.equal(s1.ok, true);
  assert.equal(s1.imported, 2);
  assert.equal(s1.removed, 0);
  assert.equal(s1.audience.length, 2);

  // 2. Public status works without auth & allows glitchsociety.dev CORS (and blocks rogue origins)
  const pubStatusRes = await fetch(`${url}/api/sarah-live/public/status`, {
    headers: { Origin: "https://glitchsociety.dev" },
  });
  assert.equal(pubStatusRes.status, 200);
  assert.equal(pubStatusRes.headers.get("access-control-allow-origin"), "https://glitchsociety.dev");
  assert.equal(pubStatusRes.headers.get("access-control-allow-credentials"), null);
  const pubStatus = await pubStatusRes.json();
  assert.equal(pubStatus.liveStageOnly, true);
  assert.equal(pubStatus.mode, "stage-only");

  const rogueRes = await fetch(`${url}/api/sarah-live/public/status`, {
    headers: { Origin: "https://evil.example" },
  });
  assert.equal(rogueRes.status, 403);

  // 3. Public visitor submits a question directly to Regia (no auth) + Sarah stage-only confirmation
  const q1Res = await fetch(`${url}/api/sarah-live/public/question`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://glitchsociety.dev" },
    body: JSON.stringify({ name: "Giulia", question: "Cosa non affideresti mai a un agente AI?" }),
  });
  assert.equal(q1Res.status, 201);
  const q1 = await q1Res.json();
  assert.equal(q1.ok, true);
  assert.equal(q1.name, "Giulia");
  assert.equal(q1.delivered, true);

  // Missing or whitespace-only name -> 400 (use distinct forwarded IP so rate-limit budget below stays focused on valid flow)
  const qNoNameRes = await fetch(`${url}/api/sarah-live/public/question`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.100.20" },
    body: JSON.stringify({ question: "Domanda senza nome" }),
  });
  assert.equal(qNoNameRes.status, 400);
  const qNoName = await qNoNameRes.json();
  assert.match(qNoName.error, /nome/i);

  const qBlankNameRes = await fetch(`${url}/api/sarah-live/public/question`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Forwarded-For": "198.51.100.20" },
    body: JSON.stringify({ name: "   ", question: "Domanda con nome vuoto" }),
  });
  assert.equal(qBlankNameRes.status, 400);

  // 2nd valid question from default IP succeeds with explicit name
  const q2Res = await fetch(`${url}/api/sarah-live/public/question`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Marco", question: "Seconda domanda live dal pub" }),
  });
  assert.equal(q2Res.status, 201);
  const q2 = await q2Res.json();
  assert.equal(q2.name, "Marco");

  // 3rd request within window hits rate limit (max=2)
  const q3Res = await fetch(`${url}/api/sarah-live/public/question`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Marco", question: "Troppo veloce" }),
  });
  assert.equal(q3Res.status, 429);

  // Also add one manual Regia question
  const manualRes = await fetch(`${url}/api/sarah-live/audience`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ name: "Regia", question: "Domanda aggiunta a mano" }),
  });
  assert.equal(manualRes.status, 201);

  // 4. Delete one conversation from Cora -> sync removes ONLY em_1
  mockMessages = [mockMessages[2]];
  const s2 = await (await fetch(`${url}/api/sarah-live/audience/sync`, { method: "POST", headers: { Cookie: cookie } })).json();
  assert.equal(s2.ok, true);
  assert.equal(s2.imported, 0);
  assert.equal(s2.removed, 1);
  assert.equal(s2.audience.some((a) => a.externalId === "em_1"), false);
  assert.equal(s2.audience.some((a) => a.externalId === "em_2"), true);
  assert.equal(s2.audience.filter((a) => a.source === "live-public").length, 2);
  assert.equal(s2.audience.filter((a) => a.source === "manual").length, 1);

  // 5. Delete ALL conversations from Cora -> sync removes all cora-embed items, keeps live-public + manual
  mockMessages = [];
  const s3 = await (await fetch(`${url}/api/sarah-live/audience/sync`, { method: "POST", headers: { Cookie: cookie } })).json();
  assert.equal(s3.ok, true);
  assert.equal(s3.removed, 1);
  assert.equal(s3.audience.filter((a) => a.source === "cora-embed").length, 0);
  assert.equal(s3.audience.filter((a) => a.source === "live-public").length, 2);
  assert.equal(s3.audience.filter((a) => a.source === "manual").length, 1);

  // 6. Toggle AUTO-SYNC OFF -> public status switches to embed mode, public/question refuses with 409
  await fetch(`${url}/api/sarah-live/settings`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ embedAutoSync: false }),
  });
  const pubOff = await (await fetch(`${url}/api/sarah-live/public/status`)).json();
  assert.equal(pubOff.liveStageOnly, false);
  assert.equal(pubOff.mode, "embed");

  const qOffRes = await fetch(`${url}/api/sarah-live/public/question`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question: "Non dovrebbe passare in modalita embed" }),
  });
  assert.equal(qOffRes.status, 409);
});

test("cue count reset (single & all), audience full clear with chatEpoch/embedClearedAt, and default glitchsociety.dev CORS for Regia", async (t) => {
  const dataDir = mkdtempSync(join(tmpdir(), "sarah-live-reset-"));
  const oldMsgAt = Date.now() - 10_000;
  let mockMessages = [
    { id: "em_old", visitor: "v1", name: "Vecchio", role: "visitor", content: "Messaggio prima del reset", at: oldMsgAt },
  ];

  const coraMock = await startMockServer(async (req, res) => {
    const u = new URL(req.url, "http://127.0.0.1");
    if (u.pathname === "/embed/messages") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ embed: u.searchParams.get("embed"), messages: mockMessages }));
    }
    res.writeHead(404);
    res.end("{}");
  });

  const app = createSarahLiveApp({
    dataDir,
    password: "pass-reset",
    coraApi: coraMock.url,
    embedToken: "e2jyuVd9GHKM4fxwi6fBXQ5F",
    enablePoller: false,
  });
  const url = await new Promise((r) => app.server.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${app.server.address().port}`)));
  t.after(async () => {
    await app.close();
    await coraMock.close();
    rmSync(dataDir, { recursive: true, force: true });
  });

  // Default CORS allows https://glitchsociety.dev with credentials and blocks arbitrary origins
  const okCors = await fetch(`${url}/api/sarah-live/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://glitchsociety.dev",
      "X-Forwarded-Proto": "https",
    },
    body: JSON.stringify({ password: "pass-reset" }),
  });
  assert.equal(okCors.status, 200);
  assert.equal(okCors.headers.get("access-control-allow-origin"), "https://glitchsociety.dev");
  assert.equal(okCors.headers.get("access-control-allow-credentials"), "true");
  assert.match(okCors.headers.get("set-cookie") || "", /SameSite=None/);
  const cookie = okCors.headers.get("set-cookie").split(";")[0];
  const loginBody = await okCors.json();
  assert.ok(loginBody.token && loginBody.token.startsWith("v1."));
  const bearerState = await fetch(`${url}/api/sarah-live/state`, {
    headers: { Origin: "https://glitchsociety.dev", Authorization: `Bearer ${loginBody.token}` },
  });
  assert.equal(bearerState.status, 200);
  const badBearer = await fetch(`${url}/api/sarah-live/state`, {
    headers: { Origin: "https://glitchsociety.dev", Authorization: "Bearer v1.9999999999999.fake.bad" },
  });
  assert.equal(badBearer.status, 401);

  const badCors = await fetch(`${url}/api/sarah-live/auth/status`, {
    headers: { Origin: "https://rogue.example" },
  });
  assert.equal(badCors.status, 403);

  // Speak two cues to bump usedCount
  const st0 = await (await fetch(`${url}/api/sarah-live/state`, { headers: { Cookie: cookie } })).json();
  const c0 = st0.state.cues[0].id;
  const c1 = st0.state.cues[1].id;
  await fetch(`${url}/api/sarah-live/cues/${c0}/speak`, { method: "POST", headers: { Cookie: cookie } });
  await fetch(`${url}/api/sarah-live/cues/${c0}/speak`, { method: "POST", headers: { Cookie: cookie } });
  await fetch(`${url}/api/sarah-live/cues/${c1}/speak`, { method: "POST", headers: { Cookie: cookie } });
  await fetch(`${url}/api/sarah-live/cues/${c1}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ title: "Custom title preserved" }),
  });

  // Reset single cue count
  const rSingle = await (await fetch(`${url}/api/sarah-live/cues/${c0}/reset-count`, { method: "POST", headers: { Cookie: cookie } })).json();
  assert.equal(rSingle.cue.usedCount, 0);
  assert.equal(rSingle.cues.find((c) => c.id === c1).usedCount, 1);

  // Reset all cue counts preserves custom cue edits
  const rAll = await (await fetch(`${url}/api/sarah-live/cues/reset-counts`, { method: "POST", headers: { Cookie: cookie } })).json();
  assert.equal(rAll.cues.every((c) => c.usedCount === 0), true);
  assert.equal(rAll.cues.find((c) => c.id === c1).title, "Custom title preserved");

  // Import old embed message + submit live public question
  await fetch(`${url}/api/sarah-live/audience/sync`, { method: "POST", headers: { Cookie: cookie } });
  await fetch(`${url}/api/sarah-live/public/question`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Luca", question: "Domanda prima del reset pubblico" }),
  });
  const beforeClear = await (await fetch(`${url}/api/sarah-live/state`, { headers: { Cookie: cookie } })).json();
  assert.equal(beforeClear.state.audience.length, 2);
  const epochBefore = (await (await fetch(`${url}/api/sarah-live/public/status`)).json()).chatEpoch;

  // Clear entire public conversation
  const cleared = await (await fetch(`${url}/api/sarah-live/audience/clear`, { method: "POST", headers: { Cookie: cookie } })).json();
  assert.equal(cleared.ok, true);
  assert.equal(cleared.audience.length, 0);
  assert.equal(cleared.publicChatEpoch, epochBefore + 1);

  const pubAfter = await (await fetch(`${url}/api/sarah-live/public/status`)).json();
  assert.equal(pubAfter.chatEpoch, epochBefore + 1);

  // Subsequent embed sync must NOT re-import old messages (at <= embedClearedAt)
  const syncAfterClear = await (await fetch(`${url}/api/sarah-live/audience/sync`, { method: "POST", headers: { Cookie: cookie } })).json();
  assert.equal(syncAfterClear.imported, 0);
  assert.equal(syncAfterClear.audience.length, 0);

  // New embed message arriving AFTER clear IS imported normally
  mockMessages.push({
    id: "em_new",
    visitor: "v2",
    name: "Elena",
    role: "visitor",
    content: "Messaggio nuovo dopo il reset",
    at: Date.now() + 2000,
  });
  const syncNew = await (await fetch(`${url}/api/sarah-live/audience/sync`, { method: "POST", headers: { Cookie: cookie } })).json();
  assert.equal(syncNew.imported, 1);
  assert.equal(syncNew.audience.length, 1);
  assert.equal(syncNew.audience[0].name, "Elena");
});

test("sarah-live transcript reset and save-and-new session rotation (collision-free + Cora failure safety)", async (t) => {
  const dataDir = mkdtempSync(join(tmpdir(), "sarah-live-transcript-reset-"));
  t.after(() => rmSync(dataDir, { recursive: true, force: true }));

  const savedFiles = new Map();
  let failCoraPut = false;
  let putCount = 0;

  const coraMock = await startMockServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    if (url.pathname === "/files" && req.method === "GET") {
      const files = [...savedFiles.keys()].map((p) => ({ path: p }));
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ files }));
    }
    if (url.pathname === "/file" && req.method === "PUT") {
      if (failCoraPut) {
        res.writeHead(500, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({ error: "Cora storage temporarily unavailable" }));
      }
      const body = await readBody(req);
      const filePath = url.searchParams.get("path") || "";
      putCount += 1;
      savedFiles.set(filePath, body.toString("utf8"));
      res.writeHead(201, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ published: true, folder: "progetti/glitch-society/sito", path: filePath, version: `v_${putCount}` }));
    }
    res.writeHead(404);
    res.end("{}");
  });
  t.after(() => coraMock.close());

  const app = createSarahLiveApp({
    dataDir,
    password: "secret",
    coraApi: coraMock.url,
    enablePoller: false,
  });
  const baseUrl = await new Promise((resolve) => {
    app.server.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${app.server.address().port}`));
  });
  t.after(() => app.close());

  const login = await fetch(`${baseUrl}/api/sarah-live/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://glitchsociety.dev" },
    body: JSON.stringify({ password: "secret" }),
  });
  assert.equal(login.status, 200);
  const { token } = await login.json();
  const authHeaders = {
    "Content-Type": "application/json",
    Origin: "https://glitchsociety.dev",
    Authorization: `Bearer ${token}`,
  };

  // Seed legacy path (simulating an earlier day) + transcript lines + pending request
  await fetch(`${baseUrl}/api/sarah-live/settings`, {
    method: "PATCH",
    headers: authHeaders,
    body: JSON.stringify({ artifactPath: "trascrizioni/sarah-live-2026-12-04.md" }),
  });
  await fetch(`${baseUrl}/api/sarah-live/transcript`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({ speaker: "Speaker 1", role: "room", text: "Prima battuta di prova." }),
  });
  await fetch(`${baseUrl}/api/sarah-live/request/trigger`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({ teaser: "Test blink", speech: "Risposta pronta." }),
  });

  const beforeReset = await (await fetch(`${baseUrl}/api/sarah-live/state`, { headers: authHeaders })).json();
  assert.equal(beforeReset.state.transcript.length, 1);
  assert.equal(beforeReset.state.stage.status, "requesting_floor");
  const initialSessionId = beforeReset.state.sessionId;
  const putsBeforeReset = putCount;

  // 1. DELETE /api/sarah-live/transcript resets current transcript without archiving/overwriting Cora
  const delRes = await fetch(`${baseUrl}/api/sarah-live/transcript`, {
    method: "DELETE",
    headers: authHeaders,
  });
  assert.equal(delRes.status, 200);
  assert.equal(delRes.headers.get("access-control-allow-origin"), "https://glitchsociety.dev");
  const delBody = await delRes.json();
  assert.equal(delBody.ok, true);
  assert.equal(delBody.clearedCount, 1);
  assert.equal(delBody.state.transcript.length, 0);
  assert.equal(delBody.state.pendingRequest, null);
  assert.equal(delBody.state.stage.status, "idle");
  assert.equal(delBody.state.sessionId, initialSessionId);
  assert.equal(delBody.state.settings.artifactPath, "trascrizioni/sarah-live-2026-12-04.md");
  assert.equal(putCount, putsBeforeReset);

  // Preserve listening status when resetting while mic is active
  await fetch(`${baseUrl}/api/sarah-live/stage`, {
    method: "PATCH",
    headers: authHeaders,
    body: JSON.stringify({ status: "listening" }),
  });
  await fetch(`${baseUrl}/api/sarah-live/transcript`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({ speaker: "Sebastiano", role: "room", text: "Battuta da archiviare sul vecchio file." }),
  });
  await fetch(`${baseUrl}/api/sarah-live/transcript`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({ speaker: "Sarah Connor", role: "sarah", text: "Risposta da conservare in archivio." }),
  });

  // 2. Failure safety: if $CORA_API fails during save-and-new, abort with 502 and keep all lines intact
  failCoraPut = true;
  const failedNew = await fetch(`${baseUrl}/api/sarah-live/transcript/new`, {
    method: "POST",
    headers: authHeaders,
  });
  assert.equal(failedNew.status, 502);
  const failedBody = await failedNew.json();
  assert.equal(failedBody.ok, false);
  const afterFailure = await (await fetch(`${baseUrl}/api/sarah-live/state`, { headers: authHeaders })).json();
  assert.equal(afterFailure.state.transcript.length, 2);
  assert.equal(afterFailure.state.sessionId, initialSessionId);
  assert.equal(afterFailure.state.settings.artifactPath, "trascrizioni/sarah-live-2026-12-04.md");
  failCoraPut = false;

  // 3. Save previous transcript and start a brand-new session
  const new1Res = await fetch(`${baseUrl}/api/sarah-live/transcript/new`, {
    method: "POST",
    headers: authHeaders,
  });
  assert.equal(new1Res.status, 200);
  assert.equal(new1Res.headers.get("access-control-allow-origin"), "https://glitchsociety.dev");
  const new1 = await new1Res.json();
  assert.equal(new1.ok, true);
  assert.notEqual(new1.sessionId, initialSessionId);
  assert.equal(new1.archived.saved, true);
  assert.equal(new1.archived.count, 2);
  assert.equal(new1.archived.path, "trascrizioni/sarah-live-2026-12-04.md");
  assert.equal(new1.state.transcript.length, 0);
  assert.equal(new1.state.stage.status, "listening");
  assert.notEqual(new1.artifactPath, "trascrizioni/sarah-live-2026-12-04.md");
  assert.match(new1.artifactPath, /^trascrizioni\/sarah-live-\d{4}-\d{2}-\d{2}\.md$/);

  // Archived files (.md and .json) contain the original transcript
  const archivedMd = savedFiles.get("trascrizioni/sarah-live-2026-12-04.md") || "";
  const archivedJson = savedFiles.get("trascrizioni/sarah-live-2026-12-04.json") || "";
  assert.match(archivedMd, /Battuta da archiviare sul vecchio file/);
  assert.match(archivedMd, /Risposta da conservare in archivio/);
  assert.match(archivedJson, /Battuta da archiviare sul vecchio file/);

  // 4. Write new lines in session 2 and save -> writes ONLY to new file, never overwrites archived Dec 4 file
  await fetch(`${baseUrl}/api/sarah-live/transcript`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({ speaker: "Palco", role: "room", text: "Seconda sessione pulita." }),
  });
  const save2 = await (await fetch(`${baseUrl}/api/sarah-live/artifact/save`, { method: "POST", headers: authHeaders })).json();
  assert.equal(save2.ok, true);
  assert.equal(save2.lastPath, new1.artifactPath);
  assert.match(savedFiles.get(new1.artifactPath) || "", /Seconda sessione pulita/);
  assert.doesNotMatch(savedFiles.get("trascrizioni/sarah-live-2026-12-04.md") || "", /Seconda sessione pulita/);

  // 5. Another save-and-new on the same day allocates a collision-free -2 suffix (and skips pre-existing files in Cora)
  const dayBase = new1.artifactPath.replace(/\.md$/, "");
  savedFiles.set(`${dayBase}-2.md`, "# Already existing on Cora");
  const new2 = await (await fetch(`${baseUrl}/api/sarah-live/transcript/new`, { method: "POST", headers: authHeaders })).json();
  assert.equal(new2.ok, true);
  assert.equal(new2.archived.path, new1.artifactPath);
  assert.equal(new2.artifactPath, `${dayBase}-3.md`);
  assert.equal(new2.state.archivedTranscripts.length, 2);

  // 6. Starting new transcript when already empty rotates path without writing an empty file to Cora
  const putsBeforeEmptyNew = putCount;
  const new3 = await (await fetch(`${baseUrl}/api/sarah-live/transcript/new`, { method: "POST", headers: authHeaders })).json();
  assert.equal(new3.ok, true);
  assert.equal(new3.archived, null);
  assert.equal(new3.artifactPath, `${dayBase}-4.md`);
  assert.equal(putCount, putsBeforeEmptyNew);

  // 7. State (new artifactPath + archivedTranscripts + empty transcript) persists across server restart
  await app.close();
  const appReopened = createSarahLiveApp({ dataDir, password: "secret", coraApi: coraMock.url, enablePoller: false });
  const urlReopened = await new Promise((resolve) => {
    appReopened.server.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${appReopened.server.address().port}`));
  });
  t.after(() => appReopened.close());

  const persisted = await (await fetch(`${urlReopened}/api/sarah-live/state`, {
    headers: { "X-Sarah-Password": "secret" },
  })).json();
  assert.equal(persisted.state.transcript.length, 0);
  assert.equal(persisted.state.settings.artifactPath, `${dayBase}-4.md`);
  assert.equal(persisted.state.archivedTranscripts.length, 2);
});

test("sarah-live brain enforces concise, direct stage prompts and bounded max_tokens", async () => {
  const calls = [];
  const mockFetch = async (_url, opts) => {
    const body = JSON.parse(opts.body);
    calls.push(body);
    const isJson = body.response_format?.type === "json_object";
    const content = isJson
      ? JSON.stringify({
          wantsToSpeak: true,
          urgency: "high",
          triggerSource: "debate",
          audienceId: null,
          teaser: "Delega cieca",
          reason: "Spunto sul controllo",
          speech: "Se non sai dov'è la spina, non stai usando la macchina: la stai subendo.",
        })
      : "No. Vi uccidete da soli delegando tutto.";
    return {
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: { content } }] }),
    };
  };

  const bank = new SarahMemoryBank();
  const brain = new SarahBrain({
    apiKey: "test-key",
    baseUrl: "https://api.martllm.com/v1",
    model: "deepseek/deepseek-v4.1-flash",
    memoryBank: bank,
    fetchImpl: mockFetch,
  });

  const systemPrompt = buildSarahStageSystemPrompt(bank.selectContext("delega AI"));
  assert.match(systemPrompt, /1-2 frasi/i);
  assert.match(systemPrompt, /10-35 parole/i);
  assert.match(systemPrompt, /8-18 parole/i);

  const reply = await brain.generateReply({ prompt: "ciao enza!", speaker: "Regia", transcript: [] });
  assert.equal(reply, "No. Vi uccidete da soli delegando tutto.");
  assert.equal(calls[0].max_tokens, 260);
  assert.match(calls[0].messages[1].content, /1-2 frasi secche e dirette/i);

  const evalRes = await brain.evaluateIntervention({
    transcript: [{ speaker: "Relatore", text: "Tutti incollano dati sul cloud." }],
    force: true,
  });
  assert.equal(evalRes.wantsToSpeak, true);
  assert.equal(calls[1].max_tokens, 1000);
  assert.match(calls[1].messages[1].content, /1-2 frasi secche e dirette/i);
});

test("sarah-live permanent audience ban removes messages, blocks rejoin/rename, skips embed re-import, and persists across clear and restart", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "sarah-live-ban-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  const embedMessages = [
    { id: "emb_bad_1", role: "visitor", visitor: "v_embed_troll", name: "TrollEmbed", content: "Messaggio spam embed", at: Date.now() - 2000 },
    { id: "emb_ok_1", role: "visitor", visitor: "v_embed_ok", name: "Chiara", content: "Domanda educata embed", at: Date.now() - 1000 },
  ];

  const mockFetch = async (targetUrl) => {
    const u = String(targetUrl);
    if (u.includes("/embed/messages")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ messages: embedMessages }),
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({ files: [], version: "v1" }),
    };
  };

  const createOpts = () => ({
    dataDir: dir,
    password: "secret",
    coraApi: "http://cora.mock",
    embedToken: "tok_test",
    enablePoller: false,
    fetchImpl: mockFetch,
  });

  const listenApp = (instance) =>
    new Promise((resolve) => {
      instance.server.listen(0, "127.0.0.1", () => {
        const { port } = instance.server.address();
        resolve(`http://127.0.0.1:${port}`);
      });
    });

  const app = createSarahLiveApp(createOpts());
  const url = await listenApp(app);
  let closed = false;
  t.after(async () => {
    if (!closed) await app.close();
  });

  const authHeaders = {
    "Content-Type": "application/json",
    "X-Sarah-Password": "secret",
  };

  // Ensure AUTO-SYNC is ON
  await fetch(`${url}/api/sarah-live/settings`, {
    method: "PATCH",
    headers: authHeaders,
    body: JSON.stringify({ embedAutoSync: true }),
  });

  // Two live-public visitors share the same first name "Marco" on different devices
  const badVid = "pub_badvisitor001";
  const goodVid = "pub_goodvisitor002";

  const qBad1 = await (await fetch(`${url}/api/sarah-live/public/question`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ visitorId: badVid, name: "Marco", question: "Spam uno" }),
  })).json();
  assert.equal(qBad1.ok, true);
  assert.equal(qBad1.visitorId, badVid);

  const qBad2 = await (await fetch(`${url}/api/sarah-live/public/question`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ visitorId: badVid, name: "Marco", question: "Spam due" }),
  })).json();
  assert.equal(qBad2.ok, true);

  const qGood1 = await (await fetch(`${url}/api/sarah-live/public/question`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ visitorId: goodVid, name: "Marco", question: "Domanda seria su Skynet" }),
  })).json();
  assert.equal(qGood1.ok, true);

  // Highlight bad question and attach pendingRequest to verify ban clears both
  await fetch(`${url}/api/sarah-live/audience/${qBad1.id}`, {
    method: "PATCH",
    headers: authHeaders,
    body: JSON.stringify({ status: "highlighted" }),
  });
  app.storage.setPendingRequest({
    teaser: "Domanda da Marco",
    reason: "Spam uno",
    speech: "Test",
    triggerSource: "audience",
    audienceId: qBad1.id,
  });

  // Unauthenticated ban must fail with 401
  const unauthBan = await fetch(`${url}/api/sarah-live/audience/${qBad1.id}/ban`, { method: "POST" });
  assert.equal(unauthBan.status, 401);

  // Regia bans bad visitor
  const banRes = await fetch(`${url}/api/sarah-live/audience/${qBad1.id}/ban`, {
    method: "POST",
    headers: { "X-Sarah-Password": "secret" },
  });
  assert.equal(banRes.status, 200);
  const banData = await banRes.json();
  assert.equal(banData.ok, true);
  assert.equal(banData.removedCount, 2);
  assert.equal(banData.ban.visitorId, badVid);
  assert.equal(banData.ban.name, "Marco");
  assert.equal(banData.bannedUsers.length, 1);

  // Both bad questions removed, pendingRequest cleared, innocent "Marco" kept
  const stateAfterBan = await (await fetch(`${url}/api/sarah-live/state`, {
    headers: { "X-Sarah-Password": "secret" },
  })).json();
  assert.equal(stateAfterBan.state.audience.some((q) => q.visitorId === badVid), false);
  assert.equal(stateAfterBan.state.audience.some((q) => q.id === qGood1.id), true);
  assert.equal(stateAfterBan.state.pendingRequest, null);
  assert.equal(stateAfterBan.state.bannedUsers.length, 1);

  // Public status reflects ban accurately per visitorId
  const badStatus = await (await fetch(`${url}/api/sarah-live/public/status?visitorId=${badVid}`)).json();
  assert.equal(badStatus.banned, true);
  assert.ok(badStatus.bannedAt > 0);
  const goodStatus = await (await fetch(`${url}/api/sarah-live/public/status?visitorId=${goodVid}`)).json();
  assert.equal(goodStatus.banned, false);

  // Banned visitor cannot post again even after changing display name
  const retryBanned = await fetch(`${url}/api/sarah-live/public/question`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ visitorId: badVid, name: "NuovoNome", question: "Riprovo a scrivere" }),
  });
  assert.equal(retryBanned.status, 403);
  const retryData = await retryBanned.json();
  assert.equal(retryData.banned, true);

  // Innocent visitor with same first name "Marco" can still post
  const qGood2 = await fetch(`${url}/api/sarah-live/public/question`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ visitorId: goodVid, name: "Marco", question: "Seconda domanda educata" }),
  });
  assert.equal(qGood2.status, 201);

  // No unban endpoint exists
  const unbanAttempt = await fetch(`${url}/api/sarah-live/audience/${banData.ban.id}/ban`, {
    method: "DELETE",
    headers: { "X-Sarah-Password": "secret" },
  });
  assert.equal(unbanAttempt.status, 404);

  // Banning an Embed visitor prevents re-import on future syncs
  const sync1 = await (await fetch(`${url}/api/sarah-live/audience/sync`, {
    method: "POST",
    headers: { "X-Sarah-Password": "secret" },
  })).json();
  const embedBadItem = sync1.audience.find((q) => q.visitorId === "v_embed_troll");
  assert.ok(embedBadItem, "Embed bad item should be imported before ban");

  const banEmbed = await fetch(`${url}/api/sarah-live/audience/${embedBadItem.id}/ban`, {
    method: "POST",
    headers: { "X-Sarah-Password": "secret" },
  });
  assert.equal(banEmbed.status, 200);

  embedMessages.push({
    id: "emb_bad_2",
    role: "visitor",
    visitor: "v_embed_troll",
    name: "TrollEmbed",
    content: "Altro spam embed dopo ban",
    at: Date.now(),
  });
  const sync2 = await (await fetch(`${url}/api/sarah-live/audience/sync`, {
    method: "POST",
    headers: { "X-Sarah-Password": "secret" },
  })).json();
  assert.equal(sync2.audience.some((q) => q.visitorId === "v_embed_troll"), false);
  assert.equal(sync2.audience.some((q) => q.visitorId === "v_embed_ok"), true);

  // Audience clear (Reset) must NOT wipe permanent bans
  await fetch(`${url}/api/sarah-live/audience/clear`, {
    method: "POST",
    headers: { "X-Sarah-Password": "secret" },
  });
  const afterClear = await (await fetch(`${url}/api/sarah-live/state`, {
    headers: { "X-Sarah-Password": "secret" },
  })).json();
  assert.equal(afterClear.state.audience.length, 0);
  assert.equal(afterClear.state.bannedUsers.length, 2);

  // Persistence across server restart
  await app.close();
  closed = true;
  const app2 = createSarahLiveApp(createOpts());
  const url2 = await listenApp(app2);
  t.after(() => app2.close());

  const persistedStatus = await (await fetch(`${url2}/api/sarah-live/public/status?visitorId=${badVid}`)).json();
  assert.equal(persistedStatus.banned, true);
  const persistedRetry = await fetch(`${url2}/api/sarah-live/public/question`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ visitorId: badVid, name: "AltroNome", question: "Dopo riavvio" }),
  });
  assert.equal(persistedRetry.status, 403);
});


test("sarah-live conversational context: isolates stale /sarah chat from live stage mic, builds multi-turn history, and skips filler noise", async () => {
  const calls = [];
  const mockFetch = async (_url, opts) => {
    const body = JSON.parse(opts.body);
    calls.push(body);
    const content = JSON.stringify({
      wantsToSpeak: true,
      urgency: "high",
      triggerSource: "debate",
      audienceId: null,
      teaser: "Ti sento forte e chiaro",
      reason: "Risposta diretta al palco",
      speech: "Ti sento forte e chiaro, e sì, sono convinta di quello che ho appena detto.",
    });
    return {
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: { content } }] }),
    };
  };

  const bank = new SarahMemoryBank();
  const brain = new SarahBrain({
    apiKey: "test-key",
    baseUrl: "https://api.martllm.com/v1",
    model: "deepseek/deepseek-v4.1-flash",
    memoryBank: bank,
    fetchImpl: mockFetch,
  });

  const now = Date.now();
  const staleAudience = [
    { id: "aud_old_1", name: "geppo", question: "Perché dici che oggi Terminator è noioso?", status: "new", source: "cora-embed", createdAt: now - 5 * 86400_000 },
    { id: "aud_old_2", name: "Davide", question: "Quale domanda non dovrei fare?", status: "new", source: "live-public", createdAt: now - 3600_000 },
  ];

  // Stale embed / old live questions are never eligible for live mic evaluation
  assert.equal(selectEligibleLiveAudience(staleAudience, { sessionStartedAt: now - 60_000, now }).length, 0);

  // Coalescing merges fragmented Soniox lines and drops mid-turn fillers
  const turns = coalesceTranscriptTurns([
    { ts: now - 25000, speaker: "Speaker 1", role: "room", text: "Sarah, ci ascolti?", source: "soniox-rt" },
    { ts: now - 22000, speaker: "Speaker 1", role: "room", text: "Mi senti bene?", source: "soniox-rt" },
    { ts: now - 18000, speaker: "Sarah Connor", role: "sarah", text: "Sì, vi sento forte e chiaro.", source: "live-reply" },
    { ts: now - 14000, speaker: "Speaker 2", role: "room", text: "Mh.", source: "soniox-rt" },
    { ts: now - 8000, speaker: "Speaker 1", role: "room", text: "Ma sei convinta di quello che stai dicendo?", source: "soniox-rt" },
  ]);
  assert.equal(turns.length, 3);
  assert.equal(turns[0].text, "Sarah, ci ascolti? Mi senti bene?");
  assert.equal(turns[1].role, "sarah");
  assert.equal(turns[2].text, "Ma sei convinta di quello che stai dicendo?");

  // Evaluate with live transcript + stale audience queue: must NOT leak stale audience and must pass true assistant turn
  const res = await brain.evaluateIntervention({
    transcript: [
      { ts: now - 25000, speaker: "Speaker 1", role: "room", text: "Sarah, ci ascolti?", source: "soniox-rt" },
      { ts: now - 18000, speaker: "Sarah Connor", role: "sarah", text: "Sì, vi sento forte e chiaro.", source: "live-reply" },
      { ts: now - 5000, speaker: "Speaker 1", role: "room", text: "Ma sei convinta di quello che stai dicendo?", source: "soniox-rt" },
    ],
    audienceQueue: staleAudience,
    sensitivity: "medium",
    force: false,
    sessionStartedAt: now - 60_000,
    now,
  });
  assert.equal(res.wantsToSpeak, true);
  assert.equal(res.triggerSource, "debate");
  assert.equal(res.audienceId, null);
  assert.equal(calls.length, 1);
  const sentMsgs = calls[0].messages;
  assert.equal(sentMsgs[0].role, "system");
  assert.ok(sentMsgs.some((m) => m.role === "assistant" && m.content.includes("vi sento forte e chiaro")));
  const fullPayload = JSON.stringify(sentMsgs);
  assert.doesNotMatch(fullPayload, /geppo|Quale domanda non dovrei fare/);

  // Filler-only latest utterance skips LLM call completely when force=false
  const skipped = await brain.evaluateIntervention({
    transcript: [
      { ts: now - 18000, speaker: "Sarah Connor", role: "sarah", text: "Sì, vi sento.", source: "live-reply" },
      { ts: now - 2000, speaker: "Speaker 1", role: "room", text: "Mh.", source: "soniox-rt" },
    ],
    audienceQueue: staleAudience,
    force: false,
    sessionStartedAt: now - 60_000,
    now,
  });
  assert.equal(skipped.wantsToSpeak, false);
  assert.equal(calls.length, 1);
});

test("sarah-live interactive brochure phase: photo upload, public prompts up to 800 chars, Sarah picks 3, parallel HTML artifact generation, CSP serving, Cora sync and stage showcase", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "sarah-live-brochure-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  const coraPuts = [];
  const coraMock = await startMockServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    if (url.pathname === "/file" && req.method === "PUT") {
      const body = await readBody(req);
      coraPuts.push({ path: url.searchParams.get("path"), bytes: body.length, type: req.headers["content-type"] });
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ ok: true, version: "v_brochure_1", folder: "progetti/glitch-society/sito" }));
    }
    res.writeHead(404);
    res.end("{}");
  });
  t.after(() => coraMock.close());

  const llmFetch = async (url, init) => {
    const u = String(url);
    // Selection call on MartLLM
    if (u.includes("martllm.com")) {
      const body = JSON.parse(String(init?.body || "{}"));
      const userContent = String(body.messages?.[1]?.content || "");
      const ids = [...userContent.matchAll(/id="(aud_[^"]+)"/g)].map((m) => m[1]);
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  selected: [
                    { id: ids[0], reason: "Taglio editoriale nitido e immediato." },
                    { id: ids[1], reason: "Punta tutto sulla prenotazione mobile." },
                    { id: ids[2], reason: "Contrasto punk perfetto per il pub." },
                  ],
                  announcement: "Ho scelto tre prompt molto diversi: Marco, Giulia e Luca. Vediamo cosa tira fuori la macchina dal vostro foglio.",
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    // Vision / Brochure HTML generation calls on OpenRouter
    if (u.includes("openrouter.ai")) {
      const body = JSON.parse(String(init?.body || "{}"));
      if (body.response_format?.type === "json_object") {
        return new Response(
          JSON.stringify({
            model: "google/gemini-3-flash-preview",
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    title: "Birrificio Ibleo — Menu Serata",
                    businessType: "Birreria artigianale",
                    summary: "Menu scritto a mano con 3 birre artigianali, taglieri ragusani e orari.",
                    extractedText: "Birrificio Ibleo - IPA 6€, Blanche 5.5€, Tagliere Ibleo 14€ - Via Roma 12 Ragusa",
                    items: [
                      { name: "IPA Iblea", detail: "Agrumata 6.2%", price: "6 €" },
                      { name: "Tagliere Ragusano", detail: "Formaggi e salumi locali", price: "14 €" },
                    ],
                    contacts: ["Via Roma 12, Ragusa", "Aperto 18:00 - 01:00"],
                    visualNotes: "Titolo sottolineato e freccia verso il tagliere",
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      const userParts = Array.isArray(body.messages?.[1]?.content) ? body.messages[1].content : [];
      const textPart = String(userParts.find((p) => p.type === "text")?.text || "");
      const slotMatch = /ARTEFATTO #(\d)/.exec(textPart);
      const slotNum = slotMatch ? slotMatch[1] : "1";
      const authorMatch = /Autore:\s*([^\n]+)/.exec(textPart);
      const authorName = authorMatch ? authorMatch[1].trim() : "Pubblico";
      const html = `<!DOCTYPE html><html lang="it"><head><meta charset="UTF-8"><title>Brochure Slot ${slotNum} — ${authorName}</title><style>body{background:#111;color:#fff;font-family:sans-serif;padding:24px}</style></head><body><nav><button id="tab1">Menu</button><button id="tab2">Contatti</button></nav><main><h1>Birrificio Ibleo (Slot ${slotNum})</h1><p>Prompt di ${authorName} — IPA Iblea 6 € e Tagliere Ragusano 14 €.</p><script>document.getElementById("tab2").onclick=()=>{document.body.dataset.tab="contatti"}</script></main></body></html>`;
      return new Response(
        JSON.stringify({
          model: "google/gemini-3-flash-preview",
          choices: [{ message: { content: html } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    return fetch(url, init);
  };

  const app = createSarahLiveApp({
    dataDir: dir,
    coraApi: coraMock.url,
    env: {
      SARAH_LIVE_PASSWORD: "brochure-pass",
      MARTLLM_BUZZ_KEY: "test-martllm",
      OPENROUTER_CORA_KEY: "test-openrouter",
    },
    fetchImpl: llmFetch,
    enablePoller: false,
  });
  const baseUrl = await new Promise((r) => app.server.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${app.server.address().port}`)));
  t.after(() => app.close());

  const loginRes = await fetch(`${baseUrl}/api/sarah-live/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "brochure-pass" }),
  });
  const cookie = loginRes.headers.get("set-cookie").split(";")[0];

  // 1. Open brochure phase -> auto-enables LIVE PALCO and exposes brochure.active on public status
  const phaseRes = await fetch(`${baseUrl}/api/sarah-live/brochure/phase`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ active: true }),
  });
  assert.equal(phaseRes.status, 200);
  const pubStatus1 = await (await fetch(`${baseUrl}/api/sarah-live/public/status`)).json();
  assert.equal(pubStatus1.liveStageOnly, true);
  assert.equal(pubStatus1.brochure.active, true);

  // 2. Upload handwritten paper photo -> served publicly with CORP cross-origin
  const tinyPng = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  const photoRes = await fetch(`${baseUrl}/api/sarah-live/brochure/photo`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ dataUrl: tinyPng, filename: "menu-foglio.png" }),
  });
  assert.equal(photoRes.status, 201);
  const photoServe = await fetch(`${baseUrl}/api/sarah-live/public/brochure/photo`);
  assert.equal(photoServe.status, 200);
  assert.equal(photoServe.headers.get("content-type"), "image/png");
  assert.equal(photoServe.headers.get("cross-origin-resource-policy"), "cross-origin");

  // 3. Audience submits 4 prompts via /sarah (including a long 520-char prompt > old 400 limit)
  const longPrompt = "Crea una brochure editoriale calda da birrificio siciliano con navigazione a schede tra Birre alla Spina, Taglieri e Come Arrivare, filtro per gradazione alcolica e un selettore rapido del tavolo per preparare il messaggio di prenotazione. " + "Dettagli chiari e tipografia ad alto contrasto leggibile al pub. ".repeat(5);
  assert.ok(longPrompt.length > 450 && longPrompt.length <= 800);

  const prompts = [
    { name: "Marco", question: longPrompt, visitorId: "vis_marco" },
    { name: "Giulia", question: "Versione minimal mobile-first con tab Menu/Orari/Prenota e tasto WhatsApp diretto.", visitorId: "vis_giulia" },
    { name: "Luca", question: "Stile fanzine punk bianco-nero-arancio con schede espandibili e badge birre locali.", visitorId: "vis_luca" },
    { name: "Elena", question: "Stile elegante da enoteca con abbinamenti birra-tagliere cliccabili.", visitorId: "vis_elena" },
  ];
  for (const item of prompts) {
    const qRes = await fetch(`${baseUrl}/api/sarah-live/public/question`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(item),
    });
    assert.equal(qRes.status, 201);
  }

  // 4. Sarah chooses 3 prompts + optional announcement
  const selRes = await fetch(`${baseUrl}/api/sarah-live/brochure/select`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ scope: "phase", count: 3, announce: true }),
  });
  assert.equal(selRes.status, 200);
  const selData = await selRes.json();
  assert.equal(selData.brochure.selectedPrompts.length, 3);
  assert.ok(selData.activeSpeech?.text.includes("Ho scelto tre prompt"));

  // 5. Generate all 3 navigable brochure artifacts in parallel (async 202 + wait via polling)
  const genRes = await fetch(`${baseUrl}/api/sarah-live/brochure/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({}),
  });
  assert.equal(genRes.status, 202);
  const { runId } = await genRes.json();
  assert.ok(runId);

  let finalBrochure = null;
  for (let i = 0; i < 40; i += 1) {
    const st = await (await fetch(`${baseUrl}/api/sarah-live/state`, { headers: { Cookie: cookie } })).json();
    if (st.state.brochure.status === "ready") {
      finalBrochure = st.state.brochure;
      break;
    }
    await new Promise((r) => setTimeout(r, 25));
  }
  assert.ok(finalBrochure, "brochure generation should complete to ready");
  assert.equal(finalBrochure.artifacts.length, 3);
  assert.ok(finalBrochure.artifacts.every((a) => a.status === "ready"));
  assert.equal(finalBrochure.photoAnalysis.title, "Birrificio Ibleo — Menu Serata");

  // 6. Verify all 3 HTML artifacts + index are publicly served with strict CSP
  for (const slot of ["1", "2", "3", "index"]) {
    const htmlRes = await fetch(`${baseUrl}/api/sarah-live/public/brochures/${runId}/${slot}`);
    assert.equal(htmlRes.status, 200);
    assert.match(htmlRes.headers.get("content-type"), /text\/html/);
    assert.match(htmlRes.headers.get("content-security-policy"), /connect-src 'none'/);
    const bodyText = await htmlRes.text();
    assert.match(bodyText, /<!DOCTYPE html>/i);
    assert.match(bodyText, /Birrificio Ibleo/i);
  }

  // 7. Public status now lists the 3 ready brochure links
  const pubStatus2 = await (await fetch(`${baseUrl}/api/sarah-live/public/status`)).json();
  assert.equal(pubStatus2.brochure.readyArtifacts.length, 3);
  assert.ok(pubStatus2.brochure.indexUrl.includes(runId));

  // 8. Stage showcase control switches modes cleanly
  const scRes = await fetch(`${baseUrl}/api/sarah-live/brochure/showcase`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ mode: "artifact", activeSlot: 2, viewport: "mobile" }),
  });
  assert.equal(scRes.status, 200);
  const scData = await scRes.json();
  assert.equal(scData.showcase.mode, "artifact");
  assert.equal(scData.showcase.activeSlot, 2);
  assert.equal(scData.showcase.viewport, "mobile");

  // 9. Cora artifacts PUT was called for source photo + 3 brochures + index
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(coraPuts.some((p) => p.path.includes("brochure-1.html")));
  assert.ok(coraPuts.some((p) => p.path.includes("brochure-2.html")));
  assert.ok(coraPuts.some((p) => p.path.includes("brochure-3.html")));
  assert.ok(coraPuts.some((p) => p.path.includes("index.html")));
});

test("sarah-live NOT-298: strict Italian STT context, Bearer chunk auth, and duplicate transcript protection", async (t) => {
  const dataDir = mkdtempSync(join(tmpdir(), "sarah-live-not298-"));
  t.after(() => rmSync(dataDir, { recursive: true, force: true }));
  const seenSonioxBodies = [];

  const sonioxMock = await startMockServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    if (url.pathname === "/v1/files" && req.method === "POST") {
      await readBody(req);
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ id: "file_not298" }));
    }
    if (url.pathname === "/v1/transcriptions" && req.method === "POST") {
      const body = JSON.parse((await readBody(req)).toString("utf8"));
      seenSonioxBodies.push(body);
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ id: "tr_not298", status: "completed" }));
    }
    if (url.pathname === "/v1/transcriptions/tr_not298/transcript" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({
        text: "Proviamo la demo brochure con Cora a Ragusa.<fin>",
        tokens: [{ text: "Proviamo", speaker: "1" }],
      }));
    }
    if (req.method === "DELETE") {
      res.writeHead(200);
      return res.end("{}");
    }
    res.writeHead(404);
    res.end("{}");
  });
  t.after(() => sonioxMock.close());

  const app = createSarahLiveApp({
    dataDir,
    password: "stage-password-2026",
    sonioxApiKey: "test-soniox-key",
    sonioxApiBase: sonioxMock.url,
    sonioxTtsUrl: `${sonioxMock.url}/tts`,
    enablePoller: false,
  });
  const baseUrl = await new Promise((r) =>
    app.server.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${app.server.address().port}`))
  );
  t.after(() => app.close());

  // Cross-origin Bearer token auth (no cookies)
  const loginData = await (await fetch(`${baseUrl}/api/sarah-live/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "stage-password-2026" }),
  })).json();
  assert.ok(loginData.token);
  const bearer = { Authorization: `Bearer ${loginData.token}` };

  // 1. Chunk transcription passes strict single-language Italian + GL!TCH context & cleans <fin>
  const chunkRes = await fetch(`${baseUrl}/api/sarah-live/stt/transcribe?filename=room.webm`, {
    method: "POST",
    headers: { ...bearer, "Content-Type": "audio/webm" },
    body: Buffer.from("fake-webm-audio-not298"),
  });
  assert.equal(chunkRes.status, 200);
  const chunkData = await chunkRes.json();
  assert.equal(chunkData.text, "Proviamo la demo brochure con Cora a Ragusa.");
  assert.equal(chunkData.appended, true);
  assert.equal(chunkData.deduplicated, false);
  assert.ok(chunkData.entry?.id);

  assert.equal(seenSonioxBodies.length, 1);
  assert.deepEqual(seenSonioxBodies[0].language_hints, ["it"]);
  assert.equal(seenSonioxBodies[0].language_hints_strict, true);
  assert.equal(seenSonioxBodies[0].enable_language_identification, false);
  assert.ok(Array.isArray(seenSonioxBodies[0].context?.terms));
  assert.ok(seenSonioxBodies[0].context.terms.includes("Cora"));
  assert.ok(seenSonioxBodies[0].context.terms.includes("Demo Brochure"));

  // 2. Immediate duplicate POST /transcript (e.g. from stale client or retry) is deduplicated
  const dupRes = await fetch(`${baseUrl}/api/sarah-live/transcript`, {
    method: "POST",
    headers: { ...bearer, "Content-Type": "application/json" },
    body: JSON.stringify({
      speaker: "Speaker 1",
      role: "room",
      text: "Proviamo la demo brochure con Cora a Ragusa.",
      source: "soniox-async",
    }),
  });
  assert.equal(dupRes.status, 200);
  const dupData = await dupRes.json();
  assert.equal(dupData.deduplicated, true);
  assert.equal(dupData.entry.id, chunkData.entry.id);

  // 3. Control tokens <end>/<fin> are stripped and RT duplicates within 8s are deduplicated
  const rt1 = await (await fetch(`${baseUrl}/api/sarah-live/transcript`, {
    method: "POST",
    headers: { ...bearer, "Content-Type": "application/json" },
    body: JSON.stringify({ speaker: "Speaker 1", role: "room", text: "Sarah, ci senti adesso?<end>", source: "soniox-rt" }),
  })).json();
  assert.equal(rt1.entry.text, "Sarah, ci senti adesso?");
  assert.equal(rt1.deduplicated, false);

  const rt2 = await (await fetch(`${baseUrl}/api/sarah-live/transcript`, {
    method: "POST",
    headers: { ...bearer, "Content-Type": "application/json" },
    body: JSON.stringify({ speaker: "Speaker 1", role: "room", text: "  sarah, ci senti adesso? ", source: "soniox-rt" }),
  })).json();
  assert.equal(rt2.deduplicated, true);
  assert.equal(rt2.entry.id, rt1.entry.id);

  // 4. Manual entries still allow intentional repetition
  const man1 = await fetch(`${baseUrl}/api/sarah-live/transcript`, {
    method: "POST",
    headers: { ...bearer, "Content-Type": "application/json" },
    body: JSON.stringify({ speaker: "Regia", role: "room", text: "Prova microfono", source: "manual" }),
  });
  const man2 = await fetch(`${baseUrl}/api/sarah-live/transcript`, {
    method: "POST",
    headers: { ...bearer, "Content-Type": "application/json" },
    body: JSON.stringify({ speaker: "Regia", role: "room", text: "Prova microfono", source: "manual" }),
  });
  assert.equal(man1.status, 201);
  assert.equal(man2.status, 201);

  const st = await (await fetch(`${baseUrl}/api/sarah-live/state`, { headers: bearer })).json();
  assert.equal(st.state.transcript.length, 4);
});

test("sarah-live NOT-306: chunk fallback background RT probe preserves soniox-chunk mode without 6s blackout", () => {
  // 1. Attempts 1..4 from soniox-rt retry with exponential backoff
  const p1 = planRealtimeDrop("soniox-rt", 0, false);
  assert.equal(p1.action, "retry-rt");
  assert.equal(p1.nextMode, "soniox-rt");
  assert.equal(p1.nextAttempts, 1);
  assert.equal(p1.delayMs, 400);
  assert.equal(p1.forceFreshToken, false);

  const p2 = planRealtimeDrop("soniox-rt", 1, false);
  assert.equal(p2.action, "retry-rt");
  assert.equal(p2.delayMs, 800);
  assert.equal(p2.forceFreshToken, true);

  const p4 = planRealtimeDrop("soniox-rt", 3, false);
  assert.equal(p4.action, "retry-rt");
  assert.equal(p4.delayMs, 3200);

  // 2. Attempt 5 enters chunk fallback and schedules 25s RT probe
  const p5 = planRealtimeDrop("soniox-rt", 4, false);
  assert.equal(p5.action, "enter-chunk");
  assert.equal(p5.nextMode, "soniox-chunk");
  assert.equal(p5.shouldStartChunkFallback, true);
  assert.equal(p5.delayMs, 25_000);

  // 3. Background probe failure while already in soniox-chunk MUST keep soniox-chunk untouched (no blackout)
  const probeFail = planRealtimeDrop("soniox-chunk", 5, true);
  assert.equal(probeFail.action, "keep-chunk-probe");
  assert.equal(probeFail.nextMode, "soniox-chunk");
  assert.equal(probeFail.shouldStartChunkFallback, false);
  assert.equal(probeFail.delayMs, 25_000);
  assert.equal(probeFail.forceFreshToken, true);
});
