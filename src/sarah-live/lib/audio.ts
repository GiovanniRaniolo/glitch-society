import { api } from './api'
import { captionWindowForSpokenText, splitTextForRealtimeTts } from './captions'

export interface SpeechTelemetryFrame {
  rms: number
  mouthLevel: number
  bands: number[]
}

export type SpeechTransportMode = 'soniox-ws' | 'soniox-http-stream' | 'browser-fallback'

export interface PlaySpeechCallbacks {
  onFrame: (frame: SpeechTelemetryFrame) => void
  onCaption?: (caption: string) => void
  onTransport?: (mode: SpeechTransportMode, ttfbMs?: number) => void
  onAutoplayBlocked?: () => void
  onFallback?: (reason: string) => void
  onEnd: () => void
}

interface CachedTtsToken {
  apiKey: string
  wsUrl: string
  model: string
  sampleRate: number
  expiresAtMs: number
}

interface CharTimestamp {
  ch: string
  start: number
  end: number
}

interface StreamingSession {
  runId: number
  text: string
  speed: number
  sampleRate: number
  startedAt: number
  callbacks: PlaySpeechCallbacks
  analyser: AnalyserNode
  timeData: Uint8Array<ArrayBuffer>
  freqData: Uint8Array<ArrayBuffer>
  leftoverByte: number | null
  scheduledSources: Set<AudioBufferSourceNode>
  pendingBuffers: AudioBuffer[]
  charTimeline: CharTimestamp[]
  timelineText: string
  playbackStarted: boolean
  autoplayBlocked: boolean
  streamOriginTime: number
  nextPlayTime: number
  driftSec: number
  totalScheduledSec: number
  streamEnded: boolean
  lastCaption: string
  receivedAudio: boolean
}

function base64ToUint8Array(b64: string): Uint8Array {
  const bin = window.atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i)
  }
  return out
}

function pcm16BytesToAudioBuffer(
  ctx: AudioContext,
  bytes: Uint8Array,
  sampleRate: number,
  leftoverByte: number | null
): { buffer: AudioBuffer | null; nextLeftover: number | null } {
  let merged = bytes
  if (leftoverByte !== null) {
    merged = new Uint8Array(bytes.length + 1)
    merged[0] = leftoverByte
    merged.set(bytes, 1)
  }
  const usableBytes = merged.length - (merged.length % 2)
  const nextLeftover = merged.length % 2 === 1 ? merged[merged.length - 1] : null
  if (usableBytes < 2) {
    return { buffer: null, nextLeftover }
  }
  const sampleCount = usableBytes / 2
  const view = new DataView(merged.buffer, merged.byteOffset, usableBytes)
  const audioBuffer = ctx.createBuffer(1, sampleCount, sampleRate)
  const channel = audioBuffer.getChannelData(0)
  for (let i = 0; i < sampleCount; i += 1) {
    channel[i] = view.getInt16(i * 2, true) / 32768
  }
  return { buffer: audioBuffer, nextLeftover }
}

export class SarahVoicePlayer {
  private ctx: AudioContext | null = null
  private activeWs: WebSocket | null = null
  private activeStreamId = ''
  private streamAbort: AbortController | null = null
  private session: StreamingSession | null = null
  private cachedTtsToken: CachedTtsToken | null = null
  private tokenPromise: Promise<CachedTtsToken> | null = null
  private rafId = 0
  private synthTimer = 0
  private endTimer = 0
  private fallbackCheckTimer = 0
  private smoothedRms = 0
  private active = false
  private runId = 0

  private ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      const Ctor =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      this.ctx = new Ctor()
    }
    return this.ctx
  }

  private tryResumeContext(ctx: AudioContext): Promise<boolean> {
    if (ctx.state === 'running') return Promise.resolve(true)
    return new Promise<boolean>((resolve) => {
      let settled = false
      const done = (ok: boolean) => {
        if (settled) return
        settled = true
        resolve(ok)
      }
      const timer = window.setTimeout(() => done(ctx.state === 'running'), 140)
      ctx
        .resume()
        .then(() => {
          window.clearTimeout(timer)
          done(ctx.state === 'running')
        })
        .catch(() => {
          window.clearTimeout(timer)
          done(false)
        })
    })
  }

  async unlock(): Promise<boolean> {
    const ctx = this.ensureContext()
    const ok = await this.tryResumeContext(ctx)
    if (ok && this.session && this.session.autoplayBlocked) {
      this.session.autoplayBlocked = false
      this.flushPendingBuffers(this.session)
    }
    return ok
  }

  prefetchTtsToken() {
    this.getTtsToken(false).catch(() => {})
  }

  private async getTtsToken(forceRefresh = false): Promise<CachedTtsToken> {
    const now = Date.now()
    if (!forceRefresh && this.cachedTtsToken && this.cachedTtsToken.expiresAtMs - now > 45_000) {
      return this.cachedTtsToken
    }
    if (!forceRefresh && this.tokenPromise) {
      return this.tokenPromise
    }
    const p = api
      .createTtsToken()
      .then((res) => {
        const parsedExp = res.expiresAt ? Date.parse(res.expiresAt) : NaN
        const expiresAtMs = Number.isFinite(parsedExp) ? parsedExp : Date.now() + 240_000
        const cached: CachedTtsToken = {
          apiKey: res.apiKey,
          wsUrl: res.wsUrl || 'wss://tts-rt.soniox.com/tts-websocket',
          model: res.model || 'tts-rt-v2',
          sampleRate: Number(res.sampleRate) || 24000,
          expiresAtMs,
        }
        this.cachedTtsToken = cached
        return cached
      })
      .finally(() => {
        if (this.tokenPromise === p) this.tokenPromise = null
      })
    this.tokenPromise = p
    return p
  }

  stop() {
    this.runId += 1
    this.active = false
    if (this.rafId) {
      cancelAnimationFrame(this.rafId)
      this.rafId = 0
    }
    if (this.synthTimer) {
      window.clearInterval(this.synthTimer)
      this.synthTimer = 0
    }
    if (this.endTimer) {
      window.clearTimeout(this.endTimer)
      this.endTimer = 0
    }
    if (this.fallbackCheckTimer) {
      window.clearTimeout(this.fallbackCheckTimer)
      this.fallbackCheckTimer = 0
    }
    if (this.streamAbort) {
      try {
        this.streamAbort.abort()
      } catch {
        // ignore
      }
      this.streamAbort = null
    }
    if (this.activeWs) {
      try {
        if (this.activeWs.readyState === WebSocket.OPEN && this.activeStreamId) {
          this.activeWs.send(JSON.stringify({ stream_id: this.activeStreamId, cancel: true }))
        }
        this.activeWs.onopen = null
        this.activeWs.onmessage = null
        this.activeWs.onerror = null
        this.activeWs.onclose = null
        this.activeWs.close()
      } catch {
        // ignore
      }
      this.activeWs = null
      this.activeStreamId = ''
    }
    if (this.session) {
      for (const src of this.session.scheduledSources) {
        try {
          src.onended = null
          src.stop()
          src.disconnect()
        } catch {
          // already stopped
        }
      }
      this.session.scheduledSources.clear()
      this.session.pendingBuffers = []
      try {
        this.session.analyser.disconnect()
      } catch {
        // ignore
      }
      this.session = null
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    this.smoothedRms = 0
  }

  private createSession(
    runId: number,
    params: { text: string; speed: number; sampleRate: number },
    callbacks: PlaySpeechCallbacks
  ): StreamingSession {
    const ctx = this.ensureContext()
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 256
    analyser.smoothingTimeConstant = 0.55
    analyser.connect(ctx.destination)

    const session: StreamingSession = {
      runId,
      text: params.text,
      speed: Math.min(1.3, Math.max(0.7, Number(params.speed) || 1.08)),
      sampleRate: params.sampleRate,
      startedAt: performance.now(),
      callbacks,
      analyser,
      timeData: new Uint8Array(new ArrayBuffer(analyser.fftSize)),
      freqData: new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount)),
      leftoverByte: null,
      scheduledSources: new Set(),
      pendingBuffers: [],
      charTimeline: [],
      timelineText: '',
      playbackStarted: false,
      autoplayBlocked: false,
      streamOriginTime: 0,
      nextPlayTime: 0,
      driftSec: 0,
      totalScheduledSec: 0,
      streamEnded: false,
      lastCaption: '',
      receivedAudio: false,
    }
    this.session = session
    return session
  }

  private scheduleAudioBuffer(session: StreamingSession, audioBuf: AudioBuffer) {
    if (!this.active || this.runId !== session.runId || !this.ctx) return
    const ctx = this.ctx

    if (!session.playbackStarted) {
      session.playbackStarted = true
      session.streamOriginTime = ctx.currentTime + 0.035
      session.nextPlayTime = session.streamOriginTime
      session.driftSec = 0
      this.startPump(session)
    } else if (session.nextPlayTime < ctx.currentTime + 0.01) {
      const target = ctx.currentTime + 0.02
      session.driftSec += target - session.nextPlayTime
      session.nextPlayTime = target
    }

    const src = ctx.createBufferSource()
    src.buffer = audioBuf
    src.connect(session.analyser)
    session.scheduledSources.add(src)
    const startAt = session.nextPlayTime
    session.nextPlayTime += audioBuf.duration
    session.totalScheduledSec += audioBuf.duration

    src.onended = () => {
      session.scheduledSources.delete(src)
      try {
        src.disconnect()
      } catch {
        // ignore
      }
      if (this.active && this.runId === session.runId && session.streamEnded && session.scheduledSources.size === 0) {
        this.finishSession(session)
      }
    }

    src.start(startAt)
  }

  private flushPendingBuffers(session: StreamingSession) {
    if (!this.active || this.runId !== session.runId) return
    const queued = session.pendingBuffers.splice(0, session.pendingBuffers.length)
    for (const buf of queued) {
      this.scheduleAudioBuffer(session, buf)
    }
    if (session.streamEnded && session.scheduledSources.size === 0 && session.receivedAudio) {
      this.finishSession(session)
    }
  }

  private async enqueuePcmBytes(session: StreamingSession, bytes: Uint8Array, transportMode: SpeechTransportMode) {
    if (!this.active || this.runId !== session.runId || !bytes.length) return
    const ctx = this.ensureContext()
    const { buffer, nextLeftover } = pcm16BytesToAudioBuffer(ctx, bytes, session.sampleRate, session.leftoverByte)
    session.leftoverByte = nextLeftover
    if (!buffer) return

    if (!session.receivedAudio) {
      session.receivedAudio = true
      const ttfbMs = Math.round(performance.now() - session.startedAt)
      session.callbacks.onTransport?.(transportMode, ttfbMs)
      const running = await this.tryResumeContext(ctx)
      if (!this.active || this.runId !== session.runId) return
      if (!running) {
        session.autoplayBlocked = true
        session.pendingBuffers.push(buffer)
        session.callbacks.onAutoplayBlocked?.()
        return
      }
    }

    if (session.autoplayBlocked || ctx.state !== 'running') {
      session.pendingBuffers.push(buffer)
      return
    }
    this.scheduleAudioBuffer(session, buffer)
  }

  private startPump(session: StreamingSession) {
    if (this.rafId) cancelAnimationFrame(this.rafId)

    const pump = () => {
      if (!this.active || this.runId !== session.runId || !this.ctx) return
      const ctx = this.ctx
      session.analyser.getByteTimeDomainData(session.timeData)
      session.analyser.getByteFrequencyData(session.freqData)

      let sumSq = 0
      for (let i = 0; i < session.timeData.length; i += 1) {
        const v = (session.timeData[i] - 128) / 128
        sumSq += v * v
      }
      const rms = Math.min(1, Math.sqrt(sumSq / session.timeData.length) * 3.5)
      this.smoothedRms = rms > this.smoothedRms ? this.smoothedRms * 0.35 + rms * 0.65 : this.smoothedRms * 0.72 + rms * 0.28

      const bands: number[] = []
      const step = Math.max(1, Math.floor(session.freqData.length / 18))
      for (let b = 0; b < 12; b += 1) {
        const v = session.freqData[b * step + 1] / 255
        bands.push(Math.min(1, v * 1.25))
      }

      const mouthLevel =
        this.smoothedRms < 0.055 ? 0 :
        this.smoothedRms < 0.16 ? 1 :
        this.smoothedRms < 0.33 ? 2 :
        this.smoothedRms < 0.54 ? 3 : 4

      session.callbacks.onFrame({ rms: this.smoothedRms, mouthLevel, bands })

      // Real-time subtitle synchronization
      if (session.playbackStarted && session.callbacks.onCaption) {
        const elapsed = Math.max(0, ctx.currentTime - session.streamOriginTime - session.driftSec)
        let caption = ''
        if (session.charTimeline.length > 0) {
          let revealedChars = 0
          const leadSec = 0.06
          for (let i = 0; i < session.charTimeline.length; i += 1) {
            if (session.charTimeline[i].start <= elapsed + leadSec) {
              revealedChars = i + 1
            } else {
              break
            }
          }
          if (revealedChars > 0) {
            caption = captionWindowForSpokenText(session.timelineText, revealedChars, 46)
          }
        } else if (elapsed > 0) {
          const estCharsPerSec = 14.2 * session.speed
          const estTotalSec = Math.max(session.totalScheduledSec, session.text.length / estCharsPerSec, 0.8)
          const ratio = Math.min(1, elapsed / estTotalSec)
          const revealedChars = Math.max(1, Math.ceil(session.text.length * ratio))
          caption = captionWindowForSpokenText(session.text, revealedChars, 46)
        }
        if (caption && caption !== session.lastCaption) {
          session.lastCaption = caption
          session.callbacks.onCaption(caption)
        }
      }

      this.rafId = requestAnimationFrame(pump)
    }

    this.rafId = requestAnimationFrame(pump)
  }

  private finishSession(session: StreamingSession) {
    if (!this.active || this.runId !== session.runId) return
    this.active = false
    if (this.rafId) {
      cancelAnimationFrame(this.rafId)
      this.rafId = 0
    }
    // Reveal the very last word cleanly if timestamps trailed slightly
    if (session.callbacks.onCaption) {
      const finalSource = session.timelineText || session.text
      const finalCap = captionWindowForSpokenText(finalSource, finalSource.length, 46)
      if (finalCap && finalCap !== session.lastCaption) {
        session.lastCaption = finalCap
        session.callbacks.onCaption(finalCap)
      }
    }
    this.smoothedRms = 0
    session.callbacks.onFrame({ rms: 0, mouthLevel: 0, bands: Array(12).fill(0) })
    try {
      session.analyser.disconnect()
    } catch {
      // ignore
    }
    if (this.session === session) this.session = null
    session.callbacks.onEnd()
  }

  private async playViaSonioxWebSocket(
    runId: number,
    params: { text: string; voice: string; speed: number; language: string },
    callbacks: PlaySpeechCallbacks,
    retryWithFreshToken = true
  ): Promise<void> {
    const token = await this.getTtsToken(!retryWithFreshToken)
    if (!this.active || this.runId !== runId) return

    const sampleRate = token.sampleRate || 24000
    const session = this.createSession(runId, { text: params.text, speed: params.speed, sampleRate }, callbacks)
    const streamId = `sl-${runId}-${Math.random().toString(36).slice(2, 7)}`
    this.activeStreamId = streamId

    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(token.wsUrl, ['soniox-api-key', token.apiKey])
      this.activeWs = ws
      let settled = false
      let firstAudioReceived = false

      const finishPromise = (err?: Error) => {
        if (settled) return
        settled = true
        window.clearTimeout(openTimeout)
        window.clearTimeout(firstAudioTimeout)
        if (err) reject(err)
        else resolve()
      }

      const openTimeout = window.setTimeout(() => {
        try {
          ws.close()
        } catch {
          // ignore
        }
        finishPromise(new Error('Timeout apertura WebSocket Soniox TTS'))
      }, 6500)

      let firstAudioTimeout = 0

      ws.onopen = () => {
        if (!this.active || this.runId !== runId) {
          ws.close()
          return finishPromise()
        }
        window.clearTimeout(openTimeout)
        firstAudioTimeout = window.setTimeout(() => {
          if (!firstAudioReceived) {
            try {
              ws.close()
            } catch {
              // ignore
            }
            finishPromise(new Error('Timeout primo chunk audio Soniox TTS'))
          }
        }, 9000)

        const clampedSpeed = Number(Math.min(1.3, Math.max(0.7, Number(params.speed) || 1.08)).toFixed(2))
        ws.send(
          JSON.stringify({
            stream_id: streamId,
            model: token.model || 'tts-rt-v2',
            language: params.language || 'it',
            voice: params.voice || 'Giulia',
            audio_format: 'pcm_s16le',
            sample_rate: sampleRate,
            speed: clampedSpeed,
            return_timestamps: true,
          })
        )

        const chunks = splitTextForRealtimeTts(params.text)
        chunks.forEach((chunk, idx) => {
          ws.send(
            JSON.stringify({
              stream_id: streamId,
              text: chunk,
              text_end: idx === chunks.length - 1,
            })
          )
        })
      }

      ws.onmessage = (event) => {
        if (!this.active || this.runId !== runId) return
        try {
          const msg = JSON.parse(String(event.data || '{}'))
          if (msg.error_code || msg.error_message || msg.error_type) {
            const code = Number(msg.error_code) || 500
            const textErr = String(msg.error_message || msg.error_type || `Soniox WS ${code}`)
            if (code === 401 || code === 403) {
              this.cachedTtsToken = null
            }
            try {
              ws.close()
            } catch {
              // ignore
            }
            if (!firstAudioReceived) {
              return finishPromise(new Error(`Soniox WS ${code}: ${textErr}`))
            }
            session.streamEnded = true
            if (session.scheduledSources.size === 0 && !session.autoplayBlocked) {
              this.finishSession(session)
            }
            return
          }

          if (msg.timestamps && Array.isArray(msg.timestamps.characters)) {
            const chars: string[] = msg.timestamps.characters
            const starts: number[] = Array.isArray(msg.timestamps.character_start_times_seconds)
              ? msg.timestamps.character_start_times_seconds
              : []
            const ends: number[] = Array.isArray(msg.timestamps.character_end_times_seconds)
              ? msg.timestamps.character_end_times_seconds
              : []
            for (let i = 0; i < chars.length; i += 1) {
              const ch = String(chars[i] ?? '')
              const start = Number(starts[i] ?? 0)
              const end = Number(ends[i] ?? start)
              session.charTimeline.push({ ch, start, end })
              session.timelineText += ch
            }
          }

          if (typeof msg.audio === 'string' && msg.audio.length > 0) {
            if (!firstAudioReceived) {
              firstAudioReceived = true
              window.clearTimeout(firstAudioTimeout)
              finishPromise()
            }
            const bytes = base64ToUint8Array(msg.audio)
            this.enqueuePcmBytes(session, bytes, 'soniox-ws').catch(() => {})
          }

          if (msg.audio_end === true || msg.terminated === true) {
            session.streamEnded = true
            try {
              ws.close()
            } catch {
              // ignore
            }
            if (this.activeWs === ws) {
              this.activeWs = null
              this.activeStreamId = ''
            }
            if (!firstAudioReceived) {
              return finishPromise(new Error('Stream Soniox terminato senza audio'))
            }
            if (session.scheduledSources.size === 0 && !session.autoplayBlocked) {
              this.finishSession(session)
            }
          }
        } catch {
          // ignore malformed frame
        }
      }

      ws.onerror = () => {
        if (!firstAudioReceived) {
          finishPromise(new Error('Errore connessione WebSocket Soniox TTS'))
        }
      }

      ws.onclose = () => {
        if (this.activeWs === ws) {
          this.activeWs = null
          this.activeStreamId = ''
        }
        if (!this.active || this.runId !== runId) {
          return finishPromise()
        }
        if (!firstAudioReceived) {
          return finishPromise(new Error('WebSocket Soniox TTS chiuso prima del primo audio'))
        }
        session.streamEnded = true
        if (session.scheduledSources.size === 0 && !session.autoplayBlocked) {
          this.finishSession(session)
        }
      }
    }).catch(async (err) => {
      if (!this.active || this.runId !== runId) return
      const msg = err instanceof Error ? err.message : String(err)
      if (retryWithFreshToken && /401|403|auth|key/i.test(msg)) {
        this.cachedTtsToken = null
        return this.playViaSonioxWebSocket(runId, params, callbacks, false)
      }
      throw err
    })
  }

  private async playViaHttpPcmStream(
    runId: number,
    params: { text: string; voice: string; speed: number; language: string },
    callbacks: PlaySpeechCallbacks
  ): Promise<void> {
    const abort = new AbortController()
    this.streamAbort = abort
    const res = await api.streamSpeechPcm(
      {
        text: params.text,
        voice: params.voice,
        speed: params.speed,
        language: params.language,
      },
      abort.signal
    )
    if (!this.active || this.runId !== runId) return
    const sampleRate = Number(res.headers.get('X-Sample-Rate')) || 24000
    const session = this.createSession(runId, { text: params.text, speed: params.speed, sampleRate }, callbacks)

    if (!res.body) {
      throw new Error('Stream HTTP PCM vuoto')
    }
    const reader = res.body.getReader()
    try {
      while (this.active && this.runId === runId) {
        const { done, value } = await reader.read()
        if (done) break
        if (value && value.length > 0) {
          await this.enqueuePcmBytes(session, value, 'soniox-http-stream')
        }
      }
    } finally {
      reader.releaseLock()
      if (this.streamAbort === abort) this.streamAbort = null
    }

    if (!this.active || this.runId !== runId) return
    if (!session.receivedAudio) {
      throw new Error('Nessun dato PCM ricevuto dallo stream Soniox')
    }
    session.streamEnded = true
    if (session.scheduledSources.size === 0 && !session.autoplayBlocked) {
      this.finishSession(session)
    }
  }

  async playSoniox(
    params: { text: string; voice: string; speed: number; language: string; useSoniox?: boolean },
    callbacks: PlaySpeechCallbacks
  ): Promise<{ provider: SpeechTransportMode }> {
    this.stop()
    this.active = true
    const myRunId = this.runId

    if (params.useSoniox === false) {
      callbacks.onFallback?.('Soniox non configurato')
      this.playBrowserFallback(myRunId, params.text, params.language, callbacks)
      return { provider: 'browser-fallback' }
    }

    // Primary: direct Soniox Real-Time TTS WebSocket (lowest latency + char timestamps)
    try {
      await this.playViaSonioxWebSocket(myRunId, params, callbacks)
      return { provider: 'soniox-ws' }
    } catch (wsError) {
      if (!this.active || this.runId !== myRunId) return { provider: 'soniox-ws' }
      // Clean up partial session before trying HTTP PCM stream fallback
      if (this.session) {
        try {
          this.session.analyser.disconnect()
        } catch {
          // ignore
        }
        this.session = null
      }
      // Secondary: backend HTTP PCM streaming (zero full-file wait)
      try {
        await this.playViaHttpPcmStream(myRunId, params, callbacks)
        return { provider: 'soniox-http-stream' }
      } catch (streamError) {
        if (!this.active || this.runId !== myRunId) return { provider: 'soniox-http-stream' }
        const msg =
          streamError instanceof Error
            ? streamError.message
            : wsError instanceof Error
              ? wsError.message
              : 'Soniox non disponibile'
        callbacks.onFallback?.(msg)
        this.playBrowserFallback(myRunId, params.text, params.language, callbacks)
        return { provider: 'browser-fallback' }
      }
    }
  }

  private playBrowserFallback(
    runId: number,
    text: string,
    language: string,
    callbacks: PlaySpeechCallbacks
  ) {
    let phase = 0
    const startedAt = performance.now()
    const estimatedMs = Math.max(2400, Math.min(14000, text.length * 52))
    let lastCaption = ''
    let boundaryDriven = false

    const emitProgressiveCaption = (revealedChars: number) => {
      if (!callbacks.onCaption) return
      const cap = captionWindowForSpokenText(text, revealedChars, 46)
      if (cap && cap !== lastCaption) {
        lastCaption = cap
        callbacks.onCaption(cap)
      }
    }

    const startAnim = () => {
      callbacks.onTransport?.('browser-fallback')
      this.synthTimer = window.setInterval(() => {
        if (!this.active || this.runId !== runId) return
        phase += 0.42
        const pulse = Math.abs(Math.sin(phase) * Math.cos(phase * 0.47))
        const rms = Math.min(1, 0.12 + pulse * 0.72)
        const mouthLevel = rms < 0.16 ? 1 : rms < 0.36 ? 2 : rms < 0.62 ? 3 : 4
        const bands = Array.from({ length: 12 }, (_, idx) =>
          Math.max(0.08, Math.min(1, rms * (0.6 + 0.5 * Math.sin(phase + idx * 0.6))))
        )
        callbacks.onFrame({ rms, mouthLevel, bands })
        if (!boundaryDriven) {
          const ratio = Math.min(1, (performance.now() - startedAt) / estimatedMs)
          emitProgressiveCaption(Math.max(1, Math.ceil(text.length * ratio)))
        }
      }, 65)
    }

    const finish = () => {
      if (!this.active || this.runId !== runId) return
      this.active = false
      if (this.synthTimer) window.clearInterval(this.synthTimer)
      this.synthTimer = 0
      emitProgressiveCaption(text.length)
      callbacks.onFrame({ rms: 0, mouthLevel: 0, bands: Array(12).fill(0) })
      callbacks.onEnd()
    }

    const runTimedFallback = () => {
      if (!this.active || this.runId !== runId) return
      if (!this.synthTimer) startAnim()
      if (!this.endTimer) {
        this.endTimer = window.setTimeout(finish, estimatedMs)
      }
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      let spokenStarted = false
      const utter = new SpeechSynthesisUtterance(text)
      utter.lang = language === 'en' ? 'en-US' : 'it-IT'
      utter.rate = 1.05
      const voices = window.speechSynthesis.getVoices()
      const preferred = voices.find((v) => v.lang.toLowerCase().startsWith(language === 'en' ? 'en' : 'it'))
      if (preferred) utter.voice = preferred
      utter.onstart = () => {
        spokenStarted = true
        if (!this.synthTimer) startAnim()
        emitProgressiveCaption(1)
      }
      utter.onboundary = (e) => {
        if (typeof e.charIndex === 'number') {
          boundaryDriven = true
          emitProgressiveCaption(e.charIndex + 1)
        }
      }
      utter.onend = () => {
        if (spokenStarted) finish()
        else runTimedFallback()
      }
      utter.onerror = () => {
        if (spokenStarted) finish()
        else runTimedFallback()
      }
      try {
        window.speechSynthesis.speak(utter)
      } catch {
        runTimedFallback()
      }
      this.fallbackCheckTimer = window.setTimeout(() => {
        if (this.active && this.runId === runId && !spokenStarted) runTimedFallback()
      }, 350)
    } else {
      runTimedFallback()
    }
  }
}

function downsampleToInt16(input: Float32Array, inputRate: number, targetRate = 16000): Int16Array {
  if (inputRate === targetRate) {
    const out = new Int16Array(input.length)
    for (let i = 0; i < input.length; i += 1) {
      const s = Math.max(-1, Math.min(1, input[i]))
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff
    }
    return out
  }
  const ratio = inputRate / targetRate
  const newLength = Math.max(1, Math.round(input.length / ratio))
  const out = new Int16Array(newLength)
  let offsetResult = 0
  let offsetBuffer = 0
  while (offsetResult < newLength) {
    const nextOffsetBuffer = Math.min(input.length, Math.round((offsetResult + 1) * ratio))
    let accum = 0
    let count = 0
    for (let i = offsetBuffer; i < nextOffsetBuffer; i += 1) {
      accum += input[i]
      count += 1
    }
    const sample = count > 0 ? Math.max(-1, Math.min(1, accum / count)) : 0
    out[offsetResult] = sample < 0 ? sample * 0x8000 : sample * 0x7fff
    offsetResult += 1
    offsetBuffer = nextOffsetBuffer
  }
  return out
}

export type MicMode = 'off' | 'soniox-rt' | 'soniox-chunk'

export interface MicCallbacks {
  onModeChange: (mode: MicMode, note?: string) => void
  onLevel: (level: number) => void
  onInterim: (text: string, speaker: string) => void
  onFinalUtterance: (speaker: string, text: string, source: 'soniox-rt' | 'soniox-async') => void
  onError: (message: string) => void
}

export class SonioxMicController {
  private stream: MediaStream | null = null
  private ctx: AudioContext | null = null
  private processor: ScriptProcessorNode | null = null
  private silentSink: GainNode | null = null
  private ws: WebSocket | null = null
  private recorder: MediaRecorder | null = null
  private chunkTimer = 0
  private flushTimer = 0
  private echoGated = false
  private running = false
  private finalBuffer = ''
  private currentSpeaker = 'Palco'
  private callbacks: MicCallbacks

  constructor(callbacks: MicCallbacks) {
    this.callbacks = callbacks
  }

  setEchoGate(gated: boolean) {
    this.echoGated = gated
    if (gated) {
      this.callbacks.onLevel(0)
      this.callbacks.onInterim('', this.currentSpeaker)
    }
  }

  async start() {
    this.stop()
    this.running = true
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })
    } catch (error) {
      this.running = false
      const msg = error instanceof Error ? error.message : 'Permesso microfono negato.'
      this.callbacks.onError(`Microfono non disponibile: ${msg}`)
      this.callbacks.onModeChange('off')
      return
    }

    try {
      const token = await api.createSttToken()
      if (!this.running) return
      await this.startRealtimeWebSocket(token)
    } catch (error) {
      if (!this.running) return
      const msg = error instanceof Error ? error.message : 'Token Soniox RT non disponibile'
      if (msg.includes('503') || msg.includes('non configurata')) {
        this.callbacks.onError(msg)
        this.stop()
        return
      }
      this.callbacks.onModeChange('soniox-chunk', 'Fallback chunk async attivo')
      this.startChunkFallback()
    }
  }

  private async startRealtimeWebSocket(token: { apiKey: string; wsUrl: string; model: string }) {
    const ws = new WebSocket(token.wsUrl, ['soniox-api-key', token.apiKey])
    this.ws = ws

    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('Timeout connessione Soniox RT')), 8000)
      ws.onopen = () => {
        window.clearTimeout(timeout)
        ws.send(
          JSON.stringify({
            model: token.model || 'stt-rt-v6',
            audio_format: 'pcm_s16le',
            sample_rate: 16000,
            num_channels: 1,
            language_hints: ['it', 'en'],
            enable_language_identification: true,
            enable_speaker_diarization: true,
            enable_endpoint_detection: true,
            context: {
              general: [
                { key: 'event', value: 'GL!TCH Society Ragusa Prima Classe' },
                { key: 'topic', value: 'Intelligenza Artificiale, Terminator, Sarah Connor, etica, delega, privacy' },
              ],
              terms: [
                'Sarah Connor',
                'Skynet',
                'Terminator',
                'Cyberdyne',
                'GL!TCH Society',
                'Prima Classe',
                'Ragusa',
                'Cora',
                'Soniox',
                'John Connor',
                'Kyle Reese',
                'Cameron',
                'John Henry',
                'Miles Dyson',
              ],
            },
          })
        )
        resolve()
      }
      ws.onerror = () => {
        window.clearTimeout(timeout)
        reject(new Error('Errore WebSocket Soniox RT'))
      }
    })

    if (!this.running || !this.stream) return
    this.callbacks.onModeChange('soniox-rt', 'Soniox RT streaming attivo')

    const Ctor =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctor()
    this.ctx = ctx
    const source = ctx.createMediaStreamSource(this.stream)
    const processor = ctx.createScriptProcessor(4096, 1, 1)
    this.processor = processor

    processor.onaudioprocess = (event) => {
      if (!this.running) return
      const input = event.inputBuffer.getChannelData(0)
      if (this.echoGated) {
        this.callbacks.onLevel(0)
        return
      }
      let sum = 0
      for (let i = 0; i < input.length; i += 1) sum += input[i] * input[i]
      const level = Math.min(1, Math.sqrt(sum / input.length) * 4.5)
      this.callbacks.onLevel(level)

      if (ws.readyState === WebSocket.OPEN) {
        const pcm = downsampleToInt16(input, ctx.sampleRate, 16000)
        ws.send(pcm.buffer)
      }
    }

    const silentSink = ctx.createGain()
    silentSink.gain.value = 0
    this.silentSink = silentSink
    source.connect(processor)
    processor.connect(silentSink)
    silentSink.connect(ctx.destination)

    ws.onmessage = (event) => {
      if (!this.running) return
      try {
        const payload = JSON.parse(String(event.data || '{}'))
        if (payload.error_message) {
          this.callbacks.onError(`Soniox RT: ${payload.error_message}`)
          return
        }
        const tokens = Array.isArray(payload.tokens) ? payload.tokens : []
        let nonFinal = ''
        let hitEndpoint = false
        for (const tok of tokens) {
          const text = String(tok.text || '')
          if (text === '<end>') {
            hitEndpoint = true
            continue
          }
          if (tok.speaker) this.currentSpeaker = `Speaker ${tok.speaker}`
          if (tok.is_final) {
            this.finalBuffer += text
          } else {
            nonFinal += text
          }
        }
        const preview = `${this.finalBuffer}${nonFinal}`.trim()
        this.callbacks.onInterim(preview, this.currentSpeaker)

        if (hitEndpoint || this.finalBuffer.trim().length >= 180) {
          this.flushFinal('soniox-rt')
        } else if (this.finalBuffer.trim().length > 0) {
          if (this.flushTimer) window.clearTimeout(this.flushTimer)
          this.flushTimer = window.setTimeout(() => this.flushFinal('soniox-rt'), 2400)
        }
      } catch {
        // Ignore malformed frame
      }
    }

    ws.onclose = () => {
      if (this.running) {
        this.flushFinal('soniox-rt')
        this.callbacks.onModeChange('soniox-chunk', 'WS chiuso — passo a chunk async')
        this.startChunkFallback()
      }
    }
  }

  private flushFinal(source: 'soniox-rt' | 'soniox-async') {
    if (this.flushTimer) {
      window.clearTimeout(this.flushTimer)
      this.flushTimer = 0
    }
    const text = this.finalBuffer.replace(/\s+/g, ' ').trim()
    this.finalBuffer = ''
    this.callbacks.onInterim('', this.currentSpeaker)
    if (text.length >= 2) {
      this.callbacks.onFinalUtterance(this.currentSpeaker, text, source)
    }
  }

  private startChunkFallback() {
    if (!this.stream || !this.running) return
    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : 'audio/webm'
    const recordSlice = () => {
      if (!this.running || !this.stream) return
      if (this.echoGated) {
        this.chunkTimer = window.setTimeout(recordSlice, 1200)
        return
      }
      const chunks: Blob[] = []
      const rec = new MediaRecorder(this.stream, { mimeType })
      this.recorder = rec
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data)
      }
      rec.onstop = async () => {
        if (!this.running) return
        if (!this.echoGated && chunks.length > 0) {
          const blob = new Blob(chunks, { type: mimeType })
          if (blob.size > 1500) {
            try {
              const res = await api.transcribeChunk(blob, 'room.webm')
              if (res.text) {
                this.callbacks.onFinalUtterance(res.speaker || 'Palco', res.text, 'soniox-async')
              }
            } catch (error) {
              this.callbacks.onError(error instanceof Error ? error.message : 'Errore trascrizione chunk')
            }
          }
        }
        if (this.running) recordSlice()
      }
      rec.start()
      this.chunkTimer = window.setTimeout(() => {
        if (rec.state === 'recording') rec.stop()
      }, 6000)
    }
    recordSlice()
  }

  stop() {
    this.running = false
    this.flushFinal('soniox-rt')
    if (this.chunkTimer) {
      window.clearTimeout(this.chunkTimer)
      this.chunkTimer = 0
    }
    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        this.recorder.stop()
      } catch {
        // ignore
      }
    }
    this.recorder = null
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) this.ws.send('')
        this.ws.close()
      } catch {
        // ignore
      }
      this.ws = null
    }
    if (this.processor) {
      this.processor.disconnect()
      this.processor = null
    }
    if (this.silentSink) {
      this.silentSink.disconnect()
      this.silentSink = null
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {})
      this.ctx = null
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop())
      this.stream = null
    }
    this.callbacks.onLevel(0)
    this.callbacks.onInterim('', this.currentSpeaker)
    this.callbacks.onModeChange('off')
  }
}
