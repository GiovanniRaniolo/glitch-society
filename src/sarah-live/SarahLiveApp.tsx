import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { PasswordGate } from './components/PasswordGate'
import { RegiaPanel } from './components/RegiaPanel'
import { StageView } from './components/StageView'
import { api, ApiError } from './lib/api'
import { SarahVoicePlayer, SonioxMicController, type MicMode } from './lib/audio'
import { playBlinkPing, playFloorGrantedChirp, playKillSwitchCut } from './lib/soundFx'
import type { AudioTelemetry, Capabilities, LiveSessionState, VoiceOption } from './types'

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
  const [micMode, setMicMode] = useState<MicMode>('off')
  const [micNote, setMicNote] = useState('')
  const [interimText, setInterimText] = useState('')
  const [telemetry, setTelemetry] = useState<AudioTelemetry>(ZERO_TELEMETRY)
  const [busyAction, setBusyAction] = useState('')
  const [notice, setNotice] = useState('')
  const [reducedMotion, setReducedMotion] = useState(false)

  const playerRef = useRef<SarahVoicePlayer | null>(null)
  const micRef = useRef<SonioxMicController | null>(null)
  const lastPlayedSpeechIdRef = useRef<string>('')
  const lastBlinkIdRef = useRef<string>('')
  const lastKillAtRef = useRef<number>(0)
  const lastEvaluatedCountRef = useRef<number>(0)
  const lastEvalAtRef = useRef<number>(0)
  const syncChannelRef = useRef<BroadcastChannel | null>(null)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReducedMotion(mq.matches)
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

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
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthenticated(false)
      }
    }
  }, [])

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
      ch.onmessage = () => {
        fetchState()
      }
      syncChannelRef.current = ch
    }
    const timer = window.setInterval(fetchState, 1200)
    return () => {
      window.clearInterval(timer)
      syncChannelRef.current?.close()
      syncChannelRef.current = null
    }
  }, [authenticated, fetchState])

  // Cleanup audio & mic on unmount
  useEffect(() => {
    playerRef.current = new SarahVoicePlayer()
    return () => {
      playerRef.current?.stop()
      micRef.current?.stop()
    }
  }, [])

  // React to Kill Switch across windows
  useEffect(() => {
    if (!state) return
    const killAt = state.stage.killSwitchAt || 0
    if (killAt > lastKillAtRef.current) {
      lastKillAtRef.current = killAt
      playerRef.current?.stop()
      micRef.current?.setEchoGate(false)
      setTelemetry((prev) => ({ ...prev, speaking: false, mouthLevel: 0, rms: 0, bands: Array(12).fill(0) }))
      if (audioEnabled && state.settings.soundFx) playKillSwitchCut()
    }
  }, [state, audioEnabled])

  // Play Blink ping when a new pendingRequest arrives
  useEffect(() => {
    if (!state?.pendingRequest) return
    if (state.pendingRequest.id !== lastBlinkIdRef.current) {
      lastBlinkIdRef.current = state.pendingRequest.id
      if (audioEnabled && state.settings.soundFx) playBlinkPing()
    }
  }, [state?.pendingRequest, state?.settings.soundFx, audioEnabled])

  // Play activeSpeech automatically on the audio-owning window (Stage by default)
  useEffect(() => {
    const activeSpeech = state?.stage.activeSpeech
    if (!activeSpeech || !playerRef.current) return
    if (activeSpeech.id === lastPlayedSpeechIdRef.current) return
    lastPlayedSpeechIdRef.current = activeSpeech.id

    if (!audioEnabled) return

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
          onFrame: (frame) => {
            setTelemetry((prev) => ({
              ...prev,
              speaking: true,
              mouthLevel: frame.mouthLevel,
              rms: frame.rms,
              bands: frame.bands,
            }))
          },
          onFallback: (reason) => {
            setNotice(`Voce Soniox non attiva (${reason}) — uso sintesi locale di prova.`)
          },
          onEnd: () => {
            window.setTimeout(() => {
              micRef.current?.setEchoGate(false)
            }, 350)
            setTelemetry((prev) => ({ ...prev, speaking: false, mouthLevel: 0, rms: 0, bands: Array(12).fill(0) }))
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
  }, [state?.stage.activeSpeech, state?.settings.soundFx, capabilities?.soniox, audioEnabled, micMode, fetchState, notifyPeers])

  // Auto-evaluate debate when new transcript lines arrive and autoEvaluate is on
  useEffect(() => {
    if (!state || !capabilities?.llm) return
    if (!state.settings.autoEvaluate) return
    if (micMode === 'off' && !isRegiaStandalone && !regiaOpen) return
    if (state.stage.status === 'speaking' || state.pendingRequest) return
    const roomEntries = state.transcript.filter((t) => t.role !== 'sarah').length
    const now = Date.now()
    if (roomEntries >= lastEvaluatedCountRef.current + 2 && now - lastEvalAtRef.current > 18000) {
      lastEvaluatedCountRef.current = roomEntries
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

  const handleToggleMic = useCallback(async () => {
    if (micMode !== 'off') {
      micRef.current?.stop()
      setMicMode('off')
      setMicNote('')
      setInterimText('')
      await api.updateStage({ status: 'idle' }).catch(() => {})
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
      onInterim: (text) => setInterimText(text),
      onFinalUtterance: (speaker, text, source) => {
        api
          .appendTranscript({ speaker, role: 'room', text, source })
          .then(() => {
            fetchState()
            notifyPeers()
          })
          .catch(() => {})
      },
      onError: (msg) => setNotice(msg),
    })
    micRef.current = controller
    await api.updateStage({ status: 'listening' }).catch(() => {})
    fetchState()
    notifyPeers()
    await controller.start()
  }, [micMode, fetchState, notifyPeers])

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
    playerRef.current?.stop()
    micRef.current?.setEchoGate(false)
    setTelemetry((prev) => ({ ...prev, speaking: false, mouthLevel: 0, rms: 0, bands: Array(12).fill(0) }))
    await api.killSwitch().catch(() => {})
    setNotice('Signal cut: Sarah interrotta manualmente.')
    await fetchState()
    notifyPeers()
  }, [fetchState, notifyPeers])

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

  const handleSyncAudience = useCallback(async () => {
    setBusyAction('Sincronizzazione domande /sarah...')
    try {
      const res = await api.syncAudienceFeed()
      setNotice(res.ok ? `Importate ${res.imported} nuove domande da /sarah.` : res.error || 'Feed Embed non collegato.')
      await fetchState()
      notifyPeers()
    } finally {
      setBusyAction('')
    }
  }, [fetchState, notifyPeers])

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
        onToggleAudio={() => setAudioEnabled((v) => !v)}
        onGrantFloor={handleGrantFloor}
        onDismissRequest={handleDismissRequest}
        onKillSwitch={handleKillSwitch}
        onEvaluateDebate={handleEvaluateDebate}
        onSpeakCue={handleSpeakCue}
        onAskSarah={handleAskSarah}
        onAnswerAudience={handleAnswerAudience}
        onSaveArtifact={handleSaveArtifact}
        onSyncAudience={handleSyncAudience}
        onRefreshState={fetchState}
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
        audioEnabled={audioEnabled}
        pureStage={isPureStage}
        reducedMotion={reducedMotion}
        onToggleRegia={() => setRegiaOpen((v) => !v)}
        onToggleAudio={() => setAudioEnabled((v) => !v)}
        onGrantFloor={() => handleGrantFloor()}
        onDismissRequest={handleDismissRequest}
        onKillSwitch={handleKillSwitch}
      />

      {regiaOpen && (
        <div className="fixed inset-0 z-40 bg-black/95 overflow-y-auto">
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
            onToggleAudio={() => setAudioEnabled((v) => !v)}
            onGrantFloor={handleGrantFloor}
            onDismissRequest={handleDismissRequest}
            onKillSwitch={handleKillSwitch}
            onEvaluateDebate={handleEvaluateDebate}
            onSpeakCue={handleSpeakCue}
            onAskSarah={handleAskSarah}
            onAnswerAudience={handleAnswerAudience}
            onSaveArtifact={handleSaveArtifact}
            onSyncAudience={handleSyncAudience}
            onRefreshState={fetchState}
          />
        </div>
      )}
    </div>
  )
}
