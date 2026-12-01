import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Bookmark, ChevronDown, Eye, EyeOff, RotateCcw, TriangleAlert, X } from 'lucide-react'
import {
  B,
  BORNES,
  COURBES,
  LEVIERS_V9,
  PRESETS,
  SCENARIOS,
  afriqueApres,
  budget,
  carbone,
  delais,
  estPreset,
  leviersModifies,
  memesLeviers,
  seuilMer,
  statutMerAfrique,
  type Budget,
  type LevierId,
  type Leviers,
  type Origin,
  type ScenarioId,
} from '../engine'
import { RISKS, valid } from '../disruption'
import { int, m2, meur, num, pct, pctSigned, signed } from '../format'
import { useSim } from '../store'
import { details, type Details } from '../sites'
import { MapCanvas, type Visible, type Vue } from '../components/MapCanvas'
import { Segmented } from '../components/Segmented'
import { Slider } from '../components/Slider'
import { Explicable } from '../components/Pourquoi'
import { AnimatedNumber } from '../components/AnimatedNumber'
import { OriginBadge } from '../components/OriginBadge'
import { Bridge } from '../components/Bridge'
import { Curve, type CurveProps } from '../components/Curve'
import { lectureBudget } from '../copy'
import { flows, type Schema } from '../flows'
import { useCrise } from '../ia/store'
import { POINTS } from '../ia/corpus'
import { SITE, VILLES_IN, type LonLat } from '../geo'
import { NOEUDS, finDe } from '../schemaAfrique'

const DRAWER_W = 372
const PAD_LEGENDE = 92

// ---------------------------------------------------------------------------
// Tiroir de détail
// ---------------------------------------------------------------------------

function SplitBar({ mer, air, label }: { mer: number; air: number; label: string }) {
  const tot = mer + air || 1
  return (
    <div>
      <div className="flex items-baseline justify-between text-[11px] text-muted">
        <span>{label}</span>
        <span className="tnum">
          <span className="font-semibold text-accent-ink">{int(mer)} t mer</span> · {int(air)} t avion
        </span>
      </div>
      <div className="mt-1.5 flex h-[8px] overflow-hidden rounded-full bg-line-soft">
        <div className="h-full bg-accent" style={{ width: `${(mer / tot) * 100}%`, transition: 'width 220ms ease-out' }} />
        <div className="h-full bg-ink-2/70" style={{ width: `${(air / tot) * 100}%`, transition: 'width 220ms ease-out' }} />
      </div>
    </div>
  )
}

function Drawer({ d, onClose }: { d: Details; onClose: () => void }) {
  return (
    <motion.aside
      initial={{ x: 24, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 24, opacity: 0 }}
      transition={{ duration: 0.22, ease: [0.2, 0.7, 0.2, 1] }}
      className="absolute bottom-3 right-3 top-3 z-20 flex flex-col overflow-hidden rounded-[12px] border border-line bg-white shadow-[0_12px_40px_-16px_rgba(15,27,45,.28)]"
      style={{ width: DRAWER_W }}
      aria-label={`Détails : ${d.title}`}
    >
      <header className="flex items-start justify-between gap-3 border-b border-line px-6 pb-5 pt-6">
        <div className="min-w-0">
          <div className="eyebrow">{d.eyebrow}</div>
          <h2 className="mt-1.5 font-display text-[22px] font-semibold leading-tight tracking-[-0.02em] text-ink">{d.title}</h2>
          {d.sub && <p className="mt-1.5 text-pretty text-[12.5px] leading-relaxed text-muted">{d.sub}</p>}
        </div>
        <button onClick={onClose} aria-label="Fermer" className="-mr-2 rounded-md p-1.5 text-muted transition-colors hover:bg-line-soft hover:text-ink">
          <X size={16} />
        </button>
      </header>
      <div className="flex-1 overflow-y-auto px-6 py-5">
        {d.split && (
          <div className="mb-5">
            <SplitBar {...d.split} />
          </div>
        )}
        <dl className="divide-y divide-line-soft">
          {d.rows.map((r) => (
            <div key={r.k} className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-[12.5px] text-muted">{r.k}</dt>
              <dd className="flex items-center gap-2">
                <span className={`text-right text-[13.5px] font-semibold tnum ${r.tone === 'alert' ? 'text-alert' : r.tone === 'accent' ? 'text-accent-ink' : 'text-ink'}`}>{r.v}</span>
                <OriginBadge o={r.o} />
              </dd>
            </div>
          ))}
        </dl>
        {d.chips && (
          <div className="mt-5">
            <div className="eyebrow mb-2">Pays servis</div>
            <div className="flex flex-wrap gap-1.5">
              {d.chips.map((c) => (
                <span key={c} className="rounded-[6px] border border-line bg-[#FBFBFC] px-2 py-[3px] text-[11.5px] text-ink-2">
                  {c}
                </span>
              ))}
            </div>
          </div>
        )}
        {d.note && (
          <div className={`mt-5 rounded-[10px] px-3.5 py-3 ${d.note.tone === 'alert' ? 'bg-alert-soft' : 'bg-accent-soft'}`}>
            <div className="flex items-center justify-between gap-2">
              <span className={`text-[12px] font-semibold ${d.note.tone === 'alert' ? 'text-alert' : 'text-accent-ink'}`}>{d.note.title}</span>
              <OriginBadge o={d.note.o} />
            </div>
            <p className="mt-1 text-[12.5px] leading-relaxed text-ink-2">{d.note.text}</p>
          </div>
        )}
      </div>
    </motion.aside>
  )
}

// ---------------------------------------------------------------------------
// Légende
// ---------------------------------------------------------------------------

const Ligne = ({ kind }: { kind: 'mer' | 'air' | 'route' }) => (
  <svg width="40" height="12" aria-hidden className="shrink-0">
    {kind !== 'air' && <line x1="3" x2="37" y1="6" y2="6" stroke="#E4EAF2" strokeWidth="10" strokeLinecap="round" />}
    {kind !== 'air' && <line x1="3" x2="37" y1="6" y2="6" stroke="white" strokeWidth="8" strokeLinecap="round" />}
    <line
      x1="3"
      x2="37"
      y1="6"
      y2="6"
      stroke={kind === 'mer' ? '#1B5FC1' : kind === 'air' ? '#1E293B' : '#647082'}
      strokeWidth={kind === 'mer' ? 5 : kind === 'air' ? 3 : 4}
      strokeLinecap="round"
      strokeDasharray={kind === 'air' ? '5 4' : undefined}
    />
  </svg>
)

const Pic = ({ kind }: { kind: 'mer' | 'air' | 'route' }) => {
  const c = kind === 'mer' ? '#1B5FC1' : kind === 'air' ? '#1E293B' : '#647082'
  return (
    <svg width="20" height="20" viewBox="0 0 64 64" aria-hidden className="shrink-0">
      <circle cx="32" cy="32" r="27" fill="white" stroke={c} strokeWidth="5" />
      {kind === 'mer' && <path d="M13 25h31l8 7-8 7H13z" fill={c} />}
      {kind === 'air' && <path d="M51 32c0-1.7-1.6-3-3.5-3H39L29 16h-4.5l5 13H21l-4-5h-3.5l2.2 8-2.2 8H17l4-5h8.5l-5 13H29l10-13h8.5c1.9 0 3.5-1.3 3.5-3z" fill={c} />}
      {kind === 'route' && (
        <>
          <rect x="12" y="25" width="28" height="14" rx="2" fill={c} />
          <rect x="42" y="26.5" width="10" height="11" rx="2.5" fill={c} />
        </>
      )}
    </svg>
  )
}

function Legende({ open, onToggle, right, transb }: { open: boolean; onToggle: () => void; right: number; transb: boolean }) {
  return (
    <div
      className="absolute bottom-3 left-3 z-10 rounded-[12px] border border-line bg-white shadow-[0_8px_30px_-16px_rgba(15,27,45,.3)] transition-[right] duration-200"
      style={{ right: open ? right : undefined }}
    >
      {open ? (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-2.5 text-[11.5px] text-ink-2">
          {(
            [
              ['mer', 'Mer', 'conteneurs, lent, 5 à 8 fois moins cher'],
              ['air', 'Avion', 'rapide et cher'],
              ['route', 'Route', 'camion jusqu’au client'],
            ] as const
          ).map(([k, t, d]) => (
            <span key={k} className="inline-flex items-center gap-2">
              <Ligne kind={k} />
              <Pic kind={k} />
              <span>
                <span className="font-semibold text-ink">{t}</span> · {d}
              </span>
            </span>
          ))}
          <span className="inline-flex items-center gap-2 text-muted">
            Épaisseur = tonnage
            {[50, 300].map((t) => (
              <span key={t} className="inline-flex items-center gap-1 tnum text-ink-2">
                <span className="w-5 rounded-full bg-ink-2/60" style={{ height: Math.min(14, 1.2 + t * 0.032) }} />
                {t} t
              </span>
            ))}
          </span>
          <span className="inline-flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-ink ring-2 ring-white" /> Usine
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full border-[3px] border-accent bg-white" /> Gateway
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-accent ring-2 ring-white" /> Entrepôt
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full border-2 border-ink bg-white" /> Port, aéroport
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-accent" /> Client (taille = tonnage)
            </span>
            {transb && (
              <span className="inline-flex items-center gap-1.5">
                <svg width="12" height="12" viewBox="0 0 48 48" aria-hidden>
                  <path d="M24 4 44 24 24 44 4 24z" fill="#0F1B2D" />
                  <path d="M24 16 32 24 24 32 16 24z" fill="white" />
                </svg>
                Transbordement
              </span>
            )}
          </span>
          <button onClick={onToggle} className="ml-auto rounded-md px-1.5 py-0.5 text-[11.5px] font-medium text-muted hover:bg-line-soft hover:text-ink" aria-label="Masquer la légende">
            Masquer
          </button>
        </div>
      ) : (
        <button onClick={onToggle} className="px-3 py-2 text-[12px] font-semibold text-ink">
          Légende
        </button>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Panneau de pilotage
// ---------------------------------------------------------------------------

function Metric({ k, v, o, tone }: { k: string; v: React.ReactNode; o?: Origin; tone?: 'alert' | 'accent' }) {
  return (
    <div className="min-w-0">
      <div className="flex items-start gap-1 text-[10.5px] leading-tight text-muted">
        <span>{k}</span>
        {o && <OriginBadge o={o} />}
      </div>
      <div className={`mt-0.5 text-[13px] font-semibold tnum ${tone === 'alert' ? 'text-alert' : tone === 'accent' ? 'text-accent-ink' : 'text-ink'}`}>{v}</div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Scénarios
// ---------------------------------------------------------------------------

export type RefId = 'aujourdhui' | ScenarioId
export const NOM_REF: Record<RefId, string> = { aujourdhui: 'Aujourd’hui', stress: 'Stress', central: 'Central', favorable: 'Favorable' }
const CARTES: { id: RefId; resume: string }[] = [
  { id: 'aujourdhui', resume: 'Envois directs par avion' },
  ...SCENARIOS.map((s) => ({ id: s.id as RefId, resume: s.resume })),
]

/** Budget d'une référence : « Aujourd'hui » = budget du sujet, sans écart. */
export function budgetDe(r: RefId): Budget {
  const v = budget(LEVIERS_V9)
  if (r !== 'aujourdhui') return budget(PRESETS[r])
  const sujet = v.sujet
  return {
    ...v,
    afrique: { avant: v.afrique.avant, apres: v.afrique.avant, delta: 0 },
    inde: { avant: v.inde.avant, apres: v.inde.avant, delta: 0 },
    total: sujet,
    marge: sujet - v.plafond,
    gainPct: 0,
    tonnesMer: { afrique: 0, inde: 0 },
  }
}

// ---------------------------------------------------------------------------
// Personnalisation : leviers pertinents, bornés aux valeurs connues
// ---------------------------------------------------------------------------

const pctSigne = (v: number) => (Math.abs(v - 1) < 1e-9 ? 'prix central' : `${signed((v - 1) * 100, 0)} %`)

interface Def {
  id: LevierId
  titre: string
  aide: string
  fmt: (v: number) => string
  step: number
}

const CHOIX: Def[] = [
  { id: 'merAfrique', titre: 'Part par mer · Afrique', aide: 'Tonnage Afrique envoyé par conteneur vers Durban et Pointe-Noire, le reste par avion.', fmt: (v) => pct(v), step: 0.01 },
  { id: 'merInde', titre: 'Part par mer · Inde', aide: 'Tonnage Inde envoyé par conteneur vers Nhava Sheva, le reste par avion vers Mumbai.', fmt: (v) => pct(v), step: 0.01 },
  { id: 'surfaceM2', titre: 'Surface louée · Bhiwandi', aide: `Besoin à 5 ans : ${int(B.inde.surface.besoin_m2_an5)} m². Plus de surface = plus de loyer.`, fmt: (v) => m2(v), step: 10 },
]
const MARCHE: Def[] = [
  { id: 'fretMer', titre: 'Prix du fret maritime', aide: 'Taux Shanghai → Durban, Pointe-Noire et Nhava Sheva.', fmt: pctSigne, step: 0.01 },
  { id: 'remiseAir', titre: 'Remise du contrat aérien', aide: 'Remise obtenue sur le fret aérien principal grâce aux envois groupés.', fmt: (v) => pct(v), step: 0.005 },
  { id: 'tarifsRegion', titre: 'Tarifs régionaux avion et route', aide: 'Au départ des gateways vers les 24 pays africains.', fmt: pctSigne, step: 0.01 },
  { id: 'coutHub', titre: 'Coût de passage au hub', aide: 'Manutention et stockage dans les deux gateways.', fmt: (v) => `${num(v)} €/kg`, step: 0.005 },
  { id: 'valeurCarte', titre: 'Valeur d’une carte en stock', aide: 'Capital immobilisé pendant le transport par mer (coût du capital 8 % par an).', fmt: (v) => `${num(v)} €`, step: 0.01 },
  { id: 'fixesInde', titre: 'Coûts fixes de Bhiwandi', aide: 'Loyer, exploitation par le 3PL et logiciel WMS (à 1 400 m²).', fmt: (v) => meur(v), step: 0.005 },
]

function LevierRow({ def, l, onChange }: { def: Def; l: Leviers; onChange: (id: LevierId, v: number) => void }) {
  const ref = PRESETS[l.base]
  const v = l[def.id]
  const modifie = Math.abs(v - ref[def.id]) > 1e-9
  const effet = budget(l).total - budget({ ...l, [def.id]: ref[def.id] }).total
  const points = SCENARIOS.map((s) => ({ at: PRESETS[s.id][def.id], label: s.label, actif: s.id === l.base }))
  const distincts = new Set(points.map((p) => p.at.toFixed(6))).size === 3
  const pos = (x: number) => (x - BORNES[def.id].min) / (BORNES[def.id].max - BORNES[def.id].min)
  const serres = distincts && Math.min(...points.flatMap((a) => points.filter((b) => b !== a).map((b) => Math.abs(pos(a.at) - pos(b.at))))) < 0.25
  const ticks = distincts ? points.map((p) => ({ ...p, label: serres ? p.label[0] : p.label })) : undefined
  const alerte = def.id === 'merAfrique' && statutMerAfrique(l.merAfrique, l) === 'alerte'
  const seuil = seuilMer(l)
  return (
    <div className="border-t border-line-soft px-5 py-3.5 first:border-t-0">
      <div className="flex items-baseline justify-between gap-3">
        <div className="flex min-w-0 items-center gap-1.5">
          <h4 className="truncate text-[12.5px] font-semibold text-ink">{def.titre}</h4>
          <OriginBadge o={modifie ? 'SIM' : def.id === 'merAfrique' || def.id === 'merInde' || def.id === 'surfaceM2' ? 'C' : 'H'} />
        </div>
        <span className={`shrink-0 text-[14px] font-semibold tnum ${modifie ? 'text-accent-ink' : 'text-ink'}`}>{def.fmt(v)}</span>
      </div>
      <p className="mt-0.5 text-[11.5px] leading-snug text-muted">{def.aide}</p>
      <div className="mt-1">
        <Slider
          compact={!!ticks}
          value={v}
          min={BORNES[def.id].min}
          max={BORNES[def.id].max}
          step={def.step}
          onChange={(x) => onChange(def.id, x)}
          baseline={ref[def.id]}
          baselineLabel={`${NOM_REF[l.base]} ${def.fmt(ref[def.id])}`}
          ticks={ticks}
          format={def.fmt}
          ariaLabel={def.titre}
          alert={alerte}
        />
      </div>
      {(Math.abs(effet) >= 0.0005 || alerte) && (
        <div className={`mt-1 text-[11.5px] tnum ${alerte ? 'text-alert' : effet > 0 ? 'text-alert' : 'text-accent-ink'}`}>
          {Math.abs(effet) >= 0.0005 && <>Effet sur le budget : {signed(effet)} M€ par rapport à {NOM_REF[l.base]}</>}
          {alerte && <span className="block">{seuil >= 1 ? 'Avec ces hypothèses, les gateways ne sont jamais rentables.' : `Sous ${pct(seuil)}, les gateways coûtent plus que l’existant.`}</span>}
        </div>
      )}
    </div>
  )
}

function Groupe({ titre, defs, l, onChange, ouvert, onToggle }: { titre: string; defs: Def[]; l: Leviers; onChange: (id: LevierId, v: number) => void; ouvert: boolean; onToggle: () => void }) {
  const n = defs.filter((d) => Math.abs(l[d.id] - PRESETS[l.base][d.id]) > 1e-9).length
  return (
    <div className="border-t border-line">
      <button onClick={onToggle} aria-expanded={ouvert} className="flex w-full items-center justify-between px-5 py-3 text-left hover:bg-[#FBFBFC]">
        <span className="text-[12.5px] font-semibold text-ink">
          {titre} <span className="font-normal text-muted">· {defs.length} curseurs</span>
        </span>
        <span className="flex items-center gap-2">
          {n > 0 && <span className="rounded-full bg-accent-soft px-1.5 py-[1px] text-[10.5px] font-semibold text-accent-ink">{n} modifié{n > 1 ? 's' : ''}</span>}
          <ChevronDown size={14} className={`text-muted transition-transform duration-200 ${ouvert ? 'rotate-180' : ''}`} />
        </span>
      </button>
      {ouvert && (
        <div>
          {defs.map((d) => (
            <LevierRow key={d.id} def={d} l={l} onChange={onChange} />
          ))}
        </div>
      )}
    </div>
  )
}

function Ecarts({ b, r, l, avant }: { b: Budget; r: RefId; l: Leviers; avant: boolean }) {
  const rb = budgetDe(r)
  const seuilRef = r === 'aujourdhui' ? null : seuilMer(PRESETS[r])
  const seuil = seuilMer(l)
  const lignes: { k: string; a: string; c: string; d: number; unite: string; inverse?: boolean }[] = [
    { k: 'Budget', a: num(rb.total), c: num(b.total), d: b.total - rb.total, unite: 'M€' },
    { k: 'Coût Afrique', a: num(rb.afrique.apres), c: num(b.afrique.apres), d: b.afrique.apres - rb.afrique.apres, unite: 'M€' },
    { k: 'Coût Inde', a: num(rb.inde.apres, 3), c: num(b.inde.apres, 3), d: b.inde.apres - rb.inde.apres, unite: 'M€' },
    {
      k: 'Tonnage par mer',
      a: int(rb.tonnesMer.afrique + rb.tonnesMer.inde),
      c: int(b.tonnesMer.afrique + b.tonnesMer.inde),
      d: b.tonnesMer.afrique + b.tonnesMer.inde - rb.tonnesMer.afrique - rb.tonnesMer.inde,
      unite: 't',
      inverse: true,
    },
  ]
  const fmtSeuil = (x: number | null) => (x == null ? '—' : x >= 1 ? 'jamais' : pct(x))
  return (
    <div className="border-t border-line px-5 py-4">
      <div className="eyebrow">Différences avec {NOM_REF[r]}</div>
      <table className="mt-2 w-full text-[12px] tnum">
        <thead>
          <tr className="text-[10.5px] text-faint">
            <th className="py-1 text-left font-normal" />
            <th className="py-1 text-right font-normal">{NOM_REF[r]}</th>
            <th className="py-1 text-right font-normal">Affiché</th>
            <th className="py-1 text-right font-normal">Écart</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((x) => {
            const bon = x.inverse ? x.d > 0 : x.d < 0
            const nul = Math.abs(x.d) < (x.unite === 't' ? 0.5 : 0.0005)
            return (
              <tr key={x.k} className="border-t border-line-soft">
                <td className="py-1.5 text-muted">{x.k}</td>
                <td className="py-1.5 text-right text-ink-2">{x.a}</td>
                <td className="py-1.5 text-right font-semibold text-ink">{x.c}</td>
                <td className={`py-1.5 text-right font-semibold ${nul ? 'text-faint' : bon ? 'text-accent-ink' : 'text-alert'}`}>
                  {nul ? '=' : x.unite === 't' ? `${x.d > 0 ? '+' : '−'}${int(Math.abs(x.d))} t` : signed(x.d)}
                </td>
              </tr>
            )
          })}
          {!avant && r !== 'aujourdhui' && (
          <tr className="border-t border-line-soft">
            <td className="py-1.5 text-muted">Point mort mer Afrique</td>
            <td className="py-1.5 text-right text-ink-2">{fmtSeuil(seuilRef)}</td>
            <td className="py-1.5 text-right font-semibold text-ink">{fmtSeuil(seuil)}</td>
            <td />
          </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

/** Les trois faces de l'arbitrage : coût, délai, carbone. Chaque valeur ouvre son calcul. */
function Arbitrage({ l, base }: { l: Leviers; base: Leviers }) {
  const b = budget(l)
  const d = delais(l)
  const c = carbone(l)
  const bb = budget(base)
  const db = delais(base)
  const cb = carbone(base)
  const modifie = !memesLeviers(l, base)
  const ecart = (v: number, ref: number, f: (x: number) => string, bon: 'bas' | 'haut' = 'bas') => {
    if (!modifie || Math.abs(v - ref) < 1e-6) return null
    const mieux = bon === 'bas' ? v < ref : v > ref
    return <span className={`text-[10.5px] font-semibold tnum ${mieux ? 'text-accent-ink' : 'text-alert'}`}>{f(v - ref)}</span>
  }
  const cases = [
    {
      id: 'budget' as const,
      k: 'Coût',
      v: `−${num(b.sujet - b.total)}`,
      u: 'M€',
      d: ecart(b.total, bb.total, (x) => `${signed(x)} M€`),
      n: `${pct((b.sujet - b.total) / b.sujet, 1)} du budget`,
    },
    {
      id: 'delai' as const,
      k: 'Délai Afrique',
      v: num(d.afrique, 0),
      u: 'jours',
      d: ecart(d.afrique, db.afrique, (x) => `${signed(x, 0)} j`),
      n: `avion : ${num(d.afriqueAvion, 0)} j`,
    },
    {
      id: 'carbone' as const,
      k: 'Carbone',
      v: num(c.total / 1000, 1),
      u: 'kt CO2e',
      d: ecart(c.total, cb.total, (x) => `${signed(x / 1000, 1)} kt`),
      n: `${pctSigned(c.total / c.avant - 1)} vs avant`,
    },
  ]
  return (
    <div className="mt-4 border-t border-line-soft pt-3">
      <div className="flex items-baseline justify-between">
        <span className="eyebrow !text-[10px]">Coût · délai · carbone</span>
        <span className="text-[10.5px] text-faint">cliquez pour le calcul</span>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {cases.map((x) => (
          <Explicable key={x.id} id={x.id} etiquette="Calcul" className="block w-full">
            <span className="block w-full rounded-[10px] border border-line px-2.5 py-2 transition-colors duration-150 group-hover/ex:border-accent-line group-hover/ex:bg-accent-soft/40">
              <span className="block text-[10.5px] text-muted">{x.k}</span>
              <span className="mt-0.5 flex items-baseline gap-1">
                <AnimatedNumber value={Number(x.v.replace('−', '-').replace(',', '.'))} format={(v) => (x.id === 'budget' ? `−${num(Math.abs(v))}` : num(v, x.id === 'carbone' ? 1 : 0))} className="font-display text-[19px] font-semibold leading-none tracking-[-0.02em] text-ink" />
                <span className="text-[10.5px] text-muted">{x.u}</span>
              </span>
              <span className="mt-1 flex min-h-[14px] items-center justify-between gap-1 text-[10.5px] text-faint">
                <span className="truncate">{x.n}</span>
                {x.d}
              </span>
            </span>
          </Explicable>
        ))}
      </div>
    </div>
  )
}

function Panneau({ schema, setSchema, cible, setCible }: { schema: Schema; setSchema: (s: Schema) => void; cible: RefId | null; setCible: (r: RefId | null) => void }) {
  const { leviers: l, setLevier, setScenario, retablir, focus, enregistrer, saved } = useSim()
  const [courbe, setCourbe] = useState(false)
  const [ouvert, setOuvert] = useState<{ choix: boolean; marche: boolean }>({ choix: true, marche: false })
  const b = budget(l)
  const avant = schema === 'avant'
  const modifie = !estPreset(l)
  const actif: RefId = avant ? 'aujourdhui' : l.base
  const deja = saved.some((x) => memesLeviers(x.leviers, l))
  const total = avant ? B.budget_sujet.total : b.total
  const refAff = cible && (cible !== actif || (modifie && !avant)) ? cible : modifie && !avant ? l.base : null
  const rb = refAff ? budgetDe(refAff) : null
  const seuil = seuilMer(l)
  const base = PRESETS[l.base]
  const bb = budget(base)

  const choisir = (id: RefId) => {
    if (id === 'aujourdhui') setSchema('avant')
    else {
      setSchema('apres')
      setScenario(id)
    }
    if (cible === id) setCible(null)
  }
  const changer = (id: LevierId, v: number) => {
    if (!cible) setCible(l.base)
    setLevier(id, v)
  }

  const curve: CurveProps & { title: string } =
    focus === 'merInde'
      ? {
          title: 'Gain Inde selon la part par mer',
          yLabel: 'gain M€ / an',
          points: COURBES.indeGainMer.map((p) => ({ x: p.x, y: -budget({ ...l, merInde: p.x }).inde.delta })),
          dossier: estPreset(l) && l.base === 'central' ? COURBES.indeGainMer : [],
          current: { x: l.merInde, y: -b.inde.delta },
          baseline: { x: base.merInde, y: -bb.inde.delta },
          fx: (v) => pct(v),
          fy: (v) => meur(v, 3),
        }
      : focus === 'surfaceM2'
        ? {
            title: 'Gain Inde selon la surface louée',
            yLabel: 'gain M€ / an',
            points: COURBES.indeGainSurface.map((p) => ({ x: p.x, y: -budget({ ...l, surfaceM2: p.x }).inde.delta })),
            dossier: estPreset(l) && l.base === 'central' ? COURBES.indeGainSurface : [],
            current: { x: l.surfaceM2, y: -b.inde.delta },
            baseline: { x: base.surfaceM2, y: -bb.inde.delta },
            fx: (v) => m2(v),
            fy: (v) => meur(v, 3),
          }
        : {
            title: 'Coût Afrique selon la part par mer',
            yLabel: 'M€ / an',
            points: COURBES.afriqueCout.map((p) => ({ x: p.x, y: afriqueApres(p.x, l) })),
            current: { x: l.merAfrique, y: b.afrique.apres },
            baseline: { x: base.merAfrique, y: bb.afrique.apres },
            fx: (v) => pct(v),
            fy: (v) => meur(v),
            refY: { y: b.afrique.avant, label: `aujourd'hui ${num(b.afrique.avant)}` },
            ...(seuil < 1 ? { alertX: { x: seuil, label: `seuil ${pct(seuil)}` } } : {}),
          }

  return (
    <aside className="card flex min-h-0 flex-col overflow-hidden" aria-label="Scénarios">
      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* ---- choix du scénario ---- */}
        <div className="px-5 pb-4 pt-5">
          <div className="eyebrow">Scénario</div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {CARTES.map((c) => {
              const cb = budgetDe(c.id)
              const on = actif === c.id
              const over = cb.total > cb.plafond
              return (
                <button
                  key={c.id}
                  onClick={() => choisir(c.id)}
                  aria-pressed={on}
                  className={`rounded-[10px] border px-3 py-2 text-left transition-colors duration-150 ${on ? 'border-accent bg-accent-soft' : 'border-line hover:border-faint hover:bg-[#FBFBFC]'}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className={`text-[12.5px] font-semibold ${on ? 'text-accent-ink' : 'text-ink'}`}>{NOM_REF[c.id]}</span>
                    {on && modifie && !avant && <span className="rounded-full bg-white px-1.5 text-[10px] font-semibold text-accent-ink">modifié</span>}
                    {c.id === 'central' && !(on && modifie) && <span className="text-[10px] font-medium text-faint">dossier</span>}
                  </div>
                  <div className={`mt-0.5 font-display text-[19px] font-semibold leading-tight tracking-[-0.02em] tnum ${over ? 'text-alert' : 'text-ink'}`}>
                    {num(cb.total)} <span className="text-[11px] font-medium text-muted">M€</span>
                  </div>
                  <div className="truncate text-[10.5px] text-muted" title={c.resume}>
                    {c.resume}
                  </div>
                </button>
              )
            })}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="text-[11.5px] text-muted">Comparer sur la carte</span>
            <select
              value={cible ?? ''}
              onChange={(e) => setCible((e.target.value || null) as RefId | null)}
              className="h-7 rounded-[7px] border border-line bg-white px-2 text-[12px] font-medium text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
              aria-label="Scénario de comparaison"
            >
              <option value="">Aucune comparaison</option>
              {CARTES.filter((c) => c.id !== actif || (modifie && !avant)).map((c) => (
                <option key={c.id} value={c.id}>
                  avec {NOM_REF[c.id]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* ---- résultat ---- */}
        <div className="border-t border-line px-5 py-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="eyebrow">{avant ? 'Budget du sujet' : modifie ? `${NOM_REF[l.base]} personnalisé` : `Scénario ${NOM_REF[l.base].toLowerCase()}`}</div>
              <div className="mt-1 flex items-end gap-1.5">
                <Explicable id="budget" l={avant ? undefined : l}>
                  <AnimatedNumber
                    value={total}
                    format={(v) => num(v)}
                    className={`font-display text-[40px] font-semibold leading-[0.95] tracking-[-0.035em] ${!avant && b.marge > 0 ? 'text-alert' : 'text-ink'}`}
                  />
                </Explicable>
                <span className="mb-1 font-display text-[15px] font-medium text-muted">M€</span>
                <span className="mb-1.5 ml-1">
                  <OriginBadge o={avant ? 'S' : modifie ? 'SIM' : 'D'} />
                </span>
              </div>
            </div>
            <div className="mb-1 flex flex-col items-end gap-1.5 text-[11.5px]">
              {!avant && (
                <span className={`rounded-full px-2 py-0.5 font-semibold tnum ${b.marge > 0 ? 'bg-alert-soft text-alert' : 'bg-accent-soft text-accent-ink'}`}>
                  {b.marge > 0 ? `+${num(b.marge)} au-dessus` : `${num(-b.marge)} sous`} le plafond
                </span>
              )}
              {rb && (
                <span className="rounded-full border border-dashed border-faint/80 px-2 py-0.5 text-ink-2 tnum">
                  {NOM_REF[refAff!]} {num(rb.total)} <span className={total > rb.total ? 'text-alert' : 'text-accent-ink'}>· {signed(total - rb.total)}</span>
                </span>
              )}
            </div>
          </div>
          {!avant && (
            <div className="mt-4">
              <Bridge
                compact
                sujet={b.sujet}
                plafond={b.plafond}
                v={{ afrique: b.afrique.delta, inde: b.inde.delta, total: b.total }}
                ghost={rb ? { afrique: rb.afrique.delta, inde: rb.inde.delta, total: rb.total } : undefined}
              />
              <Arbitrage l={l} base={base} />
            </div>
          )}
        </div>

        {refAff && <Ecarts b={avant ? budgetDe('aujourdhui') : b} r={refAff} l={l} avant={avant} />}

        {avant ? (
          <div className="border-t border-line px-5 py-5">
            <div className="grid grid-cols-2 gap-4">
              <Metric k="Envois directs Afrique / an" v={int(B.afrique.totaux.envois_an_actuel)} o="S" />
              <Metric k="Poids moyen par envoi" v={`${int(B.afrique.totaux.kg_par_envoi_actuel)} kg`} o="D" />
              <Metric k="Villes indiennes sans relais" v={String(B.inde.villes.length)} o="S" />
              <Metric k="Coût Afrique · Inde" v={`${num(b.afrique.avant)} · ${num(b.inde.avant, 3)} M€`} o="S" />
            </div>
            <p className="mt-5 text-[12.5px] leading-relaxed text-ink-2">
              Chaque pays et chaque ville est livré en direct par avion depuis Shanghai. Choisissez un scénario pour voir les gateways et l’entrepôt de Bhiwandi, ou
              comparez-le à aujourd’hui sur la carte.
            </p>
          </div>
        ) : (
          <>
            <div className="border-t border-line px-5 pb-1 pt-4">
              <div className="flex items-baseline justify-between">
                <div className="eyebrow">Personnaliser le scénario</div>
                {modifie && (
                  <button onClick={retablir} className="inline-flex items-center gap-1 text-[11.5px] font-medium text-accent hover:underline">
                    <RotateCcw size={11} /> Rétablir {NOM_REF[l.base]}
                  </button>
                )}
              </div>
              <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
                Chaque curseur reste entre les valeurs favorable et stress du modèle V7. Cliquez un repère pour y revenir.
              </p>
            </div>
            <div className="mt-3">
              <Groupe titre="Choix logistiques" defs={CHOIX} l={l} onChange={changer} ouvert={ouvert.choix} onToggle={() => setOuvert((o) => ({ ...o, choix: !o.choix }))} />
              <Groupe titre="Hypothèses de marché" defs={MARCHE} l={l} onChange={changer} ouvert={ouvert.marche} onToggle={() => setOuvert((o) => ({ ...o, marche: !o.marche }))} />
            </div>
            <div className="border-t border-line px-5 py-4">
              <p className="text-[12.5px] leading-relaxed text-ink-2">{lectureBudget(b, l)}</p>
              <button onClick={() => setCourbe((v) => !v)} className="mt-3 inline-flex items-center gap-1 text-[12px] font-medium text-accent" aria-expanded={courbe}>
                <ChevronDown size={14} className={`transition-transform duration-200 ${courbe ? 'rotate-180' : ''}`} />
                {courbe ? 'Masquer la courbe' : `Courbe : ${curve.title.toLowerCase()}`}
              </button>
              {courbe && (
                <div className="mt-2">
                  <Curve {...curve} />
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {!avant && (
        <div className="flex items-center justify-between border-t border-line bg-[#FBFBFC] px-4 py-2.5">
          <button
            onClick={() => enregistrer()}
            disabled={!modifie || deja}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[12px] font-medium text-accent hover:bg-accent-soft disabled:cursor-default disabled:text-faint disabled:hover:bg-transparent"
            title="Enregistrer ce scénario personnalisé pour le comparer (S)"
          >
            <Bookmark size={13} /> {deja ? 'Enregistré' : 'Enregistrer'}
            <kbd className="rounded border border-line px-1 text-[10px] leading-[14px] text-faint">S</kbd>
          </button>
          <span className="text-[11px] text-faint">{modifie ? `${leviersModifies(l).length} levier${leviersModifies(l).length > 1 ? 's' : ''} modifié${leviersModifies(l).length > 1 ? 's' : ''}` : 'Valeurs du modèle'}</span>
        </div>
      )}
    </aside>
  )
}

// ---------------------------------------------------------------------------
// Écran
// ---------------------------------------------------------------------------

const COUCHES: [keyof Visible, string][] = [
  ['mer', 'Mer'],
  ['air', 'Avion'],
  ['route', 'Route'],
  ['sites', 'Sites'],
  ['pays', 'Clients'],
  ['vehicules', 'Véhicules'],
]

/** Coordonnées d'un point désigné par la cellule de crise. */
function positionPoint(id: string): LonLat | undefined {
  if (SITE[id]) return SITE[id].at
  if (id.startsWith('n:')) return NOEUDS[id.slice(2)]?.at
  if (id.startsWith('pays:')) return finDe(id.slice(5))
  if (id.startsWith('ville:')) return VILLES_IN[id.slice(6)]
  return undefined
}

export default function MapScreen() {
  const { leviers: l, choc, setTab } = useSim()
  const [visible, setVisible] = useState<Visible>({ mer: true, air: true, route: true, sites: true, pays: true, vehicules: true })
  const [vue, setVue] = useState<Vue>('monde')
  const [schema, setSchema] = useState<Schema>('apres')
  const [cible, setCible] = useState<RefId | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [legende, setLegende] = useState(true)
  const d = useMemo(() => (selected ? details(selected, l) : null), [selected, l])
  const chocActif = choc.valide && valid(choc.risk, choc.params) && choc.risk !== 'R7' ? { risk: choc.risk } : null

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSelected(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const open = !!d
  // Alerte analysée par la cellule de crise.
  const crise = useCrise()
  const criseCarte = useMemo(() => {
    const r = crise.resultat
    if (!crise.surCarte || !r || !r.points_touches.length) return null
    const points = r.points_touches
      .map((id) => ({ at: positionPoint(id), texte: `Alerte · ${POINTS.find((p) => p.id === id)?.nom ?? id}` }))
      .filter((p): p is { at: LonLat; texte: string } => !!p.at)
    return points.length ? { points, flux: crise.propagation?.flux ?? [] } : null
  }, [crise.surCarte, crise.resultat, crise.propagation])

  // Scénario de comparaison : dessiné en gris sous le scénario affiché.
  const actif: RefId = schema === 'avant' ? 'aujourdhui' : l.base
  const refId: RefId | null = cible && (cible !== actif || (!estPreset(l) && schema === 'apres')) ? cible : null
  const reference = useMemo(
    () =>
      refId
        ? {
            nom: NOM_REF[refId],
            flows: flows(refId === 'aujourdhui' ? LEVIERS_V9 : PRESETS[refId], refId === 'aujourdhui' ? 'avant' : 'apres'),
            memeReseau: (refId === 'aujourdhui') === (schema === 'avant'),
          }
        : null,
    [refId, schema],
  )
  const avoid = useCallback(
    (W: number, H: number) => [
      { x: 0, y: 0, w: 600, h: 54 },
      { x: W - (open ? DRAWER_W + 24 : 12) - 236, y: open ? 46 : 0, w: 248, h: 54 },
      legende ? { x: 0, y: H - PAD_LEGENDE, w: W, h: PAD_LEGENDE } : { x: 0, y: H - 52, w: 120, h: 52 },
      ...(open ? [{ x: W - DRAWER_W - 16, y: 0, w: DRAWER_W + 16, h: H }] : []),
    ],
    [open, legende],
  )

  return (
    <div className="grid h-[calc(100vh-96px)] min-h-[680px] grid-cols-1 gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
      <Panneau schema={schema} setSchema={setSchema} cible={cible} setCible={setCible} />

      <div className="card relative min-h-[520px] overflow-hidden !rounded-[14px]">
        <MapCanvas
          leviers={l}
          schema={schema}
          visible={visible}
          vue={vue}
          selected={selected}
          onSelect={setSelected}
          padRight={d ? DRAWER_W : 0}
          padLeft={0}
          padBottom={legende ? PAD_LEGENDE : 40}
          avoid={avoid}
          choc={chocActif}
          reference={reference}
          crise={criseCarte}
        />

        {/* couches */}
        <div className="absolute left-3 top-3 z-10 flex flex-wrap items-center gap-0.5 rounded-[10px] bg-white p-[3px] shadow-[0_0_0_1px_rgba(15,27,45,.06),0_4px_16px_-10px_rgba(15,27,45,.3)]">
          {COUCHES.map(([k, lab]) => (
            <button
              key={k}
              aria-pressed={visible[k]}
              onClick={() => setVisible((v) => ({ ...v, [k]: !v[k] }))}
              className={`inline-flex h-8 items-center gap-1.5 rounded-[8px] px-2.5 text-[12.5px] font-medium transition-colors duration-150 ${visible[k] ? 'bg-accent-soft text-accent-ink' : 'text-faint hover:text-ink-2'}`}
            >
              {visible[k] ? <Eye size={13} /> : <EyeOff size={13} />}
              {lab}
            </button>
          ))}
        </div>

        {/* vues */}
        <div className="absolute z-10 transition-[right,top] duration-200" style={{ right: d ? DRAWER_W + 24 : 12, top: d ? 58 : 12 }}>
          <Segmented
            layoutId="vue-pill"
            size="sm"
            value={vue}
            onChange={setVue}
            options={[
              { id: 'monde', label: 'Monde' },
              { id: 'afrique', label: 'Afrique' },
              { id: 'inde', label: 'Inde' },
            ]}
          />
        </div>

        {/* comparaison */}
        {reference && (
          <div className="absolute bottom-[104px] left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-line bg-white py-1 pl-3 pr-1 text-[12px] text-ink-2 shadow-[0_4px_16px_-10px_rgba(15,27,45,.3)]">
            <span className="inline-block h-[6px] w-6 rounded-full bg-ink/20" />
            <span>
              En gris : <span className="font-semibold text-ink">{reference.nom}</span>
              {reference.memeReseau ? ' · bulles = écarts de tonnage' : ''}
            </span>
            <button onClick={() => setCible(null)} aria-label="Arrêter la comparaison" className="rounded-full p-1 text-muted hover:bg-line-soft hover:text-ink">
              <X size={13} />
            </button>
          </div>
        )}

        {/* alerte analysée */}
        {criseCarte && crise.resultat && schema === 'apres' && (
          <div style={{ top: chocActif ? 100 : 60 }} className="absolute left-1/2 z-10 flex max-w-[min(560px,calc(100%-24px))] -translate-x-1/2 items-center gap-2 rounded-full border border-alert/30 bg-white py-1 pl-3 pr-1 text-[12px] shadow-[0_4px_16px_-10px_rgba(15,27,45,.3)]">
            <TriangleAlert size={13} className="shrink-0 text-alert" />
            <button onClick={() => setTab('disruption')} className="min-w-0 truncate text-left text-ink-2 hover:text-ink">
              <span className="font-semibold text-alert">{crise.resultat.risque === 'hors_dossier' ? 'Alerte' : crise.resultat.risque}</span> · {crise.resultat.titre}
              {crise.propagation ? <span className="text-muted tnum"> · {int(crise.propagation.tonnes)} t/an exposées</span> : null}
            </button>
            <button onClick={() => crise.setSurCarte(false)} aria-label="Masquer l’alerte" className="shrink-0 rounded-full p-1 text-muted hover:bg-line-soft hover:text-ink">
              <X size={13} />
            </button>
          </div>
        )}

        {/* choc actif */}
        {chocActif && (
          <button
            onClick={() => setTab('disruption')}
            className="absolute left-1/2 top-14 z-10 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-alert/30 bg-white px-3 py-1.5 text-[12px] font-medium text-alert shadow-[0_4px_16px_-10px_rgba(15,27,45,.3)]"
          >
            <TriangleAlert size={13} />
            Choc actif : {RISKS[chocActif.risk].court} · S{choc.params.debut} → S{Math.min(52, (choc.params.debut ?? 1) + (choc.params.duree ?? 1) - 1)}
          </button>
        )}

        <Legende open={legende} onToggle={() => setLegende((v) => !v)} right={d ? DRAWER_W + 24 : 12} transb={schema === 'apres'} />
        <AnimatePresence>{d && <Drawer key={selected} d={d} onClose={() => setSelected(null)} />}</AnimatePresence>
        <div className="pointer-events-none absolute bottom-1 right-3 z-0 text-[10px] text-faint/80">Fond Natural Earth · mer : réseau searoute · routes : Natural Earth</div>
      </div>
    </div>
  )
}
