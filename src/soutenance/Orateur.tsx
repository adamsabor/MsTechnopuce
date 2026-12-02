/**
 * Mode orateur : seconde fenêtre (écran de l'ordinateur) pendant que la soutenance est projetée.
 * Diapo courante et suivante, orateur, passage de relais, chronomètres, notes du support.
 * Synchronisé avec la présentation par BroadcastChannel (même navigateur, hors ligne).
 */
import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import { Scene } from './Scene'
import { Diapo } from './Diapos'
import { DIAPOS, DUREE_TOTALE, ORATEURS, dureeCible, relais } from './contenu'
import { canal, type Message } from './canal'
import { TexteNotes } from './TexteNotes'

const N = DIAPOS.length
const mmss = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function Chrono({ titre, ecoule, cible }: { titre: string; ecoule: number; cible: number }) {
  const depasse = ecoule > cible
  return (
    <div>
      <div className="eyebrow">{titre}</div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className={`font-display text-[34px] font-semibold leading-none tracking-[-0.02em] tnum ${depasse ? 'text-alert' : 'text-ink'}`}>{mmss(ecoule)}</span>
        <span className="text-[13px] text-muted tnum">sur {mmss(cible)}</span>
      </div>
      <div className="mt-2.5 h-[5px] rounded-full bg-track">
        <div className={`h-full rounded-full transition-[width] duration-500 ${depasse ? 'bg-alert' : 'bg-accent'}`} style={{ width: `${Math.min(100, (ecoule / cible) * 100)}%` }} />
      </div>
    </div>
  )
}

export default function Orateur() {
  const [etat, setEtat] = useState<{ i: number; debut: number | null; ouverte: boolean } | null>(null)
  const [depuis, setDepuis] = useState(Date.now())
  const [now, setNow] = useState(Date.now())
  const ch = useRef<{ envoyer: (m: Message) => void; fermer: () => void } | null>(null)

  useEffect(() => {
    document.title = 'Mode orateur · Technopuce'
    const c = canal((m) => {
      if (m.type === 'etat') setEtat({ i: m.i, debut: m.debut, ouverte: m.ouverte })
    })
    ch.current = c
    c.envoyer({ type: 'bonjour' })
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => (c.fermer(), clearInterval(t))
  }, [])

  const i = etat?.i ?? 0
  useEffect(() => setDepuis(Date.now()), [i])

  const aller = (k: number) => ch.current?.envoyer({ type: 'aller', i: Math.max(0, Math.min(N - 1, k)) })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) (e.preventDefault(), aller(i + 1))
      else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) (e.preventDefault(), aller(i - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const d = DIAPOS[i]
  const o = ORATEURS[d.orateur]
  const r = relais(i)
  const relaisImminent = r && r.a === i + 1
  const relie = etat?.ouverte

  return (
    <div className="flex h-screen flex-col bg-bg text-ink">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-line bg-card px-6">
        <div className="flex items-baseline gap-3">
          <span className="font-display text-[15px] font-semibold">Mode orateur</span>
          <span className="text-[12.5px] text-muted">Soutenance · Équipe 3</span>
        </div>
        <div className="flex items-center gap-2 text-[12.5px] text-muted">
          <span className={`h-2 w-2 rounded-full ${relie ? 'bg-accent' : 'bg-faint'}`} />
          {relie ? 'Relié à la présentation' : 'En attente : ouvrez « Présenter » dans l’autre fenêtre'}
        </div>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-[1.35fr_1fr] gap-5 p-5">
        <section className="flex min-h-0 flex-col gap-4">
          <div className="card overflow-hidden p-0">
            <Scene className="pointer-events-none relative aspect-video w-full">
              <Diapo i={i} apercu />
            </Scene>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button onClick={() => aller(i - 1)} aria-label="Diapo précédente" className="grid h-10 w-10 place-items-center rounded-[10px] border border-line bg-card text-ink-2 hover:text-ink">
                <ChevronLeft size={18} />
              </button>
              <span className="w-[72px] text-center font-display text-[18px] font-semibold tnum">
                {i + 1} / {N}
              </span>
              <button onClick={() => aller(i + 1)} aria-label="Diapo suivante" className="grid h-10 w-10 place-items-center rounded-[10px] bg-accent text-white hover:bg-accent-ink">
                <ChevronRight size={18} />
              </button>
            </div>
            <div className="text-right">
              <div className="text-[12px] text-muted">Présente</div>
              <div className="text-[16px] font-semibold">
                {o.prenom} {o.nom} <span className="font-normal text-muted">· {o.role}</span>
              </div>
            </div>
          </div>
          {i + 1 < N && (
            <div className="flex min-h-0 items-center gap-4">
              <div className="card w-[260px] shrink-0 overflow-hidden p-0">
                <Scene className="pointer-events-none relative aspect-video w-full">
                  <Diapo i={i + 1} apercu />
                </Scene>
              </div>
              <div className="min-w-0">
                <div className="eyebrow">Ensuite · diapo {i + 2}</div>
                <div className="mt-1 text-[15px] font-semibold leading-snug">{DIAPOS[i + 1].titre}</div>
                {relaisImminent && <div className="mt-2 text-[13.5px] font-medium text-accent">Relais : {ORATEURS[r.orateur].prenom} prend la parole.</div>}
              </div>
            </div>
          )}
        </section>

        <section className="flex min-h-0 flex-col gap-4">
          <div className="card grid grid-cols-2 gap-6 px-5 py-4">
            <Chrono titre="Cette diapo" ecoule={now - depuis} cible={dureeCible(i) * 1000} />
            <div className="relative">
              <Chrono titre="Soutenance" ecoule={etat?.debut ? now - etat.debut : 0} cible={DUREE_TOTALE * 1000} />
              <button
                onClick={() => ch.current?.envoyer({ type: 'chrono' })}
                title="Remettre le chronomètre à zéro"
                aria-label="Remettre le chronomètre à zéro"
                className="absolute right-0 top-0 grid h-7 w-7 place-items-center rounded-[7px] text-muted hover:bg-line-soft hover:text-ink"
              >
                <RotateCcw size={14} />
              </button>
            </div>
          </div>
          <div className="card flex min-h-0 flex-1 flex-col">
            <div className="border-b border-line px-5 py-3">
              <div className="eyebrow">Notes de l’orateur</div>
              <div className="mt-0.5 text-[14px] font-semibold">{d.titre}</div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              <TexteNotes notes={d.notes} className="text-[18px]" />
            </div>
          </div>
          <p className="text-[12px] text-faint">← → ou télécommande pour avancer · la présentation suit dans l’autre fenêtre.</p>
        </section>
      </main>
    </div>
  )
}
