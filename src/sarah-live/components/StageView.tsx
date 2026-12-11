import { useEffect, useRef, useState } from 'react'
import { ExternalLink, Mic, MicOff, Power, Radio, Sliders, Square, Volume2, VolumeX } from 'lucide-react'
import type { AudioTelemetry, BrochureShowcaseMode, Capabilities, LiveCaption, LiveSessionState } from '../types'
import { BrochureStageOverlay } from './BrochureStageOverlay'
import type { MicMode } from '../lib/audio'
import { SarahCanvas8Bit } from './SarahCanvas8Bit'

interface StageViewProps {
  state: LiveSessionState
  capabilities: Capabilities
  telemetry: AudioTelemetry
  micMode: MicMode
  interimText: string
  liveCaption: LiveCaption | null
  audioEnabled: boolean
  audioBlocked: boolean
  pureStage: boolean
  reducedMotion: boolean
  onToggleRegia: () => void
  onToggleAudio: () => void
  onUnlockAudio: () => void
  onGrantFloor: () => void
  onDismissRequest: () => void
  onKillSwitch: () => void
  onChangeBrochureShowcase: (patch: {
    mode?: BrochureShowcaseMode
    activeSlot?: number
    viewport?: 'desktop' | 'mobile'
  }) => void
}

function formatClock(date: Date) {
  return date.toTimeString().slice(0, 8)
}

function formatShortTime(ts: number) {
  return new Date(ts).toTimeString().slice(0, 8)
}

export function StageView({
  state,
  capabilities,
  telemetry,
  micMode,
  interimText,
  liveCaption,
  audioEnabled,
  audioBlocked,
  pureStage,
  reducedMotion,
  onToggleRegia,
  onToggleAudio,
  onUnlockAudio,
  onGrantFloor,
  onDismissRequest,
  onKillSwitch,
  onChangeBrochureShowcase,
}: StageViewProps) {
  const [clock, setClock] = useState(() => formatClock(new Date()))
  const transcriptEndRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const id = window.setInterval(() => setClock(formatClock(new Date())), 1000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'end' })
  }, [state.transcript.length, interimText, reducedMotion])

  const { stage, pendingRequest } = state
  const isBlink = Boolean(pendingRequest) && stage.status !== 'speaking'
  const effectiveStatus = isBlink ? 'requesting_floor' : stage.status

  const hasAside = stage.showTranscript || stage.showAudience
  const visibleAudience = state.audience.filter((q) => q.status !== 'dismissed').slice(0, 5)
  const highlightedQ = visibleAudience.find((q) => q.status === 'highlighted') || null
  const recentTranscript = state.transcript.slice(-18)

  const activeCaption =
    stage.status === 'muted' || !liveCaption || !liveCaption.text.trim() ? null : liveCaption

  const subtitleOverlay = activeCaption ? (
    <div
      data-testid="stage-subtitles"
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute inset-x-3 sm:inset-x-5 bottom-3 sm:bottom-5 z-10 flex justify-center"
    >
      <div
        className={`max-w-[94%] bg-black/90 border border-white/15 border-l-[3px] px-3.5 py-2 sm:px-4 sm:py-2.5 ${
          activeCaption.role === 'sarah' ? 'border-l-primary' : 'border-l-neon-green'
        }`}
      >
        <div
          className={`font-mono text-[10px] sm:text-[11px] leading-none mb-1 ${
            activeCaption.role === 'sarah' ? 'text-primary' : 'text-neon-green'
          }`}
        >
          {activeCaption.speaker}
        </div>
        <p className="font-sans text-base sm:text-xl xl:text-2xl font-medium leading-snug text-white whitespace-pre-line">
          {activeCaption.text}
        </p>
      </div>
    </div>
  ) : null

  return (
    <div className="min-h-screen lg:h-screen bg-background bg-grid text-foreground flex flex-col overflow-x-hidden lg:overflow-hidden">
      {/* Compact Broadcast Top Bar */}
      <header className="shrink-0 border-b border-border bg-card/95 px-3 sm:px-5 h-12 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <img src="/glitch_logo.webp" alt="GL!TCH Society" className="h-5 w-auto shrink-0" />
          <span className="font-display text-xs sm:text-sm text-primary tracking-wider truncate">
            SARAH_LIVE
          </span>
          <span className="hidden md:inline font-mono text-xs text-muted-foreground border-l border-border pl-3">
            12.12.2026 // PRIMA CLASSE RAGUSA
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 font-mono text-xs shrink-0">
          {audioBlocked && audioEnabled && (
            <button
              type="button"
              onClick={onUnlockAudio}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-primary text-black font-bold border border-primary hover:opacity-90"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>ATTIVA AUDIO</span>
            </button>
          )}

          {!pureStage && (stage.status === 'speaking' || stage.status === 'muted') && (
            <button
              type="button"
              onClick={onKillSwitch}
              className={`inline-flex items-center gap-1 px-2 py-1 border font-mono text-xs transition-colors ${
                stage.status === 'muted'
                  ? 'border-neon-green text-neon-green bg-black hover:bg-neon-green hover:text-black'
                  : 'border-primary text-primary bg-black hover:bg-primary hover:text-black'
              }`}
              title={stage.status === 'muted' ? 'Riattiva Sarah (tasto K)' : 'Interrompi Sarah subito (tasto K)'}
            >
              {stage.status === 'muted' ? (
                <>
                  <Power className="w-3 h-3" />
                  <span className="hidden sm:inline">RIATTIVA [K]</span>
                </>
              ) : (
                <>
                  <Square className="w-3 h-3 fill-current" />
                  <span className="hidden sm:inline">SPEGNI [K]</span>
                </>
              )}
            </button>
          )}

          <span
            className={`inline-flex items-center gap-1.5 px-2 py-1 border ${
              micMode !== 'off'
                ? 'border-neon-green/70 text-neon-green bg-black'
                : 'border-border text-muted-foreground bg-black'
            }`}
          >
            {micMode !== 'off' ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{micMode === 'soniox-rt' ? 'MIC RT' : micMode === 'soniox-chunk' ? 'MIC CHUNK' : 'MIC OFF'}</span>
          </span>

          <span
            className={`hidden md:inline-flex items-center gap-1.5 px-2 py-1 border ${
              state.artifactSync.lastSavedAt > 0
                ? 'border-neon-green/50 text-neon-green bg-black'
                : 'border-border text-muted-foreground bg-black'
            }`}
            title={state.artifactSync.lastPath || 'Trascrizione su Cora'}
          >
            <Radio className="w-3 h-3" />
            {state.artifactSync.lastSavedAt > 0
              ? `CORA ${formatShortTime(state.artifactSync.lastSavedAt).slice(0, 5)}`
              : capabilities.coraApi
                ? 'CORA PRONTO'
                : 'LOCALE'}
          </span>

          <span className="hidden sm:inline text-muted-foreground tabular-nums">{clock}</span>

          {!pureStage && (
            <>
              <button
                type="button"
                onClick={onToggleAudio}
                title={audioEnabled ? 'Audio attivo su questa finestra' : 'Audio disattivato su questa finestra'}
                className={`p-1.5 border transition-colors ${
                  audioEnabled ? 'border-primary text-primary bg-black' : 'border-border text-muted-foreground bg-black hover:text-foreground'
                }`}
              >
                {audioEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={onToggleRegia}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-border bg-secondary text-foreground hover:border-primary hover:text-primary transition-colors"
                title="Apri o chiudi Regia (tasto R)"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>REGIA</span>
              </button>

              <a
                href="?mode=regia"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden xl:inline-flex items-center gap-1 px-2 py-1 border border-border text-muted-foreground hover:border-primary hover:text-primary transition-colors"
                title="Apri Regia in una seconda finestra (doppio schermo)"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </>
          )}
        </div>
      </header>

      {/* Main 16:9 Stage Projection Grid (or Brochure Showcase) */}
      {state.brochure && state.brochure.showcase?.mode && state.brochure.showcase.mode !== 'off' ? (
        <main className="relative flex-1 min-h-0 p-3 sm:p-4 flex flex-col overflow-hidden">
          <BrochureStageOverlay
            brochure={state.brochure}
            pureStage={pureStage}
            onChangeShowcase={onChangeBrochureShowcase}
          />
          {subtitleOverlay}
        </main>
      ) : (
      <main className="flex-1 min-h-0 p-3 sm:p-4 lg:p-4 xl:p-5 grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4">
        {/* LEFT COLUMN: MAIN 8-BIT CRT FEED + OVERLAY SUBTITLES + BLINK ALERT */}
        <section className={`${hasAside ? 'lg:col-span-8 xl:col-span-9' : 'lg:col-span-12'} flex flex-col gap-3 min-h-0 overflow-hidden`}>
          <div className="lg:flex-1 lg:min-h-0 w-full flex items-center justify-center stage-crt-slot">
            <SarahCanvas8Bit
              status={effectiveStatus}
              telemetry={telemetry}
              shadesOn={stage.shadesOn}
              fitStage
              reducedMotion={reducedMotion}
              overlay={subtitleOverlay}
            />
          </div>

          {/* BLINK INTERVENTION BANNER (unmistakable from back of pub!) */}
          {isBlink && pendingRequest && (
            <div
              role="status"
              aria-live="assertive"
              className="shrink-0 border-2 border-neon-pink bg-card p-2.5 sm:p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            >
              <div className="min-w-0 space-y-1">
                <div className="inline-flex items-center gap-2 font-display text-xs sm:text-sm px-2 py-0.5 blink-floor-banner">
                  ! SARAH CHIEDE LA PAROLA !
                </div>
                <p className="font-sans text-lg sm:text-xl font-semibold text-foreground leading-snug">
                  «{pendingRequest.teaser}»
                </p>
              </div>
              {!pureStage && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onGrantFloor}
                    className="bg-primary text-black font-mono text-xs sm:text-sm font-bold px-3.5 py-2 btn-hard"
                  >
                    DAI LA PAROLA [SPAZIO]
                  </button>
                  <button
                    type="button"
                    onClick={onDismissRequest}
                    className="border border-border bg-black text-muted-foreground hover:text-foreground font-mono text-xs px-2.5 py-2"
                  >
                    IGNORA
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* RIGHT COLUMN: COMPACT LIVE TRANSCRIPT + AUDIENCE /SARAH QUESTIONS */}
        {hasAside && (
        <aside className="lg:col-span-4 xl:col-span-3 flex flex-col gap-3 min-h-0 overflow-hidden">
          {/* LIVE TRANSCRIPT PANEL */}
          {stage.showTranscript && (
            <div className="flex-1 min-h-[200px] border border-border bg-card flex flex-col overflow-hidden">
              <div className="shrink-0 px-3 py-2 bg-secondary border-b border-border flex items-center justify-between font-mono text-[11px]">
                <span className="text-neon-green font-semibold">TRASCRIZIONE LIVE</span>
                <span className="text-muted-foreground tabular-nums">{state.transcript.length}</span>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2 text-xs sm:text-sm">
                {recentTranscript.length === 0 && !interimText && (
                  <p className="font-mono text-xs text-muted-foreground">
                    In attesa del microfono o del primo intervento dal palco…
                  </p>
                )}

                {recentTranscript.map((entry) => (
                  <div
                    key={entry.id}
                    className={`border-l-2 pl-2 py-0.5 ${
                      entry.role === 'sarah'
                        ? 'border-primary'
                        : entry.role === 'audience'
                          ? 'border-neon-pink'
                          : 'border-border'
                    }`}
                  >
                    <div className="flex items-baseline gap-1.5 font-mono text-[10px] text-muted-foreground">
                      <span className="tabular-nums">{formatShortTime(entry.ts)}</span>
                      <span
                        className={
                          entry.role === 'sarah'
                            ? 'text-primary font-semibold'
                            : entry.role === 'audience'
                              ? 'text-neon-pink font-semibold'
                              : 'text-foreground/80'
                        }
                      >
                        {entry.speaker}
                      </span>
                    </div>
                    <p className="font-sans text-foreground/95 leading-snug">{entry.text}</p>
                  </div>
                ))}

                {interimText && (
                  <div className="border-l-2 border-neon-green pl-2 py-0.5">
                    <div className="font-mono text-[10px] text-neon-green">IN ASCOLTO…</div>
                    <p className="font-sans text-muted-foreground leading-snug">
                      {interimText}
                      <span className="inline-block w-1.5 h-3.5 bg-neon-green ml-1 align-middle cursor-blink" />
                    </p>
                  </div>
                )}
                <div ref={transcriptEndRef} />
              </div>
            </div>
          )}

          {/* AUDIENCE CHAT /SARAH PANEL */}
          {stage.showAudience && (
            <div className="shrink-0 lg:max-h-[40%] border border-neon-pink/60 bg-card flex flex-col overflow-hidden">
              <div className="shrink-0 px-3 py-2 bg-secondary border-b border-border flex items-center justify-between font-mono text-[11px]">
                <span className="text-neon-pink font-semibold">PUBBLICO · /sarah</span>
                <span className="text-muted-foreground">{visibleAudience.length}</span>
              </div>

              <div className="overflow-y-auto p-3 space-y-2">
                {highlightedQ && (
                  <div className="border-2 border-neon-pink bg-black p-2.5 space-y-1">
                    <div className="font-mono text-[10px] text-neon-pink font-semibold">
                      IN EVIDENZA · {highlightedQ.name}
                    </div>
                    <p className="font-sans text-sm sm:text-base font-medium text-foreground leading-snug">
                      «{highlightedQ.question}»
                    </p>
                  </div>
                )}

                {visibleAudience.filter((q) => q.id !== highlightedQ?.id).length === 0 && !highlightedQ && (
                  <p className="font-sans text-xs text-muted-foreground">
                    Scrivi a Sarah su <span className="font-mono text-foreground">/sarah</span>: le domande salgono qui.
                  </p>
                )}

                {visibleAudience
                  .filter((q) => q.id !== highlightedQ?.id)
                  .slice(0, 3)
                  .map((q) => (
                    <div key={q.id} className="border border-border bg-black/70 px-2.5 py-1.5 space-y-0.5">
                      <div className="flex items-center justify-between font-mono text-[10px] text-muted-foreground">
                        <span className="text-neon-pink">{q.name}</span>
                        <span>{q.status === 'answered' ? 'RISPOSTA' : 'IN CODA'}</span>
                      </div>
                      <p className="font-sans text-xs sm:text-sm text-foreground/90 leading-snug">{q.question}</p>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </aside>
        )}
      </main>
      )}
    </div>
  )
}
