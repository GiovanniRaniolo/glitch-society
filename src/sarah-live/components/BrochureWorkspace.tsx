import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  Camera,
  Check,
  ExternalLink,
  Eye,
  FileImage,
  Grid2x2,
  Loader2,
  Monitor,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  ScanSearch,
  Smartphone,
  Sparkles,
  Volume2,
  Wand2,
  X,
} from 'lucide-react'
import { api, resolvePublicApiUrl } from '../lib/api'
import type {
  BrochureArtifactItem,
  BrochureShowcaseMode,
  BrochureState,
  Capabilities,
  LiveSessionState,
} from '../types'

interface BrochureWorkspaceProps {
  state: LiveSessionState
  capabilities: Capabilities
  busyAction: string
  onSetBusy: (label: string) => void
  onSetNotice: (msg: string) => void
  onRefreshState: () => void
  onNotifyPeers: () => void
}

async function compressImageFile(file: File, maxDim = 1600, quality = 0.84): Promise<{
  dataUrl: string
  width: number
  height: number
}> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Impossibile leggere il file immagine.'))
    reader.readAsDataURL(file)
  })

  if (file.size <= 700 * 1024 && /^data:image\/(jpeg|png|webp);base64,/i.test(rawUrl)) {
    const dims = await new Promise<{ width: number; height: number }>((resolve) => {
      const img = new Image()
      img.onload = () => resolve({ width: img.naturalWidth || 0, height: img.naturalHeight || 0 })
      img.onerror = () => resolve({ width: 0, height: 0 })
      img.src = rawUrl
    })
    if (dims.width <= maxDim && dims.height <= maxDim) {
      return { dataUrl: rawUrl, width: dims.width, height: dims.height }
    }
  }

  return await new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const ratio = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1))
      const width = Math.max(1, Math.round((img.naturalWidth || 1) * ratio))
      const height = Math.max(1, Math.round((img.naturalHeight || 1) * ratio))
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        resolve({ dataUrl: rawUrl, width: img.naturalWidth, height: img.naturalHeight })
        return
      }
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, width, height)
      ctx.drawImage(img, 0, 0, width, height)
      const compressed = canvas.toDataURL('image/jpeg', quality)
      resolve({ dataUrl: compressed, width, height })
    }
    img.onerror = () => reject(new Error('Immagine non leggibile dal browser.'))
    img.src = rawUrl
  })
}

const EMPTY_BROCHURE: BrochureState = {
  active: false,
  openedAt: 0,
  photo: null,
  photoAnalysis: null,
  status: 'idle',
  selectionId: '',
  selectedAt: 0,
  announcement: '',
  selectedPrompts: [],
  runId: '',
  generatedAt: 0,
  lastError: '',
  artifacts: [],
  showcase: { mode: 'off', activeSlot: 1, viewport: 'desktop', updatedAt: 0 },
  publicShareReady: false,
}

export function BrochureWorkspace({
  state,
  capabilities,
  busyAction,
  onSetBusy,
  onSetNotice,
  onRefreshState,
  onNotifyPeers,
}: BrochureWorkspaceProps) {
  const brochure = state.brochure || EMPTY_BROCHURE
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [scope, setScope] = useState<'phase' | 'all'>('phase')
  const [announceSelection, setAnnounceSelection] = useState(true)
  const [manualAuthor, setManualAuthor] = useState('')
  const [manualPrompt, setManualPrompt] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  const [previewArtifact, setPreviewArtifact] = useState<BrochureArtifactItem | null>(null)
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop')

  const nonDismissedAudience = useMemo(
    () => state.audience.filter((q) => q.status !== 'dismissed'),
    [state.audience]
  )

  const candidatePrompts = useMemo(() => {
    if (scope === 'all') return nonDismissedAudience
    const phaseItems = nonDismissedAudience.filter(
      (q) =>
        q.kind === 'brochure-prompt' ||
        (brochure.openedAt > 0 && q.createdAt >= brochure.openedAt && q.source !== 'cora-embed')
    )
    if (phaseItems.length > 0) return phaseItems
    const liveOnly = nonDismissedAudience.filter((q) => q.source !== 'cora-embed')
    return liveOnly.length > 0 ? liveOnly : nonDismissedAudience
  }, [nonDismissedAudience, scope, brochure.openedAt])

  const selectedIds = useMemo(
    () => new Set(brochure.selectedPrompts.map((p) => p.audienceId)),
    [brochure.selectedPrompts]
  )

  const readyArtifacts = useMemo(
    () => brochure.artifacts.filter((a) => a.status === 'ready'),
    [brochure.artifacts]
  )

  const isGenerating = brochure.status === 'generating'
  const photoUrl = brochure.photo?.publicUrl ? resolvePublicApiUrl(brochure.photo.publicUrl) : ''
  const indexUrl =
    brochure.runId && readyArtifacts.length > 0
      ? resolvePublicApiUrl(`/api/sarah-live/public/brochures/${brochure.runId}/index`)
      : ''

  const runAction = async (label: string, fn: () => Promise<void>) => {
    onSetBusy(label)
    onSetNotice('')
    try {
      await fn()
      onRefreshState()
      onNotifyPeers()
    } catch (err) {
      onSetNotice(err instanceof Error ? err.message : 'Operazione brochure non riuscita.')
    } finally {
      onSetBusy('')
    }
  }

  const handleTogglePhase = () => {
    const nextActive = !brochure.active
    void runAction(nextActive ? 'Apertura raccolta prompt brochure…' : 'Chiusura fase brochure…', async () => {
      await api.updateBrochurePhase({ active: nextActive, autoEnableLive: nextActive })
      onSetNotice(
        nextActive
          ? 'Fase Brochure ATTIVA: /sarah ora raccoglie i prompt del pubblico (fino a 800 caratteri).'
          : 'Fase Brochure chiusa su /sarah.'
      )
    })
  }

  const handleResetDemo = () => {
    if (!confirmReset) {
      setConfirmReset(true)
      return
    }
    setConfirmReset(false)
    void runAction('Reset fase Brochure…', async () => {
      await api.updateBrochurePhase({ reset: true, clearPhoto: false })
      onSetNotice('Selezione e artefatti Brochure azzerati (foto foglio conservata).')
    })
  }

  const handlePhotoSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    void runAction('Caricamento foto foglio…', async () => {
      const { dataUrl, width, height } = await compressImageFile(file)
      const res = await api.uploadBrochurePhoto({
        dataUrl,
        filename: file.name || 'foglio.jpg',
        width,
        height,
        analyze: false,
      })
      onSetNotice(
        `Foto caricata (${res.photo.filename} · ${Math.round(res.photo.sizeBytes / 1024)} KB). Puoi leggerla con Vision o generare subito.`
      )
    })
  }

  const handleAnalyzePhoto = () => {
    void runAction('Lettura foglio con Vision AI…', async () => {
      const res = await api.analyzeBrochurePhoto()
      onSetNotice(`Foglio letto: "${res.photoAnalysis.title}" (${res.photoAnalysis.items.length} voci trovate).`)
    })
  }

  const handleAddManualPrompt = async (e: FormEvent) => {
    e.preventDefault()
    if (!manualPrompt.trim()) return
    await runAction('Aggiunta prompt in coda…', async () => {
      await api.addAudienceQuestion({
        name: manualAuthor.trim() || 'Sala',
        question: manualPrompt.trim(),
      })
      setManualAuthor('')
      setManualPrompt('')
    })
  }

  const handleSarahSelectThree = () => {
    void runAction('Sarah sta scegliendo 3 prompt…', async () => {
      const res = await api.selectBrochurePrompts({
        scope,
        count: 3,
        announce: announceSelection,
      })
      onSetNotice(
        `Sarah ha scelto ${res.brochure.selectedPrompts.length} prompt (${res.brochure.selectedPrompts
          .map((p) => p.name)
          .join(', ')})${announceSelection ? ' e li sta annunciando sul palco.' : '.'}`
      )
    })
  }

  const handleSpeakAnnouncement = () => {
    if (!brochure.announcement) return
    void runAction('Annuncio di Sarah sul palco…', async () => {
      await api.grantFloor({ speech: brochure.announcement })
    })
  }

  const handleToggleManualSelection = (audienceId: string) => {
    const current = brochure.selectedPrompts.map((p) => p.audienceId)
    let next: string[]
    if (current.includes(audienceId)) {
      next = current.filter((id) => id !== audienceId)
    } else if (current.length >= 3) {
      next = [...current.slice(0, 2), audienceId]
    } else {
      next = [...current, audienceId]
    }
    void runAction('Aggiornamento selezione prompt…', async () => {
      await api.updateBrochureSelection(next)
    })
  }

  const handleGenerateArtifacts = (slot?: number) => {
    void runAction(slot ? `Rigenerazione brochure #${slot}…` : 'Avvio generazione 3 brochure in parallelo…', async () => {
      await api.generateBrochures(slot ? { slot } : {})
      onSetNotice(
        slot
          ? `Rigenerazione brochure #${slot} avviata in background.`
          : 'Generazione in parallelo delle 3 brochure avviata: appariranno qui appena pronte.'
      )
    })
  }

  const handleShowcase = (mode: BrochureShowcaseMode, activeSlot?: number, viewport?: 'desktop' | 'mobile') => {
    void runAction('Aggiornamento proiezione palco…', async () => {
      await api.updateBrochureShowcase({
        mode,
        ...(activeSlot ? { activeSlot } : {}),
        ...(viewport ? { viewport } : {}),
      })
    })
  }

  const handleTogglePublicShare = () => {
    void runAction('Aggiornamento condivisione su /sarah…', async () => {
      await api.updateBrochurePhase({ publicShareReady: !brochure.publicShareReady })
    })
  }

  return (
    <div className="flex-1 min-h-0 p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:overflow-hidden">
      {/* COL 1: 01 · FOGLIO DI CARTA & RACCOLTA PROMPT */}
      <section
        data-testid="brochure-col-1"
        className="lg:col-span-4 lg:h-full lg:min-h-0 border border-border bg-card flex flex-col overflow-hidden"
      >
        <div className="shrink-0 px-3.5 py-2.5 bg-secondary border-b border-border flex items-center justify-between gap-2 font-mono text-xs">
          <span className="text-primary font-semibold">01 · FOGLIO &amp; RACCOLTA /SARAH</span>
          <button
            type="button"
            data-testid="brochure-reset"
            onClick={handleResetDemo}
            onBlur={() => setConfirmReset(false)}
            disabled={Boolean(busyAction) || isGenerating}
            className={`border px-1.5 py-0.5 text-[11px] disabled:opacity-40 ${
              confirmReset
                ? 'border-neon-pink text-neon-pink bg-black font-semibold'
                : 'border-border bg-black text-muted-foreground hover:text-neon-pink hover:border-neon-pink'
            }`}
          >
            {confirmReset ? 'Conferma reset?' : 'Reset demo'}
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-4">
          {/* Phase toggle */}
          <div className="border border-border bg-black p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 font-mono text-xs">
              <span className="text-foreground font-semibold">FASE BROCHURE SU /SARAH</span>
              <span
                data-testid="brochure-phase-badge"
                className={`px-1.5 py-0.5 border text-[10px] font-bold ${
                  brochure.active
                    ? 'border-neon-green text-neon-green bg-neon-green/10'
                    : 'border-border text-muted-foreground'
                }`}
              >
                {brochure.active ? 'RACCOLTA APERTA' : 'CHIUSA'}
              </span>
            </div>
            <p className="font-sans text-xs text-muted-foreground leading-relaxed">
              Quando è aperta, <span className="font-mono text-foreground">/sarah</span> passa in modalità prompt
              brochure (fino a 800 caratteri) e raccoglie i prompt degli spettatori in diretta.
            </p>
            <button
              type="button"
              data-testid="brochure-toggle-phase"
              disabled={Boolean(busyAction)}
              onClick={handleTogglePhase}
              className={`w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 font-mono text-xs font-bold border disabled:opacity-50 ${
                brochure.active
                  ? 'border-neon-pink bg-black text-neon-pink hover:bg-neon-pink hover:text-black'
                  : 'border-neon-green bg-neon-green text-black hover:opacity-90'
              }`}
            >
              <Radio className="w-4 h-4" />
              <span>{brochure.active ? 'CHIUDI RACCOLTA PROMPT' : 'APRI RACCOLTA PROMPT SU /SARAH'}</span>
            </button>
          </div>

          {/* Photo upload */}
          <div className="border border-border bg-black p-3 space-y-3">
            <div className="flex items-center justify-between gap-2 font-mono text-xs">
              <span className="text-primary font-semibold">FOTO FOGLIO SCRITTO A MANO</span>
              {brochure.photo && (
                <span className="text-neon-green text-[11px]">
                  {Math.round((brochure.photo.sizeBytes || 0) / 1024)} KB
                </span>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              data-testid="brochure-photo-input"
              onChange={handlePhotoSelect}
              className="hidden"
            />

            {photoUrl ? (
              <div className="space-y-2.5">
                <div className="border border-border bg-[#060606] p-1.5 flex items-center justify-center max-h-56 overflow-hidden">
                  <img
                    src={photoUrl}
                    alt="Foto del foglio scritto a mano"
                    data-testid="brochure-photo-preview"
                    className="max-h-52 w-auto object-contain"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 border border-border bg-secondary text-foreground hover:border-primary py-1.5 px-2"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>CAMBIA FOTO</span>
                  </button>
                  <button
                    type="button"
                    data-testid="brochure-project-photo"
                    disabled={Boolean(busyAction)}
                    onClick={() => handleShowcase(brochure.showcase.mode === 'photo' ? 'off' : 'photo')}
                    className={`inline-flex items-center justify-center gap-1.5 border py-1.5 px-2 font-semibold ${
                      brochure.showcase.mode === 'photo'
                        ? 'border-primary bg-primary text-black'
                        : 'border-primary/70 text-primary hover:bg-primary hover:text-black'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>{brochure.showcase.mode === 'photo' ? 'IN ONDA' : 'PROIETTA FOTO'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="brochure-analyze-photo"
                  disabled={Boolean(busyAction) || !capabilities.brochureVision}
                  onClick={handleAnalyzePhoto}
                  className="w-full inline-flex items-center justify-center gap-1.5 border border-border bg-black hover:border-neon-green text-foreground hover:text-neon-green font-mono text-xs py-1.5 px-2.5 disabled:opacity-45"
                >
                  <ScanSearch className="w-3.5 h-3.5" />
                  <span>{brochure.photoAnalysis ? 'RILEGGI TESTO FOGLIO' : 'LEGGI TESTO FOGLIO (VISION)'}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-testid="brochure-upload-trigger"
                disabled={Boolean(busyAction)}
                onClick={() => fileInputRef.current?.click()}
                className="w-full border border-dashed border-primary/70 bg-[#080808] hover:bg-secondary/60 p-6 flex flex-col items-center justify-center gap-2 text-center transition-colors"
              >
                <FileImage className="w-7 h-7 text-primary" />
                <span className="font-mono text-xs font-bold text-foreground">
                  SCATTA O CARICA FOTO DEL FOGLIO
                </span>
                <span className="font-sans text-xs text-muted-foreground">
                  JPG, PNG o WebP — ridimensionata automaticamente per il palco
                </span>
              </button>
            )}

            {!capabilities.brochureVision && (
              <div className="border border-neon-pink/60 bg-black p-2 font-mono text-[11px] text-neon-pink">
                Chiave Vision/Coding (OPENROUTER_CORA_KEY) non configurata nella Funzione Cora.
              </div>
            )}
          </div>

          {/* Vision analysis summary */}
          {brochure.photoAnalysis && (
            <div data-testid="brochure-photo-analysis" className="border border-neon-green/50 bg-black p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                <span className="text-neon-green font-semibold">CONTENUTO LETTO DAL FOGLIO</span>
                <span className="text-muted-foreground">{brochure.photoAnalysis.items.length} voci</span>
              </div>
              <div className="font-sans text-sm font-semibold text-foreground">{brochure.photoAnalysis.title}</div>
              {brochure.photoAnalysis.summary && (
                <p className="font-sans text-xs text-muted-foreground leading-relaxed">
                  {brochure.photoAnalysis.summary}
                </p>
              )}
              {brochure.photoAnalysis.items.length > 0 && (
                <ul className="space-y-1 border-t border-border pt-2 font-mono text-[11px] text-foreground/90 max-h-36 overflow-y-auto">
                  {brochure.photoAnalysis.items.slice(0, 10).map((it, idx) => (
                    <li key={`${it.name}-${idx}`} className="flex justify-between gap-2">
                      <span className="truncate">{it.name}</span>
                      {it.price && <span className="text-primary shrink-0">{it.price}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </section>

      {/* COL 2: 02 · PROMPT DEL PUBBLICO & SCELTA DI SARAH */}
      <section
        data-testid="brochure-col-2"
        className="lg:col-span-4 lg:h-full lg:min-h-0 border border-border bg-card flex flex-col overflow-hidden"
      >
        <div className="shrink-0 px-3.5 py-2.5 bg-secondary border-b border-border flex items-center justify-between gap-2 font-mono text-xs">
          <span className="text-neon-pink font-semibold">02 · PROMPT &amp; SCELTA SARAH ({candidatePrompts.length})</span>
          <div className="flex items-center gap-1 text-[11px]">
            <button
              type="button"
              onClick={() => setScope('phase')}
              className={`px-1.5 py-0.5 border ${
                scope === 'phase' ? 'border-primary text-primary bg-black' : 'border-border text-muted-foreground'
              }`}
            >
              Fase
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`px-1.5 py-0.5 border ${
                scope === 'all' ? 'border-primary text-primary bg-black' : 'border-border text-muted-foreground'
              }`}
            >
              Tutti
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3.5">
          {/* Action: Sarah picks 3 */}
          <div className="border border-primary/70 bg-black p-3 space-y-2.5">
            <button
              type="button"
              data-testid="brochure-sarah-select"
              disabled={Boolean(busyAction) || candidatePrompts.length === 0 || !capabilities.llm}
              onClick={handleSarahSelectThree}
              className="w-full inline-flex items-center justify-center gap-2 bg-primary text-black font-mono text-xs font-bold py-2.5 px-3 disabled:opacity-45"
            >
              <Sparkles className="w-4 h-4" />
              <span>SARAH: SCEGLI 3 PROMPT</span>
            </button>

            <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
              <label className="inline-flex items-center gap-1.5 text-muted-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={announceSelection}
                  onChange={(e) => setAnnounceSelection(e.target.checked)}
                  className="accent-primary"
                />
                <span>Annuncia subito a voce</span>
              </label>

              {brochure.selectedPrompts.length > 0 && (
                <button
                  type="button"
                  data-testid="brochure-project-prompts"
                  disabled={Boolean(busyAction)}
                  onClick={() => handleShowcase(brochure.showcase.mode === 'prompts' ? 'off' : 'prompts')}
                  className={`border px-2 py-0.5 font-semibold ${
                    brochure.showcase.mode === 'prompts'
                      ? 'border-neon-pink bg-neon-pink text-black'
                      : 'border-neon-pink/70 text-neon-pink hover:bg-neon-pink hover:text-black'
                  }`}
                >
                  {brochure.showcase.mode === 'prompts' ? '3 PROMPT IN ONDA' : 'PROIETTA 3 PROMPT'}
                </button>
              )}
            </div>
          </div>

          {/* Selected 3 cards */}
          {brochure.selectedPrompts.length > 0 && (
            <div data-testid="brochure-selected-list" className="space-y-2">
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span className="text-neon-green font-semibold">
                  SCELTI DA SARAH ({brochure.selectedPrompts.length}/3)
                </span>
                {brochure.announcement && (
                  <button
                    type="button"
                    onClick={handleSpeakAnnouncement}
                    disabled={Boolean(busyAction)}
                    className="inline-flex items-center gap-1 border border-border bg-black px-1.5 py-0.5 text-primary hover:border-primary"
                  >
                    <Volume2 className="w-3 h-3" />
                    <span>Rileggi annuncio</span>
                  </button>
                )}
              </div>

              {brochure.selectedPrompts.map((sel) => (
                <div
                  key={`${sel.slot}-${sel.audienceId}`}
                  data-testid={`brochure-selected-${sel.slot}`}
                  className="border border-neon-green/60 bg-black p-2.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                    <span className="font-bold text-primary">
                      [0{sel.slot}] <span className="text-neon-pink">{sel.name}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleManualSelection(sel.audienceId)}
                      title="Rimuovi dalla selezione"
                      className="text-muted-foreground hover:text-neon-pink"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="font-sans text-xs text-foreground leading-snug">«{sel.prompt}»</p>
                  {sel.reason && (
                    <p className="font-mono text-[11px] text-muted-foreground">
                      <span className="text-primary">SARAH:</span> {sel.reason}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Incoming prompts queue (manual toggle allowed) */}
          <div className="space-y-2">
            <div className="font-mono text-[11px] text-muted-foreground">
              CODA PROMPT DAL PUBBLICO (clicca per includere/sostituire nei 3)
            </div>

            {candidatePrompts.length === 0 ? (
              <div className="border border-dashed border-border bg-black/60 p-3 font-mono text-xs text-muted-foreground">
                Nessun prompt arrivato finora. Apri la raccolta su /sarah o aggiungi un prompt manuale sotto.
              </div>
            ) : (
              <div className="space-y-1.5">
                {candidatePrompts.map((q) => {
                  const isPicked = selectedIds.has(q.id)
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => handleToggleManualSelection(q.id)}
                      className={`w-full text-left border p-2.5 transition-colors ${
                        isPicked
                          ? 'border-neon-green bg-neon-green/5'
                          : 'border-border bg-black hover:border-primary'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[11px] mb-1">
                        <span className="text-neon-pink font-semibold truncate">{q.name}</span>
                        <span className={isPicked ? 'text-neon-green font-bold' : 'text-muted-foreground'}>
                          {isPicked ? '✓ SCELTO' : q.kind === 'brochure-prompt' ? 'PROMPT LIVE' : q.source}
                        </span>
                      </div>
                      <p className="font-sans text-xs text-foreground/95 leading-snug line-clamp-3">{q.question}</p>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Manual prompt fallback */}
          <form onSubmit={handleAddManualPrompt} className="border-t border-border pt-3 space-y-1.5">
            <div className="font-mono text-[11px] text-muted-foreground">AGGIUNGI PROMPT MANUALE (SALA / TEST)</div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={manualAuthor}
                onChange={(e) => setManualAuthor(e.target.value)}
                placeholder="Nome"
                className="w-24 bg-black border border-border px-2 py-1.5 font-mono text-xs text-foreground focus:outline-none focus:border-primary"
              />
              <input
                type="text"
                value={manualPrompt}
                onChange={(e) => setManualPrompt(e.target.value)}
                placeholder="Es. Brochure elegante mobile con tab menu e tasto WhatsApp..."
                className="flex-1 bg-black border border-border px-2 py-1.5 font-sans text-xs text-foreground focus:outline-none focus:border-primary"
              />
              <button
                type="submit"
                disabled={!manualPrompt.trim() || Boolean(busyAction)}
                className="border border-border bg-secondary hover:border-primary px-2.5 py-1.5 text-foreground disabled:opacity-40"
                aria-label="Aggiungi prompt manuale"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* COL 3: 03 · 3 ARTEFATTI NAVIGABILI & PROIEZIONE PALCO */}
      <section
        data-testid="brochure-col-3"
        className="lg:col-span-4 lg:h-full lg:min-h-0 border border-border bg-card flex flex-col overflow-hidden"
      >
        <div className="shrink-0 px-3.5 py-2.5 bg-secondary border-b border-border flex items-center justify-between gap-2 font-mono text-xs">
          <span className="text-neon-green font-semibold">
            03 · 3 ARTEFATTI ({readyArtifacts.length}/{Math.max(brochure.artifacts.length, brochure.selectedPrompts.length, 3)})
          </span>
          {brochure.showcase.mode !== 'off' && (
            <button
              type="button"
              data-testid="brochure-showcase-off"
              onClick={() => handleShowcase('off')}
              className="border border-primary bg-primary text-black px-2 py-0.5 text-[11px] font-bold"
            >
              TORNA A SARAH
            </button>
          )}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3.5">
          {/* Generate button */}
          <div className="border border-border bg-black p-3 space-y-2.5">
            <button
              type="button"
              data-testid="brochure-generate-all"
              disabled={
                Boolean(busyAction) ||
                isGenerating ||
                !brochure.photo ||
                brochure.selectedPrompts.length === 0 ||
                !capabilities.brochureVision
              }
              onClick={() => handleGenerateArtifacts()}
              className="w-full inline-flex items-center justify-center gap-2 bg-neon-green text-black font-mono text-xs font-bold py-2.5 px-3 disabled:opacity-40"
            >
              {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
              <span>
                {isGenerating
                  ? `GENERAZIONE IN CORSO (${readyArtifacts.length}/${brochure.artifacts.length})…`
                  : readyArtifacts.length > 0
                    ? 'RIGENERA TUTTE LE 3 BROCHURE'
                    : 'GENERA 3 BROCHURE DALLA FOTO'}
              </span>
            </button>

            {brochure.lastError && (
              <div className="border border-neon-pink/70 bg-black p-2 font-mono text-[11px] text-neon-pink">
                {brochure.lastError}
              </div>
            )}

            {/* Stage projection deck */}
            {readyArtifacts.length > 0 && (
              <div className="pt-1 space-y-2 border-t border-border">
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="text-primary font-semibold">PROIEZIONE MAXISCHERMO</span>
                  <div className="inline-flex border border-border">
                    <button
                      type="button"
                      onClick={() => handleShowcase(brochure.showcase.mode === 'off' ? 'artifact' : brochure.showcase.mode, brochure.showcase.activeSlot, 'desktop')}
                      className={`px-1.5 py-0.5 inline-flex items-center gap-1 ${
                        brochure.showcase.viewport === 'desktop' ? 'bg-primary text-black font-bold' : 'text-muted-foreground'
                      }`}
                      title="Vista Desktop"
                    >
                      <Monitor className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShowcase(brochure.showcase.mode === 'off' ? 'artifact' : brochure.showcase.mode, brochure.showcase.activeSlot, 'mobile')}
                      className={`px-1.5 py-0.5 inline-flex items-center gap-1 ${
                        brochure.showcase.viewport === 'mobile' ? 'bg-primary text-black font-bold' : 'text-muted-foreground'
                      }`}
                      title="Vista Smartphone 390px"
                    >
                      <Smartphone className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                  <button
                    type="button"
                    data-testid="brochure-showcase-grid"
                    onClick={() => handleShowcase(brochure.showcase.mode === 'grid' ? 'off' : 'grid')}
                    className={`inline-flex items-center justify-center gap-1.5 border py-1.5 px-2 font-bold ${
                      brochure.showcase.mode === 'grid'
                        ? 'border-neon-green bg-neon-green text-black'
                        : 'border-border bg-secondary text-foreground hover:border-neon-green'
                    }`}
                  >
                    <Grid2x2 className="w-3.5 h-3.5" />
                    <span>{brochure.showcase.mode === 'grid' ? 'GRIGLIA IN ONDA' : 'PROIETTA GRIGLIA 3'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleTogglePublicShare}
                    className={`inline-flex items-center justify-center gap-1.5 border py-1.5 px-2 ${
                      brochure.publicShareReady
                        ? 'border-neon-green/60 text-neon-green bg-black'
                        : 'border-border text-muted-foreground bg-black'
                    }`}
                    title="Mostra i 3 link diretti anche nella pagina /sarah del pubblico"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{brochure.publicShareReady ? 'LINK SU /SARAH: ON' : 'LINK SU /SARAH: OFF'}</span>
                  </button>
                </div>

                {indexUrl && (
                  <a
                    href={indexUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="brochure-index-link"
                    className="w-full inline-flex items-center justify-center gap-1.5 border border-primary/70 bg-black hover:bg-primary hover:text-black text-primary font-mono text-[11px] font-semibold py-1.5 px-2.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>APRI PAGINA VETRINA 3 BROCHURE</span>
                  </a>
                )}
              </div>
            )}
          </div>

          {/* 3 Artifacts cards */}
          <div className="space-y-2.5">
            {brochure.artifacts.length === 0 ? (
              <div className="border border-dashed border-border bg-black/60 p-4 font-mono text-xs text-muted-foreground leading-relaxed">
                1. Carica la foto del foglio di carta.<br />
                2. Raccogli i prompt da <span className="text-foreground">/sarah</span> e fai scegliere i 3 migliori a Sarah.<br />
                3. Premi <span className="text-neon-green">GENERA 3 BROCHURE</span> per creare e proiettare i 3 artefatti navigabili.
              </div>
            ) : (
              brochure.artifacts.map((art) => {
                const fullUrl = art.publicUrl ? resolvePublicApiUrl(art.publicUrl) : ''
                const isOnStage =
                  brochure.showcase.mode === 'artifact' && brochure.showcase.activeSlot === art.slot
                return (
                  <article
                    key={`art-${art.slot}`}
                    data-testid={`brochure-artifact-card-${art.slot}`}
                    className={`border p-3 space-y-2 bg-black ${
                      isOnStage
                        ? 'border-primary'
                        : art.status === 'ready'
                          ? 'border-neon-green/60'
                          : art.status === 'error'
                            ? 'border-neon-pink/70'
                            : 'border-border'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                      <span className="font-bold text-primary">
                        [0{art.slot}] <span className="text-neon-pink">{art.author}</span>
                      </span>
                      <span
                        className={`px-1.5 py-0.5 border text-[10px] font-semibold ${
                          art.status === 'ready'
                            ? 'border-neon-green text-neon-green'
                            : art.status === 'generating'
                              ? 'border-primary text-primary'
                              : art.status === 'error'
                                ? 'border-neon-pink text-neon-pink'
                                : 'border-border text-muted-foreground'
                        }`}
                      >
                        {art.status === 'ready'
                          ? `PRONTA${art.durationMs ? ` · ${(art.durationMs / 1000).toFixed(1)}s` : ''}`
                          : art.status === 'generating'
                            ? 'GENERAZIONE…'
                            : art.status === 'error'
                              ? 'ERRORE'
                              : 'IN ATTESA'}
                      </span>
                    </div>

                    <div className="font-sans text-sm font-semibold text-foreground leading-snug">
                      {art.title || `Brochure #${art.slot} — ${art.author}`}
                    </div>
                    <p className="font-sans text-xs text-muted-foreground leading-snug line-clamp-2">
                      «{art.prompt}»
                    </p>

                    {art.error && (
                      <div className="font-mono text-[11px] text-neon-pink">{art.error}</div>
                    )}

                    <div className="flex flex-wrap gap-1.5 pt-1 font-mono text-[11px]">
                      {art.status === 'ready' && fullUrl && (
                        <>
                          <button
                            type="button"
                            data-testid={`brochure-project-slot-${art.slot}`}
                            onClick={() => handleShowcase(isOnStage ? 'off' : 'artifact', art.slot)}
                            className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 font-bold border ${
                              isOnStage
                                ? 'border-primary bg-primary text-black'
                                : 'border-primary text-primary hover:bg-primary hover:text-black'
                            }`}
                          >
                            <Monitor className="w-3.5 h-3.5" />
                            <span>{isOnStage ? 'IN ONDA' : 'PROIETTA'}</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`brochure-preview-slot-${art.slot}`}
                            onClick={() => setPreviewArtifact(art)}
                            className="inline-flex items-center gap-1 border border-border bg-secondary text-foreground hover:border-neon-green py-1.5 px-2"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Anteprima</span>
                          </button>
                          <a
                            href={fullUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 border border-border bg-black text-foreground hover:border-primary py-1.5 px-2"
                            title="Apri brochure in nuova scheda"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </>
                      )}

                      {art.status !== 'generating' && (
                        <button
                          type="button"
                          disabled={Boolean(busyAction) || isGenerating || !brochure.photo}
                          onClick={() => handleGenerateArtifacts(art.slot)}
                          className="inline-flex items-center gap-1 border border-border bg-black text-muted-foreground hover:text-foreground hover:border-primary py-1.5 px-2 disabled:opacity-40"
                          title="Rigenera solo questo artefatto"
                        >
                          {art.status === 'error' ? <RotateCcw className="w-3.5 h-3.5" /> : <RefreshCw className="w-3.5 h-3.5" />}
                          {art.status === 'error' && <span>Riprova</span>}
                        </button>
                      )}
                    </div>
                  </article>
                )
              })
            )}
          </div>
        </div>
      </section>

      {/* Local interactive preview modal inside Regia */}
      {previewArtifact && previewArtifact.publicUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Anteprima brochure ${previewArtifact.slot}`}
          className="fixed inset-0 z-50 bg-black/95 flex flex-col"
        >
          <div className="shrink-0 border-b border-primary bg-card px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-primary font-bold">[0{previewArtifact.slot}]</span>
              <span className="text-foreground font-semibold truncate">
                {previewArtifact.title || `Brochure #${previewArtifact.slot}`}
              </span>
              <span className="text-neon-pink shrink-0">· {previewArtifact.author}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewViewport('desktop')}
                className={`px-2 py-1 border inline-flex items-center gap-1 ${
                  previewViewport === 'desktop' ? 'border-primary bg-primary text-black font-bold' : 'border-border text-muted-foreground'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Desktop</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewViewport('mobile')}
                className={`px-2 py-1 border inline-flex items-center gap-1 ${
                  previewViewport === 'mobile' ? 'border-primary bg-primary text-black font-bold' : 'border-border text-muted-foreground'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Mobile</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handleShowcase('artifact', previewArtifact.slot, previewViewport)
                  setPreviewArtifact(null)
                }}
                className="px-2.5 py-1 border border-neon-green bg-neon-green text-black font-bold"
              >
                PROIETTA SUL PALCO
              </button>
              <a
                href={resolvePublicApiUrl(previewArtifact.publicUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2 py-1 border border-border text-foreground hover:border-primary inline-flex items-center gap-1"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Nuova scheda</span>
              </a>
              <button
                type="button"
                onClick={() => setPreviewArtifact(null)}
                className="px-2.5 py-1 border border-neon-pink text-neon-pink hover:bg-neon-pink hover:text-black inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>Chiudi</span>
              </button>
            </div>
          </div>
          <div className="flex-1 min-h-0 p-3 flex items-center justify-center bg-[#060606] overflow-hidden">
            <iframe
              title={previewArtifact.title || `Brochure #${previewArtifact.slot}`}
              src={resolvePublicApiUrl(previewArtifact.publicUrl)}
              sandbox="allow-scripts allow-forms allow-popups"
              className={`h-full bg-white border border-border transition-all ${
                previewViewport === 'mobile' ? 'w-[390px] max-w-full border-primary' : 'w-full'
              }`}
            />
          </div>
        </div>
      )}
    </div>
  )
}
