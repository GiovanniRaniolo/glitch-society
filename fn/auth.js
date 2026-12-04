import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const COOKIE_NAME = "sarah_live_session";
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const WINDOW_MS = 5 * 60 * 1000;
const MAX_FAILS = 10;

function digest(value) {
  return createHash("sha256").update(String(value || "")).digest();
}

export function safeEqual(a, b) {
  return timingSafeEqual(digest(a), digest(b));
}

function parseCookies(header) {
  const out = {};
  for (const part of String(header || "").split(";")) {
    const idx = part.indexOf("=");
    if (idx > 0) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

export function createAuth({ password = "", secret = "", allowUnprotected = false } = {}) {
  const configuredPassword = String(password || "");
  const signingKey = String(secret || "") || createHash("sha256").update(configuredPassword || randomBytes(32).toString("hex")).digest("hex");
  const failures = new Map();

  function isConfigured() {
    return configuredPassword.length > 0;
  }

  function isProtected() {
    return !allowUnprotected || isConfigured();
  }

  function sign(payload) {
    return createHmac("sha256", signingKey).update(payload).digest("base64url");
  }

  function issueToken() {
    const exp = Date.now() + SESSION_TTL_MS;
    const nonce = randomBytes(12).toString("base64url");
    const payload = `v1.${exp}.${nonce}`;
    return `${payload}.${sign(payload)}`;
  }

  function verifyToken(token) {
    const parts = String(token || "").split(".");
    if (parts.length !== 4 || parts[0] !== "v1") return false;
    const exp = Number(parts[1]);
    if (!Number.isFinite(exp) || exp < Date.now()) return false;
    const payload = `${parts[0]}.${parts[1]}.${parts[2]}`;
    return safeEqual(parts[3], sign(payload));
  }

  function clientIp(req) {
    const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
    return forwarded || req.socket?.remoteAddress || "local";
  }

  function isRateLimited(ip) {
    const entry = failures.get(ip);
    if (!entry) return false;
    if (Date.now() - entry.firstAt > WINDOW_MS) {
      failures.delete(ip);
      return false;
    }
    return entry.count >= MAX_FAILS;
  }

  function recordFailure(ip) {
    const now = Date.now();
    const entry = failures.get(ip);
    if (!entry || now - entry.firstAt > WINDOW_MS) {
      failures.set(ip, { count: 1, firstAt: now });
      return;
    }
    entry.count += 1;
  }

  function clearFailures(ip) {
    failures.delete(ip);
  }

  function isSecure(req) {
    return req.headers["x-forwarded-proto"] === "https" || Boolean(req.socket?.encrypted);
  }

  function cookieHeader(req, token, maxAgeSeconds, { crossOrigin = false } = {}) {
    const secure = isSecure(req);
    const sameSite = crossOrigin && secure ? "SameSite=None" : "SameSite=Lax";
    const parts = [
      `${COOKIE_NAME}=${encodeURIComponent(token)}`,
      "Path=/",
      "HttpOnly",
      sameSite,
      `Max-Age=${maxAgeSeconds}`,
    ];
    if (secure || (crossOrigin && sameSite === "SameSite=None")) parts.push("Secure");
    if (crossOrigin && sameSite === "SameSite=None") parts.push("Partitioned");
    return parts.join("; ");
  }

  function isAuthenticated(req) {
    if (!isConfigured()) return Boolean(allowUnprotected);
    const headerPw = req.headers["x-sarah-password"];
    if (typeof headerPw === "string" && headerPw.length > 0 && safeEqual(headerPw, configuredPassword)) {
      return true;
    }
    const authHeader = String(req.headers.authorization || "");
    if (authHeader.startsWith("Bearer ") && verifyToken(authHeader.slice(7).trim())) {
      return true;
    }
    const cookies = parseCookies(req.headers.cookie);
    return verifyToken(cookies[COOKIE_NAME]);
  }

  function login(req, candidate, { crossOrigin = false } = {}) {
    if (!isConfigured()) {
      if (allowUnprotected) return { ok: true, status: 200, cookie: null };
      return {
        ok: false,
        status: 503,
        error: "Accesso bloccato: SARAH_LIVE_PASSWORD non configurata nella cassaforte Cora.",
      };
    }
    const ip = clientIp(req);
    if (isRateLimited(ip)) {
      return { ok: false, status: 429, error: "Troppi tentativi falliti. Riprova tra qualche minuto." };
    }
    if (typeof candidate !== "string" || !candidate.length || !safeEqual(candidate, configuredPassword)) {
      recordFailure(ip);
      return { ok: false, status: 401, error: "Password errata." };
    }
    clearFailures(ip);
    const token = issueToken();
    return {
      ok: true,
      status: 200,
      token,
      cookie: cookieHeader(req, token, Math.floor(SESSION_TTL_MS / 1000), { crossOrigin }),
    };
  }

  function logout(req, { crossOrigin = false } = {}) {
    return cookieHeader(req, "", 0, { crossOrigin });
  }

  return { isConfigured, isProtected, isAuthenticated, login, logout };
}
