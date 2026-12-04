import { useState, type FormEvent } from 'react'
import { Lock, Terminal } from 'lucide-react'
import { api } from '../lib/api'

interface PasswordGateProps {
  configured?: boolean
  onUnlocked: () => void
}

export function PasswordGate({ configured = true, onUnlocked }: PasswordGateProps) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!configured || !password.trim() || submitting) return
    setSubmitting(true)
    setError('')
    try {
      await api.login(password)
      onUnlocked()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Accesso negato.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-background bg-grid flex items-center justify-center p-4">
      <div className="w-full max-w-md border border-primary bg-card">
        <div className="flex items-center justify-between px-4 py-2.5 bg-secondary border-b border-border font-mono text-xs">
          <span className="inline-flex items-center gap-2 text-primary">
            <Terminal className="w-3.5 h-3.5" />
            sarah-live@gl!tch: ~/auth
          </span>
          <span className="text-muted-foreground">{configured ? 'LOCKED' : 'SEALED'}</span>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 font-mono text-xs text-primary">
              <Lock className="w-3.5 h-3.5" />
              ACCESSO REGIA E PROIEZIONE
            </div>
            <h1 className="font-display text-2xl text-foreground">SARAH_LIVE</h1>
            <p className="text-sm text-muted-foreground">
              Inserisci la password della serata per aprire la console di proiezione 8-bit e il microfono live.
            </p>
          </div>

          {!configured && (
            <p role="alert" className="font-mono text-xs text-primary border border-primary/70 bg-black px-3 py-2.5">
              Accesso bloccato in sicurezza: collega il segreto SARAH_LIVE_PASSWORD alla Funzione nella Cassaforte Cora.
            </p>
          )}

          <div className="space-y-2">
            <label htmlFor="sarah-live-password" className="block font-mono text-xs text-muted-foreground">
              PASSWORD
            </label>
            <input
              id="sarah-live-password"
              type="password"
              autoFocus={configured}
              disabled={!configured}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full bg-black border border-border px-3 py-2.5 font-mono text-sm text-foreground focus:outline-none focus:border-primary disabled:opacity-50"
            />
          </div>

          {error && (
            <p role="alert" className="font-mono text-xs text-neon-pink border border-neon-pink/60 bg-black px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={!configured || submitting || !password.trim()}
            className="w-full bg-primary text-black font-mono text-sm font-semibold py-2.5 px-4 btn-hard disabled:opacity-50"
          >
            {submitting ? 'VERIFICA...' : 'ENTRA IN SARAH_LIVE'}
          </button>
        </form>
      </div>
    </div>
  )
}
