import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'

type CtaLinkProps = {
  href: string
  children: React.ReactNode
  variant?: 'primary' | 'secondary' | 'telegram' | 'neonGreen' | 'neonPink' | 'neonOrange'
  icon?: LucideIcon
  iconEnd?: boolean
  size?: 'md' | 'sm'
  className?: string
}

const variantClass = {
  primary: 'btn-hard bg-primary text-black border border-primary',
  secondary: 'btn-hard bg-black text-foreground border border-foreground hover:text-primary',
  telegram: 'btn-hard bg-[#2AABEE] text-black border border-[#2AABEE]',
  neonGreen:
    'bg-black text-neon-green border border-neon-green/60 hover:bg-neon-green hover:text-black font-mono',
  neonPink:
    'bg-black text-neon-pink border border-neon-pink/60 hover:bg-neon-pink hover:text-black font-mono',
  neonOrange:
    'bg-black text-primary border border-primary/60 hover:bg-primary hover:text-black font-mono',
}

const baseClass =
  'inline-flex items-center justify-center gap-2 font-mono font-semibold transition-colors duration-150'

const sizeClass = {
  md: 'px-7 py-3.5',
  sm: 'px-3 py-2 text-xs sm:px-4 sm:text-sm whitespace-nowrap',
}

const MotionLink = motion.create(Link)

const scrollToSection = (event: React.MouseEvent, href: string) => {
  const target = document.getElementById(href.slice(1))
  if (!target) return
  event.preventDefault()
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' })
  history.replaceState(null, '', href)
}

export const CtaLink = ({
  href,
  children,
  variant = 'primary',
  icon: Icon,
  iconEnd = false,
  size = 'md',
  className: extraClass = '',
}: CtaLinkProps) => {
  const className = `${baseClass} ${sizeClass[size]} ${variantClass[variant]} ${extraClass}`.trim()
  const iconClass = size === 'sm' ? 'hidden sm:block w-4 h-4' : 'w-5 h-5'
  const content = (
    <>
      {Icon && !iconEnd && <Icon className={iconClass} />}
      {children}
      {Icon && iconEnd && <Icon className={iconClass} />}
    </>
  )

  if (href.startsWith('/')) {
    return (
      <MotionLink to={href} className={className}>
        {content}
      </MotionLink>
    )
  }

  if (href.startsWith('#')) {
    return (
      <motion.a
        href={href}
        onClick={(event) => scrollToSection(event, href)}
        className={className}
      >
        {content}
      </motion.a>
    )
  }

  if (/^https?:\/\//.test(href)) {
    return (
      <motion.a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        {content}
      </motion.a>
    )
  }

  return (
    <motion.a href={href} className={className}>
      {content}
    </motion.a>
  )
}
