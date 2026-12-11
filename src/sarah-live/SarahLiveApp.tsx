import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { PasswordGate } from './components/PasswordGate'
import { RegiaPanel } from './components/RegiaPanel'
import { StageView } from './components/StageView'
import { api, ApiError } from './lib/api'
import { SarahVoicePlayer, SonioxMicController, type MicMode } from './lib/audio'
import { captionWindowForLiveRoom } from './lib/captions'
import { playBlinkPing, playFloorGrantedChirp, playKillSwitchCut } from './lib/soundFx'
import type { AudioTelemetry, BrochureShowcaseMode, Capabilities, LiveCaption, LiveSessionState, VoiceOption } from './types'

const ZERO_TELEMETRY: AudioTelemetry = {
  speaking: false,
  mouthLevel: 0,
  rms: 0,
  micLevel: 0,
  bands: Array(12).fill(0),
}

export default function App() {
  const query = useMemo(() => new URLSearchParams(window.location.search), [])
  const viewMode = query.get('mode') || 'stage' // 'stage' | 'regia' | 'pure'
  const isRegiaStandalone = viewMode === 'regia'
  const isPureStage = viewMode === 'pure'

  const [authChecked, setAuthChecked] = useState(false)
  const [authenticated, setAuthenticated] = useState(false)
  const [passwordConfigured, setPasswordConfigured] = useState(true)
  const [state, setState] = useState<LiveSessionState | null>(null)
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null)
  const [voices, setVoices] = useState<VoiceOption[]>([
    { id: 'Giulia', name: 'Giulia', gender: 'female', language: 'it', description: 'Italian female' },
    { id: 'Valeria', name: 'Valeria', gender: 'female', language: 'it', description: 'Italian female' },
  ])
  const [regiaOpen, setRegiaOpen] = useState(isRegiaStandalone)
  const [audioEnabled, setAudioEnabled] = useState(!isRegiaStandalone)
  const [audioBlocked, setAudioBlocked] = useState(false)
  const [micMode, setMicMode] = useState<MicMode>('off')
  const [micNote, setMicNote] = useState('')
  const [interimText, setInterimText] = useState('')
  const [localCaption, setLocalCaption] = useState<LiveCaption | null>(null)
  const [telemetry, setTelemetry] = useState<AudioTelemetry>(ZERO_TELEMETRY)
  const [busyAction, setBusyAction] = useState('')
  const [notice, setNotice] = useState('')
  const [reducedMotion, setReducedMotion] = useState(false)

  const playerRef = useRef<SarahVoicePlayer | null>(null)
  const micRef = useRef<SonioxMicController | null>(null)
  const stateRef = useRef<LiveSessionState | null>(null)
  const lastPlayedSpeechIdRef = useRef<string>('')
  const lastBlinkIdRef = useRef<string>('')
  const lastKillAtRef = useRef<number>(0)
  const lastEvaluatedCountRef = useRef<number>(0)
  const lastEvalAtRef = useRef<number>(0)
  const syncChannelRef = useRef<BroadcastChannel | null>(null)
  const captionHideTimerRef = useRef<number>(0)
  const lastServerCaptionPushRef = useRef<number>(0)

  stateRef.current = state

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReducedMotion(mq.matches)
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const clearCaptionHideTimer = useCallback(() => {
    if (captionHideTimerRef.current) {
      window.clearTimeout(captionHideTimerRef.current)
      captionHideTimerRef.current = 0
    }
  }, [])

  const broadcastCaption = useCallback((caption: LiveCaption | null, pushServer = false) => {
    try {
      syncChannelRef.current?.postMessage({ type: 'live-caption', caption })
    } catch {
      // ignore
    }
    if (pushServer) {
      const now = Date.now()
      if (!caption || now - lastServerCaptionPushRef.current >= 450) {
        lastServerCaptionPushRef.current = now
        api.updateStage({ liveCaption: caption }).catch(() => {})
      }
    }
  }, [])

  const scheduleCaptionHide = useCallback(
    (delayMs: number, syncServer = false) => {
      clearCaptionHideTimer()
      captionHideTimerRef.current = window.setTimeout(() => {
        setLocalCaption(null)
        broadcastCaption(null, syncServer)
      }, delayMs)
    },
    [clearCaptionHideTimer, broadcastCaption]
  )

  const notifyPeers = useCallback(() => {
    try {
      syncChannelRef.current?.postMessage({ type: 'refresh', at: Date.now() })
    } catch {
      // ignore
    }
  }, [])

  const fetchState = useCallback(async () => {
    try {
      const res = await api.getState()
      setState(res.state)
      setCapabilities(res.capabilities)
      return res
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthenticated(false)
      }
      return null
    }
  }, [])

  // Unlock Web Audio Context on first user interaction
  useEffect(() => {
    const handleGesture = () => {
      if (!audioEnabled) return
      playerRef.current
        ?.unlock()
        .then((ok) => {
          if (ok) setAudioBlocked(false)
        })
        .catch(() => {})
    }
    window.addEventListener('pointerdown', handleGesture, { passive: true })
    window.addEventListener('keydown', handleGesture, { passive: true })
    return () => {
      window.removeEventListener('pointerdown', handleGesture)
      window.removeEventListener('keydown', handleGesture)
    }
  }, [audioEnabled])

  // Check auth on mount
  useEffect(() => {
    api
      .authStatus()
      .then((res) => {
        setAuthenticated(res.authenticated)
        setPasswordConfigured(res.configured !== false)
        setAuthChecked(true)
      })
      .catch(() => {
        setAuthChecked(true)
      })
  }, [])

  // Load state, voices, and start sync channel + polling once authenticated
  useEffect(() => {
    if (!authenticated) return
    fetchState()
    api
      .listVoices()
      .then((res) => {
        if (res.voices?.length) setVoices(res.voices)
      })
      .catch(() => {})

    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('sarah-live-sync')
      ch.onmessage = (event) => {
        const msg = event.data
        if (msg && msg.type === 'live-caption') {
          const cap = (msg.caption || null) as LiveCaption | null
          setLocalCaption(cap)
          if (cap) {
            scheduleCaptionHide(4000, false)
          } else {
            clearCaptionHideTimer()
          }
          return
        }
        if (msg && msg.type === 'interim') {
          setInterimText(String(msg.text || ''))
          return
        }
        if (msg && msg.type === 'transcript-reset') {
          setInterimText('')
          clearCaptionHideTimer()
          setLocalCaption(null)
          lastEvaluatedCountRef.current = 0
          lastEvalAtRef.current = 0
          playerRef.current?.stop()
          micRef.current?.setEchoGate(false)
          setTelemetry((prev) => ({ ...prev, speaking: false, mouthLevel: 0, rms: 0, bands: Array(12).fill(0) }))
          fetchState()
          return
        }
        fetchState()
      }
      syncChannelRef.current = ch
    }
    const timer = window.setInterval(fetchState, 1100)
    return () => {
      window.clearInterval(timer)
      syncChannelRef.current?.close()
      syncChannelRef.current = null
    }
  }, [authenticated, fetchState, scheduleCaptionHide, clearCaptionHideTimer])

  // Pre-fetch Soniox TTS temporary key so speech starts with minimal TTFB
  useEffect(() => {
    if (!authenticated || !audioEnabled || !capabilities?.soniox) return
    playerRef.current?.prefetchTtsToken()
  }, [authenticated, audioEnabled, capabilities?.soniox])

  // Cleanup audio & mic on unmount
  useEffect(() => {
    playerRef.current = new SarahVoicePlayer()
    return () => {
      clearCaptionHideTimer()
      playerRef.current?.stop()
      micRef.current?.stop()
    }
  }, [clearCaptionHideTimer])

  // React to Kill Switch across windows
  useEffect(() => {
    if (!state) return
    const killAt = state.stage.killSwitchAt || 0
    if (killAt > lastKillAtRef.current) {
      lastKillAtRef.current = killAt
      playerRef.current?.stop()
      micRef.current?.setEchoGate(false)
      clearCaptionHideTimer()
      setLocalCaption(null)
      setAudioBlocked(false)
      setTelemetry((prev) => ({ ...prev, speaking: false, mouthLevel: 0, rms: 0, bands: Array(12).fill(0) }))
      if (audioEnabled && state.settings.soundFx) playKillSwitchCut()
    }
  }, [state, audioEnabled, clearCaptionHideTimer])

  // Play Blink ping when a new pendingRequest arrives
  useEffect(() => {
    if (!state?.pendingRequest) return
    if (state.pendingRequest.id !== lastBlinkIdRef.current) {
      lastBlinkIdRef.current = state.pendingRequest.id
      if (audioEnabled && state.settings.soundFx) playBlinkPing()
    }
  }, [state?.pendingRequest, state?.settings.soundFx, audioEnabled])

  // Play activeSpeech in real-time streaming on the audio-owning window (Stage by default)
  useEffect(() => {
    const activeSpeech = state?.stage.activeSpeech
    if (!activeSpeech || !playerRef.current) return
    if (!audioEnabled) return
    if (activeSpeech.id === lastPlayedSpeechIdRef.current) return
    lastPlayedSpeechIdRef.current = activeSpeech.id

    clearCaptionHideTimer()
    setAudioBlocked(false)
    micRef.current?.setEchoGate(true)
    if (state.settings.soundFx) playFloorGrantedChirp()

    playerRef.current
      .playSoniox(
        {
          text: activeSpeech.text,
          voice: activeSpeech.voice,
          speed: activeSpeech.speed,
          language: activeSpeech.language,
          useSoniox: Boolean(capabilities?.soniox),
        },
        {
          onTransport: (mode, ttfbMs) => {
            if (mode === 'soniox-ws' && typeof ttfbMs === 'number') {
              setNotice(`Soniox TTS streaming attivo (${ttfbMs} ms).`)
            } else if (mode === 'soniox-http-stream' && typeof ttfbMs === 'number') {
              setNotice(`Soniox TTS PCM stream attivo (${ttfbMs} ms).`)
            }
          },
          onAutoplayBlocked: () => {
            setAudioBlocked(true)
            setNotice('Audio bloccato dal browser: clicca "ATTIVA AUDIO" in alto per far partire Sarah.')
          },
          onFrame: (frame) => {
            setTelemetry((prev) => ({
              ...prev,
              speaking: true,
              mouthLevel: frame.mouthLevel,
              rms: frame.rms,
              bands: frame.bands,
            }))
          },
          onCaption: (captionText) => {
            const cap: LiveCaption = {
              role: 'sarah',
              speaker: 'Sarah Connor',
              text: captionText,
              updatedAt: Date.now(),
            }
            clearCaptionHideTimer()
            setLocalCaption(cap)
            broadcastCaption(cap, true)
          },
          onFallback: (reason) => {
            setNotice(`Voce Soniox non attiva (${reason}) — uso sintesi locale di prova.`)
          },
          onEnd: () => {
            window.setTimeout(() => {
              micRef.current?.setEchoGate(false)
            }, 350)
            setAudioBlocked(false)
            setTelemetry((prev) => ({ ...prev, speaking: false, mouthLevel: 0, rms: 0, bands: Array(12).fill(0) }))
            scheduleCaptionHide(2200, true)
            api
              .updateStage({
                status: micMode !== 'off' ? 'listening' : 'idle',
                clearSpeech: true,
              })
              .then(() => {
                fetchState()
                notifyPeers()
              })
              .catch(() => {})
          },
        }
      )
      .catch(() => {})
  }, [
    state?.stage.activeSpeech,
    state?.settings.soundFx,
    capabilities?.soniox,
    audioEnabled,
    micMode,
    fetchState,
    notifyPeers,
    clearCaptionHideTimer,
    broadcastCaption,
    scheduleCaptionHide,
  ])

  // Keep mic echo-gate aligned even in Regia-standalone tabs when Stage is speaking
  useEffect(() => {
    if (micMode === 'off' || !micRef.current) return
    const activeSpeech = state?.stage.activeSpeech
    const maxEstMs = activeSpeech
      ? Math.min(90_000, Math.max(15_000, (activeSpeech.text?.length || 120) * 140 + 8000))
      : 0
    const remoteSpeaking =
      state?.stage.status === 'speaking' &&
      Boolean(activeSpeech) &&
      Date.now() - Number(activeSpeech?.createdAt || 0) < maxEstMs

    if (telemetry.speaking || remoteSpeaking) {
      micRef.current.setEchoGate(true)
      return
    }
    const timer = window.setTimeout(() => {
      micRef.current?.setEchoGate(false)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [micMode, telemetry.speaking, state?.stage.status, state?.stage.activeSpeech])

  useEffect(() => {
    if (state?.settings.language) {
      micRef.current?.setLanguage(state.settings.language)
    }
  }, [state?.settings.language])

    // Auto-evaluate debate on meaningful stage utterances (ignores 1-word fillers, reacts fast when called "Sarah")
  useEffect(() => {
    if (!state || !capabilities?.llm) return
    if (!state.settings.autoEvaluate) return
    if (micMode === 'off' && !isRegiaStandalone && !regiaOpen) return
    if (state.stage.status === 'speaking' || state.pendingRequest) return

    const roomEntries = state.transcript.filter((t) => t.role !== 'sarah')
    if (roomEntries.length < lastEvaluatedCountRef.current) {
      lastEvaluatedCountRef.current = roomEntries.length
    }
    const newEntries = roomEntries.slice(lastEvaluatedCountRef.current)
    if (newEntries.length === 0) return

    const meaningful = newEntries.filter((e) => {
      const clean = e.text.replace(/\s+/g, ' ').trim()
      if (!clean) return false
      if (/\b(?:sarah|sara)\b/i.test(clean) || clean.includes('?')) return true
      const words = clean.split(/\s+/).filter(Boolean)
      return words.length >= 3 && clean.length >= 12
    })
    if (meaningful.length === 0) return

    const directSarahCall = meaningful.some((e) => /\b(?:sarah|sara)\b/i.test(e.text))
    const totalWords = meaningful.reduce((sum, e) => sum + e.text.trim().split(/\s+/).length, 0)
    const now = Date.now()
    const readyForDirect = directSarahCall && now - lastEvalAtRef.current > 4500
    const readyForSpontaneous = meaningful.length >= 2 && totalWords >= 12 && now - lastEvalAtRef.current > 16000

    if (readyForDirect || readyForSpontaneous) {
      lastEvaluatedCountRef.current = roomEntries.length
      lastEvalAtRef.current = now
      api
        .evaluateDebate({ force: false })
        .then(() => {
          fetchState()
          notifyPeers()
        })
        .catch(() => {})
    }
  }, [state, capabilities?.llm, micMode, isRegiaStandalone, regiaOpen, fetchState, notifyPeers])

  const handleToggleAudio = useCallback(() => {
    setAudioEnabled((prev) => {
      const next = !prev
      if (next) {
        playerRef.current
          ?.unlock()
          .then((ok) => {
            if (ok) setAudioBlocked(false)
          })
          .catch(() => {})
        if (capabilities?.soniox) playerRef.current?.prefetchTtsToken()
      } else {
        playerRef.current?.stop()
        setAudioBlocked(false)
        setTelemetry((t) => ({ ...t, speaking: false, mouthLevel: 0, rms: 0, bands: Array(12).fill(0) }))
      }
      return next
    })
  }, [capabilities?.soniox])

  const handleUnlockAudio = useCallback(() => {
    playerRef.current
      ?.unlock()
      .then((ok) => {
        if (ok) {
          setAudioBlocked(false)
          setNotice('Audio sbloccato.')
        }
      })
      .catch(() => {})
  }, [])

  const handleToggleMic = useCallback(async () => {
    if (micMode !== 'off') {
      micRef.current?.stop()
      setMicMode('off')
      setMicNote('')
      setInterimText('')
      try {
        syncChannelRef.current?.postMessage({ type: 'interim', text: '' })
      } catch {
        // ignore
      }
      clearCaptionHideTimer()
      setLocalCaption((cur) => (cur?.role === 'room' ? null : cur))
      broadcastCaption(null, true)
      await api.updateStage({ status: 'idle', liveCaption: null }).catch(() => {})
      fetchState()
      notifyPeers()
      return
    }
    const controller = new SonioxMicController({
      onModeChange: (mode, note) => {
        setMicMode(mode)
        setMicNote(note || '')
      },
      onLevel: (level) => {
        setTelemetry((prev) => ({ ...prev, micLevel: level }))
      },
      onInterim: (text, speaker) => {
        setInterimText(text)
        try {
          syncChannelRef.current?.postMessage({ type: 'interim', text })
        } catch {
          // ignore
        }
        if (stateRef.current?.stage.status === 'speaking' || stateRef.current?.stage.status === 'muted') return
        const windowText = captionWindowForLiveRoom(text, 46)
        if (windowText) {
          const cap: LiveCaption = {
            role: 'room',
            speaker: speaker || 'Palco',
            text: windowText,
            updatedAt: Date.now(),
          }
          setLocalCaption(cap)
          broadcastCaption(cap, true)
          scheduleCaptionHide(2800, true)
        }
      },
      onFinalUtterance: (speaker, text, source, alreadyPersisted) => {
        if (stateRef.current?.stage.status !== 'speaking' && stateRef.current?.stage.status !== 'muted') {
          const windowText = captionWindowForLiveRoom(text, 46)
          if (windowText) {
            const cap: LiveCaption = {
              role: 'room',
              speaker: speaker || 'Palco',
              text: windowText,
              updatedAt: Date.now(),
            }
            setLocalCaption(cap)
            broadcastCaption(cap, true)
            scheduleCaptionHide(2800, true)
          }
        }
        if (alreadyPersisted) {
          fetchState()
          notifyPeers()
          return
        }
        api
          .appendTranscript({ speaker, role: 'room', text, source })
          .then(() => {
            fetchState()
            notifyPeers()
          })
          .catch(() => {})
      },
      onError: (msg) => setNotice(msg),
    }, { language: stateRef.current?.settings.language || 'it' })
    micRef.current = controller
    await api.updateStage({ status: 'listening' }).catch(() => {})
    fetchState()
    notifyPeers()
    await controller.start()
  }, [micMode, fetchState, notifyPeers, clearCaptionHideTimer, broadcastCaption, scheduleCaptionHide])

  const handleGrantFloor = useCallback(
    async (editedSpeech?: string) => {
      setBusyAction('Invio voce a Sarah...')
      setNotice('')
      try {
        await api.grantFloor(editedSpeech ? { speech: editedSpeech } : {})
        await fetchState()
        notifyPeers()
      } catch (err) {
        setNotice(err instanceof Error ? err.message : 'Errore concessione parola.')
      } finally {
        setBusyAction('')
      }
    },
    [fetchState, notifyPeers]
  )

  const handleDismissRequest = useCallback(async () => {
    await api.dismissRequest().catch(() => {})
    await fetchState()
    notifyPeers()
  }, [fetchState, notifyPeers])

  const handleKillSwitch = useCallback(async () => {
    if (stateRef.current?.stage.status === 'muted') {
      clearCaptionHideTimer()
      setLocalCaption(null)
      broadcastCaption(null, false)
      await api
        .updateStage({
          status: micMode !== 'off' ? 'listening' : 'idle',
          subtitle: '',
          liveCaption: null,
        })
        .catch(() => {})
      setNotice('Sarah riattivata.')
      await fetchState()
      notifyPeers()
      return
    }
    playerRef.current?.stop()
    micRef.current?.setEchoGate(false)
    clearCaptionHideTimer()
    setLocalCaption(null)
    setAudioBlocked(false)
    broadcastCaption(null, false)
    setTelemetry((prev) => ({ ...prev, speaking: false, mouthLevel: 0, rms: 0, bands: Array(12).fill(0) }))
    await api.killSwitch().catch(() => {})
    setNotice('Signal cut: Sarah interrotta manualmente (premi K per riattivare).')
    await fetchState()
    notifyPeers()
  }, [fetchState, notifyPeers, micMode, clearCaptionHideTimer, broadcastCaption])

  const handleEvaluateDebate = useCallback(
    async (force: boolean) => {
      setBusyAction('Sarah sta valutando il dibattito...')
      setNotice('')
      try {
        const res = await api.evaluateDebate({ force })
        if (!res.wantsToSpeak) {
          setNotice(res.reason || 'Sarah resta in ascolto.')
        }
        await fetchState()
        notifyPeers()
      } catch (err) {
        setNotice(err instanceof Error ? err.message : 'Errore valutazione dibattito.')
      } finally {
        setBusyAction('')
      }
    },
    [fetchState, notifyPeers]
  )

  const handleSpeakCue = useCallback(
    async (id: string) => {
      setBusyAction('Avvio parte in scaletta...')
      setNotice('')
      try {
        await api.speakCue(id)
        await fetchState()
        notifyPeers()
      } catch (err) {
        setNotice(err instanceof Error ? err.message : 'Errore lettura scaletta.')
      } finally {
        setBusyAction('')
      }
    },
    [fetchState, notifyPeers]
  )

  const handleAskSarah = useCallback(
    async (prompt: string, mode: 'speak' | 'blink') => {
      setBusyAction('Sarah sta preparando la risposta...')
      setNotice('')
      try {
        await api.askSarah({ prompt, mode })
        await fetchState()
        notifyPeers()
      } catch (err) {
        setNotice(err instanceof Error ? err.message : 'Errore risposta di Sarah.')
      } finally {
        setBusyAction('')
      }
    },
    [fetchState, notifyPeers]
  )

  const handleAnswerAudience = useCallback(
    async (id: string, mode: 'speak' | 'blink') => {
      setBusyAction('Risposta alla domanda del pubblico...')
      setNotice('')
      try {
        await api.answerAudienceQuestion(id, mode)
        await fetchState()
        notifyPeers()
      } catch (err) {
        setNotice(err instanceof Error ? err.message : 'Errore risposta pubblico.')
      } finally {
        setBusyAction('')
      }
    },
    [fetchState, notifyPeers]
  )

  const handleBanAudienceUser = useCallback(
    async (id: string) => {
      setBusyAction('Ban utente in corso...')
      setNotice('')
      try {
        const res = await api.banAudienceUser(id)
        await fetchState()
        notifyPeers()
        const removedLabel = res.removedCount === 1 ? '1 domanda rimossa' : `${res.removedCount} domande rimosse`
        setNotice(`Utente "${res.ban.name}" bannato definitivamente (${removedLabel}).`)
      } catch (err) {
        setNotice(err instanceof Error ? err.message : 'Errore durante il ban utente.')
      } finally {
        setBusyAction('')
      }
    },
    [fetchState, notifyPeers]
  )

  const handleSaveArtifact = useCallback(async () => {
    setBusyAction('Salvataggio trascrizione su Cora...')
    try {
      const res = await api.saveArtifact()
      setNotice(
        res.ok
          ? `Trascrizione salvata su Cora (${res.lastFolder}/${res.lastPath} · ${res.lastVersion}).`
          : res.error || 'Salvata in locale (/data/exports).'
      )
      await fetchState()
      notifyPeers()
    } finally {
      setBusyAction('')
    }
  }, [fetchState, notifyPeers])

  const handleResetTranscript = useCallback(async () => {
    setBusyAction('Reset trascrizione in corso...')
    setNotice('')
    try {
      const res = await api.clearTranscript()
      playerRef.current?.stop()
      micRef.current?.setEchoGate(false)
      clearCaptionHideTimer()
      setInterimText('')
      setLocalCaption(null)
      lastEvaluatedCountRef.current = 0
      lastEvalAtRef.current = 0
      setTelemetry((prev) => ({ ...prev, speaking: false, mouthLevel: 0, rms: 0, bands: Array(12).fill(0) }))
      try {
        syncChannelRef.current?.postMessage({ type: 'transcript-reset', at: Date.now() })
      } catch {
        // ignore
      }
      setState(res.state)
      setNotice(
        res.clearedCount > 0
          ? `Trascrizione corrente azzerata (${res.clearedCount === 1 ? '1 riga rimossa' : `${res.clearedCount} righe rimosse`}).`
          : 'Trascrizione corrente già vuota.'
      )
      await fetchState()
      notifyPeers()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Errore reset trascrizione.')
    } finally {
      setBusyAction('')
    }
  }, [fetchState, notifyPeers, clearCaptionHideTimer])

  const handleNewTranscript = useCallback(async () => {
    setBusyAction('Archiviazione e avvio nuova trascrizione...')
    setNotice('')
    try {
      const res = await api.startNewTranscript()
      playerRef.current?.stop()
      micRef.current?.setEchoGate(false)
      clearCaptionHideTimer()
      setInterimText('')
      setLocalCaption(null)
      lastEvaluatedCountRef.current = 0
      lastEvalAtRef.current = 0
      setTelemetry((prev) => ({ ...prev, speaking: false, mouthLevel: 0, rms: 0, bands: Array(12).fill(0) }))
      try {
        syncChannelRef.current?.postMessage({ type: 'transcript-reset', at: Date.now() })
      } catch {
        // ignore
      }
      setState(res.state)
      if (res.archived?.saved) {
        const archivedLabel = res.archived.localOnly
          ? `${res.archived.path} (locale)`
          : `${res.archived.path}${res.archived.version ? ` · ${res.archived.version}` : ''}`
        setNotice(`Archiviata (${res.archived.count === 1 ? '1 riga' : `${res.archived.count} righe`}) in ${archivedLabel} → nuova: ${res.artifactPath}`)
      } else {
        setNotice(`Nuova trascrizione avviata: ${res.artifactPath}`)
      }
      await fetchState()
      notifyPeers()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Errore avvio nuova trascrizione.')
    } finally {
      setBusyAction('')
    }
  }, [fetchState, notifyPeers, clearCaptionHideTimer])

  const handleSyncAudience = useCallback(async () => {
    setBusyAction('Sincronizzazione domande /sarah...')
    try {
      const res = await api.syncAudienceFeed()
      setNotice(
        res.ok
          ? res.imported > 0
            ? `Importate ${res.imported} nuove domande da /sarah.`
            : 'Feed /sarah aggiornato: nessuna nuova domanda.'
          : res.error || 'Feed Embed /sarah non ancora esposto da Cora.'
      )
      await fetchState()
      notifyPeers()
    } finally {
      setBusyAction('')
    }
  }, [fetchState, notifyPeers])

  const handleChangeBrochureShowcase = useCallback(
    async (patch: { mode?: BrochureShowcaseMode; activeSlot?: number; viewport?: 'desktop' | 'mobile' }) => {
      try {
        await api.updateBrochureShowcase(patch)
        await fetchState()
        notifyPeers()
      } catch (err) {
        setNotice(err instanceof Error ? err.message : 'Errore aggiornamento proiezione brochure.')
      }
    },
    [fetchState, notifyPeers]
  )

  const handleToggleEmbedAutoSync = useCallback(async () => {
    const next = !(state?.settings.embedAutoSync ?? true)
    setBusyAction(next ? 'Attivazione auto-sync /sarah...' : 'Disattivazione auto-sync /sarah...')
    try {
      await api.updateSettings({ embedAutoSync: next })
      const latest = await fetchState()
      notifyPeers()
      if (!next) {
        setNotice('Auto-sync /sarah disattivato.')
      } else if (latest?.capabilities.embedFeed.ready) {
        setNotice('Auto-sync /sarah attivo.')
      } else {
        setNotice(
          'Auto-sync /sarah attivato (in attesa che Cora esponga /embed/messages per questa Funzione).'
        )
      }
    } finally {
      setBusyAction('')
    }
  }, [state?.settings.embedAutoSync, fetchState, notifyPeers])

  // Stage hotkeys (ignored when typing in inputs/textareas)
  useEffect(() => {
    if (!authenticated || !state) return
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      if (e.metaKey || e.ctrlKey || e.altKey) return

      if (e.key === 'r' || e.key === 'R') {
        if (!isRegiaStandalone) {
          e.preventDefault()
          setRegiaOpen((v) => !v)
        }
      } else if (e.key === ' ') {
        if (state.pendingRequest) {
          e.preventDefault()
          handleGrantFloor()
        } else if (state.stage.status === 'speaking') {
          e.preventDefault()
          handleKillSwitch()
        }
      } else if (e.key === 'Escape' && state.pendingRequest) {
        e.preventDefault()
        handleDismissRequest()
      } else if (e.key === 'k' || e.key === 'K') {
        e.preventDefault()
        handleKillSwitch()
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault()
        handleToggleMic()
      } else if (e.key === 'b' || e.key === 'B') {
        e.preventDefault()
        handleEvaluateDebate(true)
      } else if (/^[1-9]$/.test(e.key)) {
        const idx = Number(e.key) - 1
        const cue = state.cues[idx]
        if (cue) {
          e.preventDefault()
          handleSpeakCue(cue.id)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    authenticated,
    state,
    isRegiaStandalone,
    handleGrantFloor,
    handleKillSwitch,
    handleDismissRequest,
    handleToggleMic,
    handleEvaluateDebate,
    handleSpeakCue,
  ])

  const effectiveLiveCaption = useMemo<LiveCaption | null>(() => {
    if (!state || state.stage.status === 'muted') return null
    if (localCaption && localCaption.text.trim()) return localCaption
    const remote = state.stage.liveCaption
    if (remote && remote.text.trim() && Date.now() - remote.updatedAt < 4500) {
      return remote
    }
    return null
  }, [state, localCaption])

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center font-mono text-xs text-muted-foreground">
        BOOT // SARAH_LIVE…
      </div>
    )
  }

  if (!authenticated) {
    return <PasswordGate configured={passwordConfigured} onUnlocked={() => setAuthenticated(true)} />
  }

  if (!state || !capabilities) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center font-mono text-xs text-primary">
        CARICAMENTO STATO PALCO…
      </div>
    )
  }

  if (isRegiaStandalone) {
    return (
      <RegiaPanel
        state={state}
        capabilities={capabilities}
        telemetry={telemetry}
        voices={voices}
        micMode={micMode}
        micNote={micNote}
        interimText={interimText}
        audioEnabled={audioEnabled}
        busyAction={busyAction}
        notice={notice}
        isStandalone
        reducedMotion={reducedMotion}
        onToggleMic={handleToggleMic}
        onToggleAudio={handleToggleAudio}
        onGrantFloor={handleGrantFloor}
        onDismissRequest={handleDismissRequest}
        onKillSwitch={handleKillSwitch}
        onEvaluateDebate={handleEvaluateDebate}
        onSpeakCue={handleSpeakCue}
        onAskSarah={handleAskSarah}
        onAnswerAudience={handleAnswerAudience}
        onBanAudienceUser={handleBanAudienceUser}
        onSaveArtifact={handleSaveArtifact}
        onResetTranscript={handleResetTranscript}
        onNewTranscript={handleNewTranscript}
        onSyncAudience={handleSyncAudience}
        onToggleEmbedAutoSync={handleToggleEmbedAutoSync}
        onRefreshState={fetchState}
        onSetBusy={setBusyAction}
        onSetNotice={setNotice}
        onNotifyPeers={notifyPeers}
      />
    )
  }

  return (
    <div className="relative">
      <StageView
        state={state}
        capabilities={capabilities}
        telemetry={telemetry}
        micMode={micMode}
        interimText={interimText}
        liveCaption={effectiveLiveCaption}
        audioEnabled={audioEnabled}
        audioBlocked={audioBlocked}
        pureStage={isPureStage}
        reducedMotion={reducedMotion}
        onToggleRegia={() => setRegiaOpen((v) => !v)}
        onToggleAudio={handleToggleAudio}
        onUnlockAudio={handleUnlockAudio}
        onGrantFloor={() => handleGrantFloor()}
        onDismissRequest={handleDismissRequest}
        onKillSwitch={handleKillSwitch}
        onChangeBrochureShowcase={handleChangeBrochureShowcase}
      />

      {regiaOpen && (
        <div className="fixed inset-0 z-40 bg-black/95 overflow-y-auto lg:overflow-hidden">
          <RegiaPanel
            state={state}
            capabilities={capabilities}
            telemetry={telemetry}
            voices={voices}
            micMode={micMode}
            micNote={micNote}
            interimText={interimText}
            audioEnabled={audioEnabled}
            busyAction={busyAction}
            notice={notice}
            isStandalone={false}
            reducedMotion={reducedMotion}
            onClose={() => setRegiaOpen(false)}
            onToggleMic={handleToggleMic}
            onToggleAudio={handleToggleAudio}
            onGrantFloor={handleGrantFloor}
            onDismissRequest={handleDismissRequest}
            onKillSwitch={handleKillSwitch}
            onEvaluateDebate={handleEvaluateDebate}
            onSpeakCue={handleSpeakCue}
            onAskSarah={handleAskSarah}
            onAnswerAudience={handleAnswerAudience}
        onBanAudienceUser={handleBanAudienceUser}
            onSaveArtifact={handleSaveArtifact}
        onResetTranscript={handleResetTranscript}
        onNewTranscript={handleNewTranscript}
            onSyncAudience={handleSyncAudience}
            onToggleEmbedAutoSync={handleToggleEmbedAutoSync}
            onRefreshState={fetchState}
            onSetBusy={setBusyAction}
            onSetNotice={setNotice}
            onNotifyPeers={notifyPeers}
          />
        </div>
      )}
    </div>
  )
}
