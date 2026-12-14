import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { pastEvent1212 } from '@/content/events'
import { CtaLink } from '@/components/CtaLink'
import { ImageLightbox } from '@/components/ImageLightbox'
import { getIcon } from '@/components/icons'

export const PastEventCard = () => {
  const {
    id,
    badge,
    terminalCommand,
    statusLines,
    title,
    subtitle,
    description,
    notices,
    tagline,
    details,
    about,
    photos,
    poster,
    cta,
    socials,
  } = pastEvent1212

  return (
    <article id={id} className="scroll-mt-24">
      <div className="mb-4 flex items-center justify-between gap-3 flex-wrap">
        <span className="inline-flex items-center gap-2 px-3 py-1 border border-dashed border-neon-pink/60 font-mono text-xs sm:text-sm font-medium text-neon-pink">
          <span aria-hidden="true">[</span>
          {badge}
          <span aria-hidden="true">]</span>
        </span>
        <span className="font-mono text-xs text-muted-foreground">ARCHIVIO // EP. 01</span>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5 }}
        className="bg-black border border-neon-green/30 relative overflow-hidden shadow-[0_0_60px_hsl(var(--neon-pink)/0.12)]"
      >
        <div className="flex items-center gap-2 px-5 py-3 border-b border-neon-green/20 bg-white/[0.03]">
          <span className="w-3 h-3 rounded-full bg-neon-pink/80" />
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

              <h3 className="glitch-text font-display uppercase leading-[1.08] text-4xl sm:text-5xl md:text-6xl mb-6">
                <span className="block text-foreground">{title.line1}</span>
                <span className="block text-neon-pink">{title.line2}</span>
                <span className="block text-neon-green">{title.line3}</span>
              </h3>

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
                    <span className="text-neon-pink">{notice.text}</span>
                  </p>
                ))}
              </div>
            </div>

            <ImageLightbox
              {...poster}
              className="order-first lg:order-none w-44 sm:w-48 lg:w-56 mx-auto lg:rotate-2 lg:hover:rotate-0 transition-transform"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-10">
            {Object.values(details).map((detail, idx) => {
              const IconComponent = getIcon(detail.icon)
              return (
                <motion.div
                  key={detail.label}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.35, delay: 0.08 * idx }}
                  className="bg-white/[0.03] p-5 border border-neon-green/20 hover:border-neon-pink/50 transition-colors"
                >
                  <div className="flex items-center gap-3 mb-3">
                    {IconComponent && (
                      <div className="w-10 h-10 bg-neon-pink/10 flex items-center justify-center">
                        <IconComponent className="w-5 h-5 text-neon-pink" />
                      </div>
                    )}
                    <span className="font-mono text-xs uppercase tracking-wider text-neon-green">
                      {'// '}
                      {detail.label}
                    </span>
                  </div>
                  <p className="font-bold text-lg mb-1">{detail.value}</p>
                  <p className="text-sm text-muted-foreground">{detail.subvalue}</p>
                </motion.div>
              )
            })}
          </div>

          <div
            id={about.anchor}
            className="scroll-mt-24 border-t border-dashed border-neon-green/30 pt-8 mb-10"
          >
            <p aria-hidden="true" className="font-mono text-xs md:text-sm text-neon-green mb-3">
              gl!tch@society:~$ {about.prompt}
            </p>

            <p className="text-base md:text-lg text-foreground leading-relaxed max-w-3xl mb-6">
              {about.summary}
            </p>

            <div className="mb-8 flex flex-col sm:flex-row flex-wrap gap-4 items-stretch sm:items-center">
              <CtaLink href={cta.url} variant="primary" icon={ArrowRight} iconEnd>
                {cta.label}
              </CtaLink>
              <CtaLink href={cta.manifestiUrl} variant="secondary" icon={ArrowRight} iconEnd>
                {cta.manifestiLabel}
              </CtaLink>
            </div>

            <div className="border border-neon-pink/60 bg-neon-pink/[0.06] p-5 md:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 md:gap-6">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-col lg:flex-row lg:items-baseline gap-1.5 lg:gap-4 min-w-0">
                  <p className="font-mono text-sm text-neon-pink shrink-0">&gt; {about.guest.label}:</p>
                  <p className="text-foreground text-lg leading-snug">{about.guest.text}</p>
                </div>
                <Link
                  to={about.guest.allAgentsUrl}
                  className="inline-block font-mono text-xs text-muted-foreground underline underline-offset-4 hover:text-primary transition-colors"
                >
                  {about.guest.allAgentsLabel} →
                </Link>
              </div>
              <div className="shrink-0">
                <Link
                  to={about.guest.cta.url}
                  className="group inline-flex w-full sm:w-auto items-stretch border border-neon-pink/80 hover:border-neon-pink bg-black text-neon-pink font-mono text-sm font-semibold shadow-[3px_3px_0_0_hsl(var(--neon-pink)/0.45)] hover:shadow-[5px_5px_0_0_hsl(var(--neon-pink)/0.45)] hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-[transform,box-shadow,border-color] duration-150 motion-reduce:transition-none motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-pink focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                >
                  <span className="w-12 h-12 shrink-0 overflow-hidden bg-[#080808] border-r border-neon-pink/80 group-hover:border-neon-pink transition-colors duration-150">
                    <img
                      src={about.guest.avatar.src}
                      alt=""
                      width={48}
                      height={48}
                      aria-hidden="true"
                      className="w-full h-full object-cover object-bottom scale-[1.16] origin-bottom block [image-rendering:pixelated]"
                    />
                  </span>
                  <span className="flex-1 inline-flex items-center justify-center gap-2 px-4 sm:px-5 whitespace-nowrap bg-black text-neon-pink group-hover:bg-neon-pink group-hover:text-black transition-colors duration-150">
                    <span>{about.guest.cta.label}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </span>
                </Link>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-10">
            {photos.map((photo) => (
              <ImageLightbox
                key={photo.full}
                thumb={photo.thumb}
                full={photo.full}
                width={photo.width}
                height={photo.height}
                alt={photo.alt}
                hint={photo.hint}
                closeLabel={photo.closeLabel}
                imgClassName={photo.cropClass}
                className="w-full"
              />
            ))}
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
                    variant={social.tone === 'pink' ? 'neonPink' : 'neonGreen'}
                  >
                    {social.label}
                  </CtaLink>
                )
              })}
            </div>
          </div>
        </div>
      </motion.div>
    </article>
  )
}
