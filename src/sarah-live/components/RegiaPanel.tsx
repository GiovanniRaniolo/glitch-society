import { useEffect, useState, type FormEvent } from 'react'
import {
  Ban,
  Check,
  Download,
  ExternalLink,
  FilePlus2,
  Glasses,
  MessageSquarePlus,
  Mic,
  MicOff,
  Play,
  Plus,
  Power,
  RefreshCw,
  Save,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react'
import { api } from '../lib/api'
import type { AudioTelemetry, Capabilities, CueItem, LiveSessionState, VoiceOption } from '../types'
import type { MicMode } from '../lib/audio'
import { SarahCanvas8Bit } from './SarahCanvas8Bit'
import { BrochureWorkspace } from './BrochureWorkspace'

interface RegiaPanelProps {
  state: LiveSessionState
  capabilities: Capabilities
  telemetry: AudioTelemetry
  voices: VoiceOption[]
  micMode: MicMode
  micNote: string
  interimText: string
  audioEnabled: boolean
  busyAction: string
  notice: string
  isStandalone: boolean
  reducedMotion: boolean
  onClose?: () => void
  onToggleMic: () => void
  onToggleAudio: () => void
  onGrantFloor: (editedSpeech?: string) => void
  onDismissRequest: () => void
  onKillSwitch: () => void
  onEvaluateDebate: (force: boolean) => void
  onSpeakCue: (id: string) => void
  onAskSarah: (prompt: string, mode: 'speak' | 'blink') => void
  onAnswerAudience: (id: string, mode: 'speak' | 'blink') => void
  onBanAudienceUser: (id: string) => void
  onSaveArtifact: () => void
  onResetTranscript: () => void
  onNewTranscript: () => void
  onSyncAudience: () => void
  onToggleEmbedAutoSync: () => void
  onRefreshState: () => void
  onSetBusy: (label: string) => void
  onSetNotice: (msg: string) => void
  onNotifyPeers: () => void
}

export function RegiaPanel({
  state,
  capabilities,
  telemetry,
  voices,
  micMode,
  micNote,
  interimText,
  audioEnabled,
  busyAction,
  notice,
  isStandalone,
  reducedMotion,
  onClose,
  onToggleMic,
  onToggleAudio,
  onGrantFloor,
  onDismissRequest,
  onKillSwitch,
  onEvaluateDebate,
  onSpeakCue,
  onAskSarah,
  onAnswerAudience,
  onBanAudienceUser,
  onSaveArtifact,
  onResetTranscript,
  onNewTranscript,
  onSyncAudience,
  onToggleEmbedAutoSync,
  onRefreshState,
  onSetBusy,
  onSetNotice,
  onNotifyPeers,
}: RegiaPanelProps) {
  const [activeTab, setActiveTab] = useState<'console' | 'brochure'>('console')
  const [draftSpeech, setDraftSpeech] = useState('')
  const [directPrompt, setDirectPrompt] = useState('')
  const [manualLine, setManualLine] = useState('')
  const [manualSpeaker, setManualSpeaker] = useState('Sebastiano')
  const [newCueTitle, setNewCueTitle] = useState('')
  const [newCueText, setNewCueText] = useState('')
  const [editingCueId, setEditingCueId] = useState<string | null>(null)
  const [editingCueTitle, setEditingCueTitle] = useState('')
  const [editingCueText, setEditingCueText] = useState('')
  const [audName, setAudName] = useState('')
  const [audQuestion, setAudQuestion] = useState('')
  const [manualBlinkText, setManualBlinkText] = useState('')
  const [showManualBlink, setShowManualBlink] = useState(false)
  const [confirmResetCues, setConfirmResetCues] = useState(false)
  const [confirmClearAudience, setConfirmClearAudience] = useState(false)
  const [confirmResetTranscript, setConfirmResetTranscript] = useState(false)
  const [confirmNewTranscript, setConfirmNewTranscript] = useState(false)
  const [confirmBanId, setConfirmBanId] = useState<string | null>(null)
  const [showBannedList, setShowBannedList] = useState(false)
  const bannedUsers = state.bannedUsers || []

  const handleBanClick = (id: string) => {
    if (confirmBanId !== id) {
      setConfirmBanId(id)
      return
    }
    setConfirmBanId(null)
    setShowBannedList(true)
    onBanAudienceUser(id)
  }

  useEffect(() => {
    setDraftSpeech(state.pendingRequest?.speech || '')
  }, [state.pendingRequest?.id, state.pendingRequest?.speech])

  const submitManualLine = async (e: FormEvent) => {
    e.preventDefault()
    if (!manualLine.trim()) return
    await api.appendTranscript({ speaker: manualSpeaker || 'Palco', role: 'room', text: manualLine.trim(), source: 'manual' })
    setManualLine('')
    onRefreshState()
  }

  const submitDirectPrompt = (mode: 'speak' | 'blink') => {
    if (!directPrompt.trim()) return
    onAskSarah(directPrompt.trim(), mode)
    setDirectPrompt('')
  }

  const submitNewCue = async (e: FormEvent) => {
    e.preventDefault()
    if (!newCueText.trim()) return
    await api.addCue({ title: newCueTitle.trim() || `Parte ${state.cues.length + 1}`, text: newCueText.trim() })
    setNewCueTitle('')
    setNewCueText('')
    onRefreshState()
  }

  const startEditCue = (cue: CueItem) => {
    setEditingCueId(cue.id)
    setEditingCueTitle(cue.title)
    setEditingCueText(cue.text)
  }

  const saveEditCue = async () => {
    if (!editingCueId || !editingCueText.trim()) return
    await api.updateCue(editingCueId, { title: editingCueTitle, text: editingCueText })
    setEditingCueId(null)
    onRefreshState()
  }

  const deleteCue = async (id: string) => {
    await api.deleteCue(id)
    onRefreshState()
  }

  const handleResetCues = async () => {
    if (!confirmResetCues) {
      setConfirmResetCues(true)
      return
    }
    setConfirmResetCues(false)
    await api.resetCues()
    onRefreshState()
  }

  const handleResetAllCueCounts = async () => {
    await api.resetAllCueCounts()
    onRefreshState()
  }

  const handleResetCueCount = async (id: string) => {
    await api.resetCueCount(id)
    onRefreshState()
  }

  const handleClearAudience = async () => {
    if (!confirmClearAudience) {
      setConfirmClearAudience(true)
      return
    }
    setConfirmClearAudience(false)
    await api.clearAudience()
    onRefreshState()
  }

  const canResetTranscript =
    state.transcript.length > 0 || Boolean(state.pendingRequest) || Boolean(state.stage.subtitle)

  const handleResetTranscriptClick = () => {
    if (!canResetTranscript || busyAction) return
    setConfirmNewTranscript(false)
    if (!confirmResetTranscript) {
      setConfirmResetTranscript(true)
      return
    }
    setConfirmResetTranscript(false)
    onResetTranscript()
  }

  const handleNewTranscriptClick = () => {
    if (busyAction) return
    setConfirmResetTranscript(false)
    if (state.transcript.length > 0 && !confirmNewTranscript) {
      setConfirmNewTranscript(true)
      return
    }
    setConfirmNewTranscript(false)
    onNewTranscript()
  }

  const submitAudienceQuestion = async (e: FormEvent) => {
    e.preventDefault()
    if (!audQuestion.trim()) return
    await api.addAudienceQuestion({ name: audName.trim() || 'Pubblico', question: audQuestion.trim() })
    setAudName('')
    setAudQuestion('')
    onRefreshState()
  }

  const triggerManualBlink = async (e: FormEvent) => {
    e.preventDefault()
    if (!manualBlinkText.trim()) return
    await api.triggerRequest({
      teaser: manualBlinkText.trim().slice(0, 85),
      reason: 'Richiesta preparata dalla regia',
      speech: manualBlinkText.trim(),
      urgency: 'high',
    })
    setManualBlinkText('')
    setShowManualBlink(false)
    onRefreshState()
  }

  const patchSettings = async (patch: Partial<LiveSessionState['settings']>) => {
    await api.updateSettings(patch)
    onRefreshState()
  }

  const patchStage = async (patch: Partial<LiveSessionState['stage']>) => {
    await api.updateStage(patch)
    onRefreshState()
  }

  const isBlink = Boolean(state.pendingRequest) && state.stage.status !== 'speaking'
  const effectiveStatus = isBlink ? 'requesting_floor' : state.stage.status

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-background bg-grid text-foreground flex flex-col">
      {/* Regia Header */}
      <header className="shrink-0 sticky top-0 z-20 border-b border-primary/70 bg-card px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <img src="/glitch_logo.webp" alt="GL!TCH Society" className="h-5 w-auto" />
          <span className="font-display text-sm text-primary">REGIA // SARAH_LIVE</span>
          <div className="inline-flex border border-border bg-black font-mono text-xs">
            <button
              type="button"
              data-testid="regia-tab-console"
              onClick={() => setActiveTab('console')}
              className={`px-2.5 py-1 transition-colors ${
                activeTab === 'console'
                  ? 'bg-primary text-black font-bold'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              CONSOLE PALCO
            </button>
            <button
              type="button"
              data-testid="regia-tab-brochure"
              onClick={() => setActiveTab('brochure')}
              className={`px-2.5 py-1 border-l border-border inline-flex items-center gap-1.5 transition-colors ${
                activeTab === 'brochure'
                  ? 'bg-primary text-black font-bold'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <span>DEMO BROCHURE</span>
              {state.brochure?.active && (
                <span className={`px-1 text-[10px] font-bold border ${
                  activeTab === 'brochure' ? 'border-black text-black' : 'border-neon-green text-neon-green'
                }`}>
                  LIVE
                </span>
              )}
              {(state.brochure?.artifacts || []).filter((a) => a.status === 'ready').length > 0 && (
                <span className={`px-1 text-[10px] font-bold border ${
                  activeTab === 'brochure' ? 'border-black text-black' : 'border-primary text-primary'
                }`}>
                  {(state.brochure?.artifacts || []).filter((a) => a.status === 'ready').length}/3
                </span>
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          {activeTab === 'brochure' && (
            <button
              type="button"
              onClick={onKillSwitch}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-primary bg-black text-primary hover:bg-primary hover:text-black font-bold"
              title="Interrompi o riattiva Sarah (tasto K)"
            >
              <Power className="w-3.5 h-3.5" />
              <span>{effectiveStatus === 'muted' ? 'RIATTIVA' : 'STOP VOCE'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleAudio}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border ${
              audioEnabled ? 'border-primary bg-primary text-black font-semibold' : 'border-border bg-black text-muted-foreground hover:text-foreground'
            }`}
            title="Attiva l'audio solo sulla finestra collegata alle casse per evitare eco"
          >
            {audioEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>{audioEnabled ? 'AUDIO QUI: ON' : 'AUDIO QUI: OFF'}</span>
          </button>

          {isStandalone ? (
            <a
              href="?mode=stage"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-border bg-secondary text-foreground hover:border-primary"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>APRI PROIEZIONE</span>
            </a>
          ) : (
            onClose && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-primary bg-black text-primary hover:bg-primary hover:text-black"
              >
                <X className="w-3.5 h-3.5" />
                <span>CHIUDI REGIA [R]</span>
              </button>
            )
          )}
        </div>
      </header>

      {/* Diagnostics & Live Notice Strip */}
      {notice && (
        <div className="shrink-0 border-b border-border bg-secondary px-4 py-1.5 font-mono text-xs text-primary flex items-center justify-between gap-2">
          <span>{notice}</span>
          {busyAction && <span className="text-neon-green">IN CORSO: {busyAction}</span>}
        </div>
      )}

      {activeTab === 'brochure' ? (
        <BrochureWorkspace
          state={state}
          capabilities={capabilities}
          busyAction={busyAction}
          onSetBusy={onSetBusy}
          onSetNotice={onSetNotice}
          onRefreshState={onRefreshState}
          onNotifyPeers={onNotifyPeers}
        />
      ) : (
      /* 3-Column Operator Console */
      <div className="flex-1 min-h-0 p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:overflow-hidden">
        {/* COL 1: FLOOR, BLINK, MIC & VOICE CONTROLS */}
        <section data-testid="regia-col-1" className="lg:col-span-4 lg:h-full lg:min-h-0 border border-border bg-card flex flex-col overflow-hidden">
          <div className="shrink-0 px-3.5 py-2.5 bg-secondary border-b border-border flex items-center justify-between gap-2 font-mono text-xs">
            <span className="text-primary font-semibold">CONTROLLO · MIC &amp; VOCE</span>
            <span className="text-muted-foreground">K / M / B</span>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-4">
          {/* Live Stage Preview + Primary Controls */}
          <div className="border border-border bg-card p-3.5 space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-32 shrink-0">
                <SarahCanvas8Bit
                  status={effectiveStatus}
                  telemetry={telemetry}
                  shadesOn={state.stage.shadesOn}
                  compact
                  reducedMotion={reducedMotion}
                />
              </div>
              <div className="flex-1 min-w-0 space-y-2">
                <div className="font-mono text-xs text-muted-foreground">STATO PALCO</div>
                <div className="font-display text-sm text-foreground">
                  {effectiveStatus === 'requesting_floor'
                    ? 'BLINK — CHIEDE PAROLA'
                    : effectiveStatus === 'speaking'
                      ? 'ON AIR — STA PARLANDO'
                      : effectiveStatus === 'listening'
                        ? 'IN ASCOLTO MICROFONO'
                        : effectiveStatus === 'thinking'
                          ? 'ANALISI DIBATTITO...'
                          : effectiveStatus === 'muted'
                            ? 'SPENTA (KILL SWITCH)'
                            : 'STANDBY'}
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onKillSwitch}
                    className="inline-flex items-center gap-1.5 bg-black border border-primary text-primary hover:bg-primary hover:text-black font-mono text-xs font-bold px-3 py-1.5"
                  >
                    <Power className="w-3.5 h-3.5" />
                    {effectiveStatus === 'muted' ? 'RIATTIVA [K]' : 'SPEGNI ORA [K]'}
                  </button>
                  <button
                    type="button"
                    onClick={() => patchStage({ shadesOn: !state.stage.shadesOn })}
                    className={`inline-flex items-center gap-1.5 border font-mono text-xs px-2.5 py-1.5 ${
                      state.stage.shadesOn ? 'border-primary text-primary bg-black' : 'border-border text-muted-foreground bg-black hover:text-foreground'
                    }`}
                  >
                    <Glasses className="w-3.5 h-3.5" />
                    T2 SHADES
                  </button>
                </div>
              </div>
            </div>

            {/* PENDING BLINK APPROVAL CARD */}
            {state.pendingRequest ? (
              <div className="border-2 border-neon-pink bg-black p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2 font-mono text-xs">
                  <span className="px-1.5 py-0.5 blink-floor-banner font-display">
                    BLINK · {state.pendingRequest.triggerSource === 'audience' ? 'CHAT /SARAH' : 'DIBATTITO'}
                  </span>
                  <span className="text-muted-foreground truncate">{state.pendingRequest.reason}</span>
                </div>
                <textarea
                  rows={3}
                  value={draftSpeech}
                  onChange={(e) => setDraftSpeech(e.target.value)}
                  className="w-full bg-card border border-border p-2 font-sans text-sm text-foreground focus:outline-none focus:border-primary"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onGrantFloor(draftSpeech)}
                    disabled={Boolean(busyAction)}
                    className="flex-1 bg-primary text-black font-mono text-xs font-bold py-2 px-3 btn-hard"
                  >
                    DAI LA PAROLA [SPAZIO]
                  </button>
                  <button
                    type="button"
                    onClick={onDismissRequest}
                    className="border border-border bg-secondary text-muted-foreground hover:text-foreground font-mono text-xs py-2 px-3"
                  >
                    IGNORA
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onEvaluateDebate(true)}
                  disabled={Boolean(busyAction)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 border border-neon-pink text-neon-pink hover:bg-neon-pink hover:text-black font-mono text-xs font-semibold py-2 px-3 transition-colors disabled:opacity-50"
                >
                  <Zap className="w-3.5 h-3.5" />
                  CHIEDI A SARAH SE VUOLE INTERVENIRE [B]
                </button>
                <button
                  type="button"
                  onClick={() => setShowManualBlink((v) => !v)}
                  className="border border-border bg-black text-muted-foreground hover:text-foreground font-mono text-xs py-2 px-2.5"
                  title="Prepara un blink manuale sullo schermo"
                >
                  BLINK MANUALE
                </button>
              </div>
            )}

            {showManualBlink && (
              <form onSubmit={triggerManualBlink} className="border border-border bg-black p-2.5 space-y-2">
                <textarea
                  rows={2}
                  value={manualBlinkText}
                  onChange={(e) => setManualBlinkText(e.target.value)}
                  placeholder="Frase pronta per far lampeggiare Sarah sullo schermo..."
                  className="w-full bg-card border border-border p-2 font-sans text-xs text-foreground focus:outline-none focus:border-neon-pink"
                />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setShowManualBlink(false)} className="font-mono text-xs text-muted-foreground px-2 py-1">
                    Annulla
                  </button>
                  <button type="submit" className="bg-neon-pink text-black font-mono text-xs font-bold px-3 py-1">
                    ATTIVA BLINK
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Microphone & Soniox STT */}
          <div className="border border-border bg-card p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-neon-green">MICROFONO &amp; SONIOX STT</span>
              <span className="font-mono text-[11px] text-muted-foreground">{micNote || micMode.toUpperCase()}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleMic}
                className={`flex-1 inline-flex items-center justify-center gap-2 font-mono text-xs font-bold py-2.5 px-3 border ${
                  micMode !== 'off'
                    ? 'bg-neon-green text-black border-neon-green'
                    : 'bg-black text-foreground border-border hover:border-neon-green'
                }`}
              >
                {micMode !== 'off' ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                {micMode !== 'off' ? 'FERMA MICROFONO [M]' : 'AVVIA ASCOLTO MICROFONO [M]'}
              </button>
            </div>

            {/* Mic Level Bar */}
            <div className="h-2 bg-black border border-border overflow-hidden">
              <div
                className="h-full bg-neon-green transition-[width] duration-75"
                style={{ width: `${Math.round(telemetry.micLevel * 100)}%` }}
              />
            </div>

            {interimText && (
              <p className="font-mono text-xs text-neon-green bg-black border border-border px-2.5 py-1.5">
                {interimText}
              </p>
            )}

            {/* Manual room transcript input (test & backup without mic) */}
            <form onSubmit={submitManualLine} className="space-y-2 pt-1 border-t border-border">
              <div className="font-mono text-[11px] text-muted-foreground">INSERISCI BATTUTA IN TRASCRIZIONE (BACKUP / TEST)</div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={manualSpeaker}
                  onChange={(e) => setManualSpeaker(e.target.value)}
                  placeholder="Chi parla"
                  className="w-28 bg-black border border-border px-2 py-1.5 font-mono text-xs text-foreground focus:outline-none focus:border-primary"
                />
                <input
                  type="text"
                  value={manualLine}
                  onChange={(e) => setManualLine(e.target.value)}
                  placeholder="Trascrivi una frase dal palco..."
                  className="flex-1 bg-black border border-border px-2.5 py-1.5 font-sans text-xs text-foreground focus:outline-none focus:border-primary"
                />
                <button
                  type="submit"
                  className="border border-border bg-secondary hover:border-primary px-2.5 py-1.5 font-mono text-xs text-foreground"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </div>

          {/* Direct Talk to Sarah */}
          <div className="border border-border bg-card p-3.5 space-y-2.5">
            <div className="font-mono text-xs font-semibold text-primary">PARLA CON SARAH (RISPOSTA DIRETTA)</div>
            <textarea
              rows={2}
              value={directPrompt}
              onChange={(e) => setDirectPrompt(e.target.value)}
              placeholder="Es: Sarah, cosa rispondi a chi dice che delegare le email ci fa solo risparmiare tempo?"
              className="w-full bg-black border border-border p-2.5 font-sans text-sm text-foreground focus:outline-none focus:border-primary"
            />
            <div className="flex gap-2">
              <button
                type="button"
                disabled={!directPrompt.trim() || Boolean(busyAction)}
                onClick={() => submitDirectPrompt('speak')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 bg-primary text-black font-mono text-xs font-bold py-2 px-3 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                RISPONDI ORA
              </button>
              <button
                type="button"
                disabled={!directPrompt.trim() || Boolean(busyAction)}
                onClick={() => submitDirectPrompt('blink')}
                className="inline-flex items-center justify-center gap-1.5 border border-neon-pink text-neon-pink hover:bg-neon-pink hover:text-black font-mono text-xs font-semibold py-2 px-3 disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                PREPARA BLINK
              </button>
            </div>
          </div>

          {/* Voice & Sensitivity Settings */}
          <div className="border border-border bg-card p-3.5 space-y-3 font-mono text-xs">
            <div className="font-semibold text-foreground">IMPOSTAZIONI VOCE &amp; INTERVENTI</div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-muted-foreground block">VOCE SONIOX</span>
                <select
                  value={state.settings.voice}
                  onChange={(e) => patchSettings({ voice: e.target.value })}
                  className="w-full bg-black border border-border px-2 py-1.5 text-foreground focus:outline-none focus:border-primary"
                >
                  {voices.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.language.toUpperCase()})
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-muted-foreground block">SENSIBILITÀ BLINK</span>
                <select
                  value={state.settings.sensitivity}
                  onChange={(e) => patchSettings({ sensitivity: e.target.value as 'low' | 'medium' | 'high' })}
                  className="w-full bg-black border border-border px-2 py-1.5 text-foreground focus:outline-none focus:border-primary"
                >
                  <option value="low">Bassa (solo diretti)</option>
                  <option value="medium">Media (equilibrata)</option>
                  <option value="high">Alta (interviene spesso)</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <div className="flex justify-between text-muted-foreground">
                <span>VELOCITÀ VOCE</span>
                <span className="text-foreground">{state.settings.speed.toFixed(2)}×</span>
              </div>
              <input
                type="range"
                min={0.8}
                max={1.25}
                step={0.02}
                value={state.settings.speed}
                onChange={(e) => patchSettings({ speed: Number(e.target.value) })}
                className="w-full accent-primary"
              />
            </label>

            <div className="flex flex-wrap gap-3 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.settings.autoEvaluate}
                  onChange={(e) => patchSettings({ autoEvaluate: e.target.checked })}
                  className="accent-primary"
                />
                <span>Auto-valuta dibattito</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.settings.soundFx}
                  onChange={(e) => patchSettings({ soundFx: e.target.checked })}
                  className="accent-primary"
                />
                <span>Ping 8-bit</span>
              </label>
            </div>
          </div>
          </div>
        </section>

        {/* COL 2: SCALETTA / SCRIPTED CUE DECK */}
        <section data-testid="regia-col-2" className="lg:col-span-4 lg:h-full lg:min-h-0 border border-border bg-card flex flex-col overflow-hidden">
          <div className="shrink-0 px-3.5 py-2.5 bg-secondary border-b border-border flex items-center justify-between gap-2 font-mono text-xs">
            <span className="text-primary font-semibold truncate">SCALETTA 12/12 · 8 ATTI</span>
            <div className="flex items-center gap-1.5 shrink-0">
              {state.cues.some((c) => c.usedCount > 0) && (
                <button
                  type="button"
                  data-testid="reset-all-cue-counts"
                  onClick={handleResetAllCueCounts}
                  title="Azzera tutti i contatori ×N senza modificare i testi"
                  className="border border-neon-green/50 text-neon-green hover:border-neon-pink hover:text-neon-pink bg-black px-1.5 py-0.5 text-[11px] transition-colors"
                >
                  Azzera ×
                </button>
              )}
              <button
                type="button"
                onClick={handleResetCues}
                onBlur={() => setConfirmResetCues(false)}
                className={`border px-1.5 py-0.5 text-[11px] transition-colors ${
                  confirmResetCues
                    ? 'border-neon-pink text-neon-pink bg-black'
                    : 'border-border text-muted-foreground hover:text-foreground hover:border-primary'
                }`}
              >
                {confirmResetCues ? 'Conferma reset?' : 'Ripristina 12/12'}
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3">
            {state.cues.map((cue, idx) => (
              <div key={cue.id} className="border border-border bg-black p-3 space-y-2">
                {editingCueId === cue.id ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={editingCueTitle}
                      onChange={(e) => setEditingCueTitle(e.target.value)}
                      className="w-full bg-card border border-border px-2 py-1 font-mono text-xs text-foreground"
                    />
                    <textarea
                      rows={4}
                      value={editingCueText}
                      onChange={(e) => setEditingCueText(e.target.value)}
                      className="w-full bg-card border border-border p-2 font-sans text-xs text-foreground"
                    />
                    <div className="flex justify-end gap-2 font-mono text-xs">
                      <button type="button" onClick={() => setEditingCueId(null)} className="px-2 py-1 text-muted-foreground">
                        Annulla
                      </button>
                      <button type="button" onClick={saveEditCue} className="inline-flex items-center gap-1 bg-primary text-black px-2.5 py-1 font-bold">
                        <Check className="w-3.5 h-3.5" />
                        SALVA
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-mono text-xs font-semibold text-foreground">
                        <span className="text-primary mr-1.5">[{idx + 1}]</span>
                        {cue.act && <span className="text-neon-green mr-1.5">{cue.act}</span>}
                        {cue.title}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11px]">
                        {cue.usedCount > 0 && (
                          <button
                            type="button"
                            data-testid="reset-cue-count"
                            onClick={() => handleResetCueCount(cue.id)}
                            title={`Clicca per azzerare il conteggio (×${cue.usedCount} → 0)`}
                            aria-label={`Azzera conteggio ${cue.title}`}
                            className="border border-neon-green/50 bg-black px-1.5 py-0.5 text-neon-green hover:border-neon-pink hover:text-neon-pink transition-colors"
                          >
                            ×{cue.usedCount}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => startEditCue(cue)}
                          className="text-muted-foreground hover:text-foreground px-1"
                        >
                          Modifica
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCue(cue.id)}
                          aria-label={`Elimina ${cue.title}`}
                          className="text-muted-foreground hover:text-neon-pink p-0.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="font-sans text-xs text-muted-foreground leading-relaxed">{cue.text}</p>
                    <button
                      type="button"
                      onClick={() => onSpeakCue(cue.id)}
                      disabled={Boolean(busyAction)}
                      className="inline-flex items-center gap-1.5 bg-secondary border border-primary/70 text-primary hover:bg-primary hover:text-black font-mono text-xs font-semibold px-3 py-1.5 transition-colors"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      LEGGI ORA (SONIOX)
                    </button>
                  </>
                )}
              </div>
            ))}

            {/* Add New Cue */}
            <form onSubmit={submitNewCue} className="border border-dashed border-border p-3 space-y-2">
              <div className="font-mono text-xs text-muted-foreground">+ AGGIUNGI PARTE SCRITTA</div>
              <input
                type="text"
                value={newCueTitle}
                onChange={(e) => setNewCueTitle(e.target.value)}
                placeholder="Titolo (es. 05 · Domanda sulla privacy)"
                className="w-full bg-black border border-border px-2.5 py-1.5 font-mono text-xs text-foreground focus:outline-none focus:border-primary"
              />
              <textarea
                rows={3}
                value={newCueText}
                onChange={(e) => setNewCueText(e.target.value)}
                placeholder="Testo esatto che Sarah leggerà dal vivo..."
                className="w-full bg-black border border-border p-2 font-sans text-xs text-foreground focus:outline-none focus:border-primary"
              />
              <button
                type="submit"
                disabled={!newCueText.trim()}
                className="inline-flex items-center gap-1.5 bg-secondary border border-border hover:border-primary text-foreground font-mono text-xs px-3 py-1.5 disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                AGGIUNGI IN SCALETTA
              </button>
            </form>
          </div>
        </section>

        {/* COL 3: AUDIENCE /SARAH QUEUE + CORA ARTIFACT TRANSCRIPT */}
        <section data-testid="regia-col-3" className="lg:col-span-4 lg:h-full lg:min-h-0 border border-neon-pink/60 bg-card flex flex-col overflow-hidden">
          {/* Audience Embed Bridge */}
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="shrink-0 px-3.5 py-2.5 bg-secondary border-b border-border flex items-center justify-between gap-2 font-mono text-xs">
              <span className="text-neon-pink font-semibold truncate">CHAT PUBBLICO · /sarah</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  data-testid="toggle-embed-autosync"
                  aria-pressed={state.settings.embedAutoSync}
                  onClick={onToggleEmbedAutoSync}
                  title={
                    state.settings.embedAutoSync
                      ? 'ON: /sarah invia le domande solo in Regia (con spunta di consegna, senza risposte AI in chat) + sync Embed attivo'
                      : 'OFF: /sarah apre la chat Embed normale con Sarah'
                  }
                  className={`inline-flex items-center gap-1.5 border px-2 py-0.5 transition-colors ${
                    state.settings.embedAutoSync
                      ? 'border-neon-green bg-neon-green/15 text-neon-green font-semibold hover:bg-neon-green/25'
                      : 'border-border bg-black text-muted-foreground hover:text-foreground hover:border-neon-pink'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`w-1.5 h-1.5 ${state.settings.embedAutoSync ? 'bg-neon-green' : 'bg-muted-foreground/60'}`}
                  />
                  <span>{state.settings.embedAutoSync ? 'AUTO-SYNC: ON' : 'AUTO-SYNC: OFF'}</span>
                </button>
                <button
                  type="button"
                  data-testid="sync-embed-now"
                  onClick={onSyncAudience}
                  title="Sincronizza adesso le domande da /sarah"
                  aria-label="Sincronizza adesso"
                  className="inline-flex items-center justify-center border border-border bg-black p-1 text-muted-foreground hover:text-foreground hover:border-neon-pink"
                >
                  <RefreshCw className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  data-testid="reset-audience-chat"
                  onClick={handleClearAudience}
                  onBlur={() => setConfirmClearAudience(false)}
                  title="Svuota tutta la coda e resetta la conversazione pubblica su /sarah"
                  className={`border px-1.5 py-0.5 text-[11px] transition-colors ${
                    confirmClearAudience
                      ? 'border-neon-pink text-neon-pink bg-black font-semibold'
                      : 'border-border bg-black text-muted-foreground hover:text-neon-pink hover:border-neon-pink'
                  }`}
                >
                  {confirmClearAudience ? 'Svuota tutto?' : 'Reset'}
                </button>
              </div>
            </div>
            {state.settings.embedAutoSync && !capabilities.embedFeed.ready && (
              <div
                data-testid="embed-autosync-status"
                className="shrink-0 px-3.5 py-1.5 bg-black/80 border-b border-dashed border-border font-mono text-[11px] text-muted-foreground"
              >
                Auto-sync attivo · feed Embed /sarah in attesa di endpoint Cora (puoi comunque aggiungere domande sotto).
              </div>
            )}

            <div
              data-testid="regia-banned-bar"
              className="shrink-0 px-3.5 py-2 bg-black/90 border-b border-border font-mono text-[11px] space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`inline-flex items-center gap-1.5 ${bannedUsers.length > 0 ? 'text-neon-pink font-semibold' : 'text-muted-foreground'}`}>
                  <Ban className="w-3 h-3 shrink-0" />
                  <span>
                    {bannedUsers.length === 1
                      ? '1 utente bannato (definitivo)'
                      : `${bannedUsers.length} utenti bannati${bannedUsers.length > 0 ? ' (definitivi)' : ''}`}
                  </span>
                </span>
                {bannedUsers.length > 0 && (
                  <button
                    type="button"
                    data-testid="toggle-banned-list"
                    onClick={() => setShowBannedList((v) => !v)}
                    className="border border-border bg-black px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground hover:border-neon-pink"
                  >
                    {showBannedList ? 'Nascondi' : 'Mostra'}
                  </button>
                )}
              </div>

              {showBannedList && bannedUsers.length > 0 && (
                <ul
                  data-testid="regia-banned-list"
                  className="max-h-28 overflow-y-auto space-y-1 border-t border-dashed border-border pt-2"
                >
                  {bannedUsers.map((entry) => (
                    <li
                      key={entry.id}
                      data-testid="regia-banned-entry"
                      className="flex items-center justify-between gap-2 bg-[#0F0F0F] border border-neon-pink/35 px-2 py-1"
                    >
                      <span className="truncate text-foreground font-semibold">{entry.name}</span>
                      <span className="shrink-0 text-[10px] text-muted-foreground tabular-nums">
                        {new Date(entry.bannedAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <span className="shrink-0 text-[10px] text-neon-pink font-semibold">Definitivo</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="p-3.5 space-y-3 flex-1 min-h-0 overflow-y-auto">
              <form onSubmit={submitAudienceQuestion} className="space-y-2 border-b border-border pb-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={audName}
                    onChange={(e) => setAudName(e.target.value)}
                    placeholder="Nome"
                    className="w-28 bg-black border border-border px-2 py-1.5 font-mono text-xs text-foreground focus:outline-none focus:border-neon-pink"
                  />
                  <input
                    type="text"
                    value={audQuestion}
                    onChange={(e) => setAudQuestion(e.target.value)}
                    placeholder="Domanda dal pubblico o da /sarah..."
                    className="flex-1 bg-black border border-border px-2.5 py-1.5 font-sans text-xs text-foreground focus:outline-none focus:border-neon-pink"
                  />
                  <button
                    type="submit"
                    disabled={!audQuestion.trim()}
                    className="bg-neon-pink text-black px-2.5 py-1.5 font-mono text-xs font-bold disabled:opacity-50"
                    title="Aggiungi domanda alla coda"
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </form>

              {state.audience.filter((q) => q.status !== 'dismissed').length === 0 && (
                <p className="font-mono text-xs text-muted-foreground">
                  Nessuna domanda in coda. Aggiungine una qui sopra o collega il feed Embed di /sarah.
                </p>
              )}

              {state.audience
                .filter((q) => q.status !== 'dismissed')
                .map((q) => (
                  <div
                    key={q.id}
                    className={`border p-2.5 space-y-2 bg-black ${
                      q.status === 'highlighted' ? 'border-neon-pink' : 'border-border'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className="text-neon-pink font-semibold">{q.name}</span>
                      <span className={q.source === 'live-public' ? 'text-neon-green' : 'text-muted-foreground'}>
                        {q.source === 'live-public' ? 'LIVE /SARAH' : q.source === 'cora-embed' ? 'EMBED /SARAH' : 'REGIA'}
                      </span>
                    </div>
                    <p className="font-sans text-xs text-foreground leading-snug">«{q.question}»</p>
                    <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                      <button
                        type="button"
                        onClick={() => api.updateAudienceStatus(q.id, q.status === 'highlighted' ? 'new' : 'highlighted').then(onRefreshState)}
                        className="border border-border px-2 py-1 text-muted-foreground hover:text-foreground hover:border-neon-pink"
                      >
                        {q.status === 'highlighted' ? 'Togli evidenza' : 'Proietta'}
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => onAnswerAudience(q.id, 'speak')}
                        className="bg-primary text-black font-bold px-2 py-1 disabled:opacity-50"
                      >
                        Rispondi ora
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => onAnswerAudience(q.id, 'blink')}
                        className="border border-neon-pink text-neon-pink px-2 py-1 disabled:opacity-50"
                      >
                        Blink
                      </button>
                      <div className="ml-auto inline-flex items-center gap-1">
                        <button
                          type="button"
                          data-testid={`ban-audience-${q.id}`}
                          disabled={Boolean(busyAction)}
                          onClick={() => handleBanClick(q.id)}
                          onBlur={() => setConfirmBanId((curr) => (curr === q.id ? null : curr))}
                          title={`Banna definitivamente ${q.name} dalla chat live`}
                          className={`inline-flex items-center gap-1 border px-1.5 py-1 transition-colors disabled:opacity-50 ${
                            confirmBanId === q.id
                              ? 'border-neon-pink bg-neon-pink text-black font-bold'
                              : 'border-border text-muted-foreground hover:border-neon-pink hover:text-neon-pink'
                          }`}
                        >
                          <Ban className="w-3 h-3" />
                          <span>{confirmBanId === q.id ? 'Conferma ban?' : 'Banna'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => api.updateAudienceStatus(q.id, 'dismissed').then(onRefreshState)}
                          title="Archivia solo questa domanda"
                          aria-label="Archivia domanda"
                          className="text-muted-foreground hover:text-foreground px-1 py-1"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>

          {/* Cora Artifact Save & Transcript Control */}
          <div className="shrink-0 border-t border-border bg-secondary/40 p-3.5 space-y-2.5 font-mono text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-neon-green font-semibold truncate">TRASCRIZIONE · CORA</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <span data-testid="transcript-count" className="text-muted-foreground tabular-nums">
                  {state.transcript.length === 1 ? '1 riga' : `${state.transcript.length} righe`}
                </span>
                <button
                  type="button"
                  data-testid="reset-transcript"
                  disabled={!canResetTranscript || Boolean(busyAction)}
                  onClick={handleResetTranscriptClick}
                  onBlur={() => setConfirmResetTranscript(false)}
                  title="Svuota la trascrizione corrente senza archiviare né cambiare file"
                  className={`border px-1.5 py-0.5 text-[11px] transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                    confirmResetTranscript
                      ? 'border-neon-pink text-neon-pink bg-black font-semibold'
                      : 'border-border bg-black text-muted-foreground hover:text-neon-pink hover:border-neon-pink'
                  }`}
                >
                  {confirmResetTranscript ? 'Svuota?' : 'Reset'}
                </button>
              </div>
            </div>

            <div className="bg-black border border-border p-2.5 space-y-1 text-[11px]">
              <div data-testid="transcript-file-path" className="text-foreground truncate">
                FILE: {state.settings.artifactPath || 'trascrizioni/sarah-live.md'}
              </div>
              <div data-testid="transcript-sync-status" className="text-muted-foreground truncate">
                {state.artifactSync.lastSavedAt > 0
                  ? `Ultimo salvataggio Cora: ${new Date(state.artifactSync.lastSavedAt).toLocaleTimeString('it-IT')} (${state.artifactSync.lastVersion || 'ok'})`
                  : state.artifactSync.lastError ||
                    (state.archivedTranscripts && state.archivedTranscripts.length > 0
                      ? `Archiviata: ${state.archivedTranscripts[state.archivedTranscripts.length - 1].path} (${state.archivedTranscripts[state.archivedTranscripts.length - 1].count === 1 ? '1 riga' : `${state.archivedTranscripts[state.archivedTranscripts.length - 1].count} righe`})`
                      : capabilities.coraApi
                        ? 'Pronto per scrivere su $CORA_API'
                        : 'Modalità locale (/data/exports)')}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  data-testid="save-transcript-artifact"
                  disabled={Boolean(busyAction)}
                  onClick={onSaveArtifact}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 bg-neon-green text-black font-bold py-2 px-3 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  SALVA SU CORA
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void api.downloadTranscript((state.settings.artifactPath || 'sarah-live.md').split('/').pop())
                  }
                  className="inline-flex items-center gap-1.5 border border-border bg-black text-foreground hover:border-primary py-2 px-3"
                >
                  <Download className="w-3.5 h-3.5" />
                  .MD
                </button>
              </div>

              <button
                type="button"
                data-testid="new-transcript"
                disabled={Boolean(busyAction)}
                onClick={handleNewTranscriptClick}
                onBlur={() => setConfirmNewTranscript(false)}
                title="Salva la trascrizione corrente su Cora e avvia una nuova sessione su un file separato"
                className={`w-full inline-flex items-center justify-center gap-1.5 border py-2 px-3 font-semibold transition-colors disabled:opacity-50 ${
                  confirmNewTranscript
                    ? 'border-primary bg-primary text-black font-bold'
                    : 'border-primary/70 bg-black text-primary hover:bg-primary hover:text-black'
                }`}
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                {confirmNewTranscript
                  ? 'CONFERMA: SALVA E NUOVA?'
                  : state.transcript.length > 0
                    ? 'SALVA E NUOVA TRASCRIZIONE'
                    : 'NUOVA TRASCRIZIONE'}
              </button>
            </div>
          </div>
        </section>
      </div>
      )}
    </div>
  )
}
