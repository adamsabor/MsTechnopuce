import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Bookmark, ChevronDown, Eye, EyeOff, RotateCcw, TriangleAlert, X } from 'lucide-react'
import { B, BORNES, COURBES, LEVIERS_V9, M7, budget, indeGain, statutMerAfrique, type Origin } from '../engine'
import { RISKS, valid } from '../disruption'
import { int, m2, meur, num, pct, signed } from '../format'
import { isBaseline, useSim, type LevierId } from '../store'
import { details, type Details } from '../sites'
import { MapCanvas, type Visible, type Vue } from '../components/MapCanvas'
import { Segmented } from '../components/Segmented'
import { Slider } from '../components/Slider'
import { AnimatedNumber } from '../components/AnimatedNumber'
import { OriginBadge } from '../components/OriginBadge'
import { Bridge } from '../components/Bridge'
import { Curve, type CurveProps } from '../components/Curve'
import { lectureBudget } from '../copy'
import type { Schema } from '../flows'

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

function Levier({
  id,
  titre,
  valeur,
  children,
  metrics,
  note,
}: {
  id: LevierId
  titre: string
  valeur: string
  children: React.ReactNode
  metrics: React.ReactNode
  note?: React.ReactNode
}) {
  const focus = useSim((s) => s.focus)
  const setFocus = useSim((s) => s.setFocus)
  return (
    <section onPointerDown={() => setFocus(id)} onFocusCapture={() => setFocus(id)} className="relative border-t border-line px-5 py-4">
      <div className={`absolute left-0 top-4 h-8 w-[3px] rounded-r-full bg-accent transition-opacity duration-200 ${focus === id ? 'opacity-100' : 'opacity-0'}`} />
      <div className="flex items-baseline justify-between">
        <div className="flex items-center gap-1.5">
          <h3 className="text-[13px] font-semibold text-ink">{titre}</h3>
          <OriginBadge o="C" />
        </div>
        <span className="font-display text-[22px] font-semibold tracking-[-0.02em] text-ink tnum">{valeur}</span>
      </div>
      <div className="-mt-1">{children}</div>
      <div className="mt-2 grid grid-cols-3 gap-3">{metrics}</div>
      {note}
    </section>
  )
}

function Panneau({ schema, setSchema }: { schema: Schema; setSchema: (s: Schema) => void }) {
  const { leviers: l, setLevier, reset, focus, enregistrer, saved } = useSim()
  const [courbe, setCourbe] = useState(false)
  const b = budget(l)
  const v9 = useMemo(() => budget(LEVIERS_V9), [])
  const atBase = isBaseline(l)
  const deja = saved.some((x) => (Object.keys(l) as LevierId[]).every((k) => Math.abs(x.leviers[k] - l[k]) < 1e-9))
  const af = statutMerAfrique(l.merAfrique)
  const seuil = B.afrique.part_mer.seuil_critique
  const avant = schema === 'avant'
  const total = avant ? B.budget_sujet.total : b.total
  const effetSurface = indeGain(l.merInde, l.surfaceM2) - indeGain(l.merInde, LEVIERS_V9.surfaceM2)

  const curve: CurveProps & { title: string } =
    focus === 'merAfrique'
      ? {
          title: 'Coût Afrique selon la part par mer',
          yLabel: 'M€ / an',
          points: COURBES.afriqueCout,
          current: { x: l.merAfrique, y: b.afrique.apres },
          baseline: { x: LEVIERS_V9.merAfrique, y: v9.afrique.apres },
          fx: (v) => pct(v),
          fy: (v) => meur(v),
          refY: { y: b.afrique.avant, label: `aujourd'hui ${num(b.afrique.avant)}` },
          alertX: { x: seuil, label: `seuil ${pct(seuil)}` },
        }
      : focus === 'merInde'
        ? {
            title: 'Gain Inde selon la part par mer',
            yLabel: 'gain M€ / an',
            points: COURBES.indeGainMer.map((p) => ({ x: p.x, y: indeGain(p.x, l.surfaceM2) })),
            dossier: l.surfaceM2 === LEVIERS_V9.surfaceM2 ? COURBES.indeGainMer : [],
            current: { x: l.merInde, y: -b.inde.delta },
            baseline: { x: LEVIERS_V9.merInde, y: -v9.inde.delta },
            fx: (v) => pct(v),
            fy: (v) => meur(v, 3),
          }
        : {
            title: 'Gain Inde selon la surface louée',
            yLabel: 'gain M€ / an',
            points: COURBES.indeGainSurface.map((p) => ({ x: p.x, y: indeGain(l.merInde, p.x) })),
            dossier: l.merInde === LEVIERS_V9.merInde ? COURBES.indeGainSurface : [],
            current: { x: l.surfaceM2, y: -b.inde.delta },
            baseline: { x: LEVIERS_V9.surfaceM2, y: -v9.inde.delta },
            fx: (v) => m2(v),
            fy: (v) => meur(v, 3),
          }

  return (
    <aside className="card flex min-h-0 flex-col overflow-hidden" aria-label="Pilotage">
      <div className="px-5 pb-4 pt-5">
        <Segmented
          layoutId="schema-pill"
          value={schema}
          onChange={setSchema}
          options={[
            { id: 'avant', label: 'Aujourd’hui' },
            { id: 'apres', label: 'Nouveau schéma' },
          ]}
        />
        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <div className="eyebrow">{avant ? 'Budget du sujet' : 'Budget simulé'}</div>
            <div className="mt-1 flex items-end gap-1.5">
              <AnimatedNumber
                value={total}
                format={(v) => num(v)}
                className={`font-display text-[44px] font-semibold leading-[0.95] tracking-[-0.035em] ${!avant && b.marge > 0 ? 'text-alert' : 'text-ink'}`}
              />
              <span className="mb-1 font-display text-[16px] font-medium text-muted">M€</span>
            </div>
          </div>
          {!avant && (
            <div className="mb-1 flex flex-col items-end gap-1.5 text-[12px]">
              <span className={`rounded-full px-2 py-0.5 font-semibold tnum ${b.marge > 0 ? 'bg-alert-soft text-alert' : 'bg-accent-soft text-accent-ink'}`}>
                {b.marge > 0 ? `+${num(b.marge)} au-dessus` : `${num(-b.marge)} sous`} le plafond
              </span>
              <span className="rounded-full border border-dashed border-faint/80 px-2 py-0.5 text-ink-2 tnum">
                V9 {num(v9.total)}{' '}
                <span className={atBase ? 'text-faint' : b.total > v9.total ? 'text-alert' : 'text-accent-ink'}>{atBase ? '· identique' : `· ${signed(b.total - v9.total)}`}</span>
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {avant ? (
          <div className="border-t border-line px-5 py-5">
            <div className="grid grid-cols-2 gap-4">
              <Metric k="Envois directs Afrique / an" v={int(B.afrique.totaux.envois_an_actuel)} o="S" />
              <Metric k="Poids moyen par envoi" v={`${int(B.afrique.totaux.kg_par_envoi_actuel)} kg`} o="D" />
              <Metric k="Villes indiennes sans relais" v={String(B.inde.villes.length)} o="S" />
              <Metric k="Tonnage par mer" v="0 t" o="S" />
              <Metric k="Coût Afrique" v={meur(b.afrique.avant)} o="S" />
              <Metric k="Coût Inde" v={meur(b.inde.avant, 3)} o="H" />
            </div>
            <p className="mt-5 text-[12.5px] leading-relaxed text-ink-2">
              Chaque pays et chaque ville est livré en direct par avion depuis Shanghai. Passez au nouveau schéma pour voir les gateways, l’entrepôt de Bhiwandi et régler les leviers.
            </p>
            <button onClick={() => setSchema('apres')} className="mt-4 inline-flex h-9 items-center rounded-[9px] bg-accent px-4 text-[13px] font-semibold text-white transition-colors hover:bg-accent-ink">
              Voir le nouveau schéma
            </button>
          </div>
        ) : (
          <>
            <div className="border-t border-line px-5 py-4">
              <Bridge compact sujet={b.sujet} plafond={b.plafond} v={{ afrique: b.afrique.delta, inde: b.inde.delta, total: b.total }} ghost={{ afrique: v9.afrique.delta, inde: v9.inde.delta, total: v9.total }} />
            </div>
            <Levier
              id="merAfrique"
              titre="Part par mer · Afrique"
              valeur={pct(l.merAfrique)}
              metrics={
                <>
                  <Metric k="Coût Afrique" v={<AnimatedNumber value={b.afrique.apres} format={(v) => meur(v)} />} o="D" />
                  <Metric k="vs aujourd’hui" v={<AnimatedNumber value={b.afrique.delta} format={(v) => `${signed(v)} M€`} />} tone={b.afrique.delta > 0 ? 'alert' : 'accent'} />
                  <Metric k="Par mer" v={`${int(b.tonnesMer.afrique)} t`} />
                </>
              }
              note={
                af === 'alerte' && (
                  <div className="mt-3 flex items-start gap-2 rounded-[9px] bg-alert-soft px-3 py-2 text-[12px] leading-relaxed text-alert">
                    <TriangleAlert size={14} className="mt-[2px] shrink-0" />
                    Sous {pct(seuil)}, les gateways coûtent plus que les envois actuels (point mort {pct(M7.afrique.seuil_rentabilite, 1)}).
                  </div>
                )
              }
            >
              <Slider
                value={l.merAfrique}
                min={BORNES.merAfrique.min}
                max={BORNES.merAfrique.max}
                step={0.01}
                onChange={(v) => setLevier('merAfrique', v)}
                baseline={LEVIERS_V9.merAfrique}
                baselineLabel={`V9 ${pct(LEVIERS_V9.merAfrique)}`}
                markers={[{ at: seuil, label: `seuil ${pct(seuil)}`, tone: 'alert' }]}
                format={(v) => pct(v)}
                ariaLabel="Part par mer Afrique"
                alert={af === 'alerte'}
              />
            </Levier>
            <Levier
              id="merInde"
              titre="Part par mer · Inde"
              valeur={pct(l.merInde)}
              metrics={
                <>
                  <Metric k="Gain Inde" v={<AnimatedNumber value={-b.inde.delta} format={(v) => meur(v, 3)} />} tone="accent" o="D" />
                  <Metric k="Coût Inde" v={<AnimatedNumber value={b.inde.apres} format={(v) => meur(v, 3)} />} />
                  <Metric k="Conteneurs / an" v={`≈ ${int(Math.ceil(b.tonnesMer.inde / 8))}`} o="SIM" />
                </>
              }
            >
              <Slider
                value={l.merInde}
                min={BORNES.merInde.min}
                max={BORNES.merInde.max}
                step={0.01}
                onChange={(v) => setLevier('merInde', v)}
                baseline={LEVIERS_V9.merInde}
                baselineLabel={`V9 ${pct(LEVIERS_V9.merInde)}`}
                format={(v) => pct(v)}
                ariaLabel="Part par mer Inde"
              />
            </Levier>
            <Levier
              id="surfaceM2"
              titre="Surface louée · Bhiwandi"
              valeur={m2(l.surfaceM2)}
              metrics={
                <>
                  <Metric k="Effet surface" v={<AnimatedNumber value={effetSurface} format={(v) => `${signed(v, 3)} M€`} />} tone={effetSurface < -0.0005 ? 'alert' : 'accent'} o="D" />
                  <Metric k="Besoin an 5" v={`${int(B.inde.surface.besoin_m2_an5)} m²`} o="D" />
                  <Metric k="Réserve" v={`${int(l.surfaceM2 - B.inde.surface.besoin_m2_an5)} m²`} />
                </>
              }
            >
              <Slider
                value={l.surfaceM2}
                min={BORNES.surfaceM2.min}
                max={BORNES.surfaceM2.max}
                step={10}
                onChange={(v) => setLevier('surfaceM2', v)}
                baseline={LEVIERS_V9.surfaceM2}
                baselineLabel={`V9 ${int(LEVIERS_V9.surfaceM2)} m²`}
                format={(v) => int(v)}
                ariaLabel="Surface louée à Bhiwandi en mètres carrés"
              />
            </Levier>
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
            disabled={atBase || deja}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[12px] font-medium text-accent hover:bg-accent-soft disabled:cursor-default disabled:text-faint disabled:hover:bg-transparent"
            title="Enregistrer ce réglage pour le comparer (S)"
          >
            <Bookmark size={13} /> {deja ? 'Enregistré' : 'Enregistrer'}
            <kbd className="rounded border border-line px-1 text-[10px] leading-[14px] text-faint">S</kbd>
          </button>
          <button
            onClick={reset}
            disabled={atBase}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[12px] font-medium text-accent hover:bg-accent-soft disabled:cursor-default disabled:text-faint disabled:hover:bg-transparent"
            title="Revenir aux valeurs du dossier V9 (R)"
          >
            <RotateCcw size={13} /> Baseline V9
            <kbd className="rounded border border-line px-1 text-[10px] leading-[14px] text-faint">R</kbd>
          </button>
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

export default function MapScreen() {
  const { leviers: l, choc, setTab } = useSim()
  const [visible, setVisible] = useState<Visible>({ mer: true, air: true, route: true, sites: true, pays: true, vehicules: true })
  const [vue, setVue] = useState<Vue>('monde')
  const [schema, setSchema] = useState<Schema>('apres')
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
      <Panneau schema={schema} setSchema={setSchema} />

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
