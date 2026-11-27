import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { B, BORNES, LEVIERS_V9, budget, statutMerAfrique } from '../engine'
import { int, num, pct } from '../format'
import { useSim } from '../store'
import { details, type Details } from '../sites'
import { MapCanvas, type Visible, type Vue } from '../components/MapCanvas'
import { Segmented } from '../components/Segmented'
import { Slider } from '../components/Slider'
import { AnimatedNumber } from '../components/AnimatedNumber'
import { OriginBadge } from '../components/OriginBadge'
import { largeur } from '../flows'

const DRAWER_W = 372
const PANEL_W = 312

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      aria-pressed={on}
      onClick={onClick}
      className={`inline-flex h-8 items-center gap-2 rounded-[8px] px-2.5 text-[12.5px] font-medium transition-colors duration-150 ${
        on ? 'bg-white text-ink shadow-[0_1px_2px_rgba(15,27,45,.08),0_0_0_1px_rgba(15,27,45,.06)]' : 'text-faint hover:text-ink-2'
      }`}
    >
      {children}
    </button>
  )
}

const Swatch = ({ kind, on }: { kind: 'mer' | 'air' | 'sites' | 'pays'; on: boolean }) => {
  const o = on ? 1 : 0.35
  if (kind === 'mer') return <span className="h-[4px] w-4 rounded-full bg-accent" style={{ opacity: o }} />
  if (kind === 'air') return <span className="h-[4px] w-4 rounded-full bg-ink-2" style={{ opacity: o }} />
  if (kind === 'sites') return <span className="h-2.5 w-2.5 rounded-full border-[2.5px] border-accent bg-white" style={{ opacity: o }} />
  return <span className="h-2.5 w-3.5 rounded-[3px] bg-accent/25 ring-1 ring-accent/30" style={{ opacity: o }} />
}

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
      key="drawer"
      initial={{ x: 24, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 24, opacity: 0 }}
      transition={{ duration: 0.22, ease: [0.2, 0.7, 0.2, 1] }}
      className="absolute bottom-4 right-4 top-4 z-20 flex flex-col overflow-hidden rounded-[12px] border border-line bg-white shadow-[0_12px_40px_-16px_rgba(15,27,45,.28)]"
      style={{ width: DRAWER_W }}
      aria-label={`Détails : ${d.title}`}
    >
      <header className="flex items-start justify-between gap-3 border-b border-line px-6 pb-5 pt-6">
        <div className="min-w-0">
          <div className="eyebrow">{d.eyebrow}</div>
          <h2 className="mt-1.5 font-display text-[24px] font-semibold leading-tight tracking-[-0.02em] text-ink">{d.title}</h2>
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
                <span className={`text-right text-[13.5px] font-semibold tnum ${r.tone === 'alert' ? 'text-alert' : r.tone === 'accent' ? 'text-accent-ink' : 'text-ink'}`}>
                  {r.v}
                </span>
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

export default function MapScreen() {
  const { leviers: l, setLevier } = useSim()
  const [visible, setVisible] = useState<Visible>({ mer: true, air: true, sites: true, pays: true })
  const [vue, setVue] = useState<Vue>('monde')
  const [selected, setSelected] = useState<string | null>(null)
  const b = budget(l)
  const d = useMemo(() => (selected ? details(selected, l) : null), [selected, l])
  const af = statutMerAfrique(l.merAfrique)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSelected(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const open = !!d
  /** Panneaux posés sur la carte : les libellés les évitent. */
  const avoid = useCallback(
    (W: number, H: number) => [
      { x: 0, y: 0, w: 300, h: 56 },
      { x: W - (open ? DRAWER_W + 32 : 16) - 230, y: 0, w: 246, h: 56 },
      { x: 0, y: H - 336, w: PANEL_W + 24, h: 336 },
      open ? { x: W - DRAWER_W - 24, y: 0, w: DRAWER_W + 24, h: H } : { x: W - 380, y: H - 84, w: 380, h: 84 },
    ],
    [open],
  )

  const tog = (k: keyof Visible) => setVisible((v) => ({ ...v, [k]: !v[k] }))

  return (
    <div className="card relative h-[calc(100vh-232px)] min-h-[640px] overflow-hidden !rounded-[14px]">
      <MapCanvas
        leviers={l}
        visible={visible}
        vue={vue}
        selected={selected}
        onSelect={setSelected}
        padRight={d ? DRAWER_W : 0}
        padLeft={PANEL_W - 40}
        avoid={avoid}
      />

      {/* couches */}
      <div className="absolute left-4 top-4 z-10 flex items-center gap-0.5 rounded-[10px] bg-track/90 p-[3px] ring-1 ring-black/[0.03]">
        {(
          [
            ['mer', 'Mer'],
            ['air', 'Air'],
            ['sites', 'Sites'],
            ['pays', 'Pays'],
          ] as const
        ).map(([k, lab]) => (
          <Toggle key={k} on={visible[k]} onClick={() => tog(k)}>
            <Swatch kind={k} on={visible[k]} />
            {lab}
          </Toggle>
        ))}
      </div>

      {/* vues */}
      <div className="absolute top-4 z-10 transition-[right] duration-200" style={{ right: d ? DRAWER_W + 32 : 16 }}>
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

      {/* part par mer */}
      <div className="absolute bottom-4 left-4 z-10 rounded-[12px] border border-line bg-white p-5 shadow-[0_12px_40px_-18px_rgba(15,27,45,.3)]" style={{ width: PANEL_W }}>
        <div className="flex items-baseline justify-between">
          <div className="eyebrow">Part par mer</div>
          <div className="flex items-baseline gap-1">
            <AnimatedNumber value={b.total} format={(v) => num(v)} className={`font-display text-[22px] font-semibold tracking-[-0.02em] ${b.marge > 0 ? 'text-alert' : 'text-ink'}`} />
            <span className="text-[12px] text-muted">M€</span>
          </div>
        </div>
        <div className="mt-3 space-y-1">
          <div>
            <div className="flex items-center justify-between text-[12.5px]">
              <span className="font-medium text-ink">Afrique</span>
              <span className={`font-semibold tnum ${af === 'alerte' ? 'text-alert' : 'text-ink'}`}>{pct(l.merAfrique)}</span>
            </div>
            <Slider
              value={l.merAfrique}
              min={BORNES.merAfrique.min}
              max={BORNES.merAfrique.max}
              step={0.01}
              onChange={(v) => setLevier('merAfrique', v)}
              baseline={LEVIERS_V9.merAfrique}
              baselineLabel={`V9 ${pct(LEVIERS_V9.merAfrique)}`}
              markers={[{ at: B.afrique.part_mer.seuil_critique, label: `seuil ${pct(B.afrique.part_mer.seuil_critique)}`, tone: 'alert' }]}
              format={(v) => pct(v)}
              ariaLabel="Part par mer Afrique (carte)"
              alert={af === 'alerte'}
            />
          </div>
          <div className="pt-1">
            <div className="flex items-center justify-between text-[12.5px]">
              <span className="font-medium text-ink">Inde</span>
              <span className="font-semibold text-ink tnum">{pct(l.merInde)}</span>
            </div>
            <Slider
              value={l.merInde}
              min={BORNES.merInde.min}
              max={BORNES.merInde.max}
              step={0.01}
              onChange={(v) => setLevier('merInde', v)}
              baseline={LEVIERS_V9.merInde}
              baselineLabel={`V9 ${pct(LEVIERS_V9.merInde)}`}
              format={(v) => pct(v)}
              ariaLabel="Part par mer Inde (carte)"
            />
          </div>
        </div>
        <div className="mt-3 border-t border-line pt-3 text-[12px] text-muted">
          <span className="font-semibold text-accent-ink tnum">{int(b.tonnesMer.afrique + b.tonnesMer.inde)} t</span> par mer sur{' '}
          {int(B.afrique.totaux.tonnes + B.inde.totaux.tonnes)} t
        </div>
      </div>

      {/* légende */}
      <AnimatePresence>
        {!d && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="absolute bottom-4 right-4 z-10 rounded-[10px] border border-line bg-white/95 px-4 py-3 text-[11.5px] text-muted"
          >
            <div className="flex items-center gap-4">
              <span className="text-ink-2">Épaisseur = tonnage</span>
              {[50, 150, 300].map((t) => (
                <span key={t} className="inline-flex items-center gap-1.5 tnum">
                  <span className="w-6 rounded-full bg-ink-2/60" style={{ height: largeur(t) }} />
                  {t} t
                </span>
              ))}
            </div>
            <div className="mt-1.5 text-faint">Cliquez un site ou un pays pour le détail · Échap pour fermer</div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>{d && <Drawer key={selected} d={d} onClose={() => setSelected(null)} />}</AnimatePresence>

      <div className="pointer-events-none absolute bottom-1 left-1/2 z-0 -translate-x-1/2 text-[10px] text-faint/80">Fond : Natural Earth</div>
    </div>
  )
}
