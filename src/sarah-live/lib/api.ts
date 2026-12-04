import type {
  ActiveSpeech,
  AudienceQuestion,
  Capabilities,
  CueItem,
  LiveSessionState,
  LiveSettings,
  LiveStageState,
  PendingRequest,
  VoiceOption,
} from '../types'

export function resolveApiOrigin(): string {
  const configured = String(import.meta.env.VITE_SARAH_LIVE_API_ORIGIN || '').replace(/\/+$/, '')
  if (configured) return configured
  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase()
    if (host === 'glitchsociety.dev' || host === 'www.glitchsociety.dev') {
      return 'https://glitchsociety--notseb.usecora.space'
    }
  }
  return ''
}

const API_ORIGIN = resolveApiOrigin()
const BASE = `${API_ORIGIN}/api/sarah-live`
const CREDENTIALS: RequestCredentials = API_ORIGIN ? 'include' : 'same-origin'

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function reqJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    credentials: CREDENTIALS,
    ...init,
    headers: {
      ...(init.body && !(init.body instanceof Blob) ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers || {}),
    },
  })
  const text = await res.text()
  let data: Record<string, unknown> = {}
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = { error: text.slice(0, 180) }
    }
  }
  if (!res.ok) {
    throw new ApiError(String(data.error || `Errore HTTP ${res.status}`), res.status)
  }
  return data as T
}

export const api = {
  authStatus: () => reqJson<{ protected: boolean; configured: boolean; authenticated: boolean }>('/auth/status'),
  login: (password: string) =>
    reqJson<{ ok: boolean; authenticated: boolean }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  logout: () => reqJson<{ ok: boolean }>('/auth/logout', { method: 'POST' }),

  getState: () => reqJson<{ state: LiveSessionState; capabilities: Capabilities }>('/state'),
  updateSettings: (patch: Partial<LiveSettings>) =>
    reqJson<{ settings: LiveSettings; revision: number }>('/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  updateStage: (patch: Partial<LiveStageState> & { clearSpeech?: boolean }) =>
    reqJson<{ stage: LiveStageState; revision: number }>('/stage', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  killSwitch: () => reqJson<{ ok: boolean; stage: LiveStageState; revision: number }>('/kill', { method: 'POST' }),

  createSttToken: () =>
    reqJson<{ apiKey: string; expiresAt: string; wsUrl: string; model: string }>('/stt/token', { method: 'POST' }),
  transcribeChunk: async (blob: Blob, filename = 'chunk.webm') => {
    const res = await fetch(`${BASE}/stt/transcribe?filename=${encodeURIComponent(filename)}`, {
      method: 'POST',
      credentials: CREDENTIALS,
      headers: { 'Content-Type': blob.type || 'audio/webm' },
      body: blob,
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new ApiError(String(data.error || `HTTP ${res.status}`), res.status)
    return data as { text: string; speaker: string; revision: number }
  },
  appendTranscript: (payload: { speaker?: string; role?: 'room' | 'host' | 'sarah' | 'audience'; text: string; source?: string }) =>
    reqJson<{ entry: { id: string }; revision: number }>('/transcript', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  clearTranscript: () => reqJson<{ ok: boolean; revision: number }>('/transcript', { method: 'DELETE' }),

  saveArtifact: () =>
    reqJson<{ ok: boolean; localOnly?: boolean; lastVersion?: string; lastPath?: string; lastFolder?: string; error?: string }>(
      '/artifact/save',
      { method: 'POST' }
    ),
  exportUrl: () => `${BASE}/artifact/export`,

  evaluateDebate: (options: { force?: boolean; sensitivity?: 'low' | 'medium' | 'high' } = {}) =>
    reqJson<{ wantsToSpeak: boolean; pendingRequest?: PendingRequest; reason?: string; revision: number }>('/debate/evaluate', {
      method: 'POST',
      body: JSON.stringify(options),
    }),
  triggerRequest: (payload: { teaser: string; reason?: string; speech: string; urgency?: 'high' | 'medium' }) =>
    reqJson<{ pendingRequest: PendingRequest; revision: number }>('/request/trigger', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  grantFloor: (payload: { speech?: string; audienceId?: string | null } = {}) =>
    reqJson<{ activeSpeech: ActiveSpeech; revision: number }>('/request/grant', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  dismissRequest: () => reqJson<{ ok: boolean; revision: number }>('/request/dismiss', { method: 'POST' }),

  askSarah: (payload: { prompt: string; speaker?: string; mode?: 'speak' | 'blink'; audienceId?: string }) =>
    reqJson<{ speech: string; activeSpeech?: ActiveSpeech; pendingRequest?: PendingRequest; revision: number }>('/sarah/reply', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listVoices: () => reqJson<{ voices: VoiceOption[]; sonioxEnabled: boolean }>('/tts/voices'),
  createTtsToken: () =>
    reqJson<{ apiKey: string; expiresAt: string; wsUrl: string; model: string; sampleRate: number; audioFormat: string }>(
      '/tts/token',
      { method: 'POST' }
    ),
  streamSpeechPcm: async (
    payload: { text: string; voice?: string; speed?: number; language?: string },
    signal?: AbortSignal
  ) => {
    const res = await fetch(`${BASE}/tts/stream`, {
      method: 'POST',
      credentials: CREDENTIALS,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal,
    })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      throw new ApiError(String(data.error || `Soniox TTS stream HTTP ${res.status}`), res.status)
    }
    return res
  },
  synthesizeSpeech: async (payload: { text: string; voice?: string; speed?: number; language?: string }) => {
    const res = await fetch(`${BASE}/tts/speak`, {
      method: 'POST',
      credentials: CREDENTIALS,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      throw new ApiError(String(data.error || `Soniox TTS HTTP ${res.status}`), res.status)
    }
    return await res.arrayBuffer()
  },

  addCue: (payload: { title: string; text: string }) =>
    reqJson<{ cue: CueItem; cues: CueItem[]; revision: number }>('/cues', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCue: (id: string, payload: { title?: string; text?: string }) =>
    reqJson<{ cue: CueItem; cues: CueItem[]; revision: number }>(`/cues/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteCue: (id: string) =>
    reqJson<{ ok: boolean; cues: CueItem[]; revision: number }>(`/cues/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  resetCues: () =>
    reqJson<{ cues: CueItem[]; revision: number }>('/cues/reset', { method: 'POST' }),
  resetAllCueCounts: () =>
    reqJson<{ cues: CueItem[]; revision: number }>('/cues/reset-counts', { method: 'POST' }),
  resetCueCount: (id: string) =>
    reqJson<{ cue: CueItem; cues: CueItem[]; revision: number }>(`/cues/${encodeURIComponent(id)}/reset-count`, {
      method: 'POST',
    }),
  speakCue: (id: string) =>
    reqJson<{ cue: CueItem; activeSpeech: ActiveSpeech; revision: number }>(`/cues/${encodeURIComponent(id)}/speak`, {
      method: 'POST',
    }),

  addAudienceQuestion: (payload: { name: string; question: string; sarahChatReply?: string }) =>
    reqJson<{ item: AudienceQuestion; audience: AudienceQuestion[]; revision: number }>('/audience', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAudienceStatus: (id: string, status: AudienceQuestion['status']) =>
    reqJson<{ item: AudienceQuestion; revision: number }>(`/audience/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  answerAudienceQuestion: (id: string, mode: 'speak' | 'blink' = 'speak') =>
    reqJson<{ speech: string; activeSpeech?: ActiveSpeech; pendingRequest?: PendingRequest; revision: number }>(
      `/audience/${encodeURIComponent(id)}/answer`,
      { method: 'POST', body: JSON.stringify({ mode }) }
    ),
  syncAudienceFeed: () =>
    reqJson<{ ok: boolean; configured: boolean; imported: number; removed?: number; error?: string; audience: AudienceQuestion[]; revision: number }>(
      '/audience/sync',
      { method: 'POST' }
    ),
  clearAudience: () =>
    reqJson<{ ok: boolean; audience: AudienceQuestion[]; publicChatEpoch: number; revision: number }>('/audience/clear', {
      method: 'POST',
    }),
}
