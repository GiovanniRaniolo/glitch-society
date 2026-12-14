import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Header, Footer, SectionDivider } from '@/components/sections'
import { PageMeta } from '@/components/PageMeta'
import { Badge } from '@/components/Badge'
import { UpcomingEventCard } from '@/components/events/UpcomingEventCard'
import { PastEventCard } from '@/components/events/PastEventCard'
import { eventsPageContent as c, upcomingEvent } from '@/content/events'

const Events = () => {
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
          <p className="text-lg text-muted-foreground max-w-2xl leading-relaxed mb-8">
            {c.description}
          </p>

          <nav aria-label="Sezioni eventi" className="flex flex-wrap gap-3">
            {c.jumps.map((jump) => (
              <a
                key={jump.href}
                href={jump.href}
                className="inline-flex items-center gap-2 border border-border bg-card px-4 py-2 font-mono text-xs sm:text-sm text-foreground hover:border-primary hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span>{jump.label}</span>
                <span className="text-primary">({jump.count})</span>
              </a>
            ))}
          </nav>
        </motion.div>

        <section id="prossimi" className="scroll-mt-24 pb-6">
          <div className="mb-8 border-l-2 border-primary pl-4">
            <p className="font-mono text-xs tracking-widest text-primary mb-1">
              {'// '}
              {c.upcomingHeading.kicker}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl text-foreground mb-1">
              {c.upcomingHeading.title}
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground max-w-2xl">
              {c.upcomingHeading.note}
            </p>
          </div>

          <div className="mb-4 flex items-center justify-between gap-3 flex-wrap">
            <span className="inline-flex items-center gap-2 px-3 py-1 border border-dashed border-primary/60 font-mono text-xs sm:text-sm font-medium text-primary">
              <span aria-hidden="true">[</span>
              {upcomingEvent.badge}
              <span aria-hidden="true">]</span>
            </span>
            <span className="font-mono text-xs text-neon-green">DATA E SEDE DA DEFINIRE // {upcomingEvent.episode}</span>
          </div>

          <UpcomingEventCard mode="page" />
        </section>

        <SectionDivider />

        <section id="passati" className="scroll-mt-24 pt-6 pb-12">
          <div className="mb-8 border-l-2 border-neon-pink pl-4">
            <p className="font-mono text-xs tracking-widest text-neon-pink mb-1">
              {'// '}
              {c.pastHeading.kicker}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl text-foreground mb-1">
              {c.pastHeading.title}
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground max-w-2xl">
              {c.pastHeading.note}
            </p>
          </div>

          <PastEventCard />
        </section>

        <SectionDivider />

        <section aria-label={c.bridges.title} className="pt-6">
          <p className="font-mono text-xs tracking-widest text-muted-foreground mb-6">
            {'// '}
            {c.bridges.title.toUpperCase()}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {c.bridges.items.map((item) => (
              <Link
                key={item.url}
                to={item.url}
                className="group block bg-card border border-border p-6 hover:border-primary hover:shadow-[4px_4px_0_0_hsl(var(--primary))] transition-[border-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <p className="font-mono text-xs text-primary mb-2">{'// '}{item.kicker}</p>
                <h3 className="font-display text-2xl text-foreground mb-2 group-hover:text-primary transition-colors">
                  {item.title}
                </h3>
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed mb-4">
                  {item.description}
                </p>
                <span className="inline-flex items-center gap-2 font-mono text-sm font-semibold text-primary">
                  <span>{item.label}</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}

export default Events
