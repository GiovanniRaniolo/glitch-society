import { ExternalLink, Grid2x2, Maximize2, Monitor, Smartphone, X } from 'lucide-react'
import { resolvePublicApiUrl } from '../lib/api'
import type { BrochureShowcaseMode, BrochureState } from '../types'

interface BrochureStageOverlayProps {
  brochure: BrochureState
  pureStage: boolean
  onChangeShowcase: (patch: {
    mode?: BrochureShowcaseMode
    activeSlot?: number
    viewport?: 'desktop' | 'mobile'
  }) => void
}

export function BrochureStageOverlay({ brochure, pureStage, onChangeShowcase }: BrochureStageOverlayProps) {
  const { showcase, photo, photoAnalysis, selectedPrompts, artifacts } = brochure
  const readyArtifacts = artifacts.filter((a) => a.status === 'ready' && a.publicUrl)
  const activeArtifact =
    artifacts.find((a) => a.slot === showcase.activeSlot && a.status === 'ready') || readyArtifacts[0] || null
  const photoUrl = photo?.publicUrl ? resolvePublicApiUrl(photo.publicUrl) : ''

  return (
    <div
      data-testid="stage-brochure-overlay"
      className="flex-1 min-h-0 flex flex-col border border-primary/70 bg-[#050505] overflow-hidden"
    >
      {/* Compact control bar */}
      <div className="shrink-0 px-3 py-2 bg-card border-b border-border flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-primary font-bold">DEMO LIVE // BROCHURE</span>
          <span className="text-muted-foreground hidden sm:inline">
            {showcase.mode === 'photo'
              ? 'FOGLIO ORIGINALE'
              : showcase.mode === 'prompts'
                ? '3 PROMPT SCELTI DA SARAH'
                : showcase.mode === 'grid'
                  ? '3 ARTEFATTI NAVIGABILI'
                  : activeArtifact
                    ? `ARTEFATTO #${activeArtifact.slot} · ${activeArtifact.author}`
                    : 'BROCHURE'}
          </span>
        </div>

        {!pureStage && (
          <div className="flex flex-wrap items-center gap-1.5">
            {readyArtifacts.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => onChangeShowcase({ mode: 'grid' })}
                  className={`inline-flex items-center gap-1 px-2 py-1 border ${
                    showcase.mode === 'grid'
                      ? 'border-neon-green bg-neon-green text-black font-bold'
                      : 'border-border bg-black text-foreground hover:border-neon-green'
                  }`}
                >
                  <Grid2x2 className="w-3.5 h-3.5" />
                  <span>GRIGLIA</span>
                </button>
                {readyArtifacts.map((art) => (
                  <button
                    key={`sw-${art.slot}`}
                    type="button"
                    data-testid={`stage-brochure-tab-${art.slot}`}
                    onClick={() => onChangeShowcase({ mode: 'artifact', activeSlot: art.slot })}
                    className={`px-2 py-1 border ${
                      showcase.mode === 'artifact' && activeArtifact?.slot === art.slot
                        ? 'border-primary bg-primary text-black font-bold'
                        : 'border-border bg-black text-foreground hover:border-primary'
                    }`}
                  >
                    #{art.slot} {art.author}
                  </button>
                ))}
              </>
            )}

            {showcase.mode === 'artifact' && activeArtifact && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onChangeShowcase({
                      viewport: showcase.viewport === 'mobile' ? 'desktop' : 'mobile',
                    })
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 border border-border bg-black text-foreground hover:border-primary"
                  title="Cambia tra vista Desktop e vista Smartphone"
                >
                  {showcase.viewport === 'mobile' ? (
                    <>
                      <Monitor className="w-3.5 h-3.5" />
                      <span>Desktop</span>
                    </>
                  ) : (
                    <>
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>Mobile</span>
                    </>
                  )}
                </button>
                <a
                  href={resolvePublicApiUrl(activeArtifact.publicUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2 py-1 border border-border bg-black text-primary hover:border-primary"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </>
            )}

            <button
              type="button"
              data-testid="stage-brochure-close"
              onClick={() => onChangeShowcase({ mode: 'off' })}
              className="inline-flex items-center gap-1 px-2 py-1 border border-neon-pink text-neon-pink hover:bg-neon-pink hover:text-black font-semibold"
            >
              <X className="w-3.5 h-3.5" />
              <span>SARAH</span>
            </button>
          </div>
        )}
      </div>

      {/* MODE: PHOTO */}
      {showcase.mode === 'photo' && (
        <div className="flex-1 min-h-0 p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center overflow-y-auto">
          <div className="lg:col-span-7 h-full flex items-center justify-center border border-border bg-black p-3">
            {photoUrl ? (
              <img
                src={photoUrl}
                alt="Foglio di carta originale"
                className="max-h-[72vh] w-auto object-contain"
              />
            ) : (
              <p className="font-mono text-sm text-muted-foreground">Nessuna foto caricata.</p>
            )}
          </div>
          <div className="lg:col-span-5 space-y-4">
            <div className="font-mono text-xs text-neon-green font-bold">
              [ SCRIVI IL TUO PROMPT SU GLITCHSOCIETY.DEV/SARAH ]
            </div>
            <h2 className="font-display text-2xl xl:text-3xl text-foreground leading-tight">
              {photoAnalysis?.title || 'Dal foglio di carta alla brochure navigabile'}
            </h2>
            <p className="font-sans text-base text-muted-foreground leading-relaxed">
              {photoAnalysis?.summary ||
                'Invia il tuo prompt dalla chat di Sarah: descrivi stile, colori, tono o sezioni. Sarah sceglierà i 3 prompt più interessanti e li vedremo diventare 3 brochure vere.'}
            </p>
            {photoAnalysis && photoAnalysis.items.length > 0 && (
              <div className="border border-border bg-card p-3.5 space-y-2">
                <div className="font-mono text-xs text-primary font-semibold">VOCI LETTE SUL FOGLIO</div>
                <ul className="space-y-1.5 font-sans text-sm text-foreground">
                  {photoAnalysis.items.slice(0, 8).map((item, idx) => (
                    <li key={`${item.name}-${idx}`} className="flex justify-between gap-3 border-b border-border/50 pb-1 last:border-b-0">
                      <span>{item.name}</span>
                      {item.price && <span className="font-mono text-primary font-semibold shrink-0">{item.price}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODE: 3 SELECTED PROMPTS */}
      {showcase.mode === 'prompts' && (
        <div className="flex-1 min-h-0 p-5 flex flex-col justify-center gap-5 overflow-y-auto">
          <div className="text-center space-y-1">
            <div className="font-mono text-xs text-primary font-bold">SARAH CONNOR HA SCELTO I 3 PROMPT</div>
            <h2 className="font-display text-2xl xl:text-3xl text-foreground">
              Stesso foglio · 3 direzioni diverse
            </h2>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {selectedPrompts.map((sel) => (
              <article key={sel.slot} className="border-2 border-primary/80 bg-card p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between font-mono text-xs">
                  <span className="text-primary font-bold text-base">[ 0{sel.slot} ]</span>
                  <span className="text-neon-pink font-bold text-sm">{sel.name}</span>
                </div>
                <p className="font-sans text-lg xl:text-xl font-medium text-foreground leading-snug">
                  «{sel.prompt}»
                </p>
                {sel.reason && (
                  <p className="mt-auto pt-3 border-t border-border font-mono text-xs text-muted-foreground leading-relaxed">
                    <span className="text-neon-green font-bold">SARAH:</span> {sel.reason}
                  </p>
                )}
              </article>
            ))}
          </div>
        </div>
      )}

      {/* MODE: 3-UP LIVE GRID */}
      {showcase.mode === 'grid' && (
        <div className="flex-1 min-h-0 p-3 grid grid-cols-1 lg:grid-cols-3 gap-3 overflow-hidden">
          {artifacts.map((art) => {
            const url = art.publicUrl ? resolvePublicApiUrl(art.publicUrl) : ''
            return (
              <div
                key={`grid-${art.slot}`}
                data-testid={`stage-brochure-grid-card-${art.slot}`}
                className="border border-border bg-card flex flex-col min-h-0 overflow-hidden"
              >
                <div className="shrink-0 px-3 py-2 bg-secondary border-b border-border flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-bold text-primary truncate">
                      [0{art.slot}] {art.author}
                    </div>
                    <div className="font-sans text-xs text-muted-foreground truncate">
                      {art.title || art.prompt}
                    </div>
                  </div>
                  {art.status === 'ready' && (
                    <button
                      type="button"
                      data-testid={`stage-brochure-expand-${art.slot}`}
                      onClick={() => onChangeShowcase({ mode: 'artifact', activeSlot: art.slot })}
                      className="shrink-0 inline-flex items-center gap-1 bg-primary text-black font-mono text-[11px] font-bold px-2 py-1"
                    >
                      <Maximize2 className="w-3 h-3" />
                      <span>APRI</span>
                    </button>
                  )}
                </div>
                <div className="flex-1 min-h-0 bg-black">
                  {art.status === 'ready' && url ? (
                    <iframe
                      title={art.title || `Brochure #${art.slot}`}
                      src={url}
                      sandbox="allow-scripts allow-forms allow-popups"
                      className="w-full h-full bg-white border-0"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-4 font-mono text-xs text-muted-foreground text-center">
                      {art.status === 'error' ? art.error : 'Generazione in corso…'}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* MODE: SINGLE INTERACTIVE ARTIFACT */}
      {showcase.mode === 'artifact' && (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {activeArtifact && activeArtifact.publicUrl ? (
            <>
              <div className="shrink-0 px-4 py-1.5 bg-black border-b border-border flex flex-wrap items-center justify-between gap-2 text-xs">
                <p className="font-sans text-foreground/90 truncate max-w-[75%]">
                  <span className="font-mono text-neon-pink font-bold mr-2">{activeArtifact.author}:</span>
                  «{activeArtifact.prompt}»
                </p>
                <span className="font-mono text-[11px] text-neon-green">
                  NAVIGABILE DAL VIVO · {showcase.viewport === 'mobile' ? 'MOBILE 390px' : 'DESKTOP'}
                </span>
              </div>
              <div className="flex-1 min-h-0 bg-[#080808] p-2 flex items-center justify-center overflow-hidden">
                <iframe
                  key={`${activeArtifact.publicUrl}-${showcase.viewport}`}
                  data-testid="stage-brochure-active-iframe"
                  title={activeArtifact.title || `Brochure #${activeArtifact.slot}`}
                  src={resolvePublicApiUrl(activeArtifact.publicUrl)}
                  sandbox="allow-scripts allow-forms allow-popups"
                  className={`h-full bg-white border transition-all ${
                    showcase.viewport === 'mobile'
                      ? 'w-[390px] max-w-full border-2 border-primary'
                      : 'w-full border-border'
                  }`}
                />
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center font-mono text-sm text-muted-foreground">
              Nessun artefatto brochure pronto da mostrare.
            </div>
          )}
        </div>
      )}
    </div>
  )
}
