import { useEffect, useRef, useState } from 'react'
import { ExternalLink, Mic, MicOff, Radio, Sliders, Square, Volume2, VolumeX } from 'lucide-react'
import type { AudioTelemetry, Capabilities, LiveSessionState } from '../types'
import type { MicMode } from '../lib/audio'
import { SarahCanvas8Bit } from './SarahCanvas8Bit'

interface StageViewProps {
  state: LiveSessionState
  capabilities: Capabilities
  telemetry: AudioTelemetry
  micMode: MicMode
  interimText: string
  audioEnabled: boolean
  pureStage: boolean
  reducedMotion: boolean
  onToggleRegia: () => void
  onToggleAudio: () => void
  onGrantFloor: () => void
  onDismissRequest: () => void
  onKillSwitch: () => void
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
  audioEnabled,
  pureStage,
  reducedMotion,
  onToggleRegia,
  onToggleAudio,
  onGrantFloor,
  onDismissRequest,
  onKillSwitch,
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

      {/* Main 16:9 Stage Projection Grid */}
      <main className="flex-1 min-h-0 p-3 sm:p-4 lg:p-4 xl:p-5 grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 xl:gap-5">
        {/* LEFT COLUMN: 8-BIT CRT FEED + BLINK ALERT + PROJECTOR SUBTITLES */}
        <section className={`${hasAside ? 'lg:col-span-7 xl:col-span-7' : 'lg:col-span-12'} flex flex-col gap-3 min-h-0 overflow-hidden`}>
          <div className="lg:flex-1 lg:min-h-0 w-full flex items-center justify-center stage-crt-slot">
            <SarahCanvas8Bit
              status={effectiveStatus}
              telemetry={telemetry}
              shadesOn={stage.shadesOn}
              fitStage
              reducedMotion={reducedMotion}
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

          {/* PROJECTOR SUBTITLES BOX */}
          <div
            data-testid="stage-subtitles"
            className={`shrink-0 min-h-[96px] lg:max-h-[164px] overflow-y-auto border bg-card p-3 sm:p-4 flex flex-col justify-between gap-1.5 ${
              stage.status === 'speaking'
                ? 'border-primary border-l-4'
                : stage.status === 'muted'
                  ? 'border-primary/60'
                  : 'border-border'
            }`}
          >
            <div className="flex items-center justify-between gap-2 font-mono text-xs text-muted-foreground">
              <span className={stage.status === 'speaking' ? 'text-primary font-semibold' : ''}>
                {stage.status === 'speaking'
                  ? 'SARAH CONNOR // IN VOCE'
                  : stage.status === 'muted'
                    ? 'INTERVENTO INTERROTTO DAGLI UMANI'
                    : 'SOTTOTITOLI LIVE'}
              </span>
              {stage.status === 'speaking' && !pureStage && (
                <button
                  type="button"
                  onClick={onKillSwitch}
                  className="inline-flex items-center gap-1 border border-primary bg-black text-primary hover:bg-primary hover:text-black px-2 py-0.5 font-mono text-[11px] transition-colors"
                >
                  <Square className="w-3 h-3 fill-current" />
                  SPEGNI [K]
                </button>
              )}
            </div>

            <p className="font-sans text-lg sm:text-2xl xl:text-[26px] font-medium leading-snug text-foreground">
              {stage.subtitle ? (
                stage.subtitle
              ) : (
                <span className="text-muted-foreground">
                  In ascolto sul dibattito. Scrivete a Sarah su{' '}
                  <span className="text-primary font-semibold">glitchsociety.dev/sarah</span>.
                </span>
              )}
            </p>
          </div>
        </section>

        {/* RIGHT COLUMN: LIVE TRANSCRIPT + AUDIENCE /SARAH QUESTIONS */}
        {hasAside && (
        <aside className="lg:col-span-5 xl:col-span-5 flex flex-col gap-3 min-h-0 overflow-hidden">
          {/* LIVE TRANSCRIPT PANEL */}
          {stage.showTranscript && (
            <div className="flex-1 min-h-[220px] border border-border bg-card flex flex-col overflow-hidden">
              <div className="shrink-0 px-3.5 py-2 bg-secondary border-b border-border flex items-center justify-between font-mono text-xs">
                <span className="text-neon-green font-semibold">TRASCRIZIONE LIVE</span>
                <span className="text-muted-foreground tabular-nums">{state.transcript.length} BATTUTE</span>
              </div>

              <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 text-sm sm:text-base">
                {recentTranscript.length === 0 && !interimText && (
                  <p className="font-mono text-xs text-muted-foreground">
                    In attesa del microfono o del primo intervento dal palco…
                  </p>
                )}

                {recentTranscript.map((entry) => (
                  <div
                    key={entry.id}
                    className={`border-l-2 pl-2.5 py-0.5 ${
                      entry.role === 'sarah'
                        ? 'border-primary'
                        : entry.role === 'audience'
                          ? 'border-neon-pink'
                          : 'border-border'
                    }`}
                  >
                    <div className="flex items-baseline gap-2 font-mono text-[11px] text-muted-foreground">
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
                  <div className="border-l-2 border-neon-green pl-2.5 py-0.5">
                    <div className="font-mono text-[11px] text-neon-green">IN ASCOLTO…</div>
                    <p className="font-sans text-muted-foreground leading-snug">
                      {interimText}
                      <span className="inline-block w-2 h-4 bg-neon-green ml-1 align-middle cursor-blink" />
                    </p>
                  </div>
                )}
                <div ref={transcriptEndRef} />
              </div>
            </div>
          )}

          {/* AUDIENCE CHAT /SARAH PANEL */}
          {stage.showAudience && (
            <div className="shrink-0 lg:max-h-[42%] border border-neon-pink/60 bg-card flex flex-col overflow-hidden">
              <div className="shrink-0 px-3.5 py-2 bg-secondary border-b border-border flex items-center justify-between font-mono text-xs">
                <span className="text-neon-pink font-semibold">DOMANDE DAL PUBBLICO · /sarah</span>
                <span className="text-muted-foreground">{visibleAudience.length}</span>
              </div>

              <div className="overflow-y-auto p-3.5 space-y-2.5">
                {highlightedQ && (
                  <div className="border-2 border-neon-pink bg-black p-3 space-y-1">
                    <div className="font-mono text-[11px] text-neon-pink font-semibold">
                      IN EVIDENZA · {highlightedQ.name}
                    </div>
                    <p className="font-sans text-base sm:text-lg font-medium text-foreground leading-snug">
                      «{highlightedQ.question}»
                    </p>
                  </div>
                )}

                {visibleAudience.filter((q) => q.id !== highlightedQ?.id).length === 0 && !highlightedQ && (
                  <p className="font-sans text-sm text-muted-foreground">
                    Scrivi a Sarah su <span className="font-mono text-foreground">/sarah</span>: le domande più interessanti possono salire qui sullo schermo.
                  </p>
                )}

                {visibleAudience
                  .filter((q) => q.id !== highlightedQ?.id)
                  .slice(0, 3)
                  .map((q) => (
                    <div key={q.id} className="border border-border bg-black/70 px-3 py-2 space-y-0.5">
                      <div className="flex items-center justify-between font-mono text-[11px] text-muted-foreground">
                        <span className="text-neon-pink">{q.name}</span>
                        <span>{q.status === 'answered' ? 'RISPOSTA' : 'IN CODA'}</span>
                      </div>
                      <p className="font-sans text-sm text-foreground/90 leading-snug">{q.question}</p>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </aside>
        )}
      </main>
    </div>
  )
}
