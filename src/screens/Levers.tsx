import { useMemo } from 'react'
import { motion } from 'framer-motion'
import { Bookmark, RotateCcw, TriangleAlert } from 'lucide-react'
import {
  B,
  BORNES,
  COURBES,
  LEVIERS_V9,
  M7,
  afriqueTonnes,
  budget,
  indeGain,
  indeTonnes,
  statutMerAfrique,
  type Origin,
} from '../engine'
import { meur, num, pct, signed, int, m2 } from '../format'
import { isBaseline, useSim, type LevierId } from '../store'
import { AnimatedNumber } from '../components/AnimatedNumber'
import { Slider, type Marker } from '../components/Slider'
import { Bridge } from '../components/Bridge'
import { Curve, type CurveProps } from '../components/Curve'
import { OriginBadge } from '../components/OriginBadge'
import { lectureBudget } from '../copy'

const enter = (i: number) => ({
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.25, delay: 0.05 * i, ease: [0.2, 0.7, 0.2, 1] },
})

function Metric({ k, v, o, tone }: { k: string; v: React.ReactNode; o?: Origin; tone?: 'alert' | 'accent' }) {
  const c = tone === 'alert' ? 'text-alert' : tone === 'accent' ? 'text-accent-ink' : 'text-ink'
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1.5 text-[11px] text-muted">
        {k}
        {o && <OriginBadge o={o} />}
      </div>
      <div className={`mt-1 text-[15px] font-semibold tnum ${c}`}>{v}</div>
    </div>
  )
}

function LeverCard({
  i,
  id,
  title,
  sub,
  origin,
  valueLabel,
  children,
  metrics,
  note,
}: {
  i: number
  id: LevierId
  title: string
  sub: string
  origin: Origin
  valueLabel: string
  children: React.ReactNode
  metrics: React.ReactNode
  note?: React.ReactNode
}) {
  const focus = useSim((s) => s.focus)
  const setFocus = useSim((s) => s.setFocus)
  const on = focus === id
  return (
    <motion.section
      {...enter(i)}
      onPointerDown={() => setFocus(id)}
      onFocusCapture={() => setFocus(id)}
      className={`card relative p-6 transition-[border-color,box-shadow] duration-200 ${on ? '!border-accent-line shadow-[var(--shadow-lift)]' : ''}`}
    >
      <div className={`absolute left-0 top-6 h-10 w-[3px] rounded-r-full bg-accent transition-opacity duration-200 ${on ? 'opacity-100' : 'opacity-0'}`} />
      <header className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
            <OriginBadge o={origin} />
          </div>
          <p className="mt-1 text-[12px] text-muted">{sub}</p>
        </div>
        <div className="font-display text-[34px] font-semibold leading-none tracking-[-0.03em] text-ink tnum">{valueLabel}</div>
      </header>
      <div className="mt-4">{children}</div>
      <div className="mt-5 grid grid-cols-3 gap-4 border-t border-line pt-4">{metrics}</div>
      {note}
    </motion.section>
  )
}

const fPct = (v: number) => pct(v)
const fM2 = (v: number) => int(v)
const fMeur2 = (v: number) => meur(v)
const fMeur3 = (v: number) => meur(v, 3)

export function Levers() {
  const { leviers: l, setLevier, reset, focus, enregistrer, saved } = useSim()
  const dejaEnregistre = saved.some((x) => (Object.keys(l) as (keyof typeof l)[]).every((k) => Math.abs(x.leviers[k] - l[k]) < 1e-9))
  const b = budget(l)
  const v9 = useMemo(() => budget(LEVIERS_V9), [])
  const atBase = isBaseline(l)
  const dvs = b.total - v9.total
  const af = statutMerAfrique(l.merAfrique)
  const seuil = B.afrique.part_mer.seuil_critique

  const afMarkers: Marker[] = [{ at: seuil, label: `seuil ${pct(seuil)}`, tone: 'alert' }]

  const curve: CurveProps & { title: string } = (() => {
    if (focus === 'merAfrique')
      return {
        title: 'Coût Afrique selon la part par mer',
        yLabel: 'M€ / an',
        points: COURBES.afriqueCout,
        current: { x: l.merAfrique, y: b.afrique.apres },
        baseline: { x: LEVIERS_V9.merAfrique, y: v9.afrique.apres },
        fx: fPct,
        fy: fMeur2,
        refY: { y: b.afrique.avant, label: `aujourd'hui ${num(b.afrique.avant)}` },
        alertX: { x: seuil, label: `seuil ${pct(seuil)}` },
      }
    if (focus === 'merInde')
      return {
        title: 'Gain Inde selon la part par mer',
        yLabel: 'gain M€ / an',
        points: COURBES.indeGainMer.map((p) => ({ x: p.x, y: indeGain(p.x, l.surfaceM2) })),
        dossier: l.surfaceM2 === LEVIERS_V9.surfaceM2 ? COURBES.indeGainMer : [],
        current: { x: l.merInde, y: -b.inde.delta },
        baseline: { x: LEVIERS_V9.merInde, y: -v9.inde.delta },
        fx: fPct,
        fy: fMeur3,
      }
    return {
      title: 'Gain Inde selon la surface louée',
      yLabel: 'gain M€ / an',
      points: COURBES.indeGainSurface.map((p) => ({ x: p.x, y: indeGain(l.merInde, p.x) })),
      dossier: l.merInde === LEVIERS_V9.merInde ? COURBES.indeGainSurface : [],
      current: { x: l.surfaceM2, y: -b.inde.delta },
      baseline: { x: LEVIERS_V9.surfaceM2, y: -v9.inde.delta },
      fx: (v: number) => m2(v),
      fy: fMeur3,
    }
  })()

  // Effet de la seule surface sur le gain Inde, à part de mer égale.
  const effetSurface = indeGain(l.merInde, l.surfaceM2) - indeGain(l.merInde, LEVIERS_V9.surfaceM2)
  const conteneurs = Math.ceil((l.merInde * indeTonnes()) / 8)
  const reserve = l.surfaceM2 - B.inde.surface.besoin_m2_an5

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      {/* ---------------- leviers ---------------- */}
      <div className="space-y-5">
        <LeverCard
          i={0}
          id="merAfrique"
          title="Part par mer · Afrique"
          sub="Shanghai → Durban et Pointe-Noire, puis gateways Johannesburg et Brazzaville"
          origin="C"
          valueLabel={pct(l.merAfrique)}
          metrics={
            <>
              <Metric k="Coût Afrique" v={<AnimatedNumber value={b.afrique.apres} format={fMeur2} />} o="D" />
              <Metric
                k="vs aujourd'hui"
                v={<AnimatedNumber value={b.afrique.delta} format={(v) => `${signed(v)} M€`} />}
                tone={b.afrique.delta > 0 ? 'alert' : 'accent'}
              />
              <Metric k="Par mer" v={`${int(b.tonnesMer.afrique)} t / ${int(afriqueTonnes())} t`} />
            </>
          }
          note={
            af === 'alerte' && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="mt-4 flex items-start gap-2 rounded-[10px] bg-alert-soft px-3 py-2.5 text-[12.5px] leading-relaxed text-alert"
              >
                <TriangleAlert size={15} className="mt-[2px] shrink-0" />
                Sous {pct(seuil)} par mer, les gateways coûtent plus cher que les envois directs actuels (point mort du modèle :{' '}
                {pct(M7.afrique.seuil_rentabilite, 1)}).
              </motion.div>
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
            markers={afMarkers}
            format={fPct}
            ariaLabel="Part par mer Afrique"
            alert={af === 'alerte'}
          />
        </LeverCard>

        <LeverCard
          i={1}
          id="merInde"
          title="Part par mer · Inde"
          sub="Shanghai → Nhava Sheva en conteneurs de 40 pieds, le reste en avion groupé"
          origin="C"
          valueLabel={pct(l.merInde)}
          metrics={
            <>
              <Metric k="Gain Inde" v={<AnimatedNumber value={-b.inde.delta} format={fMeur3} />} tone="accent" o="D" />
              <Metric k="Coût Inde" v={<AnimatedNumber value={b.inde.apres} format={fMeur3} />} />
              <Metric k="Conteneurs / an" v={`≈ ${int(conteneurs)}`} o="SIM" />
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
            format={fPct}
            ariaLabel="Part par mer Inde"
          />
        </LeverCard>

        <LeverCard
          i={2}
          id="surfaceM2"
          title="Surface louée · Bhiwandi"
          sub={`Besoin calculé ${int(B.inde.surface.besoin_m2_an1)} m² (an 1) à ${int(B.inde.surface.besoin_m2_an5)} m² (an 5)`}
          origin="C"
          valueLabel={m2(l.surfaceM2)}
          metrics={
            <>
              <Metric
                k="Effet surface vs V9"
                v={<AnimatedNumber value={effetSurface} format={(v) => `${signed(v, 3)} M€`} />}
                tone={effetSurface < -0.0005 ? 'alert' : 'accent'}
                o="D"
              />
              <Metric k="Réserve vs besoin an 5" v={`${int(reserve)} m²`} />
              <Metric k="En pieds carrés" v={`${int(l.surfaceM2 * 10.764)} pi²`} />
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
            format={fM2}
            ariaLabel="Surface louée à Bhiwandi en mètres carrés"
          />
        </LeverCard>
      </div>

      {/* ---------------- résultat ---------------- */}
      <motion.aside {...enter(1)} className="card sticky top-[88px] overflow-hidden">
        <div className="p-7">
          <div className="flex items-center justify-between">
            <div className="eyebrow">Budget simulé</div>
            <div className="flex items-center gap-1">
            <button
              onClick={() => enregistrer()}
              disabled={atBase || dejaEnregistre}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[12px] font-medium text-accent transition-colors duration-150 hover:bg-accent-soft disabled:cursor-default disabled:text-faint disabled:hover:bg-transparent"
              title="Enregistrer ce réglage pour le comparer (S)"
            >
              <Bookmark size={13} /> {dejaEnregistre ? 'Enregistré' : 'Enregistrer'}
              <kbd className="ml-0.5 rounded border border-line px-1 text-[10px] leading-[14px] text-faint">S</kbd>
            </button>
            <button
              onClick={reset}
              disabled={atBase}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[12px] font-medium text-accent transition-colors duration-150 hover:bg-accent-soft disabled:cursor-default disabled:text-faint disabled:hover:bg-transparent"
              title="Revenir aux valeurs du dossier V9 (R)"
            >
              <RotateCcw size={13} /> Baseline V9
              <kbd className="ml-0.5 rounded border border-line px-1 text-[10px] leading-[14px] text-faint">R</kbd>
            </button>
            </div>
          </div>

          <div className="relative mt-3">
            <div className="flex items-end gap-2">
              <AnimatedNumber
                value={b.total}
                format={(v) => num(v)}
                className={`font-display text-[72px] font-semibold leading-[0.9] tracking-[-0.035em] ${b.marge > 0 ? 'text-alert' : 'text-ink'}`}
              />
              <span className="mb-1.5 font-display text-[22px] font-medium text-muted">M€</span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px]">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-1 font-semibold tnum ${
                b.marge > 0 ? 'bg-alert-soft text-alert' : 'bg-accent-soft text-accent-ink'
              }`}
            >
              <AnimatedNumber value={Math.abs(b.marge)} format={(v) => num(v)} />
              &nbsp;M€ {b.marge > 0 ? 'au-dessus du' : 'sous le'} plafond
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-faint/80 px-2.5 py-1 text-ink-2 tnum">
              V9 {num(v9.total)}
              <span className={`font-semibold ${atBase ? 'text-faint' : dvs > 0 ? 'text-alert' : 'text-accent-ink'}`}>
                {atBase ? '· identique' : `· ${signed(dvs)}`}
              </span>
            </span>
          </div>

          <div className="mt-7">
            <Bridge
              compact
              sujet={b.sujet}
              plafond={b.plafond}
              v={{ afrique: b.afrique.delta, inde: b.inde.delta, total: b.total }}
              ghost={{ afrique: v9.afrique.delta, inde: v9.inde.delta, total: v9.total }}
            />
          </div>

          <p className="mt-6 text-[13px] leading-relaxed text-ink-2">{lectureBudget(b, l)}</p>
        </div>

        <div className="border-t border-line bg-[#FBFBFC] px-7 pb-5 pt-5">
          <div className="flex items-center justify-between">
            <div className="text-[13px] font-semibold text-ink">{curve.title}</div>
            <div className="flex items-center gap-3 text-[11px] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full border-2 border-white bg-accent ring-1 ring-accent/30" /> réglage
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full border border-dashed border-faint" /> V9
              </span>
            </div>
          </div>
          <Curve {...curve} />
        </div>
      </motion.aside>
    </div>
  )
}
