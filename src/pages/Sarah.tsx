import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Calendar, Check, Copy, ExternalLink, MapPin, Shield, Ticket } from 'lucide-react'
import { Header, Footer } from '@/components/sections'
import { PageMeta } from '@/components/PageMeta'
import { sarahContent as t } from '@/content/sarah'

const Sarah = () => {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null)

  const copyPrompt = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedIdx(idx)
      window.setTimeout(() => {
        setCopiedIdx((curr) => (curr === idx ? null : curr))
      }, 2000)
    } catch {
      setCopiedIdx(null)
    }
  }

  return (
    <div className="min-h-screen bg-background bg-grid text-foreground overflow-x-hidden flex flex-col">
      <PageMeta title={t.pageTitle} path={t.path} />
      <Header />

      <main className="flex-1 container mx-auto px-4 pt-6 pb-16 md:pt-10 md:pb-24">
        <div className="max-w-6xl mx-auto">
          {/* Ritorno alla sezione dettagli dell'evento */}
          <div className="mb-6">
            <Link
              to={t.backLink.href}
              className="inline-flex items-center gap-2 font-mono text-xs sm:text-sm text-muted-foreground hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <ArrowLeft className="w-4 h-4" />
              {t.backLink.label}
            </Link>
          </div>

          {/*
            Ordine DOM pensato per il telefono al pub:
            1) Intestazione compatta con volto pixel art + nome
            2) Finestra chat live subito raggiungibile senza scorrere muri di testo
            3) Dossier evento e spunti sotto (su desktop a sinistra della chat)
          */}
          <div className="grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[auto_1fr] gap-6 lg:gap-8 items-start">
            {/* 1. Intestazione identità */}
            <header className="lg:col-span-4 lg:row-start-1">
              <div className="flex items-center gap-4">
                <img
                  src={t.avatar.src}
                  alt={t.avatar.alt}
                  width={68}
                  height={68}
                  className="w-16 h-16 sm:w-[72px] sm:h-[72px] shrink-0 border border-neon-pink/70 bg-[#080808] block"
                  style={{ imageRendering: 'pixelated' }}
                />
                <div className="min-w-0">
                  <h1 className="font-display text-3xl sm:text-4xl text-foreground leading-none tracking-tight">
                    {t.name}
                  </h1>
                  <p className="font-mono text-xs sm:text-sm text-neon-pink mt-2">{t.role}</p>
                </div>
              </div>
              <p className="mt-4 text-base text-foreground/90 leading-relaxed max-w-[60ch]">
                {t.intro}
              </p>
            </header>

            {/* 2. Terminale chat live (protagonista della pagina) */}
            <section
              aria-label={t.terminal.iframeTitle}
              className="lg:col-span-8 lg:row-start-1 lg:row-span-2 w-full"
            >
              <div className="border border-neon-pink/60 bg-[#080808]">
                <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-[#141414] border-b border-neon-pink/35">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
                      <span className="w-2.5 h-2.5 rounded-full bg-neon-pink" />
                      <span className="w-2.5 h-2.5 rounded-full bg-primary" />
                      <span className="w-2.5 h-2.5 rounded-full bg-neon-green" />
                    </span>
                    <span className="font-mono text-xs text-muted-foreground truncate">
                      {t.terminal.title}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-neon-green">
                      <span aria-hidden="true" className="w-2 h-2 bg-neon-green" />
                      {t.terminal.status}
                    </span>
                    <a
                      href={t.embedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={t.terminal.openExternalLabel}
                      aria-label={t.terminal.openExternalLabel}
                      className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{t.terminal.openExternalLabel}</span>
                    </a>
                  </div>
                </div>

                <div className="w-full h-[70dvh] min-h-[520px] max-h-[680px] lg:h-[74vh] lg:min-h-[620px] lg:max-h-[780px] bg-[#080808]">
                  <iframe
                    src={t.embedUrl}
                    title={t.terminal.iframeTitle}
                    allow="clipboard-write"
                    className="w-full h-full border-0 block bg-[#080808]"
                  />
                </div>
              </div>
            </section>

            {/* 3. Dossier evento e spunti di conversazione */}
            <aside className="lg:col-span-4 lg:row-start-2 space-y-6">
              {/* Spunti copiabili */}
              <div className="border border-dashed border-border bg-card/70 p-4 sm:p-5">
                <p className="font-mono text-xs text-neon-green mb-3">{t.prompts.heading}</p>
                <ul className="space-y-3">
                  {t.prompts.items.map((prompt, idx) => {
                    const copied = copiedIdx === idx
                    return (
                      <li
                        key={prompt}
                        className="flex items-start justify-between gap-3 border-t border-border/60 first:border-t-0 pt-3 first:pt-0"
                      >
                        <div className="flex gap-2.5 text-sm text-foreground leading-snug min-w-0">
                          <span aria-hidden="true" className="font-mono text-neon-pink shrink-0">
                            ?&gt;
                          </span>
                          <span>{prompt}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyPrompt(prompt, idx)}
                          className="shrink-0 inline-flex items-center gap-1 font-mono text-xs text-muted-foreground hover:text-primary transition-colors px-2 py-1 border border-border hover:border-primary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          aria-label={`${copied ? t.prompts.copiedLabel : t.prompts.copyLabel}: ${prompt}`}
                        >
                          {copied ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-neon-green" />
                              <span className="text-neon-green">{t.prompts.copiedLabel}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>{t.prompts.copyLabel}</span>
                            </>
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>

              {/* Riepilogo rapido evento */}
              <div className="border border-border bg-card p-4 sm:p-5 space-y-3">
                <h2 className="font-display text-lg text-foreground leading-snug">
                  {t.eventCard.title}
                </h2>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2.5">
                    <Calendar className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <span>{t.eventCard.when}</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <span>{t.eventCard.where}</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Ticket className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <span>{t.eventCard.entry}</span>
                  </li>
                </ul>
                <div className="pt-1">
                  <Link
                    to={t.eventCard.detailsHref}
                    className="font-mono text-xs text-primary underline underline-offset-4 hover:text-foreground transition-colors"
                  >
                    {t.eventCard.detailsLabel}
                  </Link>
                </div>
              </div>

              {/* Nota isolamento */}
              <p className="flex items-start gap-2 text-xs text-muted-foreground leading-relaxed">
                <Shield className="w-4 h-4 text-neon-green shrink-0 mt-0.5" />
                <span>{t.sealNote}</span>
              </p>
            </aside>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}

export default Sarah
