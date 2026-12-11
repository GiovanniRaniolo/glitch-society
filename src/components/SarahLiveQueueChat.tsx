import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Ban, Check, ExternalLink, Send } from 'lucide-react'
import { sarahContent as t } from '@/content/sarah'
import { markSarahVisitorLocallyBanned, syncSarahVisitorId } from '@/lib/sarahVisitor'

const STORAGE_MESSAGES_KEY = 'glitch_sarah_stage_queue_msgs_v1'
const STORAGE_EPOCH_KEY = 'glitch_sarah_stage_queue_epoch_v1'
const STORAGE_NAME_KEY = 'glitch_sarah_stage_queue_name_v1'

interface SentStageMessage {
  id: string
  name: string
  question: string
  createdAt: number
  status: 'sending' | 'delivered'
}

export interface PublicBrochureStatus {
  active: boolean
  hasPhoto?: boolean
  status?: string
  runId?: string
  selectedCount?: number
  indexUrl?: string
  readyArtifacts?: Array<{
    slot: number
    author: string
    title: string
    prompt: string
    url: string
  }>
}

interface SarahLiveQueueChatProps {
  apiOrigin: string
  visitorId: string
  banned?: boolean
  chatEpoch?: number
  brochure?: PublicBrochureStatus | null
  draftPrompt?: { id: number; text: string } | null
  onBanned?: () => void
  onModeDisabled?: () => void
  className?: string
}

function loadSavedMessages(): SentStageMessage[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.sessionStorage.getItem(STORAGE_MESSAGES_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (m): m is SentStageMessage =>
          Boolean(m && typeof m.id === 'string' && typeof m.question === 'string' && m.status === 'delivered'),
      )
      .slice(-40)
  } catch {
    return []
  }
}

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
  } catch {
    return ''
  }
}

export function SarahLiveQueueChat({
  apiOrigin,
  visitorId,
  banned = false,
  chatEpoch = 1,
  brochure = null,
  draftPrompt,
  onBanned,
  onModeDisabled,
  className = '',
}: SarahLiveQueueChatProps) {
  const q = t.stageQueue
  const brochureActive = Boolean(brochure?.active)
  const readyBrochures = brochure?.readyArtifacts || []
  const resolveUrl = (rel: string) => (!rel ? "" : /^https?:\/\//i.test(rel) ? rel : `${apiOrigin}${rel.startsWith("/") ? rel : `/${rel}`}`)
  const [messages, setMessages] = useState<SentStageMessage[]>(loadSavedMessages)
  const [name, setName] = useState<string>(() => {
    if (typeof window === 'undefined') return ''
    try {
      return window.localStorage.getItem(STORAGE_NAME_KEY) || ''
    } catch {
      return ''
    }
  })
  const [question, setQuestion] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [nameError, setNameError] = useState(false)
  const listEndRef = useRef<HTMLDivElement>(null)
  const nameInputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (typeof window === 'undefined' || !chatEpoch) return
    try {
      const stored = Number(window.sessionStorage.getItem(STORAGE_EPOCH_KEY) || '0')
      if (stored && stored !== chatEpoch) {
        setMessages([])
        window.sessionStorage.removeItem(STORAGE_MESSAGES_KEY)
      }
      window.sessionStorage.setItem(STORAGE_EPOCH_KEY, String(chatEpoch))
    } catch {
      // ignore
    }
  }, [chatEpoch])

  useEffect(() => {
    try {
      const delivered = messages.filter((m) => m.status === 'delivered').slice(-40)
      window.sessionStorage.setItem(STORAGE_MESSAGES_KEY, JSON.stringify(delivered))
    } catch {
      // ignore storage quota errors
    }
  }, [messages])

  useEffect(() => {
    try {
      if (name.trim()) window.localStorage.setItem(STORAGE_NAME_KEY, name.trim().slice(0, 40))
      else window.localStorage.removeItem(STORAGE_NAME_KEY)
    } catch {
      // ignore
    }
  }, [name])

  useEffect(() => {
    if (!draftPrompt?.text) return
    setQuestion(draftPrompt.text)
    setError('')
    setNameError(false)
    window.setTimeout(() => {
      if (!nameInputRef.current?.value.trim()) {
        nameInputRef.current?.focus()
      } else {
        textareaRef.current?.focus()
      }
    }, 0)
  }, [draftPrompt])

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length])

  const sendQuestion = async () => {
    if (sending || banned) return
    const cleanName = name.replace(/\s+/g, ' ').trim().slice(0, 40)
    if (!cleanName) {
      setNameError(true)
      setError(q.nameRequiredError)
      nameInputRef.current?.focus()
      return
    }

    const cleanQuestion = question.replace(/\s+/g, ' ').trim()
    if (!cleanQuestion) return
    if (cleanQuestion.length > q.maxChars) {
      setError(`Massimo ${q.maxChars} caratteri per domanda.`)
      return
    }

    const tempId = `tmp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    const now = Date.now()

    setSending(true)
    setError('')
    setNameError(false)
    setQuestion('')
    setMessages((prev) => [
      ...prev,
      {
        id: tempId,
        name: cleanName,
        question: cleanQuestion,
        createdAt: now,
        status: 'sending',
      },
    ])

    try {
      const res = await fetch(`${apiOrigin}/api/sarah-live/public/question`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitorId,
          name: cleanName,
          question: cleanQuestion,
        }),
      })
      const text = await res.text()
      let data: Record<string, unknown> = {}
      if (text) {
        try {
          data = JSON.parse(text)
        } catch {
          data = {}
        }
      }

      if (res.status === 403 && data.banned === true) {
        setMessages([])
        setQuestion('')
        setError('')
        try {
          window.sessionStorage.removeItem(STORAGE_MESSAGES_KEY)
        } catch {
          // ignore
        }
        markSarahVisitorLocallyBanned(Number(data.bannedAt) || Date.now())
        onBanned?.()
        return
      }

      if (res.status === 409 && data.liveStageOnly === false) {
        setMessages((prev) => prev.filter((m) => m.id !== tempId))
        setQuestion(cleanQuestion)
        onModeDisabled?.()
        return
      }

      if (!res.ok) {
        throw new Error(String(data.error || `Invio non riuscito (HTTP ${res.status}).`))
      }

      if (typeof data.visitorId === 'string' && data.visitorId) {
        syncSarahVisitorId(data.visitorId)
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === tempId
            ? {
                ...m,
                id: String(data.id || tempId),
                name: String(data.name || cleanName),
                createdAt: Number(data.createdAt || now),
                status: 'delivered',
              }
            : m,
        ),
      )
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId))
      setQuestion(cleanQuestion)
      setError(err instanceof Error ? err.message : 'Errore di connessione. Riprova tra un attimo.')
    } finally {
      setSending(false)
    }
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    void sendQuestion()
  }

  const onNameKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      if (!question.trim()) {
        textareaRef.current?.focus()
      } else {
        void sendQuestion()
      }
    }
  }

  const onTextareaKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void sendQuestion()
    }
  }

  if (banned) {
    return (
      <div
        data-testid="sarah-stage-banned"
        role="alert"
        className={`flex flex-col items-center justify-center bg-[#080808] text-foreground px-5 py-8 ${className}`}
      >
        <div className="w-full max-w-md border border-neon-pink bg-[#0F0F0F] p-5 sm:p-6 space-y-3">
          <div className="inline-flex items-center gap-2 font-mono text-xs font-bold text-neon-pink">
            <Ban className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>ACCESSO BLOCCATO</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl text-foreground leading-snug">
            {q.bannedTitle}
          </h2>
          <p className="font-sans text-sm sm:text-base font-semibold text-foreground leading-relaxed">
            {q.bannedBody}
          </p>
          <p className="font-mono text-xs text-muted-foreground pt-1 border-t border-dashed border-border">
            {q.bannedHint}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div
      data-testid="sarah-stage-queue"
      className={`flex flex-col bg-[#080808] text-foreground ${className}`}
    >
      <div className="shrink-0 px-4 py-3 bg-[#0F0F0F] border-b border-dashed border-border space-y-2.5">
        {brochureActive ? (
          <div
            data-testid="live-brochure-banner"
            className="flex items-start gap-2.5 border border-neon-green/60 border-l-2 border-l-neon-green bg-[#071007] px-3 py-2"
          >
            <span className="shrink-0 font-mono text-[11px] font-bold text-neon-green pt-0.5">
              {q.brochureBadge}
            </span>
            <p className="font-sans text-xs sm:text-[13px] font-semibold text-foreground leading-snug">
              {q.brochureBanner}
            </p>
          </div>
        ) : (
          <p className="font-sans text-xs sm:text-sm text-foreground/90 leading-relaxed">{q.banner}</p>
        )}
        {readyBrochures.length > 0 && (
          <div
            data-testid="live-brochure-links"
            className="flex flex-wrap items-center gap-1.5 border border-primary/50 bg-[#0A0A0A] px-3 py-2 font-mono text-[11px]"
          >
            <span className="text-primary font-bold mr-1">{q.readyBrochuresLabel}</span>
            {readyBrochures.map((item) => (
              <a
                key={`pub-art-${item.slot}`}
                href={resolveUrl(item.url)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 border border-neon-green/60 bg-black px-2 py-0.5 text-neon-green hover:bg-neon-green hover:text-black font-semibold transition-colors"
              >
                <span>#{item.slot} {item.author}</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            ))}
            {brochure?.indexUrl && (
              <a
                href={resolveUrl(brochure.indexUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-auto inline-flex items-center gap-1 text-primary underline underline-offset-2 hover:text-foreground"
              >
                <span>{q.openAllBrochuresLabel}</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            )}
          </div>
        )}
        <div
          data-testid="live-conduct-banner"
          role="note"
          className="flex items-start gap-2.5 border border-primary/40 border-l-2 border-l-primary bg-[#0A0A0A] px-3 py-2"
        >
          <span
            aria-hidden="true"
            className="shrink-0 font-mono text-xs font-bold text-primary leading-snug pt-0.5"
          >
            {q.conductBadge}
          </span>
          <p className="font-sans text-xs sm:text-[13px] font-medium text-foreground leading-snug">
            {q.conductBanner}
          </p>
        </div>
      </div>

      <div
        role="log"
        aria-live="polite"
        aria-label={t.terminal.liveRegionLabel}
        className="flex-1 min-h-0 overflow-y-auto px-4 py-5 sm:px-5 space-y-3"
      >
        {messages.length === 0 ? (
          <div className="border border-dashed border-border bg-[#0D0D0D] p-4 sm:p-5 space-y-2 max-w-md">
            <p className="font-sans text-sm sm:text-base text-foreground leading-relaxed">
              <span className="font-mono text-neon-pink mr-2" aria-hidden="true">
                ?&gt;
              </span>
              {brochureActive ? q.brochureEmptyLead : q.emptyLead}
            </p>
            <p className="font-sans text-xs sm:text-sm text-muted-foreground leading-relaxed flex items-start gap-2">
              <span
                aria-hidden="true"
                className="inline-flex items-center justify-center w-4 h-4 bg-primary text-black shrink-0 mt-0.5"
              >
                <Check className="w-3 h-3 stroke-[3]" />
              </span>
              <span>{q.emptyHint}</span>
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <article
              key={msg.id}
              data-testid="stage-queue-message"
              className="ml-auto max-w-[90%] sm:max-w-[78%] border border-primary/50 bg-[#121212] px-3.5 py-2.5"
            >
              <div className="font-mono text-[11px] text-muted-foreground mb-1">{msg.name}</div>
              <p className="font-sans text-sm sm:text-[15px] text-foreground leading-relaxed whitespace-pre-wrap break-words">
                {msg.question}
              </p>
              <div className="mt-2 flex items-center justify-end gap-2">
                <time className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  {formatTime(msg.createdAt)}
                </time>
                {msg.status === 'delivered' ? (
                  <span
                    data-testid="delivered-check"
                    title={q.deliveredLabel}
                    aria-label={q.deliveredLabel}
                    className="inline-flex items-center justify-center w-5 h-5 bg-primary text-black shrink-0"
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
                  </span>
                ) : (
                  <span
                    title={q.sendingStatusLabel}
                    aria-label={q.sendingStatusLabel}
                    className="inline-flex items-center justify-center w-5 h-5 border border-primary/60 text-primary font-mono text-[11px] shrink-0"
                  >
                    …
                  </span>
                )}
              </div>
            </article>
          ))
        )}
        <div ref={listEndRef} />
      </div>

      <form
        onSubmit={onSubmit}
        noValidate
        className="shrink-0 border-t border-border bg-[#0F0F0F] p-3 sm:p-4 space-y-2.5"
      >
        {error && (
          <div
            role="alert"
            className="border border-neon-pink/70 bg-black px-3 py-2 font-mono text-xs text-neon-pink"
          >
            {error}
          </div>
        )}

        <div className="flex items-center gap-2">
          <label
            htmlFor="sarah-stage-name"
            className="shrink-0 font-mono text-xs text-muted-foreground"
          >
            {q.nameLabel}
            <span className="text-primary ml-0.5" aria-hidden="true">
              *
            </span>
          </label>
          <input
            id="sarah-stage-name"
            ref={nameInputRef}
            type="text"
            required
            aria-required="true"
            aria-invalid={nameError || undefined}
            autoComplete="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              if (nameError) setNameError(false)
              if (error) setError('')
            }}
            onKeyDown={onNameKeyDown}
            maxLength={40}
            placeholder={q.namePlaceholder}
            className={`w-full sm:max-w-[240px] bg-black border px-3 py-2 font-mono text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary ${
              nameError ? 'border-neon-pink' : 'border-border'
            }`}
          />
          {question.length >= 550 && (
            <span className="ml-auto font-mono text-[11px] text-muted-foreground tabular-nums">
              {question.length}/{q.maxChars}
            </span>
          )}
        </div>

        <div className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            rows={2}
            value={question}
            onChange={(e) => {
              setQuestion(e.target.value)
              if (error && !nameError) setError('')
            }}
            onKeyDown={onTextareaKeyDown}
            maxLength={q.maxChars}
            placeholder={brochureActive ? q.brochurePlaceholder : q.questionPlaceholder}
            aria-label={brochureActive ? q.brochurePlaceholder : q.questionPlaceholder}
            className="flex-1 min-w-0 resize-none bg-black border border-border px-3 py-2.5 font-sans text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
          />
          <button
            type="submit"
            disabled={sending || !question.trim()}
            className="btn-hard shrink-0 inline-flex items-center justify-center gap-2 bg-primary text-black border border-primary px-4 py-2.5 min-h-[44px] font-mono text-xs sm:text-sm font-semibold disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-black"
          >
            <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{sending ? q.sendingLabel : q.sendLabel}</span>
          </button>
        </div>
      </form>
    </div>
  )
}
