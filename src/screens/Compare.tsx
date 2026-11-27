import { useState } from 'react'
import { motion } from 'framer-motion'
import { Lock, Plus, Trash2, Upload } from 'lucide-react'
import { B, LEVIERS_V9, budget, statutMerAfrique, type Leviers } from '../engine'
import { int, num, pct, signed } from '../format'
import { isBaseline, useSim } from '../store'
import { DOMAIN } from '../components/Bridge'

interface Col {
  id: string
  nom: string
  leviers: Leviers
  kind: 'v9' | 'saved' | 'actuel'
}

const same = (a: Leviers, b: Leviers) =>
  Math.abs(a.merAfrique - b.merAfrique) < 1e-9 && Math.abs(a.merInde - b.merInde) < 1e-9 && Math.abs(a.surfaceM2 - b.surfaceM2) < 1e-9

const X = (v: number) => ((v - DOMAIN[0]) / (DOMAIN[1] - DOMAIN[0])) * 100

export function Compare() {
  const { saved, leviers, setLeviers, setTab, enregistrer, supprimer, renommer } = useSim()
  const [edit, setEdit] = useState<string | null>(null)

  const cols: Col[] = [
    { id: 'v9', nom: 'Baseline V9', leviers: LEVIERS_V9, kind: 'v9' },
    ...saved.map((s) => ({ id: s.id, nom: s.nom, leviers: s.leviers, kind: 'saved' as const })),
  ]
  if (!isBaseline(leviers) && !saved.some((s) => same(s.leviers, leviers))) cols.push({ id: 'actuel', nom: 'Réglage actuel', leviers, kind: 'actuel' })

  const res = cols.map((c) => ({ c, b: budget(c.leviers) }))
  const best = res.reduce((a, b) => (b.b.total < a.b.total ? b : a))
  const v9 = res[0].b

  const rows: { k: string; v: (r: (typeof res)[number]) => React.ReactNode; strong?: boolean }[] = [
    { k: 'Écart au plafond', v: (r) => <span className={r.b.marge > 0 ? 'text-alert' : 'text-accent-ink'}>{r.b.marge > 0 ? `+${num(r.b.marge)}` : signed(r.b.marge)} M€</span> },
    { k: 'vs baseline V9', v: (r) => (r.c.kind === 'v9' ? <span className="text-faint">référence</span> : <span className={r.b.total > v9.total ? 'text-alert' : 'text-accent-ink'}>{signed(r.b.total - v9.total)} M€</span>) },
    { k: 'Coût Afrique', v: (r) => `${num(r.b.afrique.apres)} M€` },
    { k: 'Coût Inde', v: (r) => `${num(r.b.inde.apres, 3)} M€` },
    {
      k: 'Part par mer · Afrique',
      v: (r) => <span className={statutMerAfrique(r.c.leviers.merAfrique) === 'alerte' ? 'text-alert' : ''}>{pct(r.c.leviers.merAfrique)}</span>,
    },
    { k: 'Part par mer · Inde', v: (r) => pct(r.c.leviers.merInde) },
    { k: 'Surface Bhiwandi', v: (r) => `${int(r.c.leviers.surfaceM2)} m²` },
    { k: 'Tonnage par mer', v: (r) => `${int(r.b.tonnesMer.afrique + r.b.tonnesMer.inde)} t` },
  ]

  const grid = { gridTemplateColumns: `180px repeat(${cols.length}, minmax(0, 1fr))` }

  return (
    <div className="space-y-5">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }} className="card overflow-x-auto">
        <div className="min-w-[760px]">
          {/* en-têtes */}
          <div className="grid border-b border-line" style={grid}>
            <div className="p-6">
              <div className="eyebrow">Réglages</div>
              <p className="mt-2 text-[12px] leading-relaxed text-muted">Budget = 70 M€ + écart Afrique + écart Inde. Londres non compté.</p>
            </div>
            {res.map((r) => {
              const isBest = r === best && res.length > 1
              return (
                <div key={r.c.id} className="relative border-l border-line p-6">
                  {isBest && <div className="absolute inset-x-0 top-0 h-[3px] bg-accent" />}
                  <div className="flex items-center gap-2">
                    {r.c.kind === 'v9' && <Lock size={12} className="text-muted" />}
                    {edit === r.c.id ? (
                      <input
                        autoFocus
                        defaultValue={r.c.nom}
                        onBlur={(e) => (renommer(r.c.id, e.target.value.trim() || r.c.nom), setEdit(null))}
                        onKeyDown={(e) => {
                          e.stopPropagation()
                          if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                          if (e.key === 'Escape') setEdit(null)
                        }}
                        className="w-full rounded-md bg-line-soft px-1.5 py-0.5 text-[13px] font-semibold text-ink outline-none"
                      />
                    ) : (
                      <button
                        disabled={r.c.kind !== 'saved'}
                        onClick={() => setEdit(r.c.id)}
                        className="truncate text-left text-[13px] font-semibold text-ink disabled:cursor-default"
                        title={r.c.kind === 'saved' ? 'Renommer' : undefined}
                      >
                        {r.c.nom}
                      </button>
                    )}
                    {isBest && <span className="ml-auto shrink-0 text-[10px] font-semibold tracking-[0.06em] text-accent-ink">LE PLUS BAS</span>}
                  </div>
                  <div className="mt-3 flex items-baseline gap-1.5">
                    <span className={`font-display text-[36px] font-semibold leading-none tracking-[-0.03em] tnum ${r.b.marge > 0 ? 'text-alert' : 'text-ink'}`}>{num(r.b.total)}</span>
                    <span className="text-[13px] text-muted">M€</span>
                  </div>
                  <div className="relative mt-4 h-[6px] rounded-full bg-track">
                    <div className={`absolute inset-y-0 left-0 rounded-full ${r.b.marge > 0 ? 'bg-alert' : 'bg-accent'}`} style={{ width: `${X(r.b.total)}%` }} />
                    <div className="absolute -top-1 h-[14px] w-0 border-l border-dashed border-ink/50" style={{ left: `${X(B.budget_scenarios.plafond)}%` }} />
                  </div>
                  <div className="mt-4 flex items-center gap-1">
                    {r.c.kind !== 'actuel' && !same(r.c.leviers, leviers) && (
                      <button
                        onClick={() => (setLeviers(r.c.leviers), setTab('leviers'))}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-medium text-accent hover:bg-accent-soft"
                      >
                        <Upload size={12} /> Charger
                      </button>
                    )}
                    {r.c.kind === 'actuel' && (
                      <button onClick={() => enregistrer()} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-medium text-accent hover:bg-accent-soft">
                        <Plus size={12} /> Enregistrer
                      </button>
                    )}
                    {r.c.kind === 'saved' && (
                      <button onClick={() => supprimer(r.c.id)} aria-label={`Supprimer ${r.c.nom}`} className="ml-auto rounded-md p-1 text-faint hover:bg-line-soft hover:text-ink-2">
                        <Trash2 size={13} />
                      </button>
                    )}
                    {same(r.c.leviers, leviers) && <span className="text-[11.5px] text-muted">réglage en cours</span>}
                  </div>
                </div>
              )
            })}
          </div>
          {/* lignes */}
          {rows.map((row) => (
            <div key={row.k} className="grid border-b border-line-soft last:border-b-0" style={grid}>
              <div className="px-6 py-3 text-[12.5px] text-muted">{row.k}</div>
              {res.map((r) => (
                <div key={r.c.id} className="border-l border-line px-6 py-3 text-[13.5px] font-semibold text-ink tnum">
                  {row.v(r)}
                </div>
              ))}
            </div>
          ))}
        </div>
      </motion.div>
      {saved.length === 0 && (
        <p className="px-1 text-[13px] text-muted">
          Aucun réglage enregistré. Réglez les leviers puis appuyez sur <kbd className="rounded border border-line bg-white px-1 text-[11px]">S</kbd> ou
          « Enregistrer » pour les comparer ici (4 au plus, gardés dans ce navigateur).
        </p>
      )}
    </div>
  )
}
