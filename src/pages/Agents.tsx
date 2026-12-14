import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { ArrowRight, MessageSquare, Wrench } from 'lucide-react'
import { Header, Footer, SectionDivider } from '@/components/sections'
import { PageMeta } from '@/components/PageMeta'
import { Badge } from '@/components/Badge'
import { agentsPageContent as c } from '@/content/agents'

const ACCENT_STYLES = {
  pink: {
    onlineFrame: 'border border-neon-pink/60 shadow-[0_0_50px_hsl(var(--neon-pink)/0.14)]',
    buildingFrame: 'border border-dashed border-neon-pink/60 shadow-[0_0_40px_hsl(var(--neon-pink)/0.1)]',
    barBorder: 'border-neon-pink/25',
    dot: 'bg-neon-pink/80',
    avatarBorder: 'border-neon-pink/70',
    episodeText: 'text-neon-pink',
    cta: 'bg-neon-pink text-black border border-neon-pink',
  },
  orange: {
    onlineFrame: 'border border-primary/60 shadow-[0_0_50px_hsl(var(--primary)/0.14)]',
    buildingFrame: 'border border-dashed border-primary/60 shadow-[0_0_40px_hsl(var(--primary)/0.1)]',
    barBorder: 'border-primary/25',
    dot: 'bg-primary/80',
    avatarBorder: 'border-primary/70',
    episodeText: 'text-primary',
    cta: 'bg-primary text-black border border-primary',
  },
} as const

const Agents = () => {
  return (
    <div className="min-h-screen bg-background bg-grid text-foreground overflow-x-hidden">
      <PageMeta title={c.pageTitle} path={c.path} />
      <Header />

      <main className="container mx-auto px-4 pt-14 pb-20 max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="mb-12"
        >
          <Badge className="mb-5">{c.badge}</Badge>
          <h1 className="font-display text-4xl sm:text-5xl md:text-6xl leading-tight mb-5">
            {c.title}
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl leading-relaxed">
            {c.description}
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
          {c.agents.map((agent) => {
            const isOnline = agent.status === 'online'
            const tone = ACCENT_STYLES[agent.accent]
            return (
              <article
                key={agent.id}
                id={agent.id}
                className={`scroll-mt-24 bg-black flex flex-col relative overflow-hidden ${
                  isOnline ? tone.onlineFrame : tone.buildingFrame
                }`}
              >
                <div
                  className={`flex items-center justify-between gap-3 px-5 py-3 border-b bg-white/[0.03] font-mono text-xs ${tone.barBorder}`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${tone.dot}`} />
                    <span className="w-2.5 h-2.5 rounded-full bg-yellow-400/80 shrink-0" />
                    <span className="w-2.5 h-2.5 rounded-full bg-neon-green/80 shrink-0" />
                    <span className="ml-2 text-muted-foreground truncate">{agent.terminalTitle}</span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 border font-semibold shrink-0 ${
                      isOnline
                        ? 'border-neon-green/60 text-neon-green bg-neon-green/10'
                        : 'border-primary/60 text-primary bg-primary/10'
                    }`}
                  >
                    {isOnline ? (
                      <span className="w-2 h-2 rounded-full bg-neon-green" aria-hidden="true" />
                    ) : (
                      <Wrench className="w-3 h-3" aria-hidden="true" />
                    )}
                    <span>{agent.statusLabel}</span>
                  </span>
                </div>

                <div aria-hidden="true" className="scanlines absolute inset-0 pointer-events-none" />

                <div className="relative p-6 md:p-8 flex-1 flex flex-col">
                  <div className="flex items-start gap-5 mb-6">
                    <div
                      className={`w-24 h-24 sm:w-28 sm:h-28 shrink-0 overflow-hidden bg-[#080808] border ${tone.avatarBorder}`}
                    >
                      <img
                        src={agent.avatar.src}
                        alt={agent.avatar.alt}
                        width={112}
                        height={112}
                        className={`w-full h-full object-cover block ${
                          agent.avatar.pixelated ? '[image-rendering:pixelated]' : ''
                        }`}
                      />
                    </div>

                    <div className="min-w-0">
                      <p className={`font-mono text-xs mb-1.5 ${tone.episodeText}`}>
                        {agent.episode}
                      </p>
                      <h2 className="font-display text-3xl text-foreground leading-tight mb-1.5">
                        {agent.name}
                      </h2>
                      <p className="font-mono text-xs text-muted-foreground leading-snug">
                        {agent.role}
                      </p>
                    </div>
                  </div>

                  <p className="text-base text-foreground/90 leading-relaxed mb-6">
                    {agent.description}
                  </p>

                  <div className="border border-border bg-card/60 p-4 font-mono text-xs space-y-1.5 mb-8">
                    {agent.logs.map((entry) => (
                      <p key={entry} className="text-muted-foreground">
                        <span className={isOnline ? 'text-neon-green' : 'text-primary'}>&gt; </span>
                        <span className="text-foreground/90">{entry}</span>
                      </p>
                    ))}
                  </div>

                  <div className="mt-auto space-y-4">
                    {isOnline && agent.primaryAction ? (
                      <Link
                        to={agent.primaryAction.url}
                        className={`btn-hard w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 font-mono text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-green focus-visible:ring-offset-2 focus-visible:ring-offset-black ${tone.cta}`}
                      >
                        <MessageSquare className="w-4 h-4" aria-hidden="true" />
                        <span>{agent.primaryAction.label}</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </Link>
                    ) : (
                      <div
                        aria-disabled="true"
                        className="w-full inline-flex items-center justify-center gap-2.5 border border-dashed border-primary/50 bg-primary/[0.06] text-primary px-6 py-3.5 font-mono text-sm font-semibold select-none"
                      >
                        <Wrench className="w-4 h-4" aria-hidden="true" />
                        <span>{agent.disabledLabel}</span>
                      </div>
                    )}

                    <div className="pt-4 border-t border-dashed border-border flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-xs">
                      {agent.links.map((link) =>
                        link.url.startsWith('http') ? (
                          <a
                            key={link.url}
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-primary transition-colors"
                          >
                            <span>{link.label}</span>
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                        ) : (
                          <Link
                            key={link.url}
                            to={link.url}
                            className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-primary transition-colors"
                          >
                            <span>{link.label}</span>
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </Link>
                        ),
                      )}
                    </div>
                  </div>
                </div>
              </article>
            )
          })}
        </div>

        <SectionDivider />

        <section className="border border-border bg-card p-6 md:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="max-w-2xl">
            <p className="font-mono text-xs text-neon-green mb-2">{c.ethicsNote.prompt}</p>
            <p className="text-base text-foreground/90 leading-relaxed">{c.ethicsNote.text}</p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0 font-mono text-xs">
            {c.ethicsNote.links.map((link) => (
              <Link
                key={link.url}
                to={link.url}
                className="inline-flex items-center gap-1.5 border border-border bg-black px-4 py-2.5 text-foreground hover:border-primary hover:text-primary transition-colors"
              >
                <span>{link.label}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}

export default Agents
