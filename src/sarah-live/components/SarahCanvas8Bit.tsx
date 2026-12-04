import { useEffect, useRef, type ReactNode } from 'react'
import type { AudioTelemetry, StageStatus } from '../types'

interface SarahCanvas8BitProps {
  status: StageStatus
  telemetry: AudioTelemetry
  shadesOn: boolean
  compact?: boolean
  fitStage?: boolean
  reducedMotion?: boolean
  overlay?: ReactNode
}

const W = 96
const H = 72

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}

function drawSarahFrame(
  ctx: CanvasRenderingContext2D,
  opts: {
    status: StageStatus
    mouthLevel: number
    rms: number
    micLevel: number
    bands: number[]
    shadesOn: boolean
    tick: number
    blinkFrame: number // 0=open, 1=half, 2=closed
    gazeX: number // -1, 0, 1
    glitchOffset: number
  }
) {
  const { status, mouthLevel, rms, micLevel, bands, shadesOn, tick, blinkFrame, gazeX, glitchOffset } = opts

  const isBlink = status === 'requesting_floor'
  const isSpeaking = status === 'speaking'
  const isThinking = status === 'thinking'
  const isMuted = status === 'muted'
  const isListening = status === 'listening'

  const blinkPhase = Math.floor(tick / 18) % 2 === 0
  const accent = isBlink
    ? blinkPhase
      ? '#FF29B8'
      : '#FF6A38'
    : isSpeaking
      ? '#FF6A38'
      : isListening
        ? '#3BFF14'
        : isThinking
          ? '#FF6A38'
          : '#6E7880'

  const rimColor = isBlink
    ? blinkPhase
      ? '#FF5CC9'
      : '#FF8A5C'
    : isSpeaking
      ? '#FF8A5C'
      : isListening
        ? '#5EFF44'
        : '#73828E'

  // 1. CRT chamber backdrop
  px(ctx, 0, 0, W, H, '#05070A')
  // Subtle dark broadcast grid
  ctx.fillStyle = '#0B1116'
  for (let gx = 8; gx < W; gx += 8) ctx.fillRect(gx, 0, 1, H)
  for (let gy = 8; gy < H; gy += 8) ctx.fillRect(0, gy, W, 1)

  // Subtle ambient backlight panel behind silhouette
  px(ctx, 18, 6, 60, 56, isBlink ? (blinkPhase ? '#1A0716' : '#1B0D07') : isSpeaking ? '#170C07' : '#08100C')
  px(ctx, 22, 10, 52, 48, '#090C10')

  // Static snow if Kill Switch / muted
  if (isMuted) {
    for (let y = 0; y < H; y += 2) {
      for (let x = 0; x < W; x += 2) {
        const n = ((x * 37 + y * 91 + tick * 53) ^ (x * 13)) & 255
        if (n > 180) {
          ctx.fillStyle = n > 235 ? '#EBEBEB' : n > 210 ? '#555E66' : '#1E2429'
          ctx.fillRect(x, y, 2, 2)
        }
      }
    }
    px(ctx, 14, 28, 68, 16, '#000000')
    px(ctx, 14, 28, 68, 1, '#FF6A38')
    px(ctx, 14, 43, 68, 1, '#FF6A38')
    px(ctx, 14, 28, 1, 16, '#FF6A38')
    px(ctx, 81, 28, 1, 16, '#FF6A38')
    // Minimal pixel "OFF" block bars
    px(ctx, 24, 33, 6, 6, '#FF6A38')
    px(ctx, 26, 35, 2, 2, '#000000')
    px(ctx, 33, 33, 5, 1, '#EBEBEB')
    px(ctx, 33, 33, 2, 6, '#EBEBEB')
    px(ctx, 33, 36, 4, 1, '#EBEBEB')
    px(ctx, 41, 33, 5, 1, '#EBEBEB')
    px(ctx, 41, 33, 2, 6, '#EBEBEB')
    px(ctx, 41, 36, 4, 1, '#EBEBEB')
    // Slash line
    px(ctx, 51, 35, 20, 2, '#FF6A38')
    return
  }

  const breathY = Math.sin(tick * 0.045) > 0.55 ? 1 : 0
  const speakBob = isSpeaking && mouthLevel >= 3 ? -1 : 0
  const ox = 48 + glitchOffset
  const oy = 31 + breathY + speakBob
  const jawDrop = mouthLevel >= 3 ? 1 : 0

  // 2. Back hair & ponytail silhouette (T2/TSCC combat style)
  px(ctx, ox - 16, oy - 16, 32, 18, '#17100E')
  px(ctx, ox - 18, oy - 12, 36, 17, '#1C1310')
  px(ctx, ox - 17, oy - 2, 34, 15, '#150F0D')
  // Ponytail fall on left-back shoulder
  px(ctx, ox - 20, oy - 2, 6, 16, '#1B120F')
  px(ctx, ox - 21, oy + 4, 5, 14, '#271A15')
  px(ctx, ox - 19, oy + 6, 2, 10, '#3D2921')
  // Hair volume highlights
  px(ctx, ox - 14, oy - 18, 28, 4, '#2B1C16')
  px(ctx, ox - 10, oy - 19, 20, 2, '#3D2820')
  px(ctx, ox - 15, oy - 14, 3, 10, '#2F1F18')
  px(ctx, ox + 12, oy - 14, 3, 10, '#2F1F18')

  // 3. Shoulders & tactical dark tank + vest straps
  const sy = oy + 20
  // Shoulders base
  px(ctx, ox - 25, sy + 2, 50, 18, '#181E1C')
  px(ctx, ox - 28, sy + 6, 56, 16, '#141918')
  // Shoulder skin deltoids peeking out of tactical tank
  px(ctx, ox - 21, sy + 2, 6, 5, '#B67558')
  px(ctx, ox - 20, sy + 2, 4, 3, '#CF8D6D')
  px(ctx, ox + 15, sy + 2, 6, 5, '#9A5E46')
  px(ctx, ox + 16, sy + 2, 3, 3, '#B67558')
  // Olive tactical vest straps
  px(ctx, ox - 16, sy + 1, 6, 18, '#26302B')
  px(ctx, ox - 15, sy + 1, 2, 18, '#38463F')
  px(ctx, ox + 10, sy + 1, 6, 18, '#26302B')
  px(ctx, ox + 13, sy + 1, 2, 18, '#38463F')
  // Tactical orange strap buckle & collar zip
  px(ctx, ox - 15, sy + 6, 4, 3, '#FF6A38')
  px(ctx, ox - 14, sy + 7, 2, 1, '#0F0F0F')
  px(ctx, ox + 11, sy + 6, 4, 3, '#4E5D55')
  // Dark tank top chest
  px(ctx, ox - 10, sy + 5, 20, 14, '#111516')
  px(ctx, ox - 8, sy + 6, 16, 2, '#1E2527')
  // Subtle CRT rim light on right shoulder
  px(ctx, ox + 21, sy + 3, 1, 14, rimColor)

  // 4. Neck & collarbones
  px(ctx, ox - 6, oy + 12, 12, 12, '#B67558')
  px(ctx, ox - 5, oy + 13, 8, 10, '#CF8D6D')
  px(ctx, ox - 4, oy + 12, 8, 3, '#8A513B') // Under-chin shadow
  px(ctx, ox + 3, oy + 14, 3, 9, '#9A5E46') // Right neck shadow
  // Collarbone highlight
  px(ctx, ox - 9, sy + 2, 6, 1, '#DE9D7C')
  px(ctx, ox + 3, sy + 2, 6, 1, '#BD7C5E')

  // 5. Ears
  px(ctx, ox - 14, oy - 2, 2, 6, '#B67558')
  px(ctx, ox - 13, oy - 1, 1, 4, '#925841')
  px(ctx, ox + 12, oy - 2, 2, 6, '#9A5E46')
  px(ctx, ox + 13, oy - 1, 1, 4, rimColor)

  // 6. Sculpted Face (cheeks, forehead, jaw with dynamic jawDrop!)
  // Main face block
  px(ctx, ox - 12, oy - 12, 24, 21, '#D89674')
  // Lower jaw & chin (moves down 1px when speaking wide)
  px(ctx, ox - 10, oy + 8, 20, 4 + jawDrop, '#D28E6C')
  px(ctx, ox - 7, oy + 11 + jawDrop, 14, 3, '#C78260')
  px(ctx, ox - 4, oy + 13 + jawDrop, 8, 2, '#B26F52')
  // Forehead & cheek lighting (left-front key light)
  px(ctx, ox - 9, oy - 11, 16, 6, '#E4A685')
  px(ctx, ox - 7, oy - 10, 10, 3, '#F0B99A')
  // Cheekbone highlights
  px(ctx, ox - 10, oy + 1, 5, 4, '#E8AC8B')
  px(ctx, ox - 9, oy + 1, 3, 2, '#F2BE9F')
  px(ctx, ox + 5, oy + 1, 5, 4, '#DE9E7D')
  // Right cheek contour shadow
  px(ctx, ox + 8, oy - 8, 4, 16, '#B87658')
  px(ctx, ox + 9, oy + 4, 3, 5, '#9F6147')
  // Left jaw contour
  px(ctx, ox - 12, oy + 4, 2, 5, '#B87658')
  // Subtle CRT rim highlight along right edge of face
  px(ctx, ox + 11, oy - 7, 1, 13, rimColor)

  // 7. Swept bangs & loose tactical hair strands
  px(ctx, ox - 13, oy - 15, 26, 5, '#241713')
  px(ctx, ox - 12, oy - 14, 18, 3, '#38241C')
  px(ctx, ox - 6, oy - 14, 9, 2, '#4F3429')
  // Diagonal bangs swept across forehead
  px(ctx, ox - 13, oy - 11, 7, 3, '#221612')
  px(ctx, ox - 14, oy - 9, 4, 5, '#2B1C16')
  px(ctx, ox + 6, oy - 11, 7, 3, '#221612')
  px(ctx, ox + 10, oy - 9, 4, 7, '#1B120F')
  // Loose battle strand falling near right temple/cheek
  px(ctx, ox + 11, oy - 3, 2, 8, '#281A14')
  px(ctx, ox - 13, oy - 4, 2, 7, '#2F1F18')

  // 8. Eyebrows (expressive per state)
  const browY = isBlink ? oy - 6 : isThinking ? oy - 4 : oy - 5
  // Left brow
  px(ctx, ox - 10, browY, 7, 2, '#231612')
  px(ctx, ox - 4, isThinking ? browY + 1 : browY, 2, 1, '#231612')
  // Right brow
  px(ctx, ox + 3, browY, 7, 2, '#231612')
  px(ctx, ox + 2, isThinking ? browY + 1 : browY, 2, 1, '#231612')

  // 9. Eyes OR Tactical Aviator Sunglasses
  const eyeY = oy - 2
  if (shadesOn) {
    // Iconic T2 dark aviators with animated CRT visor reflection
    px(ctx, ox - 12, eyeY - 1, 24, 1, '#4C5863') // top bridge bar
    px(ctx, ox - 11, eyeY, 10, 6, '#272F36') // left frame
    px(ctx, ox + 1, eyeY, 10, 6, '#272F36') // right frame
    px(ctx, ox - 1, eyeY + 1, 2, 2, '#4C5863') // nose bridge
    px(ctx, ox - 10, eyeY + 1, 8, 4, '#080B0E') // left lens
    px(ctx, ox + 2, eyeY + 1, 8, 4, '#080B0E') // right lens
    // Animated CRT reflection sweep across lenses
    const glint = (Math.floor(tick / 5) % 14) - 2
    if (glint >= 0 && glint < 7) {
      px(ctx, ox - 10 + glint, eyeY + 1, 2, 1, accent)
      px(ctx, ox - 10 + Math.max(0, glint - 1), eyeY + 2, 2, 1, '#EBEBEB')
      px(ctx, ox + 2 + glint, eyeY + 1, 2, 1, accent)
      px(ctx, ox + 2 + Math.max(0, glint - 1), eyeY + 2, 2, 1, '#EBEBEB')
    } else {
      px(ctx, ox - 9, eyeY + 1, 2, 1, accent)
      px(ctx, ox + 3, eyeY + 1, 2, 1, accent)
    }
  } else {
    // Eye sockets subtle shadow
    px(ctx, ox - 10, eyeY - 1, 7, 4, '#B57456')
    px(ctx, ox + 3, eyeY - 1, 7, 4, '#A8694D')

    if (blinkFrame === 2) {
      // Closed blink
      px(ctx, ox - 10, eyeY + 1, 7, 1, '#1A110E')
      px(ctx, ox + 3, eyeY + 1, 7, 1, '#1A110E')
    } else if (blinkFrame === 1) {
      // Half blink
      px(ctx, ox - 10, eyeY, 7, 1, '#1A110E')
      px(ctx, ox - 9, eyeY + 1, 5, 1, '#E6E4DC')
      px(ctx, ox - 7 + gazeX, eyeY + 1, 2, 1, '#261E1A')
      px(ctx, ox + 3, eyeY, 7, 1, '#1A110E')
      px(ctx, ox + 4, eyeY + 1, 5, 1, '#E6E4DC')
      px(ctx, ox + 5 + gazeX, eyeY + 1, 2, 1, '#261E1A')
    } else {
      // Open fierce Sarah Connor eyes
      const eyeH = isBlink ? 3 : 2
      // Left eye
      px(ctx, ox - 10, eyeY - 1, 7, 1, '#1A110E') // lash
      px(ctx, ox - 9, eyeY, 6, eyeH, '#EAE8E0') // sclera
      px(ctx, ox - 7 + gazeX, eyeY, 3, eyeH, '#312620') // iris
      px(ctx, ox - 6 + gazeX, eyeY, 1, 2, '#100C0A') // pupil
      px(ctx, ox - 7 + gazeX, eyeY, 1, 1, '#FFFFFF') // catchlight
      // Right eye
      px(ctx, ox + 3, eyeY - 1, 7, 1, '#1A110E') // lash
      px(ctx, ox + 3, eyeY, 6, eyeH, '#EAE8E0') // sclera
      px(ctx, ox + 4 + gazeX, eyeY, 3, eyeH, '#312620') // iris
      px(ctx, ox + 5 + gazeX, eyeY, 1, 2, '#100C0A') // pupil
      px(ctx, ox + 4 + gazeX, eyeY, 1, 1, '#FFFFFF') // catchlight
    }
  }

  // 10. Nose bridge & tip
  px(ctx, ox - 1, oy, 2, 4, '#E8AE8D')
  px(ctx, ox + 1, oy + 1, 1, 3, '#B77658')
  px(ctx, ox - 2, oy + 4, 4, 1, '#A4644A')
  px(ctx, ox - 1, oy + 3, 2, 1, '#F1BC9D')

  // 11. 5 Hand-Plotted Lip-Sync Mouth Frames!
  const my = oy + 7
  if (mouthLevel <= 0) {
    // Closed: calm, determined mouth
    px(ctx, ox - 4, my, 8, 1, '#9E544B')
    px(ctx, ox - 3, my + 1, 6, 1, '#B86A5E')
    px(ctx, ox - 2, my + 2, 4, 1, '#995D45')
  } else if (mouthLevel === 1) {
    // Tight consonant / slight open
    px(ctx, ox - 4, my, 8, 1, '#9A4E46')
    px(ctx, ox - 3, my + 1, 6, 1, '#260E11')
    px(ctx, ox - 3, my + 2, 6, 1, '#B5665B')
  } else if (mouthLevel === 2) {
    // Mid speaking oval with subtle upper teeth
    px(ctx, ox - 4, my - 1, 8, 1, '#9A4E46')
    px(ctx, ox - 4, my, 8, 2, '#240C0F')
    px(ctx, ox - 3, my, 6, 1, '#E6DCD2')
    px(ctx, ox - 3, my + 2, 6, 1, '#B8685C')
  } else if (mouthLevel === 3) {
    // Wide open vowel + jawDrop
    px(ctx, ox - 5, my - 1, 10, 1, '#9A4E46')
    px(ctx, ox - 4, my, 8, 3, '#1E090C')
    px(ctx, ox - 3, my, 6, 1, '#ECE2D8')
    px(ctx, ox - 2, my + 2, 4, 1, '#9E3E3F')
    px(ctx, ox - 4, my + 3, 8, 1, '#B8685C')
  } else {
    // Loud emphasis peak
    px(ctx, ox - 5, my - 1, 10, 1, '#9A4E46')
    px(ctx, ox - 5, my, 10, 4, '#1B070A')
    px(ctx, ox - 4, my, 8, 1, '#EFE7DF')
    px(ctx, ox - 3, my + 2, 6, 2, '#A94243')
    px(ctx, ox - 4, my + 4, 8, 1, '#B8685C')
  }

  // 12. Thinking scan reticle across visor
  if (isThinking) {
    const scanY = 12 + (Math.floor(tick * 1.4) % 44)
    px(ctx, 18, scanY, 60, 1, 'rgba(255, 106, 56, 0.55)')
  }

  // 13. HUD Viewfinder Corner Brackets & Status Pixel Dot
  // Top-left bracket
  px(ctx, 4, 4, 6, 1, accent)
  px(ctx, 4, 4, 1, 6, accent)
  // Top-right bracket
  px(ctx, W - 10, 4, 6, 1, accent)
  px(ctx, W - 5, 4, 1, 6, accent)
  // Bottom-left bracket
  px(ctx, 4, H - 11, 1, 6, accent)
  px(ctx, 4, H - 6, 6, 1, accent)
  // Bottom-right bracket
  px(ctx, W - 5, H - 11, 1, 6, accent)
  px(ctx, W - 10, H - 6, 6, 1, accent)

  // Live REC / BLINK pixel beacon in top-left
  if (isBlink || isSpeaking || isListening) {
    const dotOn = isBlink ? blinkPhase : Math.floor(tick / 24) % 2 === 0
    if (dotOn) {
      px(ctx, 8, 8, 3, 3, isBlink ? '#FF29B8' : isSpeaking ? '#FF6A38' : '#3BFF14')
    }
  }

  // 14. Bottom 8-bit Audio Spectrum Equalizer (12 bars)
  const barCount = 12
  const barWidth = 4
  const gap = 2
  const totalW = barCount * barWidth + (barCount - 1) * gap
  const startX = Math.floor((W - totalW) / 2)
  const baseY = H - 4

  for (let i = 0; i < barCount; i += 1) {
    let v = 0
    if (isSpeaking) {
      v = bands[i] ?? rms
    } else if (isListening) {
      const wave = 0.45 + 0.55 * Math.abs(Math.sin(tick * 0.12 + i * 0.7))
      v = Math.max(0.08, micLevel * wave)
    } else if (isBlink) {
      v = blinkPhase ? 0.55 : 0.2
    } else {
      v = 0.08
    }
    const barH = Math.max(1, Math.min(8, Math.round(v * 8)))
    const color = isBlink
      ? blinkPhase
        ? '#FF29B8'
        : '#FF6A38'
      : isSpeaking
        ? barH >= 6
          ? '#FF29B8'
          : '#FF6A38'
        : isListening
          ? '#3BFF14'
          : '#3A444D'
    px(ctx, startX + i * (barWidth + gap), baseY - barH, barWidth, barH, color)
  }

  // 15. Subtle horizontal CRT scanline darkening
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)'
  for (let y = 1; y < H; y += 2) {
    ctx.fillRect(0, y, W, 1)
  }
}

export function SarahCanvas8Bit({ status, telemetry, shadesOn, compact = false, fitStage = false, reducedMotion = false, overlay }: SarahCanvas8BitProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const propsRef = useRef({ status, telemetry, shadesOn, reducedMotion })
  propsRef.current = { status, telemetry, shadesOn, reducedMotion }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = false

    let raf = 0
    let tick = 0
    let nextBlink = 140
    let blinkStep = 0
    let gazeX = 0
    let nextGaze = 180
    let glitchFrames = 0
    let glitchOffset = 0

    const render = () => {
      const { status: st, telemetry: tel, shadesOn: shades, reducedMotion: rm } = propsRef.current
      tick += 1

      let blinkFrame = 0
      if (!rm) {
        if (tick >= nextBlink) {
          blinkStep += 1
          if (blinkStep === 1 || blinkStep === 5) blinkFrame = 1
          else if (blinkStep >= 2 && blinkStep <= 4) blinkFrame = 2
          else {
            blinkStep = 0
            nextBlink = tick + 150 + Math.floor(Math.random() * 190)
          }
        }
        if (st === 'speaking' || st === 'requesting_floor') {
          gazeX = 0
        } else if (tick >= nextGaze) {
          gazeX = [-1, 0, 0, 1][Math.floor(Math.random() * 4)]
          nextGaze = tick + 120 + Math.floor(Math.random() * 160)
        }
        if (glitchFrames > 0) {
          glitchFrames -= 1
          glitchOffset = glitchFrames % 2 === 0 ? 1 : -1
        } else {
          glitchOffset = 0
          const chance = st === 'requesting_floor' ? 0.015 : st === 'speaking' ? 0.006 : 0.002
          if (Math.random() < chance) glitchFrames = 3
        }
      }

      drawSarahFrame(ctx, {
        status: st,
        mouthLevel: st === 'speaking' ? tel.mouthLevel : 0,
        rms: tel.rms,
        micLevel: tel.micLevel,
        bands: tel.bands,
        shadesOn: shades,
        tick: rm ? 0 : tick,
        blinkFrame,
        gazeX,
        glitchOffset,
      })

      raf = requestAnimationFrame(render)
    }

    raf = requestAnimationFrame(render)
    return () => cancelAnimationFrame(raf)
  }, [])

  const isBlink = status === 'requesting_floor'
  const borderClass = isBlink
    ? 'border-neon-pink blink-floor-border'
    : status === 'speaking'
      ? 'border-primary'
      : status === 'listening'
        ? 'border-neon-green/80'
        : 'border-border'

  return (
    <div className={`relative ${fitStage ? 'w-full aspect-[4/3] lg:aspect-auto stage-crt-frame' : 'w-full aspect-[4/3]'} bg-black border-2 ${borderClass} overflow-hidden select-none`}>
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        aria-label="Ritratto 8-bit animato di Sarah Connor"
        className="w-full h-full block pixelated"
      />
      <div className="pointer-events-none absolute inset-0 crt-scanlines opacity-50" />
      {!compact && (
        <div className="pointer-events-none absolute top-2 left-3 right-3 flex items-center justify-between font-mono text-[11px] sm:text-xs tracking-wider">
          <span className="bg-black/80 px-1.5 py-0.5 border border-border text-foreground">
            CH-01 // SARAH_CONNOR
          </span>
          <span
            className={`px-1.5 py-0.5 font-display ${
              isBlink
                ? 'blink-floor-banner'
                : status === 'speaking'
                  ? 'bg-primary text-black'
                  : status === 'listening'
                    ? 'bg-black/85 text-neon-green border border-neon-green/60'
                    : status === 'thinking'
                      ? 'bg-black/85 text-primary border border-primary/60'
                      : status === 'muted'
                        ? 'bg-black/90 text-primary border border-primary'
                        : 'bg-black/80 text-muted-foreground border border-border'
            }`}
          >
            {isBlink
              ? '! CHIEDE LA PAROLA !'
              : status === 'speaking'
                ? 'ON AIR'
                : status === 'listening'
                  ? 'IN ASCOLTO'
                  : status === 'thinking'
                    ? 'ANALISI...'
                    : status === 'muted'
                      ? 'SPENTA'
                      : 'STANDBY'}
          </span>
        </div>
      )}
      {overlay}
    </div>
  )
}
