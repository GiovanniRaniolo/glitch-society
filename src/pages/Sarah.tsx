import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpRight,
  Ban,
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
import { SarahLiveQueueChat, type PublicBrochureStatus } from '@/components/SarahLiveQueueChat'
import { sarahContent as t } from '@/content/sarah'
import { resolveApiOrigin } from '@/sarah-live/lib/api'
import {
  getOrCreateSarahVisitorId,
  isSarahVisitorLocallyBanned,
  markSarahVisitorLocallyBanned,
} from '@/lib/sarahVisitor'

const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)'
const PUBLIC_STATUS_POLL_MS = 10_000

type SarahChannelMode = 'loading' | 'embed' | 'stage-only'

const Sarah = () => {
  const apiOrigin = resolveApiOrigin()
  const [channelMode, setChannelMode] = useState<SarahChannelMode>('loading')
  const [embedFrameLoaded, setEmbedFrameLoaded] = useState(false)
  const [chatEpoch, setChatEpoch] = useState<number>(1)
  const [visitorId] = useState<string>(() => getOrCreateSarahVisitorId())
  const [banned, setBanned] = useState<boolean>(() => isSarahVisitorLocallyBanned())
  const [brochureStatus, setBrochureStatus] = useState<PublicBrochureStatus | null>(null)
  const [draftPrompt, setDraftPrompt] = useState<{ id: number; text: string } | null>(null)
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null)
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia(DESKTOP_MEDIA_QUERY).matches : true,
  )
  const [mobileChatOpen, setMobileChatOpen] = useState(false)
  const [hasOpenedMobileChat, setHasOpenedMobileChat] = useState(false)
  const openChatBtnRef = useRef<HTMLButtonElement>(null)
  const closeChatBtnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    let active = true
    const checkStatus = async () => {
      try {
        const qs = visitorId ? `?visitorId=${encodeURIComponent(visitorId)}` : ''
        const res = await fetch(`${apiOrigin}/api/sarah-live/public/status${qs}`, {
          cache: 'no-store',
          signal: AbortSignal.timeout(4000),
        })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = (await res.json()) as {
          liveStageOnly?: boolean
          chatEpoch?: number
          banned?: boolean
          bannedAt?: number
          brochure?: PublicBrochureStatus
        }
        if (active) {
          setChannelMode(data.liveStageOnly ? 'stage-only' : 'embed')
          if (typeof data.chatEpoch === 'number' && data.chatEpoch > 0) {
            setChatEpoch(data.chatEpoch)
          }
          if (data.banned) {
            markSarahVisitorLocallyBanned(data.bannedAt)
            setBanned(true)
          }
          if (data.brochure) {
            setBrochureStatus(data.brochure)
          }
        }
      } catch {
        if (active) {
          setChannelMode((curr) => (curr === 'loading' ? 'embed' : curr))
        }
      }
    }

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void checkStatus()
      }
    }

    void checkStatus()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkStatus()
      }
    }, PUBLIC_STATUS_POLL_MS)
    window.addEventListener('focus', onVisibilityOrFocus)
    document.addEventListener('visibilitychange', onVisibilityOrFocus)

    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('focus', onVisibilityOrFocus)
      document.removeEventListener('visibilitychange', onVisibilityOrFocus)
    }
  }, [apiOrigin, visitorId])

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

  useEffect(() => {
    if (channelMode !== 'embed') {
      setEmbedFrameLoaded(false)
    }
  }, [channelMode])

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

  const applyPromptToStageQueue = (text: string) => {
    if (banned) return
    setDraftPrompt({ id: Date.now(), text })
    if (!isDesktop) {
      openMobileChat()
    }
  }

  const isStageOnly = channelMode === 'stage-only'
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
              <p className="mt-4 text-base font-semibold text-foreground leading-relaxed max-w-[60ch]">
                {t.intro}
              </p>

              <div className="mt-6 lg:hidden">
                {isStageOnly && banned ? (
                  <div
                    data-testid="mobile-stage-banned"
                    role="alert"
                    className="border border-neon-pink bg-[#0D0D0D] p-4 space-y-1.5"
                  >
                    <p className="inline-flex items-center gap-2 font-mono text-xs font-bold text-neon-pink">
                      <Ban className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{t.stageQueue.bannedTitle}</span>
                    </p>
                    <p className="font-sans text-sm font-semibold text-foreground leading-snug">
                      {t.stageQueue.bannedBody}
                    </p>
                  </div>
                ) : (
                  <button
                    ref={openChatBtnRef}
                    type="button"
                    onClick={openMobileChat}
                    aria-haspopup="dialog"
                    aria-expanded={mobileChatOpen}
                    className="btn-hard w-full sm:w-auto sm:min-w-[260px] inline-flex items-center justify-center gap-2.5 bg-primary text-black border border-primary px-6 py-3.5 font-mono text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{isStageOnly ? (brochureStatus?.active ? t.mobileChat.brochureOpenLabel : t.mobileChat.liveOpenLabel) : t.mobileChat.openLabel}</span>
                  </button>
                )}
              </div>
            </header>

            {shouldRenderChat && (
              <section
                role={isMobileModal ? 'dialog' : undefined}
                aria-modal={isMobileModal ? true : undefined}
                aria-label={isStageOnly ? t.terminal.liveRegionLabel : t.terminal.iframeTitle}
                aria-hidden={!isDesktop && !mobileChatOpen ? true : undefined}
                className={
                  isDesktop
                    ? 'lg:col-span-8 lg:row-start-1 lg:row-span-2 w-full'
                    : mobileChatOpen
                      ? 'fixed inset-0 z-50 flex flex-col bg-[#080808] overscroll-contain h-[100dvh]'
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
                          {isStageOnly ? t.terminal.liveTitle : t.terminal.title}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1.5 font-mono text-[11px] ${
                            isStageOnly && banned ? 'text-neon-pink' : 'text-neon-green'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`w-2 h-2 ${isStageOnly && banned ? 'bg-neon-pink' : 'bg-neon-green'}`}
                          />
                          {isStageOnly
                            ? banned
                              ? t.terminal.bannedStatus
                              : t.terminal.liveStatus
                            : t.terminal.status}
                        </span>
                        {!isStageOnly && channelMode === 'embed' && (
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
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3 pl-4 pr-2 py-2 bg-[#141414] border-b border-neon-pink/40 shrink-0">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={t.avatar.src}
                          alt=""
                          width={32}
                          height={32}
                          aria-hidden="true"
                          className="w-8 h-8 shrink-0 border border-neon-pink/70 bg-[#080808] block object-cover [image-rendering:pixelated]"
                        />
                        <div className="min-w-0">
                          <p className="font-display text-base text-foreground leading-none truncate">
                            {t.name}
                          </p>
                          <p
                            className={`inline-flex items-center gap-1.5 font-mono text-[11px] mt-1 leading-none ${
                              isStageOnly && banned ? 'text-neon-pink' : 'text-neon-green'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`w-1.5 h-1.5 ${isStageOnly && banned ? 'bg-neon-pink' : 'bg-neon-green'}`}
                            />
                            {isStageOnly
                              ? banned
                                ? t.terminal.bannedStatus
                                : t.terminal.liveStatus
                              : t.terminal.status}
                          </p>
                        </div>
                      </div>

                      <button
                        ref={closeChatBtnRef}
                        type="button"
                        onClick={closeMobileChat}
                        aria-label={t.mobileChat.closeLabel}
                        className="w-11 h-11 shrink-0 inline-flex items-center justify-center border border-border bg-[#080808] text-foreground hover:border-primary hover:text-primary active:bg-primary active:text-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <X className="w-5 h-5" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  {channelMode === 'loading' ? (
                    <div
                      role="status"
                      aria-live="polite"
                      className={
                        isDesktop
                          ? 'w-full min-h-[600px] h-[72vh] max-h-[820px] bg-[#080808] flex flex-col items-center justify-center gap-3 px-6 text-center'
                          : 'w-full flex-1 min-h-0 bg-[#080808] flex flex-col items-center justify-center gap-3 px-6 text-center'
                      }
                    >
                      <span className="inline-flex items-center gap-1.5" aria-hidden="true">
                        <span className="w-2 h-2 bg-primary animate-pulse motion-reduce:animate-none" />
                        <span className="w-2 h-2 bg-primary animate-pulse [animation-delay:180ms] motion-reduce:animate-none" />
                        <span className="w-2 h-2 bg-primary animate-pulse [animation-delay:360ms] motion-reduce:animate-none" />
                      </span>
                      <span className="font-mono text-sm text-muted-foreground">
                        {t.terminal.loadingLabel}
                      </span>
                    </div>
                  ) : isStageOnly ? (
                    <SarahLiveQueueChat
                      apiOrigin={apiOrigin}
                      visitorId={visitorId}
                      banned={banned}
                      chatEpoch={chatEpoch}
                      brochure={brochureStatus}
                      draftPrompt={draftPrompt}
                      onBanned={() => {
                        markSarahVisitorLocallyBanned()
                        setBanned(true)
                      }}
                      onModeDisabled={() => setChannelMode('embed')}
                      className={
                        isDesktop
                          ? 'w-full min-h-[600px] h-[72vh] max-h-[820px]'
                          : 'w-full flex-1 min-h-0'
                      }
                    />
                  ) : (
                    <div
                      className={
                        isDesktop
                          ? 'relative w-full min-h-[600px] h-[72vh] max-h-[820px] bg-[#080808]'
                          : 'relative w-full flex-1 min-h-0 flex flex-col bg-[#080808]'
                      }
                    >
                      {!embedFrameLoaded && (
                        <div
                          role="status"
                          aria-live="polite"
                          className="absolute inset-0 z-10 bg-[#080808] flex flex-col items-center justify-center gap-3 px-6 text-center"
                        >
                          <span className="inline-flex items-center gap-1.5" aria-hidden="true">
                            <span className="w-2 h-2 bg-primary animate-pulse motion-reduce:animate-none" />
                            <span className="w-2 h-2 bg-primary animate-pulse [animation-delay:180ms] motion-reduce:animate-none" />
                            <span className="w-2 h-2 bg-primary animate-pulse [animation-delay:360ms] motion-reduce:animate-none" />
                          </span>
                          <span className="font-mono text-sm text-muted-foreground">
                            {t.terminal.loadingLabel}
                          </span>
                        </div>
                      )}
                      <iframe
                        src={t.embedIframeUrl}
                        title={t.terminal.iframeTitle}
                        loading="eager"
                        allow="clipboard-write"
                        onLoad={() => setEmbedFrameLoaded(true)}
                        onError={() => setEmbedFrameLoaded(true)}
                        className={
                          isDesktop
                            ? 'w-full h-full block border-0 bg-[#080808]'
                            : 'w-full flex-1 min-h-0 block border-0 bg-[#080808]'
                        }
                      />
                    </div>
                  )}
                </div>
              </section>
            )}

            <aside className="lg:col-span-4 lg:row-start-2 space-y-6">
              <div className="border border-dashed border-border bg-card/80 p-4 sm:p-5">
                <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-foreground/90 mb-3">
                  {isStageOnly && brochureStatus?.active ? t.prompts.brochureHeading : t.prompts.heading}
                </h2>
                <ul className="space-y-2.5">
                  {(isStageOnly && brochureStatus?.active ? t.prompts.brochureItems : t.prompts.items).map((prompt, idx) => {
                    const copied = copiedIdx === idx
                    return (
                      <li
                        key={prompt}
                        className="flex items-start justify-between gap-2 text-sm font-semibold text-foreground leading-snug"
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          <span aria-hidden="true" className="font-mono font-bold text-neon-pink shrink-0">
                            ?&gt;
                          </span>
                          <span>{prompt}</span>
                        </div>
                        {isStageOnly ? (
                          !banned && (
                            <button
                              type="button"
                              onClick={() => applyPromptToStageQueue(prompt)}
                              className="shrink-0 inline-flex items-center gap-1 font-mono text-xs font-semibold text-foreground/90 hover:text-primary transition-colors px-2 py-1 border border-border hover:border-primary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                              aria-label={`${t.stageQueue.usePromptLabel}: ${prompt}`}
                            >
                              <ArrowUpRight className="w-3.5 h-3.5" />
                              <span>{t.stageQueue.usePromptLabel}</span>
                            </button>
                          )
                        ) : (
                          <button
                            type="button"
                            onClick={() => copyPrompt(prompt, idx)}
                            className="shrink-0 inline-flex items-center gap-1 font-mono text-xs font-semibold text-foreground/90 hover:text-primary transition-colors px-2 py-1 border border-border hover:border-primary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
                        )}
                      </li>
                    )
                  })}
                </ul>
              </div>

              <div className="border border-border bg-card p-4 sm:p-5 space-y-3">
                <h2 className="font-display text-lg text-foreground leading-snug">
                  {t.eventCard.title}
                </h2>
                <ul className="space-y-2 text-sm font-semibold text-foreground">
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
                <div className="pt-1 flex flex-col gap-2">
                  <Link
                    to={t.eventCard.detailsHref}
                    className="font-mono text-xs font-bold text-primary underline underline-offset-4 hover:text-foreground transition-colors"
                  >
                    {t.eventCard.detailsLabel}
                  </Link>
                  <Link
                    to={t.eventCard.manifestoHref}
                    className="font-mono text-xs font-semibold text-muted-foreground underline underline-offset-4 hover:text-primary transition-colors"
                  >
                    {t.eventCard.manifestoLabel}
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
