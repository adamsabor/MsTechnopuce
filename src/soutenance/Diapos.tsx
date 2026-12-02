/**
 * Les 20 diapositives de la soutenance, reconstruites dans le design du simulateur.
 * Règle : chaque texte est celui du support (docs/MS TECHNOPUCE · Soutenance Équipe 3.pptx), mot pour mot.
 * Les graphiques lisent reference/baseline.json ; les compléments (preuves, démonstrations) s'ouvrent au clic.
 */
import { Suspense, createContext, lazy, useContext, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, ArrowUpRight, Calculator, Check, ChevronDown, FileSignature, Lock, Plane, Radio, Users, X as Croix } from 'lucide-react'
import { B, LEVIERS_V9, PRESETS, afriqueApres, afriqueAvant, budget } from '../engine'
import { int, num, pctSigned } from '../format'
import { useSim, type Tab } from '../store'
import { useCrise } from '../ia/store'
import { AnimatedNumber } from '../components/AnimatedNumber'
import { Explicable } from '../components/Pourquoi'
import { OriginBadge } from '../components/OriginBadge'
import { EVENEMENTS_SOURCES } from '../historique/donnees'
import { DIAPOS, ORATEURS, ORDRE_ORATEURS, type Fond } from './contenu'
import { H, W } from './Scene'

const Transformation = lazy(() => import('../components/Transformation'))

// ---------------------------------------------------------------------------
// Thèmes : clair (contenu), sombre (ouverture, diagnostic, budget, conclusion), accent (moment fort Inde).
// ---------------------------------------------------------------------------

export const FOND_COULEUR: Record<Fond, string> = { clair: '#F6F7F9', sombre: '#0F1B2D', accent: '#1B5FC1' }

const THEMES: Record<Fond, Record<string, string>> = {
  clair: {
    '--fond': '#F6F7F9',
    '--t': '#0F1B2D',
    '--t2': '#3A4759',
    '--m': '#6B7685',
    '--carte': '#FFFFFF',
    '--bande': '#FFFFFF',
    '--ligne': '#E3E6EB',
    '--acc': '#1B5FC1',
    '--rubrique': '#1B5FC1',
    '--acc-doux': '#EAF1FB',
    '--neutre': '#0F1B2D',
    '--gris': '#C3CAD4',
    '--piste': '#EEF0F3',
    '--note': '#0F1B2D',
    '--entete': '#0F1B2D',
    '--ombre': '0 1px 2px rgba(15,27,45,.04), 0 1px 1px rgba(15,27,45,.02)',
  },
  sombre: {
    '--fond': '#0F1B2D',
    '--t': '#FFFFFF',
    '--t2': '#D5DCE6',
    '--m': '#93A3B8',
    '--carte': '#16253B',
    '--bande': '#16253B',
    '--ligne': 'rgba(255,255,255,.09)',
    '--acc': '#8DB4EE',
    '--rubrique': '#8DB4EE',
    '--acc-doux': 'rgba(141,180,238,.12)',
    '--neutre': '#56677F',
    '--gris': '#3A4A61',
    '--piste': 'rgba(255,255,255,.07)',
    '--note': '#16253B',
    '--entete': '#22344F',
    '--ombre': 'none',
  },
  accent: {
    '--fond': '#1B5FC1',
    '--t': '#FFFFFF',
    '--t2': '#E6EEFA',
    '--m': '#C9DBF4',
    '--carte': '#0F1B2D',
    '--bande': '#0F1B2D',
    '--ligne': 'rgba(255,255,255,.14)',
    '--acc': '#8DB4EE',
    '--rubrique': '#FFFFFF',
    '--acc-doux': 'rgba(141,180,238,.14)',
    '--neutre': '#56677F',
    '--gris': '#3A4A61',
    '--piste': 'rgba(255,255,255,.08)',
    '--note': '#0F1B2D',
    '--entete': '#22344F',
    '--ombre': 'none',
  },
}

/** Aperçu (mode orateur, plan) : pas d'animation d'entrée, pas de carte, pas de démonstration. */
const Apercu = createContext(false)
const useApercu = () => useContext(Apercu)

const EASE = [0.2, 0.7, 0.2, 1] as const

// ---------------------------------------------------------------------------
// Briques
// ---------------------------------------------------------------------------

function Ap({ k = 0, children, className = '' }: { k?: number; children: React.ReactNode; className?: string }) {
  const ap = useApercu()
  return (
    <motion.div className={className} initial={ap ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: 0.12 + k * 0.07, ease: EASE }}>
      {children}
    </motion.div>
  )
}

function Carte({ children, className = '', fort = false }: { children: React.ReactNode; className?: string; fort?: boolean }) {
  return <div className={`rounded-[14px] bg-(--carte) shadow-(--ombre) ${fort ? 'border-2 border-(--acc)' : 'border border-(--ligne)'} ${className}`}>{children}</div>
}

function Etiquette({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`text-[13px] font-semibold uppercase tracking-[0.1em] text-(--acc) ${className}`}>{children}</div>
}

/** Encadré sombre du support (mise en garde, lecture critique) : le passage en gras ressort en bleu clair. */
function Note({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-[14px] bg-(--note) px-6 py-4 text-[15.5px] leading-relaxed text-white [&_b]:font-semibold [&_b]:text-[#8DB4EE] ${className}`}>{children}</div>
}

function Puces({ items, className = '', grand = false }: { items: React.ReactNode[]; className?: string; grand?: boolean }) {
  return (
    <ul className={`leading-snug text-(--t2) ${grand ? 'space-y-4 text-[18px]' : 'space-y-2 text-[15.5px]'} ${className}`}>
      {items.map((x, k) => (
        <li key={k} className="flex gap-2.5">
          <span className={`h-[5px] w-[5px] shrink-0 rounded-full bg-(--acc) ${grand ? 'mt-[10px]' : 'mt-[9px]'}`} />
          <span>{x}</span>
        </li>
      ))}
    </ul>
  )
}

/** Chiffre qui se compte à l'ouverture de la diapo (formaté pour donner exactement le texte du support). */
function Compte({ v, f, from = 0, className = '' }: { v: number; f: (x: number) => string; from?: number; className?: string }) {
  const ap = useApercu()
  return <AnimatedNumber value={v} from={ap ? v : from} format={f} className={className} />
}

type Ton = 'fort' | 'neutre' | 'gris'
const COULEUR: Record<Ton, string> = { fort: 'var(--acc)', neutre: 'var(--neutre)', gris: 'var(--gris)' }

/** Barre horizontale animée ; `depuis` : largeur de départ (ex. l'avant qui se réduit à l'après). */
function Barre({
  v,
  max,
  ton = 'neutre',
  h = 20,
  depuis = 0,
  delai = 0,
  echelle = 100,
}: {
  v: number
  max: number
  ton?: Ton
  h?: number
  depuis?: number
  delai?: number
  /** Largeur de la plus grande barre, en % de la ligne (le reste accueille la valeur). */
  echelle?: number
}) {
  const ap = useApercu()
  const w = (x: number) => `${Math.max(0.6, (x / max) * echelle)}%`
  return (
    <motion.div
      className="shrink-0 rounded-[4px]"
      style={{ height: h, background: COULEUR[ton] }}
      initial={ap ? false : { width: depuis ? w(depuis) : 0 }}
      animate={{ width: w(v) }}
      transition={{ duration: depuis ? 0.9 : 0.6, delay: 0.25 + delai, ease: EASE }}
    />
  )
}

interface LigneBarre {
  k: React.ReactNode
  v: number
  t: string
  ton?: Ton
  depuis?: number
}

function Barres({ items, max, lab = 160, h = 20, gap = 14, largeur = 78 }: { items: LigneBarre[]; max: number; lab?: number; h?: number; gap?: number; largeur?: number }) {
  return (
    <div className="grid" style={{ rowGap: gap }}>
      {items.map((x, k) => (
        <div key={k} className="grid items-center gap-4" style={{ gridTemplateColumns: `${lab}px 1fr` }}>
          <span className="text-[14.5px] font-medium leading-tight">{x.k}</span>
          <div className="flex items-center gap-3">
            <Barre v={x.v} max={max} ton={x.ton} h={h} depuis={x.depuis} delai={k * 0.06} echelle={largeur} />
            <span className="whitespace-nowrap text-[14.5px] font-semibold tnum">{x.t}</span>
          </div>
        </div>
      ))}
    </div>
  )
}

/** Tableau du support : en-tête sombre, lignes séparées ; une ligne peut ouvrir une démonstration. */
function Tableau({
  entetes,
  lignes,
  colonnes,
  taille = 15,
  surLigne,
  forte,
  pad = 'py-3',
}: {
  /** Marge verticale des cellules. */
  pad?: string
  entetes: string[]
  lignes: React.ReactNode[][]
  colonnes: string
  taille?: number
  surLigne?: (k: number) => void
  /** Ligne mise en avant (option retenue). */
  forte?: number
}) {
  const ap = useApercu()
  return (
    <div className="overflow-hidden rounded-[12px] border border-(--ligne) bg-(--carte) shadow-(--ombre)">
      <div className="grid bg-(--entete) text-[13.5px] font-semibold text-white" style={{ gridTemplateColumns: colonnes }}>
        {entetes.map((e) => (
          <div key={e} className="px-4 py-3">
            {e}
          </div>
        ))}
      </div>
      {lignes.map((l, k) => {
        const actif = surLigne && !ap
        return (
          <motion.div
            key={k}
            role={actif ? 'button' : undefined}
            tabIndex={actif ? 0 : undefined}
            onClick={actif ? () => surLigne(k) : undefined}
            initial={ap ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.25, delay: 0.2 + k * 0.07 }}
            className={`group/l relative grid border-t border-(--ligne) leading-snug ${forte === k ? 'bg-(--acc-doux) font-semibold' : ''} ${actif ? 'cursor-pointer transition-colors duration-150 hover:bg-(--acc-doux)' : ''}`}
            style={{ gridTemplateColumns: colonnes, fontSize: taille }}
          >
            {l.map((c, j) => (
              <div key={j} className={`px-4 ${pad} ${j === 0 ? 'font-medium text-(--t)' : 'text-(--t2)'}`}>
                {c}
              </div>
            ))}
            {actif && (
              <span className="pointer-events-none absolute right-3 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 rounded-full bg-(--carte) px-2.5 py-1 text-[12.5px] font-medium text-(--acc) opacity-0 shadow-[0_0_0_1px_var(--ligne)] transition-opacity duration-150 group-hover/l:opacity-100">
                Simuler <ArrowUpRight size={13} />
              </span>
            )}
          </motion.div>
        )
      })}
    </div>
  )
}

/** Pastille du support (ex. « Massifier avant de négocier »). */
function Pastille({ children, fort = false, className = '' }: { children: React.ReactNode; fort?: boolean; className?: string }) {
  return (
    <div className={`flex items-center rounded-[10px] px-4 py-3 text-[15px] font-semibold leading-snug ${fort ? 'bg-[#1B5FC1] text-white' : 'bg-(--note) text-white'} ${className}`}>
      {children}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Démonstrations : on quitte la diapo pour l'écran du simulateur, puis « Retour à la soutenance ».
// ---------------------------------------------------------------------------

function demontrer(tab: Tab, risque?: string) {
  if (risque) useCrise.getState().setChoisi(risque)
  useSim.getState().demontrer(tab)
}

interface Demo {
  label: string
  tab: Tab
  risque?: string
}

const DEMOS: Record<number, Demo> = {
  5: { label: 'Carte en direct', tab: 'carte' },
  9: { label: 'Leviers en direct', tab: 'carte' },
  13: { label: 'Salle de crise', tab: 'disruption', risque: 'R1' },
  17: { label: 'Cas Durban en direct', tab: 'disruption', risque: 'R1' },
  18: { label: 'Vue d’ensemble en direct', tab: 'ensemble' },
}

function Porte({ label, tab, risque }: Demo) {
  if (useApercu()) return null
  return (
    <button
      type="button"
      onClick={() => demontrer(tab, risque)}
      className="inline-flex items-center gap-1.5 rounded-full border border-(--ligne) bg-(--carte) px-3.5 py-1.5 text-[13px] font-medium text-(--acc) transition-colors duration-150 hover:border-(--acc)"
    >
      {label} <ArrowUpRight size={14} />
    </button>
  )
}

// ---------------------------------------------------------------------------
// Cadre commun : rubrique, titre d'action, problématique, pied de page.
// ---------------------------------------------------------------------------

function Entete({ i }: { i: number }) {
  const m = DIAPOS[i]
  const d = DEMOS[i]
  const ap = useApercu()
  return (
    <div className="absolute inset-x-20 top-14">
      <div className="flex h-8 items-center justify-between">
        <span className="text-[14px] font-semibold uppercase tracking-[0.12em] text-(--rubrique)">{m.rubrique}</span>
        {d && <Porte {...d} />}
      </div>
      <motion.h2
        initial={ap ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: EASE }}
        className="mt-2 font-display text-[46px] font-semibold leading-[1.1] tracking-[-0.025em] text-(--t)"
      >
        {m.titre}
      </motion.h2>
      <div className="mt-5 flex items-baseline gap-4 rounded-[12px] border border-(--ligne) bg-(--bande) px-5 py-3 shadow-(--ombre)">
        <span className="shrink-0 text-[12.5px] font-semibold uppercase tracking-[0.12em] text-(--acc)">Problématique</span>
        <span className="text-[17px] italic leading-snug text-(--t2)">{m.probleme}</span>
      </div>
    </div>
  )
}

function Pied({ i }: { i: number }) {
  const m = DIAPOS[i]
  return (
    <div className="absolute inset-x-20 bottom-7 grid grid-cols-3 items-center text-[13px] text-(--m)">
      <span>MS TECHNOPUCE · Équipe 3</span>
      <span className="text-center font-semibold text-(--t)">{m.presente ? `Présente : ${m.presente}` : ''}</span>
      <span className="text-right tnum">
        {i + 1} / {DIAPOS.length}
      </span>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 1 · Couverture
// ---------------------------------------------------------------------------

/** Le réseau de l'étude, en filigrane : mer en trait plein, avion en pointillé (coordonnées réelles, projection simple). */
function Reseau() {
  const ap = useApercu()
  const P = (lon: number, lat: number) => [1000 + (lon + 10) * 3.75, 100 + (60 - lat) * 3.0] as const
  const N = {
    shanghai: { at: P(121.5, 31.2), t: 'Shanghai', dx: 10, dy: -8, a: 'start' },
    singapour: { at: P(103.8, 1.35), t: 'Singapour', dx: 10, dy: 16, a: 'start' },
    heathrow: { at: P(-0.45, 51.47), t: 'Heathrow', dx: -10, dy: -8, a: 'end' },
    brazzaville: { at: P(15.3, -4.3), t: 'Brazzaville', dx: -10, dy: 4, a: 'end' },
    johannesburg: { at: P(28, -26.2), t: 'Johannesburg', dx: 10, dy: 16, a: 'start' },
    bhiwandi: { at: P(73.06, 19.3), t: 'Bhiwandi', dx: 0, dy: -12, a: 'middle' },
    caire: { at: P(31.2, 30.0), t: 'Le Caire', dx: -10, dy: -6, a: 'end' },
  } as const
  type K = keyof typeof N
  const arc = (a: K, b: K, h: number) => {
    const [x1, y1] = N[a].at
    const [x2, y2] = N[b].at
    const mx = (x1 + x2) / 2
    const my = (y1 + y2) / 2
    const dx = x2 - x1
    const dy = y2 - y1
    const l = Math.hypot(dx, dy)
    return `M${x1},${y1} Q${mx - (dy / l) * h},${my + (dx / l) * h} ${x2},${y2}`
  }
  const routes: { d: string; air: boolean }[] = [
    { d: arc('shanghai', 'bhiwandi', -30), air: false },
    { d: arc('shanghai', 'johannesburg', -70), air: false },
    { d: arc('shanghai', 'brazzaville', -90), air: false },
    { d: arc('singapour', 'heathrow', 60), air: true },
    { d: arc('johannesburg', 'caire', 26), air: true },
  ]
  return (
    <svg className="pointer-events-none absolute inset-0" width={W} height={H} aria-hidden>
      {routes.map((r, k) => (
        <g key={k}>
          {r.air ? (
            <motion.path
              d={r.d}
              fill="none"
              stroke="rgba(255,255,255,.55)"
              strokeWidth={1.5}
              strokeDasharray="4 6"
              strokeLinecap="round"
              initial={ap ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.6 + k * 0.25 }}
            />
          ) : (
            // Tracé de la route maritime : longueur normalisée à 1, révélée par le décalage du trait.
            <path
              d={r.d}
              pathLength={1}
              fill="none"
              stroke="#8DB4EE"
              strokeWidth={2}
              strokeLinecap="round"
              strokeDasharray="1 1"
              style={ap ? undefined : { strokeDashoffset: 1, animation: `tracer 1.2s cubic-bezier(.2,.7,.2,1) ${0.4 + k * 0.25}s forwards` }}
            />
          )}
          {!ap && (
            <circle r={3} fill={r.air ? '#FFFFFF' : '#8DB4EE'}>
              <animateMotion dur={r.air ? '3.2s' : '6s'} begin={`${1.6 + k * 0.4}s`} repeatCount="indefinite" path={r.d} />
            </circle>
          )}
        </g>
      ))}
      {(Object.keys(N) as K[]).map((k, j) => {
        const n = N[k]
        return (
          <motion.g key={k} initial={ap ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3, delay: 0.3 + j * 0.08 }}>
            <circle cx={n.at[0]} cy={n.at[1]} r={4.5} fill="#0F1B2D" stroke="#FFFFFF" strokeWidth={1.5} />
            <text x={n.at[0] + n.dx} y={n.at[1] + n.dy} textAnchor={n.a} fontSize={12.5} fill="#93A3B8" fontFamily="Inter, sans-serif">
              {n.t}
            </text>
          </motion.g>
        )
      })}
    </svg>
  )
}

function Couverture() {
  return (
    <>
      <Reseau />
      <div className="absolute inset-x-20 top-[112px]">
        <Ap>
          <div className="text-[14px] font-semibold uppercase tracking-[0.12em] text-(--rubrique)">{DIAPOS[0].rubrique}</div>
          <h1 className="mt-5 font-display text-[104px] font-semibold leading-[0.95] tracking-[-0.035em]">MS TECHNOPUCE</h1>
          <p className="mt-6 max-w-[860px] text-[25px] leading-snug text-(--t2)">
            Optimisation des flux de transport et de la logistique : Chine – Afrique – Moyen-Orient, Inde, Singapour – Heathrow
          </p>
        </Ap>
        <Ap k={2} className="mt-14">
          <div className="flex items-baseline gap-5 rounded-[12px] border border-(--ligne) bg-(--bande) px-6 py-4">
            <span className="shrink-0 text-[13px] font-semibold uppercase tracking-[0.12em] text-(--acc)">Problématique</span>
            <span className="text-[20px] italic leading-snug text-(--t2)">{DIAPOS[0].probleme}</span>
          </div>
        </Ap>
      </div>
      <div className="absolute inset-x-20 bottom-[96px] grid grid-cols-4 gap-5">
        {ORDRE_ORATEURS.map((id, k) => {
          const o = ORATEURS[id]
          return (
            <Ap key={id} k={4 + k}>
              <Carte className="h-[164px] px-6 py-5">
                <Etiquette>{o.role}</Etiquette>
                <div className="mt-3 text-[21px] font-semibold leading-tight">{o.nom}</div>
                <div className="text-[21px] font-semibold leading-tight">{o.prenom}</div>
                <div className="mt-3 text-[13.5px] text-(--m)">{o.diapos}</div>
              </Carte>
            </Ap>
          )
        })}
      </div>
    </>
  )
}

// ---------------------------------------------------------------------------
// 2 · Contexte
// ---------------------------------------------------------------------------

function Contexte() {
  const d = B.budget_sujet.detail
  const postes = [
    { k: 'Douane', v: B.budget_sujet.douane_frais_postaux },
    { k: 'International', v: d.transport_international, fort: true },
    { k: 'Sécurisé', v: d.transport_securise },
    { k: 'Domestique', v: d.transport_domestique },
    { k: 'Express', v: d.express },
    { k: 'Logistique', v: d.logistique },
  ]
  const kpis = [
    { g: '2,2 Md€', t: 'de chiffre d’affaires 2022, PFO de 300 M€' },
    { g: '70 M€', t: 'de transport et douane : près de 23 % du PFO' },
    { g: '190 pays', t: 'de clients ; 17 sites de production, 45 centres de personnalisation' },
    { g: 'MTO', t: 'production à la commande : le transport doit tenir le délai promis' },
  ]
  return (
    <div className="grid h-full grid-cols-[1fr_1.15fr] gap-6">
      <div className="grid grid-cols-2 grid-rows-2 gap-5">
        {kpis.map((x, k) => (
          <Ap key={x.g} k={k} className="h-full">
            <Carte className="h-full px-6 py-6">
              <div className="font-display text-[46px] font-semibold leading-none tracking-[-0.03em] text-(--acc)">{x.g}</div>
              <p className="mt-4 text-[15.5px] leading-relaxed text-(--t2)">{x.t}</p>
            </Carte>
          </Ap>
        ))}
      </div>
      <Ap k={2} className="h-full">
        <Carte className="flex h-full flex-col px-8 py-7">
          <div className="text-[21px] font-semibold">Où va le budget (M€ par an)</div>
          <div className="mt-7 flex-1">
            <Barres lab={130} h={30} gap={30} max={30} items={postes.map((p) => ({ k: p.k, v: p.v, t: int(p.v), ton: p.fort ? 'fort' : 'neutre' }))} />
          </div>
          <p className="mt-6 text-[15px] leading-relaxed text-(--t2)">Le gain calculé se loge dans le transport international (barre bleue) : 51 M€ sur 70 ne bougent pas.</p>
        </Carte>
      </Ap>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 3 · Problématique et démarche
// ---------------------------------------------------------------------------

function Demarche() {
  const ap = useApercu()
  const chantiers = [
    { e: 'Chantier 1 · Afrique et Moyen-Orient', t: 'Cartes SIM par gateways', d: 'Optimiser le flux Chine → Afrique en massifiant les envois vers des relais.' },
    { e: 'Chantier 2 · Londres', t: 'Alternatives au convoi blindé', d: 'Sécuriser les cartes bancaires Singapour → Heathrow, en 4 jours maximum.' },
    { e: 'Chantier 3 · Inde', t: 'Unité logistique', d: 'Localiser, dimensionner et outiller : construire ou louer, avec quel système ?' },
  ]
  const etapes = ['Cadrage', 'État des lieux', 'Diagnostic', 'Scénarios', 'Chiffrage', 'Spécification SI', 'Pilotage']
  return (
    <div className="flex h-full flex-col">
      <div className="grid grid-cols-3 gap-5">
        {chantiers.map((c, k) => (
          <Ap key={c.e} k={k}>
            <Carte className="h-[236px] px-7 py-7">
              <Etiquette>{c.e}</Etiquette>
              <div className="mt-3.5 text-[25px] font-semibold leading-tight">{c.t}</div>
              <p className="mt-3.5 text-[17px] leading-relaxed text-(--t2)">{c.d}</p>
            </Carte>
          </Ap>
        ))}
      </div>
      <Ap k={3} className="mt-auto">
        <p className="text-[17px] text-(--t2)">Démarche suivie, de la structuration du problème au pilotage (découpage SCOR) :</p>
      </Ap>
      <div className="relative mb-10 mt-9">
        <div className="absolute left-[calc(100%/14)] right-[calc(100%/14)] top-[29px] h-[2px] bg-(--piste)" />
        <motion.div
          className="absolute left-[calc(100%/14)] top-[29px] h-[2px] bg-(--acc)"
          initial={ap ? false : { width: 0 }}
          animate={{ width: 'calc(100% - 100% / 7)' }}
          transition={{ duration: 1.4, delay: 0.5, ease: EASE }}
        />
        <div className="relative grid grid-cols-7">
          {etapes.map((e, k) => (
            <motion.div
              key={e}
              className="flex flex-col items-center text-center"
              initial={ap ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: 0.5 + k * 0.2 }}
            >
              <span className="grid h-[60px] w-[60px] place-items-center rounded-full border-2 border-(--acc) bg-(--carte) font-display text-[23px] font-semibold text-(--acc)">{k + 1}</span>
              <span className="mt-3.5 text-[18px] font-semibold">{e}</span>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 4 · Diagnostic
// ---------------------------------------------------------------------------

function Diagnostic() {
  const flux = [
    { e: 'Flux A · SIM · Shanghai → 24 pays', v: B.afrique.totaux.tonnes, d: '900 envois par an de 761 kg ; avion direct (hyp.) ; 2 722 € par envoi' },
    { e: 'Flux B · Singapour → Heathrow', v: B.londres.tonnes, d: '104 envois de 3,5 t ; 4 jours maximum ; convoi BRINKS jugé onéreux' },
    { e: 'Flux C · Shanghai → Inde', v: B.inde.totaux.tonnes, d: '19 villes, de 4 à 51 t ; avion (hyp.) ; aucune unité logistique' },
  ]
  const frictions = ['F1 · Flux fragmentés', 'F2 · Pas de gateway', 'F3 · Avion : 55 % des coûts 2022', 'F4 · Convoi blindé onéreux', 'F5 · Inde sans relais local']
  return (
    <div className="flex h-full flex-col gap-5">
      <div className="grid grid-cols-3 gap-5">
        {flux.map((f, k) => (
          <Ap key={f.e} k={k}>
            <Carte className="h-[244px] px-7 py-7">
              <Etiquette>{f.e}</Etiquette>
              <Compte v={f.v} f={(x) => `${int(x)} t`} className="mt-4 block font-display text-[54px] font-semibold leading-none tracking-[-0.03em] text-(--acc)" />
              <p className="mt-5 text-[16px] leading-relaxed text-(--t2)">{f.d}</p>
            </Carte>
          </Ap>
        ))}
      </div>
      <div className="grid grid-cols-5 gap-4">
        {frictions.map((f, k) => (
          <Ap key={f} k={3 + k}>
            <Carte className="flex h-[76px] items-center px-5 text-[15.5px] font-semibold leading-snug">{f}</Carte>
          </Ap>
        ))}
      </div>
      <Ap k={8}>
        <Carte className="px-6 py-5 text-[16px] leading-relaxed text-(--t2)">
          Afrique et Inde ne pèsent que <b className="font-semibold text-(--acc)">3,84 M€, soit 9,6 %</b> du budget de transport et logistique (40 M€). Douane (30 M€) et transport sécurisé (9 M€)
          concentrent le potentiel mais manquent de données.
        </Carte>
      </Ap>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 5 · Stratégie
// ---------------------------------------------------------------------------

function Strategie() {
  const ok = (t: string) => (
    <span className="flex gap-2.5">
      <Check size={19} className="mt-[4px] shrink-0 text-(--acc)" />
      <span className="text-(--t)">{t}</span>
    </span>
  )
  const non = (t: string) => (
    <span className="flex gap-2.5">
      <Croix size={18} className="mt-[4px] shrink-0 text-(--m)" />
      <span>{t}</span>
    </span>
  )
  return (
    <div className="flex h-full flex-col justify-between gap-6">
      <Ap>
        <Tableau
          colonnes="180px 1.1fr 1fr"
          taille={19}
          pad="py-7"
          entetes={['Chantier', 'Option retenue', 'Options écartées']}
          lignes={[
            ['Afrique', ok('Gateways + mer ; avion Johannesburg → Le Caire pour l’Égypte (1,78 M€, −27 %)'), non('L’organisation actuelle ; gateways en avion seul (2,67 M€, plus cher qu’aujourd’hui)')],
            ['Inde', ok('Louer et confier à un 3PL (1,33 M€ sur 5 ans, ouverture en 2 à 4 mois)'), non('Construire (1,98 M€, 12 à 24 mois) ; louer et exploiter soi-même')],
            ['Londres', ok('Vol direct + emballage scellé + véhicule non blindé accompagné conforme VISA/Mastercard'), non('Mer (bien au-delà de 4 jours) ; fret consolidé et transport à la main (interdits)')],
          ]}
        />
      </Ap>
      <div className="grid grid-cols-3 gap-5">
        {['Massifier avant de négocier', 'Sécuriser l’emballage plutôt que le transport', 'Piloter par garde-fous : plafond par liaison, suivi mensuel'].map((t, k) => (
          <Ap key={t} k={4 + k}>
            <Pastille fort={k === 0} className="h-[96px] text-[19px]">
              {t}
            </Pastille>
          </Ap>
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 6 · Afrique, schéma cible
// ---------------------------------------------------------------------------

function AfriqueSchema() {
  const ap = useApercu()
  const etapes = [
    { t: 'Shanghai · 685 t par an' },
    { t: 'Mer : Durban 22 à 35 j · Pointe-Noire 30 à 45 j' },
    { t: '1 départ groupé par semaine et par gateway', fort: true },
    { t: '24 pays desservis' },
  ]
  return (
    <div className="flex h-full flex-col gap-5">
      <div className="flex items-center gap-3">
        {etapes.map((e, k) => (
          <div key={e.t} className="flex flex-1 items-center gap-3">
            <Ap k={k} className="flex-1">
              <Pastille fort={e.fort} className="h-[52px] justify-center text-center text-[14.5px]">
                {e.t}
              </Pastille>
            </Ap>
            {k < etapes.length - 1 && (
              <motion.span initial={ap ? false : { opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25, delay: 0.25 + k * 0.07 }}>
                <ArrowRight size={22} className="text-(--acc)" />
              </motion.span>
            )}
          </div>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-[1fr_560px] gap-5">
        <Ap k={2} className="min-h-0">
          {ap ? (
            <div className="grid h-full place-items-center rounded-[12px] bg-[#E4EAF2] text-[15px] text-[#6B7685]">Carte animée : envois directs → deux gateways</div>
          ) : (
            <Suspense fallback={<div className="h-full rounded-[12px] bg-[#E4EAF2]" />}>
              <Transformation vue="afrique" compteurs={false} className="h-full" />
            </Suspense>
          )}
        </Ap>
        <div className="grid min-h-0 grid-rows-[1fr_1fr_1.1fr] gap-4">
          <Ap k={3}>
            <Carte className="h-full px-6 py-4">
              <div className="text-[18px] font-semibold">Brazzaville (Congo)</div>
              <div className="mt-1 font-display text-[30px] font-semibold leading-tight tracking-[-0.02em] text-(--acc)">18 pays · 487 t</div>
              <p className="mt-1 text-[14px] leading-snug text-(--t2)">9,4 t par départ. Entrée par Pointe-Noire ; feeders vers 14 ports, routes vers Douala et Kinshasa.</p>
            </Carte>
          </Ap>
          <Ap k={4}>
            <Carte className="h-full px-6 py-4">
              <div className="text-[18px] font-semibold">Johannesburg</div>
              <div className="mt-1 font-display text-[30px] font-semibold leading-tight tracking-[-0.02em] text-(--acc)">6 pays · 198 t</div>
              <p className="mt-1 text-[14px] leading-snug text-(--t2)">3,8 t par départ. Entrée par Durban ; route, avion vers Le Caire pour l’Égypte, trajet consolidé vers Luanda.</p>
            </Carte>
          </Ap>
          <Ap k={5}>
            <Carte fort className="grid h-full grid-cols-2 gap-5 px-6 py-4">
              <div className="col-span-2 -mb-3">
                <Etiquette>Massification</Etiquette>
              </div>
              <div>
                <div className="font-display text-[34px] font-semibold leading-tight tracking-[-0.02em] text-(--acc) tnum">900 → 104</div>
                <p className="text-[13.5px] leading-snug text-(--t2)">envois par an (2 gateways × 52 semaines)</p>
              </div>
              <div>
                <div className="font-display text-[34px] font-semibold leading-tight tracking-[-0.02em] text-(--acc) tnum">761 kg → 6,6 t</div>
                <p className="text-[13.5px] leading-snug text-(--t2)">poids moyen par envoi</p>
              </div>
            </Carte>
          </Ap>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 7 · Inde, choix du site
// ---------------------------------------------------------------------------

function IndeSite() {
  const [preuve, setPreuve] = useState(false)
  const ap = useApercu()
  const s = B.inde.sites
  const nom = (x: string) => (x === s.plan_b ? `${x} · plan B` : x)
  const T = s.tests_ponderation
  const sc = (x: string) => s.scores.find((y) => y.site === x)!.score
  const tests = [
    { k: 'Pondération du dossier', b: sc('Bhiwandi'), p: sc('Pune') },
    { k: 'Poids égaux', b: T.poids_egaux.Bhiwandi, p: T.poids_egaux.Pune },
    { k: 'Coût d’abord', b: T.cout_d_abord.Bhiwandi, p: T.cout_d_abord.Pune },
    { k: 'Délai d’abord', b: T.delai_d_abord.Bhiwandi, p: T.delai_d_abord.Pune },
  ]
  return (
    <div className="grid h-full grid-cols-[1.2fr_1fr] gap-6">
      <Ap className="h-full">
        <Carte className="flex h-full flex-col px-8 py-7">
          <AnimatePresence mode="wait" initial={false}>
            {!preuve ? (
              <motion.div key="scores" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                <div className="text-[21px] font-semibold">Score sur 100 par site candidat</div>
                <div className="mt-7">
                  <Barres
                    lab={150}
                    h={32}
                    gap={28}
                    max={100}
                    largeur={86}
                    items={s.scores.map((x) => ({ k: nom(x.site), v: x.score, t: int(x.score), ton: x.site === 'Bhiwandi' ? 'fort' : 'neutre' }))}
                  />
                </div>
              </motion.div>
            ) : (
              <motion.div key="preuve" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                <div className="flex items-baseline justify-between">
                  <div className="text-[21px] font-semibold">Quatre pondérations testées</div>
                  <div className="flex items-center gap-4 text-[13px] text-(--m)">
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-[2px] bg-(--acc)" /> Bhiwandi
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-[2px] bg-(--neutre)" /> Pune · plan B
                    </span>
                  </div>
                </div>
                <div className="mt-7 space-y-5">
                  {tests.map((t, k) => (
                    <div key={t.k}>
                      <div className="text-[14.5px] font-medium">{t.k}</div>
                      <div className="mt-2 space-y-1.5">
                        {[
                          { v: t.b, ton: 'fort' as const },
                          { v: t.p, ton: 'neutre' as const },
                        ].map((r, j) => (
                          <div key={j} className="flex items-center gap-3">
                            <Barre v={r.v} max={100} ton={r.ton} h={14} delai={k * 0.08} echelle={84} />
                            <span className="text-[14px] font-semibold tnum">{r.v}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-5 flex items-center gap-2 text-[12.5px] text-(--m)">
                  <OriginBadge o="D" /> Tests de pondération du dossier.
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </Carte>
      </Ap>
      <div className="flex flex-col gap-5">
        <Ap k={2}>
          <Carte className="px-6 py-5">
            <Etiquette>Formule du score</Etiquette>
            <p className="mt-2.5 text-[16px] leading-relaxed text-(--t2)">
              <b className="font-semibold text-(--t)">35 %</b> coût · <b className="font-semibold text-(--t)">25 %</b> délai · <b className="font-semibold text-(--t)">25 %</b> marché des entrepôts ·{' '}
              <b className="font-semibold text-(--t)">15 %</b> accès à l’aérien
            </p>
          </Carte>
        </Ap>
        <Ap k={3}>
          <Carte fort className="px-6 py-6">
            <div className="text-[21px] font-semibold">Pourquoi Bhiwandi</div>
            <Puces
              className="mt-4"
              items={[
                'Port de Nhava Sheva à 60 km',
                'Marché d’entrepôts le plus fourni',
                'Aéroport de Mumbai pour les urgences',
                ap ? (
                  'Reste premier avec quatre pondérations testées'
                ) : (
                  <button
                    type="button"
                    onClick={() => setPreuve((v) => !v)}
                    aria-expanded={preuve}
                    className="inline-flex items-center gap-1.5 rounded-[6px] text-left underline decoration-(--acc)/40 decoration-dotted underline-offset-4 hover:decoration-(--acc)"
                  >
                    Reste premier avec quatre pondérations testées
                    <ChevronDown size={15} className={`text-(--acc) transition-transform duration-200 ${preuve ? 'rotate-180' : ''}`} />
                  </button>
                ),
              ]}
            />
          </Carte>
        </Ap>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 8 · Inde, dimensionnement
// ---------------------------------------------------------------------------

function IndeSurface() {
  const ap = useApercu()
  const sf = B.inde.surface
  const besoin = sf.besoin_m2_an5
  const part = besoin / sf.louee_m2
  return (
    <div className="grid h-full grid-cols-[1.08fr_1fr] gap-6">
      <div className="flex flex-col gap-5">
        <Ap>
          <Tableau
            colonnes="1fr 150px"
            taille={14.5}
            entetes={['Zone', 'Surface (m²)']}
            lignes={[
              ['Stockage (51 → 76 palettes de pointe)', '46 → 68'],
              ['Réception, préparation, regroupement', '281'],
              ['Zone sécurisée', '60'],
              ['Retours, emballages, bureaux', '120'],
              ['Circulation', '+ 25 %'],
              [<b className="font-semibold">Besoin calculé</b>, <b className="font-semibold text-(--t)">634 → 662</b>],
            ]}
          />
        </Ap>
        <Ap k={3}>
          <Note>
            <div className="mb-3 flex h-[22px] overflow-hidden rounded-[5px] bg-white/10">
              <motion.div
                className="h-full bg-[#8DB4EE]"
                initial={ap ? false : { width: 0 }}
                animate={{ width: `${part * 100}%` }}
                transition={{ duration: 0.8, delay: 0.5, ease: EASE }}
              />
              <div className="h-full flex-1 bg-[repeating-linear-gradient(135deg,rgba(255,255,255,.16)_0_6px,transparent_6px_12px)]" />
            </div>
            <div className="-mt-1 mb-3 flex justify-between text-[12.5px] text-white/70 tnum">
              <span>besoin {int(besoin)} m²</span>
              <span>réserve {int(sf.reserve_m2)} m²</span>
              <span>{int(sf.louee_m2)} m²</span>
            </div>
            <b>1 400 m² est un choix de prudence, pas un calcul.</b> La réserve de capacité de 738 m² pour absorber la croissance prévue (+10,7 %/an).
          </Note>
        </Ap>
      </div>
      <div className="flex flex-col gap-5">
        <Ap k={1}>
          <Tableau
            colonnes="1fr 130px 130px"
            taille={15}
            forte={2}
            entetes={['Option', 'Coût 5 ans', 'Ouverture']}
            lignes={[
              ['Construire', '1,98 M€', '12 à 24 mois'],
              ['Louer et exploiter', '1,37 M€', '4 à 6 mois'],
              ['Louer + 3PL', '1,33 M€', '2 à 4 mois'],
            ]}
          />
        </Ap>
        <Ap k={2}>
          <Carte fort className="px-6 py-6">
            <div className="text-[21px] font-semibold">Option retenue : louer et confier à un 3PL</div>
            <Puces className="mt-4" items={['WMS du 3PL inclus (0,04 M€ par an)', 'Pas de recrutement ni de capital', 'Contrat de 3 ans, résiliable à 12 mois']} />
          </Carte>
        </Ap>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 9 · Inde, chiffrage (diapo accent)
// ---------------------------------------------------------------------------

function IndeChiffrage() {
  const ap = useApercu()
  const c = B.inde.cout
  const d = c.decomposition
  const postes = [
    { k: 'Mer, stock inclus', v: d.mer_stock_inclus },
    { k: 'Livraison express', v: d.livraison },
    { k: 'Exploitation 3PL', v: d.exploitation_3pl },
    { k: 'Loyer 1 400 m²', v: d.loyer },
    { k: 'WMS du 3PL', v: d.wms },
  ]
  const mer = 0.51
  const entrepot = 0.03
  return (
    <div className="grid h-full grid-cols-[1fr_1.15fr] gap-6">
      <div className="flex flex-col gap-5">
        <Ap>
          <Carte className="px-7 py-6">
            <Etiquette>Coût annuel de l’Inde</Etiquette>
            <Explicable id="inde" l={LEVIERS_V9} className="mt-3">
              <span className="font-display text-[66px] font-semibold leading-none tracking-[-0.035em] text-(--acc) tnum">
                <Compte v={c.avant} f={(x) => num(x, 3)} from={c.avant} /> → <Compte v={c.apres} f={(x) => num(x, 3)} from={c.avant} />
              </span>
            </Explicable>
            <p className="mt-4 text-[16px] leading-relaxed text-(--t2)">
              M€ par an, soit 3,20 → 1,95 €/kg. <b className="font-semibold text-(--acc)">Gain : 0,541 M€ (−39 %)</b>
            </p>
          </Carte>
        </Ap>
        <Ap k={2} className="flex-1">
          <Carte className="h-full px-7 py-6">
            <Etiquette>D’où vient le gain</Etiquette>
            <div className="mt-5 flex h-[24px] overflow-hidden rounded-[5px] bg-(--piste)">
              <motion.div
                className="h-full bg-(--acc)"
                initial={ap ? false : { width: 0 }}
                animate={{ width: `${(mer / (mer + entrepot)) * 100}%` }}
                transition={{ duration: 0.8, delay: 0.5, ease: EASE }}
              />
              <div className="h-full flex-1 bg-white/35" />
            </div>
            <p className="mt-5 text-[18px] leading-relaxed text-(--t2)">
              <b className="font-semibold text-(--t)">0,51 M€</b> du report des 433 t vers la mer (95 %) ; <b className="font-semibold text-(--t)">0,03 M€</b> de l’entrepôt et du groupage.
            </p>
            <p className="mt-3 text-[16px] text-(--m)">Sans aucun bateau : 0,03 M€. En stress : 0,41 M€.</p>
          </Carte>
        </Ap>
      </div>
      <Ap k={1} className="h-full">
        <Carte className="flex h-full flex-col px-8 py-7">
          <div className="text-[21px] font-semibold">Coût après, par poste (M€ par an)</div>
          <div className="mt-7 flex-1">
            <Barres lab={180} h={36} gap={34} max={d.mer_stock_inclus} largeur={74} items={postes.map((p) => ({ k: p.k, v: p.v, t: num(p.v, 3), ton: 'fort' }))} />
          </div>
          <p className="text-[15px] text-(--t2)">Total 0,845 M€. Contrôle du €/kg au 3e mois ; contrat résiliable à 12 mois.</p>
        </Carte>
      </Ap>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 10 · Afrique, chiffrage
// ---------------------------------------------------------------------------

/** Cascade du coût actuel au coût cible : les barres se posent l'une après l'autre. */
function Cascade() {
  const ap = useApercu()
  const c = B.afrique.cout
  const d = c.decomposition
  const pas = [
    { k: 'Coût actuel', v: c.avant, total: true },
    { k: 'Avion supprimé', v: d.avion_retire },
    { k: 'Fret mer', v: d.fret_mer },
    { k: 'Stock en transit', v: d.stock_transit },
    { k: 'Manutention', v: d.manutention },
    { k: 'Dernier tronçon', v: d.dernier_troncon },
    { k: 'Coût cible', v: c.apres, total: true },
  ]
  let run = 0
  const barres = pas.map((p) => {
    const bas = p.total ? 0 : p.v < 0 ? run + p.v : run
    const haut = p.total ? p.v : p.v < 0 ? run : run + p.v
    run = p.total ? p.v : run + p.v
    return { ...p, bas, haut, fin: run }
  })
  const HMAX = 2.6
  const PH = 300
  const y = (v: number) => (v / HMAX) * PH
  return (
    <div className="relative mt-6 grid grid-cols-7 gap-4" style={{ height: PH + 64 }}>
      {barres.map((b, k) => {
        const ton = b.total ? 'var(--neutre)' : b.v < 0 ? 'var(--acc)' : 'var(--gris)'
        return (
          <div key={b.k} className="relative">
            <div className="absolute inset-x-0 top-0" style={{ height: PH }}>
              {/* Repère du niveau atteint, vers la barre suivante */}
              {k < barres.length - 1 && (
                <motion.div
                  className="absolute left-[78%] w-[calc(44%+16px)] border-t border-dashed border-(--m)/50"
                  style={{ bottom: y(b.fin) }}
                  initial={ap ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.2, delay: 0.5 + k * 0.16 }}
                />
              )}
              <motion.div
                className="absolute inset-x-[14%] rounded-[4px]"
                style={{ bottom: y(b.bas), height: Math.max(2, y(b.haut - b.bas)), background: ton, transformOrigin: b.v < 0 && !b.total ? 'top' : 'bottom' }}
                initial={ap ? false : { scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ duration: 0.45, delay: 0.3 + k * 0.16, ease: EASE }}
              />
              <motion.div
                className={`absolute inset-x-0 text-center text-[15px] font-semibold tnum ${b.v < 0 && !b.total ? 'text-(--acc)' : 'text-(--t)'}`}
                style={{ bottom: y(b.haut) + 8 }}
                initial={ap ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2, delay: 0.55 + k * 0.16 }}
              >
                {b.total ? num(b.v) : (b.v > 0 ? '+' : '') + num(b.v)}
              </motion.div>
            </div>
            <div className="absolute inset-x-0 border-t border-(--ligne) pt-2.5 text-center text-[13px] leading-tight text-(--m)" style={{ top: PH }}>
              {b.k}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** Essai en direct : la part par mer, le coût Afrique du moteur (central et prudent) face à aujourd'hui. */
function EssaiSeuil() {
  const [p, setP] = useState(B.afrique.part_mer.cible)
  const avant = afriqueAvant()
  const ec = (afriqueApres(p, LEVIERS_V9) - avant) / avant
  const ep = (afriqueApres(p, PRESETS.stress) - avant) / avant
  const marques = [
    { v: B.afrique.part_mer.seuil_critique, t: 'central' },
    { v: B.afrique.part_mer.seuil_prudent, t: 'prudent' },
  ]
  const val = (e: number) => <b className={`font-semibold tnum ${e > 0.0005 ? 'text-alert' : 'text-(--acc)'}`}>{pctSigned(e)}</b>
  return (
    <div className="mt-4 rounded-[10px] bg-(--acc-doux) px-4 py-3">
      <div className="flex items-center justify-between text-[13px]">
        <span className="font-semibold text-(--t)">Essayez : part par mer</span>
        <span className="font-semibold tnum text-(--t)">{int(p * 100)} %</span>
      </div>
      <div className="relative mt-2.5 h-[30px]">
        <div className="absolute inset-x-0 top-[6px] h-[6px] rounded-full bg-(--piste)" />
        <div className="absolute left-0 top-[6px] h-[6px] rounded-full bg-(--acc)" style={{ width: `${p * 100}%` }} />
        {marques.map((m) => (
          <div key={m.t} className="absolute top-0 -translate-x-1/2 text-center" style={{ left: `${m.v * 100}%` }}>
            <div className="mx-auto h-[18px] w-[2px] bg-(--t)/60" />
            <div className="mt-0.5 whitespace-nowrap text-[11px] text-(--m) tnum">
              {int(m.v * 100)} % {m.t}
            </div>
          </div>
        ))}
        <div className="pointer-events-none absolute top-[1px] h-4 w-4 -translate-x-1/2 rounded-full border-2 border-(--acc) bg-white" style={{ left: `${p * 100}%` }} />
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={p}
          onChange={(e) => setP(Number(e.target.value))}
          aria-label="Part par mer, Afrique"
          className="absolute inset-x-0 top-0 h-[18px] w-full cursor-pointer opacity-0"
        />
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-(--t2)">
        <span>Central {val(ec)}</span>
        <span>Prudent {val(ep)}</span>
        <span className="text-(--m)">face au coût actuel</span>
        <OriginBadge o="SIM" />
      </div>
    </div>
  )
}

function AfriqueChiffrage() {
  const ap = useApercu()
  return (
    <div className="grid h-full grid-cols-[1.25fr_1fr] gap-6">
      <Ap className="h-full">
        <Carte className="h-full px-8 py-7">
          <div className="text-[21px] font-semibold">Du coût actuel au coût cible (M€ par an)</div>
          <Cascade />
        </Carte>
      </Ap>
      <div className="flex flex-col gap-5">
        <Ap k={2}>
          <Carte fort className="px-6 py-5">
            <Etiquette>Seuil critique</Etiquette>
            <Explicable id="seuil" l={LEVIERS_V9} className="mt-2">
              <Compte v={B.afrique.part_mer.seuil_critique * 100} f={(x) => `${int(x)} %`} className="font-display text-[52px] font-semibold leading-none tracking-[-0.03em] text-(--acc)" />
            </Explicable>
            <p className="mt-3 text-[15px] leading-relaxed text-(--t2)">
              de part par mer en central (70 % en prudent) : en dessous, la solution coûte plus cher qu’aujourd’hui. Cible : 100 %.
            </p>
            {!ap && <EssaiSeuil />}
          </Carte>
        </Ap>
        <Ap k={3}>
          <Carte className="px-6 py-5">
            <Etiquette>Sensibilité</Etiquette>
            <p className="mt-2.5 text-[15px] leading-relaxed text-(--t2)">
              Stress : 2,23 M€ (gain 0,22). Favorable : 1,47 M€ (gain 0,98). Audit indépendant du 30/11 : plage de −22 % à −35 %.
            </p>
          </Carte>
        </Ap>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 11 · Londres
// ---------------------------------------------------------------------------

function Londres() {
  const demain = [
    { i: Plane, t: 'Vol direct sans escale conservé' },
    { i: Lock, t: 'Contenants verrouillés et scellés, scellé électronique et suivi GPS' },
    { i: Radio, t: 'Véhicule non blindé accompagné : double contrôle, radio avec le contrôleur sécurité' },
  ]
  return (
    <div className="flex h-full flex-col gap-5">
      <div className="grid grid-cols-3 gap-5">
        {['360 t par an', '104 vols de 3,5 t', '4 jours maximum, CIP Heathrow'].map((t, k) => (
          <Ap key={t} k={k}>
            <Pastille fort={k === 0} className="h-[52px] text-[16px]">
              {t}
            </Pastille>
          </Ap>
        ))}
      </div>
      <div className="grid flex-1 grid-cols-[1fr_auto_1.5fr] items-stretch gap-4">
        <Ap k={3}>
          <Carte className="h-full px-7 py-6">
            <div className="text-[26px] font-semibold">Aujourd’hui</div>
            <Puces grand className="mt-6" items={['Vol Singapour → Heathrow', 'Convoi blindé BRINKS, conforme', 'Coût jugé onéreux, non communiqué']} />
          </Carte>
        </Ap>
        <Ap k={4} className="grid place-items-center">
          <ArrowRight size={26} className="text-(--acc)" />
        </Ap>
        <Ap k={5}>
          <Carte fort className="h-full px-7 py-6">
            <div className="text-[26px] font-semibold">Demain</div>
            <ul className="mt-6 space-y-5 text-[18px] leading-snug text-(--t2)">
              {demain.map((x) => (
                <li key={x.t} className="flex items-start gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-(--acc-doux) text-(--acc)">
                    <x.i size={18} />
                  </span>
                  <span className="pt-1.5">{x.t}</span>
                </li>
              ))}
            </ul>
          </Carte>
        </Ap>
      </div>
      <Ap k={6}>
        <Note>
          <b>Gain non chiffré, volontairement</b> : le coût du convoi BRINKS n’est ni dans le sujet ni public. Repère : 1 000 € économisés par vol valent 0,10 M€ par an. Condition : accord
          VISA/MasterCard, essai sur 8 vols.
        </Note>
      </Ap>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 12 · Négociation
// ---------------------------------------------------------------------------

function Negociation() {
  const ap = useApercu()
  const mesures = [
    { i: FileSignature, t: 'Contrats cadres', d: 'SDV, Kuehne-Nagel, UTI, par site, avec un plafond de 3,58 €/kg par liaison.' },
    { i: Calculator, t: 'Scénarios tarifaires', d: 'Purchase Simulation tool du TMS, puis revue annuelle de l’offre.' },
    { i: Users, t: 'Processus d’achat redéfini', d: 'Achat négocie, Transport fixe la politique, Logistique pilote gateways et 3PL.' },
  ]
  return (
    <div className="flex h-full flex-col justify-center pb-4">
      <div className="relative">
        {/* La piste relie les trois mesures, dans l'ordre du support. */}
        <div className="absolute left-[calc(100%/6)] right-[calc(100%/6)] top-[35px] h-[2px] bg-(--piste)" />
        <motion.div
          className="absolute left-[calc(100%/6)] top-[35px] h-[2px] bg-(--acc)"
          initial={ap ? false : { width: 0 }}
          animate={{ width: 'calc(100% * 2 / 3)' }}
          transition={{ duration: 1.1, delay: 0.35, ease: EASE }}
        />
        <div className="relative grid grid-cols-3 gap-7">
          {mesures.map((m, k) => (
            <Ap key={m.t} k={k * 3} className="flex flex-col items-center">
              <span className="grid h-[72px] w-[72px] place-items-center rounded-full border-2 border-(--acc) bg-(--carte) font-display text-[30px] font-semibold text-(--acc)">{k + 1}</span>
              <Carte className="mt-7 h-[290px] w-full px-9 py-9">
                <span className="grid h-[52px] w-[52px] place-items-center rounded-full bg-(--acc-doux) text-(--acc)">
                  <m.i size={24} />
                </span>
                <div className="mt-6 text-[28px] font-semibold leading-tight">{m.t}</div>
                <p className="mt-4 text-[19px] leading-relaxed text-(--t2)">{m.d}</p>
              </Carte>
            </Ap>
          ))}
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 13 · Carbone
// ---------------------------------------------------------------------------

function Carbone() {
  const c = B.durable.co2e_t
  const max = c.afrique[0]
  const groupes = [
    { e: 'Afrique · 685 t', v: c.afrique },
    { e: 'Inde · 433 t', v: c.inde },
    { e: 'Londres · 360 t', v: c.londres, inchange: true },
  ]
  const kpis = [
    { g: '−94 %', t: 'Afrique et Inde : la mer remplace l’avion, et coûte moins cher.' },
    { g: '87 %', t: 'du résiduel vient du seul vol Singapour → Heathrow.' },
    { g: '+777 t', t: 'de marge en 2030 avec emballage allégé de 10 % (−424 t) et convoi électrique.', fort: true },
  ]
  return (
    <div className="grid h-full grid-cols-[1.35fr_1fr] gap-6">
      <Ap className="h-full">
        <Carte className="h-full px-8 py-6">
          <div className="text-[21px] font-semibold">
            Émissions par flux (t CO2e par an) :{' '}
            <Explicable id="carbone" l={LEVIERS_V9} className="align-baseline">
              <span className="tnum">14 885 → 4 867</span>
            </Explicable>
          </div>
          <div className="mt-7 space-y-8">
            {groupes.map((g, k) => (
              <div key={g.e}>
                <Etiquette className="!text-[12.5px]">{g.e}</Etiquette>
                <div className="mt-2 space-y-2">
                  {[
                    { l: 'Avant', v: g.v[0], ton: 'neutre' as const, t: int(g.v[0]) },
                    { l: 'Après', v: g.v[1], ton: g.inchange ? ('gris' as const) : ('fort' as const), t: g.inchange ? `${int(g.v[1])} (inchangé)` : int(g.v[1]), depuis: g.v[0] },
                  ].map((r) => (
                    <div key={r.l} className="grid grid-cols-[64px_1fr] items-center gap-3">
                      <span className="text-[14px] text-(--t2)">{r.l}</span>
                      <div className="flex items-center gap-3">
                        <Barre v={r.v} max={max} ton={r.ton} h={30} depuis={r.depuis} delai={k * 0.15 + (r.depuis ? 0.5 : 0)} echelle={72} />
                        <span className="whitespace-nowrap text-[14.5px] font-semibold tnum">{r.t}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Carte>
      </Ap>
      <div className="grid grid-rows-3 gap-5">
        {kpis.map((x, k) => (
          <Ap key={x.g} k={2 + k} className="h-full">
            <Carte fort={x.fort} className="h-full px-6 py-5">
              <div className="font-display text-[44px] font-semibold leading-none tracking-[-0.03em] text-(--acc) tnum">{x.g}</div>
              <p className="mt-3 text-[15.5px] leading-relaxed text-(--t2)">{x.t}</p>
            </Carte>
          </Ap>
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 14 · Risques
// ---------------------------------------------------------------------------

const PROBAS = ['Élevée', 'Moyenne', 'Faible']
const IMPACTS = ['Faible', 'Moyen', 'Élevé']

/** Les douze risques du registre placés selon leur cotation du dossier ; deux d'actualité. */
function MiniMatrice() {
  const ap = useApercu()
  const actu = ['R1', 'R2']
  const tableau = ['R3', 'R4']
  return (
    <div className="grid grid-cols-[86px_repeat(3,1fr)] grid-rows-[repeat(3,58px)_24px] gap-1.5">
      {PROBAS.map((p) => (
        <div key={p} className="contents">
          <div className="flex items-center justify-end pr-2 text-[12.5px] text-(--m)">{p}</div>
          {IMPACTS.map((im) => {
            const rs = B.risques.filter((r) => r.probabilite === p && r.impact === im)
            return (
              <div key={im} className="flex flex-wrap content-center items-center gap-1.5 rounded-[8px] bg-(--piste) px-2">
                {rs.map((r) => {
                  const cls = actu.includes(r.id)
                    ? 'bg-[#1B5FC1] text-white'
                    : tableau.includes(r.id)
                      ? 'border border-(--acc) text-(--acc) bg-(--carte)'
                      : 'border border-(--ligne) text-(--m) bg-(--carte)'
                  return (
                    <button
                      key={r.id}
                      type="button"
                      disabled={ap}
                      title={r.titre}
                      onClick={() => demontrer('disruption', r.id)}
                      className={`rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold tnum transition-transform duration-150 enabled:hover:-translate-y-px ${cls}`}
                    >
                      {r.id}
                    </button>
                  )
                })}
              </div>
            )
          })}
        </div>
      ))}
      <div />
      {IMPACTS.map((im) => (
        <div key={im} className="text-center text-[12.5px] text-(--m)">
          {im}
        </div>
      ))}
    </div>
  )
}

function Risques() {
  const ids = ['R1', 'R2', 'R3', 'R4']
  const lignes = [
    ['R1 · Durban : congestion du terminal, attentes de plusieurs jours', 'Élevée', 'Élevé', 'Suivi mensuel des délais, air consolidé par Johannesburg, second port à qualifier'],
    ['R2 · Mer Rouge et Bab el-Mandeb', 'Moyenne', 'Moyen', 'Schéma sans dépendance à Suez (route du Cap), suivi des tarifs'],
    ['R3 · Délai MTO allongé par la mer', 'Élevée', 'Élevé', 'Stock de sécurité de 7 jours, commandes planifiées, avion en secours'],
    ['R4 · Dépendance au 3PL et à son WMS', 'Moyenne', 'Élevé', 'Contrat résiliable à 12 mois, données propriété de Technopuce, audit annuel'],
  ]
  return (
    <div className="flex h-full flex-col gap-5">
      <Ap>
        <Tableau colonnes="440px 110px 100px 1fr" taille={14.5} entetes={['Risque', 'Prob.', 'Impact', 'Parade retenue']} lignes={lignes} surLigne={(k) => demontrer('disruption', ids[k])} />
      </Ap>
      <Ap k={5} className="grid flex-1 grid-cols-[560px_1fr] gap-8">
        <MiniMatrice />
        <div className="flex flex-col justify-center gap-3 text-[14px] text-(--t2)">
          <div className="text-[12.5px] font-semibold uppercase tracking-[0.1em] text-(--m)">Registre des douze risques</div>
          <div className="flex items-center gap-2.5">
            <span className="rounded-full bg-[#1B5FC1] px-2.5 py-0.5 text-[12.5px] font-semibold text-white">R1</span> d’actualité, vérifiés au 26 novembre
          </div>
          <div className="flex items-center gap-2.5">
            <span className="rounded-full border border-(--acc) px-2.5 py-0.5 text-[12.5px] font-semibold text-(--acc)">R3</span> dans le tableau
          </div>
          <div className="flex items-center gap-2.5">
            <span className="rounded-full border border-(--ligne) bg-(--carte) px-2.5 py-0.5 text-[12.5px] font-semibold text-(--m)">R5</span> suivis au registre
          </div>
          <div className="text-[13px] text-(--m)">Probabilité en lignes, impact en colonnes. Un risque s’ouvre dans la salle de crise.</div>
        </div>
      </Ap>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 15 · Systèmes d'information
// ---------------------------------------------------------------------------

const ECHANGES = [
  { f: 'Avis d’expédition', s: 'TMS → WMS', q: 'Chaque départ de Shanghai', voie: 'aller' },
  { f: 'Ordre d’expédition', s: 'TMS → WMS', q: 'En continu', voie: 'aller' },
  { f: 'Statuts', s: 'WMS → TMS', q: 'À chaque étape', voie: 'retour' },
  { f: 'Stock', s: 'WMS → TMS', q: 'Chaque jour', voie: 'retour' },
  { f: 'Preuve de livraison', s: 'WMS → TMS', q: 'Sous 24 h', voie: 'retour' },
  { f: 'Prestations du mois', s: '3PL → Invoice Control', q: 'Chaque mois', voie: 'facture' },
] as const

/** Schéma vivant : un message circule à chaque tour sur la liaison de la ligne surlignée. */
function Echanges() {
  const ap = useApercu()
  const [k, setK] = useState(0)
  useEffect(() => {
    if (ap) return
    const t = setInterval(() => setK((v) => (v + 1) % ECHANGES.length), 1900)
    return () => clearInterval(t)
  }, [ap])
  const e = ECHANGES[k]
  // Boîtes : TMS [0, 230], WMS [330, 560], Invoice Control [660, 890] ; voies en y.
  const voies = { aller: { x1: 230, x2: 330, y: 30 }, retour: { x1: 330, x2: 230, y: 70 }, facture: { x1: 560, x2: 660, y: 50 } }
  const v = voies[e.voie]
  const boite = (x: number, t: string, s?: string) => (
    <div className="absolute top-0 flex h-[100px] w-[230px] flex-col justify-center rounded-[12px] border border-(--ligne) bg-(--carte) px-5 shadow-(--ombre)" style={{ left: x }}>
      <div className="text-[16.5px] font-semibold leading-tight">{t}</div>
      {s && <div className="mt-1 text-[13px] text-(--m)">{s}</div>}
    </div>
  )
  return (
    <div className="flex flex-col gap-4">
      <div className="relative h-[100px] w-[890px]">
        {boite(0, 'TMS DDS-Shipper', 'commande')}
        {boite(330, 'WMS du 3PL', 'exécute et rend compte')}
        {boite(660, 'Invoice Control')}
        <svg className="pointer-events-none absolute inset-0" width={890} height={100} aria-hidden>
          <defs>
            <marker id="fleche-si" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
              <path d="M0,0 L8,4 L0,8 z" fill="var(--m)" />
            </marker>
          </defs>
          {Object.entries(voies).map(([id, w]) => (
            <line key={id} x1={w.x1 + (w.x2 > w.x1 ? 4 : -4)} x2={w.x2 + (w.x2 > w.x1 ? -6 : 6)} y1={w.y + 1} y2={w.y + 1} stroke="var(--m)" strokeOpacity={0.6} strokeWidth={1.5} markerEnd="url(#fleche-si)" />
          ))}
        </svg>
        {!ap && (
          <motion.span
            key={k}
            className="absolute h-[10px] w-[10px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#1B5FC1] ring-4 ring-[#1B5FC1]/15"
            style={{ top: v.y + 1 }}
            initial={{ left: v.x1, opacity: 0 }}
            animate={{ left: v.x2, opacity: [0, 1, 1, 0] }}
            transition={{ duration: 1.2, ease: 'easeInOut' }}
          />
        )}
      </div>
      <Tableau
        colonnes="1.15fr 1.1fr 1.15fr"
        taille={14.5}
        entetes={['Flux d’échange', 'Sens', 'Fréquence']}
        forte={ap ? undefined : k}
        lignes={ECHANGES.map((x) => [x.f, x.s, x.q])}
      />
    </div>
  )
}

function SI() {
  return (
    <div className="grid h-full grid-cols-[890px_1fr] gap-6">
      <Ap>
        <div className="mb-4 text-[20px] font-semibold">Le TMS DDS-Shipper commande, le WMS exécute et rend compte</div>
        <Echanges />
      </Ap>
      <div className="flex flex-col gap-5">
        <Ap k={2}>
          <Carte fort className="px-6 py-6">
            <div className="text-[21px] font-semibold">Pourquoi le WMS du 3PL</div>
            <Puces className="mt-4" items={['En service en 2 à 4 mois', '0,04 M€ par an, aucun investissement', 'Contrat résiliable à 12 mois']} />
          </Carte>
        </Ap>
        <Ap k={3}>
          <Carte className="px-6 py-6">
            <div className="text-[21px] font-semibold">Garde-fous</div>
            <Puces className="mt-4" items={['Données propriété de Technopuce', 'Recette avant démarrage', '5 contrôles d’efficacité, 27 fonctions exigées']} />
          </Carte>
        </Ap>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 16 · Simulateur : quatre écrans, chacun s'ouvre en direct
// ---------------------------------------------------------------------------

function VignetteBudget() {
  const b = budget(LEVIERS_V9)
  return (
    <div>
      <div className="flex items-baseline gap-2">
        <span className="font-display text-[30px] font-semibold leading-none tracking-[-0.02em] text-(--acc) tnum">{num(b.total)} M€</span>
        <span className="text-[13px] text-(--m)">plafond {int(B.budget_scenarios.plafond)} M€</span>
      </div>
      <div className="mt-2 h-[6px] rounded-full bg-(--piste)">
        <div className="h-full rounded-full bg-(--acc)" style={{ width: `${(b.total / B.budget_scenarios.plafond) * 100}%` }} />
      </div>
    </div>
  )
}

function VignetteScenarios() {
  const pts = [B.budget_sujet.total, B.budget_scenarios.stress, B.budget_scenarios.central, B.budget_scenarios.favorable]
  const lo = 68.2
  const hi = 70.2
  const x = (v: number) => `${((hi - v) / (hi - lo)) * 100}%`
  return (
    <div className="relative h-[46px]">
      <div className="absolute inset-x-0 top-[10px] h-[2px] bg-(--piste)" />
      {pts.map((v) => (
        <div key={v} className="absolute top-0 -translate-x-1/2 text-center" style={{ left: x(v) }}>
          <span className={`mx-auto block h-[22px] w-[3px] rounded-full ${v === B.budget_scenarios.central ? 'bg-(--acc)' : 'bg-(--neutre)'}`} />
          <span className="mt-1 block text-[12px] text-(--m) tnum">{num(v)}</span>
        </div>
      ))}
    </div>
  )
}

function VignetteMatrice() {
  return (
    <div className="flex items-center gap-4">
      <div className="grid grid-cols-3 gap-1">
        {Array.from({ length: 9 }, (_, k) => (
          <span key={k} className={`h-[13px] w-[20px] rounded-[3px] ${k === 2 ? 'bg-(--acc)' : 'bg-(--piste)'}`} />
        ))}
      </div>
      <span className="text-[13px] text-(--m)">R1 · Durban</span>
    </div>
  )
}

function VignetteFrise() {
  const d0 = new Date('2020-01-01').getTime()
  const d1 = new Date('2026-12-31').getTime()
  return (
    <div>
      <div className="relative h-[24px]">
        <div className="absolute inset-x-0 top-[11px] h-[2px] bg-(--piste)" />
        {EVENEMENTS_SOURCES.map((e) => {
          const t = new Date(e.debut).getTime()
          return <span key={e.id} className="absolute top-[4px] h-[16px] w-[2px] rounded-full bg-(--acc)" style={{ left: `${((t - d0) / (d1 - d0)) * 100}%` }} />
        })}
      </div>
      <div className="mt-1 flex justify-between text-[12px] text-(--m) tnum">
        <span>2020</span>
        <span>2026</span>
      </div>
    </div>
  )
}

function Simulateur() {
  const ap = useApercu()
  const ecrans: { e: string; d: React.ReactNode; tab: Tab; v: React.ReactNode }[] = [
    {
      e: 'Écran 1 · Vue d’ensemble',
      d: 'Budget du scénario actif face aux 70 M€, gain en % du budget et l’indicateur de profit opérationnel, pont Afrique et Inde. Chaque chiffre clé s’ouvre sur « D’où vient ce chiffre ? ».',
      tab: 'ensemble',
      v: <VignetteBudget />,
    },
    {
      e: 'Écran 2 · Scénarios et carte',
      d: '4 scénarios (70,00 · 69,38 · 68,79 · 68,46 M€), 9 curseurs bornés, coût, délai et carbone recalculés, carte animée du réseau.',
      tab: 'carte',
      v: <VignetteScenarios />,
    },
    {
      e: 'Écran 3 · Disruption',
      d: 'On simule un problème, par exemple le port de Durban bloqué. L’outil calcule le surcoût et compare les solutions de secours.',
      tab: 'disruption',
      v: <VignetteMatrice />,
    },
    {
      e: 'Écran 4 · Historique',
      d: '24 crises réellement arrivées depuis 2020, avec leur source, pour estimer ce qui peut encore arriver dans les 12 prochains mois.',
      tab: 'historique',
      v: <VignetteFrise />,
    },
  ]
  return (
    <div className="grid h-full grid-cols-2 grid-rows-2 gap-5">
      {ecrans.map((x, k) => (
        <Ap key={x.e} k={k} className="h-full">
          <button
            type="button"
            disabled={ap}
            onClick={() => demontrer(x.tab, x.tab === 'disruption' ? 'R1' : undefined)}
            className="group/e flex h-full w-full flex-col rounded-[14px] border border-(--ligne) bg-(--carte) px-7 py-6 text-left shadow-(--ombre) transition-colors duration-150 enabled:hover:border-(--acc)"
          >
            <div className="flex w-full items-center justify-between">
              <Etiquette>{x.e}</Etiquette>
              {!ap && (
                <span className="inline-flex items-center gap-1 text-[13px] font-medium text-(--acc) opacity-60 transition-opacity duration-150 group-hover/e:opacity-100">
                  Ouvrir <ArrowUpRight size={14} />
                </span>
              )}
            </div>
            <p className="mt-3 text-[16px] leading-relaxed text-(--t2)">{x.d}</p>
            <div className="mt-auto w-full pt-4">{x.v}</div>
          </button>
        </Ap>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// 17 · IA encadrée
// ---------------------------------------------------------------------------

function IA() {
  const ap = useApercu()
  const blocs = [
    { e: '1 · Données', d: 'Dossier du 2/12 verrouillé en lecture seule, 24 crises sourcées.' },
    { e: '2 · IA encadrée', d: 'Via OpenRouter, clé côté serveur. Recherche BM25 hors ligne, JSON strict, température 0,2.' },
    { e: '3 · Moteur de calcul', d: 'Fonctions pures : mêmes réglages, même résultat. Il calcule tous les montants.', fort: true },
  ]
  const garde = ['Citations obligatoires [S#] [H#]', 'Contrôle des chiffres', 'Validation humaine du choc', 'Listes fermées', 'Repli sans clé ni réseau']
  return (
    <div className="flex h-full flex-col justify-center gap-9">
      <div className="grid grid-cols-[1fr_52px_1fr_52px_1fr] items-stretch">
        {blocs.map((b, k) => (
          <div key={b.e} className="contents">
            <Ap k={k * 2}>
              <Carte fort={b.fort} className="h-[220px] px-7 py-7">
                <Etiquette className="!text-[14px]">{b.e}</Etiquette>
                <p className="mt-4 text-[19px] leading-relaxed text-(--t2)">{b.d}</p>
              </Carte>
            </Ap>
            {k < blocs.length - 1 && (
              <div className="grid place-items-center">
                <motion.span animate={ap ? undefined : { x: [0, 5, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut', delay: k * 0.4 }}>
                  <ArrowRight size={24} className="text-(--acc)" />
                </motion.span>
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-5 gap-4">
        {garde.map((g, k) => (
          <Ap key={g} k={5 + k}>
            <Pastille fort={k === 0} className="h-[96px] !text-[17.5px]">
              {g}
            </Pastille>
          </Ap>
        ))}
      </div>
      <Ap k={10}>
        <p className="text-[17px] text-(--t2)">Limite assumée : les amplitudes de R1, R2 et R7 sont des hypothèses à valider ; aucun résultat chiffré de choc n’est publié.</p>
      </Ap>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 18 · Arbre de décision
// ---------------------------------------------------------------------------

function Arbre() {
  const ap = useApercu()
  const q = [
    ['Gateway ou envoi direct ?', 'Un départ groupé par semaine est rempli par le volume du site', 'Gateways de Brazzaville et Johannesburg'],
    ['Mer ou avion ?', 'Délai client compatible ; part par mer au-dessus de 28 % (central) ou 70 % (prudent)', 'Mer pour l’Afrique et l’Inde ; avion pour Londres et l’Égypte'],
    ['Construire, louer, externaliser ?', 'Coût sur 5 ans et délai d’ouverture : 1,98 · 1,37 · 1,33 M€', 'Louer et confier à un 3PL'],
    ['Convoi ou emballage scellé ?', 'Accord VISA/MasterCard obtenu, essai de 8 vols conforme', 'Oui : emballage scellé. Non : BRINKS conservé'],
  ]
  const cols = '56px 1fr 1.25fr 1.1fr'
  return (
    <div className="flex h-full flex-col gap-5">
      <div className="relative">
        <div className="grid rounded-[12px] bg-(--entete) text-[13.5px] font-semibold text-white" style={{ gridTemplateColumns: cols }}>
          <div />
          <div className="py-3 pr-4">Question</div>
          <div className="px-4 py-3">Seuil ou règle de décision</div>
          <div className="px-4 py-3">Décision</div>
        </div>
        <div className="relative mt-2">
          <motion.div
            className="absolute left-[27px] top-6 w-[2px] bg-(--acc)"
            initial={ap ? false : { height: 0 }}
            animate={{ height: 'calc(100% - 48px)' }}
            transition={{ duration: 1, delay: 0.3, ease: EASE }}
          />
          {q.map((r, k) => (
            <motion.div
              key={k}
              className="relative grid items-center py-3"
              style={{ gridTemplateColumns: cols }}
              initial={ap ? false : { opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.25, delay: 0.3 + k * 0.18 }}
            >
              <span className="relative z-10 grid h-11 w-11 rotate-45 place-items-center justify-self-center rounded-[9px] bg-(--acc) font-display text-[17px] font-semibold text-white">
                <span className="-rotate-45">{k + 1}</span>
              </span>
              <div className="pr-4 text-[19px] font-semibold leading-snug">{r[0]}</div>
              <div className="mx-2 rounded-[10px] border border-(--ligne) bg-(--carte) px-5 py-4 text-[16.5px] leading-snug text-(--t2) shadow-(--ombre)">{r[1]}</div>
              <div className="flex items-center gap-2 px-4 text-[17px] font-medium leading-snug">
                <ArrowRight size={16} className="shrink-0 text-(--acc)" />
                {r[2]}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
      <Ap k={6} className="mt-auto">
        <button
          type="button"
          disabled={ap}
          onClick={() => demontrer('disruption', 'R1')}
          className="group/c flex w-full items-center justify-between gap-6 rounded-[12px] border border-(--ligne) bg-(--carte) px-6 py-4 text-left text-[15.5px] text-(--t2) shadow-(--ombre) transition-colors duration-150 enabled:hover:border-(--acc)"
        >
          <span>Cas d’usage : Durban bloqué (R1) → air consolidé par Johannesburg ou maintien, plans classés par le moteur du simulateur.</span>
          {!ap && (
            <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-(--acc)">
              Lancer dans la salle de crise <ArrowUpRight size={14} />
            </span>
          )}
        </button>
      </Ap>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 19 · Budget (sombre)
// ---------------------------------------------------------------------------

function Budget() {
  const g = B.budget_scenarios.gain
  const sc = [
    { e: 'Stress', v: g.stress, b: 'budget 69,38' },
    { e: 'Central', v: g.central, b: 'budget 68,79', fort: true },
    { e: 'Favorable', v: g.favorable, b: 'budget 68,46' },
  ]
  return (
    <div className="grid h-full grid-cols-[640px_1fr] gap-6">
      <div className="flex flex-col gap-5">
        <Ap className="flex-1">
          <Carte className="flex h-full flex-col justify-center px-8 py-7">
            <Explicable id="budget" l={LEVIERS_V9}>
              <Compte v={B.budget_scenarios.ecart_central} f={(x) => `${num(x)} M€`} className="font-display text-[88px] font-semibold leading-none tracking-[-0.04em] text-(--acc)" />
            </Explicable>
            <p className="mt-5 text-[17.5px] leading-relaxed text-(--t2)">
              par an : 70,00 → 68,79 M€, soit −1,7 % du budget et −3,0 % du transport (40 M€). Calculé sur l’Afrique et l’Inde.
            </p>
          </Carte>
        </Ap>
        <div className="grid grid-cols-3 gap-4">
          {sc.map((s, k) => (
            <Ap key={s.e} k={2 + k}>
              <Carte fort={s.fort} className="h-[200px] px-6 py-6">
                <Etiquette>{s.e}</Etiquette>
                <Compte v={s.v} f={(x) => num(x)} className="mt-5 block font-display text-[52px] font-semibold leading-none tracking-[-0.03em] text-(--acc)" />
                <div className="mt-4 text-[15.5px] text-(--t2) tnum">{s.b}</div>
              </Carte>
            </Ap>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-5">
        <Ap k={1}>
          <Tableau
            colonnes="1fr 1.1fr 1.1fr"
            taille={17}
            pad="py-4"
            entetes={['Flux', 'Gain (M€ par an)', 'Statut']}
            lignes={[
              ['Afrique', '−0,66 (−27 %)', 'Calculé'],
              ['Inde', '−0,541 (−39 %)', 'Calculé'],
              ['Londres', 'non chiffré', 'Coût BRINKS inconnu'],
              ['Négociation', 'non chiffrée', '0,16 par point'],
            ]}
          />
        </Ap>
        <Ap k={5} className="mt-auto">
          <Note className="!py-6 !text-[17px]">
            <b>Lecture critique</b> : 51 M€ sur 70 ne bougent pas. Nous ne posons aucune hypothèse là où nous n’avons pas de chiffre.
          </Note>
        </Ap>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 20 · Conclusion et déploiement (sombre)
// ---------------------------------------------------------------------------

function Conclusion() {
  const ap = useApercu()
  const kpis = [
    { e: 'Coût', g: '68,79 M€', t: 'sous le plafond de 70 M€ dans tous les cas' },
    { e: 'Délais', g: '≤ 4 jours', t: 'Londres ; mer avec 7 jours de stock de sécurité' },
    { e: 'Conformité', g: '100 %', t: 'des palettes scannées ; accord VISA/MasterCard avant bascule' },
    { e: 'Carbone', g: '−67 %', t: '14,9 → 4,9 kt de CO2e ; objectif 2030 tenu' },
  ]
  const vagues = [
    ['Préparation', 'appel d’offres 3PL, contrats cadres'],
    ['Johannesburg', '6 pays, 198 t'],
    ['Inde', 'Bhiwandi, 19 villes'],
    ['Brazzaville', '18 pays, 487 t'],
    ['Londres', 'emballage scellé'],
    ['Relais', 'Accra, Afrique du Nord, Moyen-Orient'],
  ]
  return (
    <div className="flex h-full flex-col gap-5">
      <div className="grid grid-cols-4 gap-5">
        {kpis.map((x, k) => (
          <Ap key={x.e} k={k}>
            <Carte className="h-[150px] px-6 py-5">
              <Etiquette>{x.e}</Etiquette>
              <div className="mt-2.5 font-display text-[40px] font-semibold leading-none tracking-[-0.03em] text-(--acc) tnum">{x.g}</div>
              <p className="mt-2.5 text-[14px] leading-snug text-(--t2)">{x.t}</p>
            </Carte>
          </Ap>
        ))}
      </div>
      <Ap k={4}>
        <p className="text-[15.5px] text-(--t2)">Déploiement par vagues, du plus rentable au moins risqué :</p>
      </Ap>
      <div className="relative">
        <motion.div
          className="absolute left-[30px] right-[30px] top-[30px] h-[2px] origin-left bg-(--acc)"
          initial={ap ? false : { scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 1.2, delay: 0.6, ease: EASE }}
        />
        <div className="relative grid grid-cols-6 gap-4">
          {vagues.map(([n, d], k) => (
            <motion.div key={n} initial={ap ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: 0.6 + k * 0.18 }}>
              <span className="grid h-[60px] w-[60px] place-items-center rounded-full border-2 border-(--acc) bg-(--fond) font-display text-[22px] font-semibold text-(--acc)">{k}</span>
              <p className="mt-3 text-[14.5px] leading-snug text-(--t2)">
                <b className="font-semibold text-(--t)">{n}</b> : {d}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
      <Ap k={12} className="mt-auto">
        <Carte className="px-6 py-4 text-[15.5px] leading-relaxed text-(--t2)">
          <b className="font-semibold text-(--acc)">Prochaines étapes :</b> relancer le modèle sur le schéma Afrique révisé, relancer le modèle sur le schéma révisé, obtenir l’accord VISA/MasterCard et le
          coût BRINKS. <b className="font-semibold text-(--acc)">Merci, place à vos questions.</b>
        </Carte>
      </Ap>
    </div>
  )
}

// ---------------------------------------------------------------------------

const CORPS: (() => React.ReactElement)[] = [
  () => <></>,
  Contexte,
  Demarche,
  Diagnostic,
  Strategie,
  AfriqueSchema,
  IndeSite,
  IndeSurface,
  IndeChiffrage,
  AfriqueChiffrage,
  Londres,
  Negociation,
  Carbone,
  Risques,
  SI,
  Simulateur,
  IA,
  Arbre,
  Budget,
  Conclusion,
]

/** Une diapositive, dessinée en 1600 × 900 (à placer dans une <Scene>). */
export function Diapo({ i, apercu = false }: { i: number; apercu?: boolean }) {
  const m = DIAPOS[i]
  const Corps = CORPS[i]
  return (
    <Apercu.Provider value={apercu}>
      <div className="relative overflow-hidden bg-(--fond) font-sans text-(--t)" style={{ ...(THEMES[m.fond] as React.CSSProperties), width: W, height: H }}>
        {i === 0 ? (
          <Couverture />
        ) : (
          <>
            <Entete i={i} />
            <div className="absolute inset-x-20 bottom-[76px] top-[252px]">
              <Corps />
            </div>
          </>
        )}
        <Pied i={i} />
      </div>
    </Apercu.Provider>
  )
}
