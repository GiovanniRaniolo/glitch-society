export type StageStatus = 'idle' | 'listening' | 'thinking' | 'requesting_floor' | 'speaking' | 'muted'

export interface ActiveSpeech {
  id: string
  text: string
  voice: string
  speed: number
  language: string
  mode: string
  cueId: string | null
  audienceId: string | null
  createdAt: number
}

export interface PendingRequest {
  id: string
  teaser: string
  reason: string
  speech: string
  urgency: 'high' | 'medium'
  triggerSource: 'debate' | 'audience'
  audienceId: string | null
  createdAt: number
}

export interface TranscriptEntry {
  id: string
  ts: number
  speaker: string
  role: 'room' | 'host' | 'sarah' | 'audience'
  text: string
  source: string
}

export interface CueItem {
  id: string
  act?: string
  title: string
  text: string
  usedCount: number
  lastUsedAt: number
}

export interface AudienceQuestion {
  id: string
  externalId?: string
  visitorId?: string
  name: string
  question: string
  sarahChatReply: string
  status: 'new' | 'highlighted' | 'answered' | 'dismissed'
  source: 'cora-embed' | 'live-public' | 'manual'
  kind?: 'question' | 'brochure-prompt'
  createdAt: number
}

export interface BannedAudienceUser {
  id: string
  visitorId: string
  name: string
  nameKey: string
  source: 'cora-embed' | 'live-public' | 'manual'
  questionPreview?: string
  bannedAt: number
}

export interface BrochurePhotoInfo {
  filename: string
  mimeType: string
  ext: string
  localFile: string
  sizeBytes: number
  width: number
  height: number
  coraPath: string
  publicUrl: string
  uploadedAt: number
}

export interface BrochurePhotoAnalysis {
  title: string
  businessType: string
  summary: string
  extractedText: string
  items: Array<{ name: string; detail: string; price: string }>
  contacts: string[]
  visualNotes: string
  model?: string
  analyzedAt: number
}

export interface BrochureSelectedPrompt {
  slot: number
  audienceId: string
  name: string
  prompt: string
  reason: string
}

export interface BrochureArtifactItem {
  slot: number
  audienceId: string
  author: string
  prompt: string
  reason: string
  status: 'pending' | 'generating' | 'ready' | 'error'
  title: string
  summary: string
  model: string
  durationMs: number
  error: string
  localFile: string
  publicUrl: string
  coraPath: string
  generatedAt: number
}

export type BrochureShowcaseMode = 'off' | 'photo' | 'prompts' | 'grid' | 'artifact'

export interface BrochureShowcaseState {
  mode: BrochureShowcaseMode
  activeSlot: number
  viewport: 'desktop' | 'mobile'
  updatedAt: number
}

export interface BrochureState {
  active: boolean
  openedAt: number
  photo: BrochurePhotoInfo | null
  photoAnalysis: BrochurePhotoAnalysis | null
  status: 'idle' | 'selecting' | 'selected' | 'generating' | 'ready' | 'error'
  selectionId: string
  selectedAt: number
  announcement: string
  selectedPrompts: BrochureSelectedPrompt[]
  runId: string
  generatedAt: number
  lastError: string
  artifacts: BrochureArtifactItem[]
  showcase: BrochureShowcaseState
  publicShareReady: boolean
}

export interface LiveSettings {
  voice: string
  speed: number
  language: 'it' | 'en'
  sensitivity: 'low' | 'medium' | 'high'
  autoEvaluate: boolean
  autoSaveArtifact: boolean
  embedAutoSync: boolean
  artifactFolder: string
  artifactPath: string
  soundFx: boolean
}

export interface ArtifactSyncState {
  lastSavedAt: number
  lastVersion: string
  lastFolder: string
  lastPath: string
  lastError: string
  dirtyCount: number
}

export interface ArchivedTranscript {
  saved: boolean
  localOnly?: boolean
  sessionId: string
  path: string
  count: number
  version: string
  folder: string
  savedAt: number
}

export interface LiveCaption {
  role: 'sarah' | 'room'
  speaker: string
  text: string
  updatedAt: number
}

export interface LiveStageState {
  status: StageStatus
  subtitle: string
  liveCaption?: LiveCaption | null
  speakerLabel: string
  activeSpeech: ActiveSpeech | null
  shadesOn: boolean
  showTranscript: boolean
  showAudience: boolean
  killSwitchAt: number
}

export interface LiveSessionState {
  sessionId: string
  startedAt: number
  updatedAt: number
  revision: number
  stage: LiveStageState
  pendingRequest: PendingRequest | null
  transcript: TranscriptEntry[]
  archivedTranscripts?: ArchivedTranscript[]
  cues: CueItem[]
  audience: AudienceQuestion[]
  bannedUsers?: BannedAudienceUser[]
  settings: LiveSettings
  artifactSync: ArtifactSyncState
  brochure?: BrochureState
}

export interface Capabilities {
  soniox: boolean
  llm: boolean
  brochureVision?: boolean
  brochureModel?: string
  coraApi: boolean
  passwordProtected: boolean
  passwordConfigured?: boolean
  llmProvider?: string
  originLock?: string[]
  embedFeed: {
    configured: boolean
    ready?: boolean
    source?: 'external' | 'cora-api' | 'none'
    autoSync?: boolean
    lastPollAt: number
    lastError: string
    importedCount: number
  }
  memories: {
    baseCount: number
    copioniCount: number
    totalCount: number
    corpusFilesCount?: number
    corpusChunksCount?: number
    corpusBytes?: number
    corpusSource?: string
    talkActsCount?: number
    ethicsCardsCount?: number
    source: string
    loadedAt: number
  }
}

export interface VoiceOption {
  id: string
  name: string
  gender: string
  language: string
  description: string
}

export interface AudioTelemetry {
  speaking: boolean
  mouthLevel: number // 0..4
  rms: number // 0..1
  micLevel: number // 0..1
  bands: number[] // 12 bars 0..1
}
