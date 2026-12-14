import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, Quote } from 'lucide-react'
import { Header, Footer, SectionDivider } from '@/components/sections'
import { PageMeta } from '@/components/PageMeta'
import { Badge } from '@/components/Badge'
import { CtaLink } from '@/components/CtaLink'
import { manifestiPageContent as c } from '@/content/manifesti'

const Manifesti = () => {
  const { featured, upcoming } = c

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

        <article className="bg-black border border-primary/50 shadow-[6px_6px_0_0_hsl(var(--primary)/0.3)] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-border bg-card font-mono text-xs">
            <span className="text-primary">
              MANIFESTO N. {featured.number} // {featured.date}
            </span>
            <span className="text-muted-foreground">{featured.place}</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 p-6 md:p-10 items-start">
            <div className="lg:col-span-5 space-y-5">
              <Link
                to={featured.url}
                className="group block border border-border hover:border-primary overflow-hidden bg-card transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <img
                  src={featured.cover.src}
                  alt={featured.cover.alt}
                  width={featured.cover.width}
                  height={featured.cover.height}
                  className="w-full aspect-[4/3] object-cover object-[50%_26%] block transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </Link>

              <div className="border border-dashed border-border bg-card/60 p-4">
                <p className="font-mono text-xs text-primary mb-2.5">
                  {'// '}CONTENUTI NELL&apos;ARTICOLO
                </p>
                <div className="flex flex-wrap gap-2">
                  {featured.stats.map((stat) => (
                    <span
                      key={stat}
                      className="border border-border bg-black px-2.5 py-1 font-mono text-xs text-foreground"
                    >
                      {stat}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col">
              <h2 className="font-display text-3xl sm:text-4xl leading-tight mb-4">
                <Link
                  to={featured.url}
                  className="hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  {featured.title}
                </Link>
              </h2>

              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed mb-6">
                {featured.lede}
              </p>

              <blockquote className="border-l-4 border-primary pl-5 py-2 mb-8 bg-card/60">
                <Quote className="w-4 h-4 text-primary mb-2" aria-hidden="true" />
                <p className="text-base sm:text-lg font-semibold text-foreground leading-snug">
                  «{featured.quote}»
                </p>
              </blockquote>

              <div className="mb-8">
                <p className="font-mono text-xs text-muted-foreground mb-3">
                  {'// '}INDICE DEL MANIFESTO
                </p>
                <ol className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {featured.chapters.map((chapter) => (
                    <li
                      key={chapter.n}
                      className="border border-border bg-card/50 px-3.5 py-2.5 text-sm leading-snug"
                    >
                      <span className="font-mono text-xs text-primary mr-2">{chapter.n}</span>
                      <span className="text-foreground/90">{chapter.title}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-4 mb-6">
                <CtaLink href={featured.url} variant="primary" icon={BookOpen}>
                  {featured.ctaLabel}
                </CtaLink>
              </div>

              <div className="pt-5 border-t border-dashed border-border flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-xs">
                {featured.links.map((link) => (
                  <Link
                    key={link.url}
                    to={link.url}
                    className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-primary transition-colors"
                  >
                    <span>{link.label}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </article>

        <SectionDivider />

        <section className="border border-dashed border-border bg-card/70 p-6 md:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="max-w-2xl">
            <p className="font-mono text-xs text-primary mb-2">
              {'// '}
              {upcoming.kicker}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl text-foreground mb-2">
              {upcoming.title}
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              {upcoming.description}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row md:flex-col gap-3 shrink-0 font-mono text-sm">
            {upcoming.links.map((link) => (
              <Link
                key={link.url}
                to={link.url}
                className="inline-flex items-center justify-between gap-3 border border-border bg-black px-4 py-2.5 text-foreground hover:border-primary hover:text-primary transition-colors whitespace-nowrap"
              >
                <span>{link.label}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}

export default Manifesti
