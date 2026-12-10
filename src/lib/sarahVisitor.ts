const VISITOR_ID_STORAGE_KEY = 'glitch_sarah_stage_visitor_id_v1'
const BANNED_STORAGE_KEY = 'glitch_sarah_stage_banned_v1'
const VISITOR_ID_COOKIE = 'glitch_sarah_vid'
const BANNED_COOKIE = 'glitch_sarah_banned'
const COOKIE_MAX_AGE_SEC = 60 * 60 * 24 * 30

function sanitizeVisitorId(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9._:-]/g, '')
    .slice(0, 64)
}

function readCookie(name: string): string {
  if (typeof document === 'undefined') return ''
  const target = `${name}=`
  const parts = document.cookie.split(';')
  for (const part of parts) {
    const trimmed = part.trim()
    if (trimmed.startsWith(target)) {
      try {
        return decodeURIComponent(trimmed.slice(target.length))
      } catch {
        return trimmed.slice(target.length)
      }
    }
  }
  return ''
}

function writeCookie(name: string, value: string) {
  if (typeof document === 'undefined') return
  try {
    document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${COOKIE_MAX_AGE_SEC}; SameSite=Lax`
  } catch {
    // ignore cookie errors in restricted contexts
  }
}

function generateVisitorId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(8)
    crypto.getRandomValues(bytes)
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
    return `pub_${hex}`
  }
  return `pub_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
}

export function syncSarahVisitorId(id: string): string {
  const clean = sanitizeVisitorId(id)
  if (!clean || typeof window === 'undefined') return clean
  try {
    window.localStorage.setItem(VISITOR_ID_STORAGE_KEY, clean)
  } catch {
    // ignore storage errors
  }
  writeCookie(VISITOR_ID_COOKIE, clean)
  return clean
}

export function getOrCreateSarahVisitorId(): string {
  if (typeof window === 'undefined') return ''
  let existing = ''
  try {
    existing = sanitizeVisitorId(window.localStorage.getItem(VISITOR_ID_STORAGE_KEY) || '')
  } catch {
    existing = ''
  }
  if (!existing) {
    existing = sanitizeVisitorId(readCookie(VISITOR_ID_COOKIE))
  }
  if (!existing) {
    existing = generateVisitorId()
  }
  return syncSarahVisitorId(existing)
}

export function isSarahVisitorLocallyBanned(): boolean {
  if (typeof window === 'undefined') return false
  try {
    if (window.localStorage.getItem(BANNED_STORAGE_KEY)) return true
  } catch {
    // ignore storage errors
  }
  return readCookie(BANNED_COOKIE) === '1'
}

export function markSarahVisitorLocallyBanned(bannedAt = Date.now()) {
  if (typeof window === 'undefined') return
  const payload = JSON.stringify({ banned: true, bannedAt: Number(bannedAt) || Date.now() })
  try {
    window.localStorage.setItem(BANNED_STORAGE_KEY, payload)
  } catch {
    // ignore storage errors
  }
  writeCookie(BANNED_COOKIE, '1')
}
