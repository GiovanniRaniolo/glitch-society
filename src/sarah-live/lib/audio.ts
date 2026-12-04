import { api } from './api'

export interface SpeechTelemetryFrame {
  rms: number
  mouthLevel: number
  bands: number[]
}

export class SarahVoicePlayer {
  private ctx: AudioContext | null = null
  private source: AudioBufferSourceNode | null = null
  private analyser: AnalyserNode | null = null
  private rafId = 0
  private synthTimer = 0
  private endTimer = 0
  private fallbackCheckTimer = 0
  private smoothedRms = 0
  private active = false

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      this.ctx = new Ctor()
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  stop() {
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
    if (this.source) {
      try {
        this.source.onended = null
        this.source.stop()
      } catch {
        // already stopped
      }
      this.source.disconnect()
      this.source = null
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    this.smoothedRms = 0
  }

  async playSoniox(
    params: { text: string; voice: string; speed: number; language: string; useSoniox?: boolean },
    callbacks: {
      onFrame: (frame: SpeechTelemetryFrame) => void
      onEnd: () => void
      onFallback?: (reason: string) => void
    }
  ): Promise<{ provider: 'soniox' | 'browser-fallback' }> {
    this.stop()
    this.active = true

    if (params.useSoniox === false) {
      callbacks.onFallback?.("Soniox non configurato")
      this.playBrowserFallback(params.text, params.language, callbacks)
      return { provider: "browser-fallback" }
    }

    try {
      const arrayBuf = await api.synthesizeSpeech(params)
      if (!this.active) return { provider: 'soniox' }
      const ctx = this.ensureContext()
      const decoded = await ctx.decodeAudioData(arrayBuf.slice(0))
      if (!this.active) return { provider: 'soniox' }

      const src = ctx.createBufferSource()
      src.buffer = decoded
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      analyser.smoothingTimeConstant = 0.55
      src.connect(analyser)
      analyser.connect(ctx.destination)

      this.source = src
      this.analyser = analyser

      const timeData = new Uint8Array(analyser.fftSize)
      const freqData = new Uint8Array(analyser.frequencyBinCount)

      const pump = () => {
        if (!this.active || !this.analyser) return
        this.analyser.getByteTimeDomainData(timeData)
        this.analyser.getByteFrequencyData(freqData)
        let sumSq = 0
        for (let i = 0; i < timeData.length; i += 1) {
          const v = (timeData[i] - 128) / 128
          sumSq += v * v
        }
        const rms = Math.min(1, Math.sqrt(sumSq / timeData.length) * 3.4)
        this.smoothedRms = rms > this.smoothedRms ? this.smoothedRms * 0.35 + rms * 0.65 : this.smoothedRms * 0.72 + rms * 0.28

        const bands: number[] = []
        const step = Math.max(1, Math.floor(freqData.length / 18))
        for (let b = 0; b < 12; b += 1) {
          const v = freqData[b * step + 1] / 255
          bands.push(Math.min(1, v * 1.25))
        }

        const mouthLevel =
          this.smoothedRms < 0.055 ? 0 :
          this.smoothedRms < 0.16 ? 1 :
          this.smoothedRms < 0.33 ? 2 :
          this.smoothedRms < 0.54 ? 3 : 4

        callbacks.onFrame({ rms: this.smoothedRms, mouthLevel, bands })
        this.rafId = requestAnimationFrame(pump)
      }

      src.onended = () => {
        if (!this.active) return
        this.active = false
        cancelAnimationFrame(this.rafId)
        callbacks.onFrame({ rms: 0, mouthLevel: 0, bands: Array(12).fill(0) })
        callbacks.onEnd()
      }

      src.start(0)
      this.rafId = requestAnimationFrame(pump)
      return { provider: 'soniox' }
    } catch (error) {
      if (!this.active) return { provider: 'soniox' }
      const msg = error instanceof Error ? error.message : 'Soniox non disponibile'
      callbacks.onFallback?.(msg)
      this.playBrowserFallback(params.text, params.language, callbacks)
      return { provider: 'browser-fallback' }
    }
  }

  private playBrowserFallback(
    text: string,
    language: string,
    callbacks: { onFrame: (frame: SpeechTelemetryFrame) => void; onEnd: () => void }
  ) {
    let phase = 0
    const startAnim = () => {
      this.synthTimer = window.setInterval(() => {
        if (!this.active) return
        phase += 0.42
        const pulse = Math.abs(Math.sin(phase) * Math.cos(phase * 0.47))
        const rms = Math.min(1, 0.12 + pulse * 0.72)
        const mouthLevel = rms < 0.16 ? 1 : rms < 0.36 ? 2 : rms < 0.62 ? 3 : 4
        const bands = Array.from({ length: 12 }, (_, idx) => Math.max(0.08, Math.min(1, rms * (0.6 + 0.5 * Math.sin(phase + idx * 0.6)))))
        callbacks.onFrame({ rms, mouthLevel, bands })
      }, 65)
    }

    const finish = () => {
      if (!this.active) return
      this.active = false
      if (this.synthTimer) window.clearInterval(this.synthTimer)
      this.synthTimer = 0
      callbacks.onFrame({ rms: 0, mouthLevel: 0, bands: Array(12).fill(0) })
      callbacks.onEnd()
    }

    const estimatedMs = Math.max(2400, Math.min(10000, text.length * 48))
    const runTimedFallback = () => {
      if (!this.active) return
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
        if (this.active && !spokenStarted) runTimedFallback()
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
  onInterim: (text: string) => void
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
      this.callbacks.onInterim('')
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

    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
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
        this.callbacks.onInterim(preview)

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
    this.callbacks.onInterim('')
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
    this.callbacks.onInterim('')
    this.callbacks.onModeChange('off')
  }
}
