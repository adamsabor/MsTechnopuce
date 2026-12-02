/**
 * Présenter : la soutenance de l'équipe 3 (20 diapositives du support, mot pour mot) dans le simulateur.
 * - Scène 16:9 à l'échelle de l'écran, commandes qui s'effacent pendant l'oral.
 * - Plan « fil des titres » par orateur, avec recherche pour les questions du jury.
 * - Notes de l'orateur (N) et mode orateur sur un second écran (O), synchronisé.
 * - Démonstrations : certaines diapos ouvrent l'écran du simulateur, puis « Retour à la soutenance ».
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, LayoutGrid, MonitorUp, Search, StickyNote, X } from 'lucide-react'
import { useSim } from '../store'
import { Scene } from '../soutenance/Scene'
import { Diapo, FOND_COULEUR } from '../soutenance/Diapos'
import { DIAPOS, ORATEURS, ORDRE_ORATEURS, chercher, dureeCible, relais } from '../soutenance/contenu'
import { canal, ouvrirOrateur, type Message } from '../soutenance/canal'
import { TexteNotes } from '../soutenance/TexteNotes'

const N = DIAPOS.length
const clamp = (k: number) => Math.max(0, Math.min(N - 1, k))
const mmss = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Suite de diapos par orateur, dans l'ordre de passage. */
const RELAIS = DIAPOS.reduce<{ orateur: (typeof DIAPOS)[number]['orateur']; diapos: number[] }[]>((acc, d, k) => {
  const last = acc[acc.length - 1]
  if (last && last.orateur === d.orateur) last.diapos.push(k)
  else acc.push({ orateur: d.orateur, diapos: [k] })
  return acc
}, [])

function Bouton({ onClick, label, touche, children, on }: { onClick: () => void; label: string; touche?: string; children: React.ReactNode; on?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={touche ? `${label} (${touche})` : label}
      aria-label={label}
      className={`grid h-9 w-9 place-items-center rounded-[9px] transition-colors duration-150 ${on ? 'bg-accent-soft text-accent' : 'text-ink-2 hover:bg-line-soft hover:text-ink'}`}
    >
      {children}
    </button>
  )
}

/** Rail de progression : une graduation par diapo, regroupées par orateur. */
function Rail({ i, aller }: { i: number; aller: (k: number) => void }) {
  return (
    <div className="flex items-center gap-2.5">
      {RELAIS.map((r) => (
        <div key={r.diapos[0]} className="flex items-center gap-[3px]">
          {r.diapos.map((k) => (
            <button key={k} type="button" onClick={() => aller(k)} title={`${k + 1}. ${DIAPOS[k].titre}`} aria-label={`Diapo ${k + 1} : ${DIAPOS[k].titre}`} className="py-2">
              <span className={`block h-[4px] rounded-full transition-all duration-200 ${k === i ? 'w-6 bg-accent' : k < i ? 'w-3 bg-ink/35' : 'w-3 bg-track'}`} />
            </button>
          ))}
        </div>
      ))}
    </div>
  )
}

/** Plan : les 20 titres d'action, par orateur ; la recherche retrouve une diapo pendant les questions. */
function Plan({ i, aller, fermer, questions }: { i: number; aller: (k: number) => void; fermer: () => void; questions: boolean }) {
  const [q, setQ] = useState('')
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (questions) ref.current?.focus()
  }, [questions])
  const trouves = useMemo(() => chercher(q), [q])
  const actif = q.trim().length > 1
  const choisir = (k: number) => (aller(k), fermer())
  return (
    <motion.div
      className="absolute inset-0 z-20 flex flex-col bg-bg"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      role="dialog"
      aria-label="Plan de la soutenance"
    >
      <div className="mx-auto flex w-full max-w-[1360px] items-end justify-between gap-8 px-10 pb-6 pt-9">
        <div>
          <div className="eyebrow">{questions ? 'Place aux questions' : 'Plan de la soutenance'}</div>
          <h2 className="mt-1.5 font-display text-[30px] font-semibold tracking-[-0.025em] text-ink">Le fil des titres</h2>
          <p className="mt-1 text-[14px] text-muted">Lus à la suite, les titres racontent tout le raisonnement. Cliquez pour y aller.</p>
          <p className="mt-1 text-[12px] text-faint">← → naviguer · numéro puis Entrée pour sauter · G plan · N notes · O mode orateur · B écran noir · Échap quitter</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex h-11 w-[440px] items-center gap-2.5 rounded-[10px] border border-line bg-card px-3.5 focus-within:border-accent">
            <Search size={16} className="text-faint" />
            <input
              ref={ref}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && trouves.length) (e.preventDefault(), choisir(trouves[0]))
              }}
              placeholder="Une question du jury ? Durban, 3PL, carbone…"
              aria-label="Chercher une diapo"
              className="h-full flex-1 bg-transparent text-[14.5px] text-ink outline-none placeholder:text-faint"
            />
            {actif && <span className="text-[12px] text-muted tnum">{trouves.length ? `${trouves.length} diapo${trouves.length > 1 ? 's' : ''}` : 'aucune'}</span>}
          </label>
          <Bouton onClick={fermer} label="Fermer le plan" touche="G">
            <X size={18} />
          </Bouton>
        </div>
      </div>
      <div className="mx-auto grid w-full max-w-[1360px] flex-1 grid-cols-4 gap-5 overflow-y-auto px-10 pb-24">
        {ORDRE_ORATEURS.map((id) => {
          const o = ORATEURS[id]
          const ks = DIAPOS.flatMap((d, k) => (d.orateur === id ? [k] : []))
          return (
            <div key={id}>
              <div className="flex items-baseline justify-between border-b border-line pb-2.5">
                <span className="text-[14px] font-semibold text-ink">
                  {o.prenom} {o.nom}
                </span>
                <span className="text-[12px] text-muted">{o.role}</span>
              </div>
              <div className="mt-3 space-y-2.5">
                {ks.map((k) => {
                  const d = DIAPOS[k]
                  const hors = actif && !trouves.includes(k)
                  const premier = actif && trouves[0] === k
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => choisir(k)}
                      className={`card block w-full px-4 py-3 text-left transition-[opacity,border-color,box-shadow] duration-150 hover:border-accent ${hors ? 'opacity-30' : ''} ${
                        k === i ? 'border-accent shadow-[0_0_0_1px_var(--color-accent)]' : premier ? 'border-accent' : ''
                      }`}
                    >
                      <div className="flex items-baseline gap-2.5">
                        <span className="font-display text-[13px] font-semibold text-accent tnum">{k + 1}</span>
                        <span className="truncate text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">{d.rubrique}</span>
                      </div>
                      <div className="mt-1 text-[14.5px] font-semibold leading-snug text-ink">{d.titre}</div>
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </motion.div>
  )
}

/** Notes de l'orateur dans la même fenêtre (répétition). */
function Notes({ i, depuis }: { i: number; depuis: number }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [])
  const d = DIAPOS[i]
  const o = ORATEURS[d.orateur]
  const ecoule = now - depuis
  const cible = dureeCible(i) * 1000
  const r = relais(i)
  return (
    <motion.aside
      className="absolute bottom-[76px] right-4 top-4 z-10 flex w-[420px] flex-col rounded-[14px] border border-line bg-card shadow-lift"
      initial={{ opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 16 }}
      transition={{ duration: 0.2 }}
      aria-label="Notes de l'orateur"
    >
      <div className="flex items-start justify-between border-b border-line px-5 py-4">
        <div>
          <div className="eyebrow">Notes · diapo {i + 1}</div>
          <div className="mt-1 text-[15px] font-semibold text-ink">
            {o.prenom} {o.nom}
          </div>
        </div>
        <div className="text-right">
          <div className={`font-display text-[22px] font-semibold tnum ${ecoule > cible ? 'text-alert' : 'text-ink'}`}>{mmss(ecoule)}</div>
          <div className="text-[11.5px] text-muted tnum">sur {mmss(cible)}</div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-5 py-4">
        <TexteNotes notes={d.notes} className="text-[15.5px]" />
      </div>
      <div className="border-t border-line px-5 py-3 text-[12.5px] text-muted">
        {i + 1 < N ? (
          <>
            Ensuite : <span className="font-medium text-ink">{DIAPOS[i + 1].titre}</span>
            {r && r.a === i + 1 && <span className="mt-1 block font-medium text-accent">Relais : {ORATEURS[r.orateur].prenom} prend la parole.</span>}
          </>
        ) : (
          'Dernière diapo : la suivante ouvre le plan pour les questions.'
        )}
        <span className="mt-1.5 block text-faint">Second écran : O ouvre le mode orateur.</span>
      </div>
    </motion.aside>
  )
}

export function Presentation() {
  const open = useSim((s) => s.presentation)
  const setOpen = useSim((s) => s.setPresentation)
  const i = useSim((s) => s.diapo)
  const setDiapo = useSim((s) => s.setDiapo)

  const [plan, setPlan] = useState(false)
  const [questions, setQuestions] = useState(false)
  const [notes, setNotes] = useState(false)
  const [noir, setNoir] = useState(false)
  const [chrome, setChrome] = useState(true)
  const [saisie, setSaisie] = useState('')
  const [depuis, setDepuis] = useState(Date.now())
  const sens = useRef(1)
  const debut = useRef<number | null>(null)
  const ch = useRef<{ envoyer: (m: Message) => void; fermer: () => void } | null>(null)
  const survol = useRef(false)
  const minuteur = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const diffuser = useCallback(() => {
    const st = useSim.getState()
    ch.current?.envoyer({ type: 'etat', i: st.diapo, debut: debut.current, ouverte: st.presentation })
  }, [])

  const aller = useCallback(
    (k: number) => {
      const n = clamp(k)
      sens.current = n >= useSim.getState().diapo ? 1 : -1
      setDiapo(n)
      setNoir(false)
    },
    [setDiapo],
  )

  // Liaison avec le mode orateur (seconde fenêtre).
  useEffect(() => {
    const c = canal((m) => {
      const st = useSim.getState()
      if (m.type === 'aller') {
        if (!st.presentation) st.setPresentation(true)
        aller(m.i)
      } else if (m.type === 'chrono') {
        debut.current = Date.now()
        diffuser()
      } else if (m.type === 'bonjour') diffuser()
    })
    ch.current = c
    return () => c.fermer()
  }, [aller, diffuser])

  useEffect(() => {
    if (open && debut.current == null) debut.current = Date.now()
    setDepuis(Date.now())
    diffuser()
  }, [open, i, diffuser])

  // Les commandes s'effacent pendant l'oral et reviennent au mouvement de la souris.
  const reveiller = useCallback(() => {
    setChrome(true)
    clearTimeout(minuteur.current)
    minuteur.current = setTimeout(() => !survol.current && setChrome(false), 2600)
  }, [])
  useEffect(() => {
    if (!open) return
    reveiller()
    return () => clearTimeout(minuteur.current)
  }, [open, reveiller])

  const suivante = useCallback(() => {
    const st = useSim.getState()
    if (st.diapo >= N - 1) (setQuestions(true), setPlan(true))
    else aller(st.diapo + 1)
  }, [aller])

  // Valeurs lues par le gestionnaire de touches sans le réabonner.
  const saisieRef = useRef('')
  saisieRef.current = saisie
  const planRef = useRef(false)
  planRef.current = plan
  const notesRef = useRef(false)
  notesRef.current = notes

  useEffect(() => {
    if (!open) return
    let effacer: ReturnType<typeof setTimeout> | undefined
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (useSim.getState().pourquoi) return // le panneau « D'où vient ce chiffre ? » gère Échap
      const t = e.target as HTMLElement
      const champ = t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'range')
      if (champ) {
        if (e.key === 'Escape') (e.preventDefault(), e.stopPropagation(), setPlan(false), setQuestions(false))
        return
      }
      const curseur = t.tagName === 'INPUT' && (t as HTMLInputElement).type === 'range'
      const k = e.key
      let pris = true
      if (/^[0-9]$/.test(k)) {
        setSaisie((s) => (s + k).slice(-2))
        clearTimeout(effacer)
        effacer = setTimeout(() => setSaisie(''), 1800)
      } else if (k === 'Enter' && saisieRef.current) {
        aller(Number(saisieRef.current) - 1)
        setSaisie('')
      } else if (['PageDown', ' ', 'Enter'].includes(k) || (!curseur && ['ArrowRight', 'ArrowDown'].includes(k))) suivante()
      else if (['PageUp', 'Backspace'].includes(k) || (!curseur && ['ArrowLeft', 'ArrowUp'].includes(k))) aller(useSim.getState().diapo - 1)
      else if (k === 'Home') aller(0)
      else if (k === 'End') aller(N - 1)
      else if (k === 'g' || k === 'G') (setPlan((v) => !v), setQuestions(false))
      else if (k === 'n' || k === 'N') setNotes((v) => !v)
      else if (k === 'o' || k === 'O') ouvrirOrateur()
      else if (k === 'b' || k === 'B' || k === '.') setNoir((v) => !v)
      else if (k === 'Escape') {
        if (noir) setNoir(false)
        else if (planRef.current) (setPlan(false), setQuestions(false))
        else if (notesRef.current) setNotes(false)
        else setOpen(false)
      } else pris = false
      if (pris) (e.preventDefault(), e.stopPropagation())
    }
    window.addEventListener('keydown', onKey, true)
    return () => (window.removeEventListener('keydown', onKey, true), clearTimeout(effacer))
  }, [open, aller, suivante, setOpen, noir])

  const d = DIAPOS[i]
  const o = ORATEURS[d.orateur]

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={`fixed inset-0 z-[60] overflow-hidden ${chrome || plan ? '' : 'cursor-none'}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, backgroundColor: FOND_COULEUR[d.fond] }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onMouseMove={reveiller}
          role="dialog"
          aria-label="Soutenance"
        >
          <Scene className="absolute inset-0">
            <AnimatePresence initial={false} custom={sens.current}>
              <motion.div
                key={i}
                custom={sens.current}
                className="absolute inset-0"
                variants={{
                  entre: (s: number) => ({ opacity: 0, x: 28 * s }),
                  la: { opacity: 1, x: 0 },
                  sort: (s: number) => ({ opacity: 0, x: -28 * s }),
                }}
                initial="entre"
                animate="la"
                exit="sort"
                transition={{ duration: 0.25, ease: [0.2, 0.7, 0.2, 1] }}
              >
                <Diapo i={i} />
              </motion.div>
            </AnimatePresence>
          </Scene>

          <AnimatePresence>{notes && !plan && <Notes i={i} depuis={depuis} />}</AnimatePresence>
          <AnimatePresence>
            {plan && (
              <Plan
                i={i}
                aller={aller}
                questions={questions}
                fermer={() => {
                  setPlan(false)
                  setQuestions(false)
                }}
              />
            )}
          </AnimatePresence>

          <AnimatePresence>
            {noir && <motion.div className="absolute inset-0 z-30 bg-black" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={() => setNoir(false)} />}
          </AnimatePresence>

          <AnimatePresence>
            {saisie && (
              <motion.div
                className="absolute left-1/2 top-5 z-40 -translate-x-1/2 rounded-[10px] bg-ink px-4 py-2 text-[14px] font-medium text-white tnum"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
              >
                Aller à la diapo {saisie} · Entrée
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {(chrome || plan) && !noir && (
              <motion.div
                className="absolute bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-[14px] bg-white p-1.5 shadow-[0_0_0_1px_rgba(15,27,45,.08),0_12px_32px_-14px_rgba(15,27,45,.35)]"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.18 }}
                onMouseEnter={() => (survol.current = true)}
                onMouseLeave={() => (survol.current = false)}
              >
                <Bouton onClick={() => aller(i - 1)} label="Diapo précédente" touche="←">
                  <ChevronLeft size={18} />
                </Bouton>
                <span className="w-[54px] text-center text-[13px] font-semibold text-ink tnum">
                  {i + 1} / {N}
                </span>
                <Bouton onClick={suivante} label="Diapo suivante" touche="→">
                  <ChevronRight size={18} />
                </Bouton>
                <span className="mx-1 h-6 w-px bg-line" />
                <Rail i={i} aller={aller} />
                <span className="ml-1 w-[150px] truncate text-[12.5px] text-muted">
                  Présente : <span className="font-medium text-ink">{o.prenom}</span>
                </span>
                <span className="mx-1 h-6 w-px bg-line" />
                <Bouton onClick={() => (setPlan((v) => !v), setQuestions(false))} label="Plan et recherche" touche="G" on={plan}>
                  <LayoutGrid size={17} />
                </Bouton>
                <Bouton onClick={() => setNotes((v) => !v)} label="Notes de l'orateur" touche="N" on={notes}>
                  <StickyNote size={17} />
                </Bouton>
                <Bouton onClick={ouvrirOrateur} label="Mode orateur sur un second écran" touche="O">
                  <MonitorUp size={17} />
                </Bouton>
                <Bouton onClick={() => setOpen(false)} label="Quitter la soutenance" touche="Échap">
                  <X size={18} />
                </Bouton>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Après une démonstration : revenir à la diapo quittée. */
export function RetourSoutenance() {
  const retour = useSim((s) => s.retour)
  const open = useSim((s) => s.presentation)
  const i = useSim((s) => s.diapo)
  const setOpen = useSim((s) => s.setPresentation)
  return (
    <AnimatePresence>
      {retour && !open && (
        <motion.div
          className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-[12px] bg-ink py-1.5 pl-4 pr-1.5 text-white shadow-[0_12px_32px_-12px_rgba(15,27,45,.5)]"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ duration: 0.2 }}
        >
          <span className="mr-2 text-[12.5px] text-white/70">Démonstration en cours</span>
          <button type="button" onClick={() => setOpen(true)} className="inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-white px-3 text-[13px] font-semibold text-ink hover:bg-white/90">
            Retour à la soutenance · diapo {i + 1} <ChevronRight size={15} />
          </button>
          <button type="button" onClick={() => useSim.setState({ retour: false })} aria-label="Masquer" className="grid h-8 w-8 place-items-center rounded-[8px] text-white/60 hover:text-white">
            <X size={15} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
