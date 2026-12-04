import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Calendar,
  Check,
  Copy,
  ExternalLink,
  MapPin,
  MessageSquare,
  Ticket,
  X,
} from 'lucide-react'
import { Header, Footer } from '@/components/sections'
import { PageMeta } from '@/components/PageMeta'
import { sarahContent as t } from '@/content/sarah'

const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)'

const Sarah = () => {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null)
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia(DESKTOP_MEDIA_QUERY).matches : true,
  )
  const [mobileChatOpen, setMobileChatOpen] = useState(false)
  const [hasOpenedMobileChat, setHasOpenedMobileChat] = useState(false)
  const openChatBtnRef = useRef<HTMLButtonElement>(null)
  const closeChatBtnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_MEDIA_QUERY)
    const onChange = (event: MediaQueryListEvent) => {
      setIsDesktop(event.matches)
      if (event.matches) {
        setMobileChatOpen(false)
      }
    }
    setIsDesktop(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (!mobileChatOpen || isDesktop) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const focusTimer = window.setTimeout(() => {
      closeChatBtnRef.current?.focus()
    }, 0)

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setMobileChatOpen(false)
        openChatBtnRef.current?.focus()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(focusTimer)
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [mobileChatOpen, isDesktop])

  const openMobileChat = () => {
    setHasOpenedMobileChat(true)
    setMobileChatOpen(true)
  }

  const closeMobileChat = () => {
    setMobileChatOpen(false)
    window.setTimeout(() => {
      openChatBtnRef.current?.focus()
    }, 0)
  }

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

  const isMobileModal = !isDesktop && mobileChatOpen
  const shouldRenderChat = isDesktop || hasOpenedMobileChat

  return (
    <div className="min-h-screen bg-background bg-grid text-foreground overflow-x-hidden flex flex-col">
      <PageMeta title={t.pageTitle} path={t.path} />
      <Header />

      <main className="flex-1 container mx-auto px-4 pt-5 pb-16 md:pt-10 md:pb-24">
        <div className="max-w-6xl mx-auto">
          <div className="mb-4 sm:mb-6">
            <Link
              to={t.backLink.href}
              className="inline-flex items-center gap-2 font-mono text-xs sm:text-sm text-muted-foreground hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <ArrowLeft className="w-4 h-4" />
              {t.backLink.label}
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[auto_1fr] gap-6 lg:gap-8 items-start">
            <header className="lg:col-span-4 lg:row-start-1">
              <div className="flex items-center gap-4">
                <img
                  src={t.avatar.src}
                  alt={t.avatar.alt}
                  width={72}
                  height={72}
                  className="w-16 h-16 sm:w-[72px] sm:h-[72px] shrink-0 border border-neon-pink/70 bg-[#080808] block object-cover [image-rendering:pixelated]"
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

              <div className="mt-6 lg:hidden">
                <button
                  ref={openChatBtnRef}
                  type="button"
                  onClick={openMobileChat}
                  aria-haspopup="dialog"
                  aria-expanded={mobileChatOpen}
                  className="btn-hard w-full sm:w-auto sm:min-w-[260px] inline-flex items-center justify-center gap-2.5 bg-primary text-black border border-primary px-6 py-3.5 font-mono text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.mobileChat.openLabel}</span>
                </button>
              </div>
            </header>

            {shouldRenderChat && (
              <section
                role={isMobileModal ? 'dialog' : undefined}
                aria-modal={isMobileModal ? true : undefined}
                aria-label={t.terminal.iframeTitle}
                aria-hidden={!isDesktop && !mobileChatOpen ? true : undefined}
                className={
                  isDesktop
                    ? 'lg:col-span-8 lg:row-start-1 lg:row-span-2 w-full'
                    : mobileChatOpen
                      ? 'fixed inset-0 z-50 flex flex-col bg-[#080808] overscroll-contain'
                      : 'hidden'
                }
              >
                <div
                  className={
                    isDesktop
                      ? 'border border-neon-pink/60 bg-[#080808]'
                      : 'flex flex-col flex-1 min-h-0 w-full bg-[#080808]'
                  }
                >
                  {isDesktop ? (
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
                  ) : (
                    <div className="shrink-0 flex items-center justify-between gap-3 px-3 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] bg-[#141414] border-b border-neon-pink/45">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={t.avatar.src}
                          alt=""
                          aria-hidden="true"
                          width={32}
                          height={32}
                          className="w-8 h-8 shrink-0 border border-neon-pink/70 bg-[#080808] block object-cover [image-rendering:pixelated]"
                        />
                        <div className="min-w-0">
                          <p className="font-display text-base text-foreground leading-none truncate">
                            {t.name}
                          </p>
                          <p className="inline-flex items-center gap-1.5 font-mono text-[10px] text-neon-green mt-1">
                            <span aria-hidden="true" className="w-1.5 h-1.5 bg-neon-green shrink-0" />
                            <span>{t.terminal.status}</span>
                          </p>
                        </div>
                      </div>

                      <button
                        ref={closeChatBtnRef}
                        type="button"
                        onClick={closeMobileChat}
                        aria-label={t.mobileChat.closeLabel}
                        className="w-11 h-11 shrink-0 inline-flex items-center justify-center border border-border bg-[#0F0F0F] text-foreground hover:border-primary hover:text-primary active:bg-primary active:text-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <X className="w-5 h-5" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  <div
                    className={
                      isDesktop
                        ? 'w-full h-[74vh] min-h-[620px] max-h-[780px] bg-[#080808]'
                        : 'flex-1 min-h-0 w-full bg-[#080808] pb-[env(safe-area-inset-bottom)]'
                    }
                  >
                    <iframe
                      src={t.embedUrl}
                      title={t.terminal.iframeTitle}
                      allow="clipboard-write"
                      className="w-full h-full border-0 block bg-[#080808]"
                    />
                  </div>
                </div>
              </section>
            )}

            <aside className="lg:col-span-4 lg:row-start-2 space-y-6">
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
            </aside>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}

export default Sarah
