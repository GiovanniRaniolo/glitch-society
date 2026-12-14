import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { ArrowRight, Send, Wrench } from 'lucide-react'
import { upcomingEvent } from '@/content/events'
import { CtaLink } from '@/components/CtaLink'
import { ImageLightbox } from '@/components/ImageLightbox'
import { getIcon } from '@/components/icons'

type UpcomingEventCardProps = {
  mode?: 'home' | 'page'
}

export const UpcomingEventCard = ({ mode = 'home' }: UpcomingEventCardProps) => {
  const {
    terminalCommand,
    statusLines,
    title,
    subtitle,
    description,
    notices,
    tagline,
    details,
    guest,
    poster,
    cta,
    socials,
  } = upcomingEvent

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5 }}
      className="bg-black border border-neon-green/35 relative overflow-hidden shadow-[0_0_60px_hsl(var(--primary)/0.14)]"
    >
      <div className="flex items-center gap-2 px-5 py-3 border-b border-neon-green/25 bg-white/[0.03]">
        <span className="w-3 h-3 rounded-full bg-primary/85" />
        <span className="w-3 h-3 rounded-full bg-yellow-400/80" />
        <span className="w-3 h-3 rounded-full bg-neon-green/80" />
        <span className="ml-3 font-mono text-xs text-muted-foreground truncate">
          gl!tch@society:~$ {terminalCommand}
        </span>
      </div>

      <div aria-hidden="true" className="scanlines absolute inset-0 pointer-events-none" />

      <div className="relative p-6 md:p-10">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-8 lg:gap-12 items-start mb-10">
          <div>
            <div aria-hidden="true" className="font-mono text-xs md:text-sm text-neon-green mb-6 space-y-1">
              {statusLines.map((line) => (
                <p key={line}>{'> '}{line}</p>
              ))}
            </div>

            <h2 className="glitch-text font-display uppercase leading-[1.08] text-4xl sm:text-5xl md:text-6xl mb-6">
              <span className="block text-foreground">{title.line1}</span>
              <span className="block text-primary">{title.line2}</span>
              <span className="block text-neon-green">{title.line3}</span>
            </h2>

            <p className="inline-block font-mono text-base md:text-lg text-neon-green border border-dashed border-neon-green/60 px-4 py-3 mb-6">
              {subtitle}
            </p>

            <p className="text-lg text-muted-foreground leading-relaxed max-w-2xl mb-6">
              {description}
            </p>

            <div className="font-mono text-sm space-y-3">
              {notices.map((notice) => (
                <p key={notice.label}>
                  <span className="text-neon-green">{'> '}{notice.label}:</span>{' '}
                  <span className="text-primary">{notice.text}</span>
                </p>
              ))}
            </div>
          </div>

          <ImageLightbox
            {...poster}
            frameClassName="border-neon-green/45 shadow-[0_0_24px_hsl(var(--primary)/0.28)] group-hover:border-primary group-hover:shadow-[0_0_32px_hsl(var(--primary)/0.48)] group-focus-visible:ring-neon-green"
            className="order-first lg:order-none w-48 sm:w-52 lg:w-60 mx-auto lg:rotate-1 lg:hover:rotate-0 transition-transform"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-10">
          {Object.values(details).map((detail, idx) => {
            const IconComponent = getIcon(detail.icon)
            const isDate = detail.label === 'Quando'
            return (
              <motion.div
                key={detail.label}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: 0.08 * idx }}
                className={`bg-white/[0.03] p-5 border transition-colors ${
                  isDate
                    ? 'border-primary/60 bg-primary/[0.05]'
                    : 'border-neon-green/20 hover:border-primary/50'
                }`}
              >
                <div className="flex items-center gap-3 mb-3">
                  {IconComponent && (
                    <div className="w-10 h-10 bg-primary/10 border border-primary/30 flex items-center justify-center">
                      <IconComponent className="w-5 h-5 text-primary" />
                    </div>
                  )}
                  <span className="font-mono text-xs uppercase tracking-wider text-neon-green">
                    {'// '}
                    {detail.label}
                  </span>
                </div>
                <p className={`font-bold text-lg mb-1 ${isDate ? 'text-primary' : 'text-foreground'}`}>
                  {detail.value}
                </p>
                <p className="text-sm text-muted-foreground">{detail.subvalue}</p>
              </motion.div>
            )
          })}
        </div>

        <div className="border-t border-dashed border-neon-green/30 pt-8 mb-10 space-y-6">
          <div className="border border-dashed border-primary/60 bg-primary/[0.05] p-5 md:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 md:gap-6">
            <div className="flex items-start gap-4 min-w-0">
              <img
                src={guest.avatar.src}
                alt={guest.avatar.alt}
                width={56}
                height={56}
                loading="lazy"
                className="w-14 h-14 shrink-0 object-cover border border-primary/70 bg-black"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="font-mono text-sm text-primary">&gt; {guest.label}:</span>
                  <span className="inline-flex items-center gap-1.5 border border-primary/60 bg-black px-2 py-0.5 font-mono text-[11px] text-primary">
                    <Wrench className="w-3 h-3" aria-hidden="true" />
                    {guest.status}
                  </span>
                </div>
                <p className="text-foreground text-base md:text-lg leading-snug">{guest.text}</p>
              </div>
            </div>

            <Link
              to={guest.cta.url}
              className="shrink-0 inline-flex items-center justify-center gap-2 border border-primary/80 hover:border-primary bg-black text-primary hover:bg-primary hover:text-black px-4 py-3 font-mono text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span>{guest.cta.label}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap gap-4 items-stretch sm:items-center">
            <CtaLink href={cta.primary.url} variant="primary" icon={Send}>
              {cta.primary.label}
            </CtaLink>
            {mode === 'home' ? (
              <CtaLink href={cta.archive.url} variant="secondary" icon={ArrowRight} iconEnd>
                {cta.archive.label}
              </CtaLink>
            ) : (
              <CtaLink href={cta.manifesti.url} variant="secondary" icon={ArrowRight} iconEnd>
                {cta.manifesti.label}
              </CtaLink>
            )}
          </div>
        </div>

        <div className="text-center">
          <p className="font-mono text-sm md:text-base uppercase tracking-wider text-neon-green">
            {'> '}
            {tagline}
            <span aria-hidden="true" className="terminal-cursor ml-1">_</span>
          </p>
          <div className="mt-8 flex flex-col sm:flex-row flex-wrap gap-4 justify-center">
            {socials.map((social) => {
              const SocialIcon = getIcon(social.icon) ?? undefined
              return (
                <CtaLink
                  key={social.url}
                  href={social.url}
                  icon={SocialIcon}
                  variant={social.tone === 'primary' ? 'neonOrange' : 'neonGreen'}
                >
                  {social.label}
                </CtaLink>
              )
            })}
          </div>
        </div>
      </div>
    </motion.div>
  )
}
