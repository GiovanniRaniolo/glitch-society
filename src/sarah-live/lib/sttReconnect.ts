export type SttMicMode = 'off' | 'soniox-rt' | 'soniox-chunk'

export interface RealtimeDropPlan {
  action: 'retry-rt' | 'enter-chunk' | 'keep-chunk-probe'
  nextMode: 'soniox-rt' | 'soniox-chunk'
  nextAttempts: number
  delayMs: number
  forceFreshToken: boolean
  shouldStartChunkFallback: boolean
}

export function planRealtimeDrop(
  currentMode: SttMicMode,
  currentAttempts: number,
  invalidateToken: boolean
): RealtimeDropPlan {
  if (currentMode === 'soniox-chunk') {
    return {
      action: 'keep-chunk-probe',
      nextMode: 'soniox-chunk',
      nextAttempts: currentAttempts,
      delayMs: 25_000,
      forceFreshToken: true,
      shouldStartChunkFallback: false,
    }
  }

  const nextAttempts = currentAttempts + 1
  if (nextAttempts <= 4) {
    return {
      action: 'retry-rt',
      nextMode: 'soniox-rt',
      nextAttempts,
      delayMs: Math.min(4000, 400 * 2 ** (nextAttempts - 1)),
      forceFreshToken: invalidateToken || nextAttempts >= 2,
      shouldStartChunkFallback: false,
    }
  }

  return {
    action: 'enter-chunk',
    nextMode: 'soniox-chunk',
    nextAttempts,
    delayMs: 25_000,
    forceFreshToken: true,
    shouldStartChunkFallback: true,
  }
}
