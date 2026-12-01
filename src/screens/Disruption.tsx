import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUp, Check, Command, TriangleAlert } from 'lucide-react'
import { B, budget } from '../engine'
import { RISKS, cumul, impact, meilleur, missing, valid, type Impact, type ParamDef, type RiskId } from '../disruption'
import { montant, num } from '../format'
import { useSim } from '../store'
import { AnimatedNumber } from '../components/AnimatedNumber'
import { Crise } from './Crise'
import { useCrise } from '../ia/store'
import { OriginBadge } from '../components/OriginBadge'

const enter = (i: number) => ({
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.22, delay: 0.04 * i, ease: [0.2, 0.7, 0.2, 1] },
})

const fmtParam = (d: ParamDef, v: number) =>
  d.id === 'debut' ? `S${v}` : d.unit === '%' ? `${d.id === 'baisse_euro' ? '−' : '+'}${v} %` : `${v} ${d.unit}`

/** Puce de paramètre : vide = « à fixer », cliquer pour saisir, Entrée pour confirmer. */
function ParamChip({ d, v, lu, onSet }: { d: ParamDef; v: number | null; lu: boolean; onSet: (v: number | null) => void }) {
  const [edit, setEdit] = useState(false)
  const [txt, setTxt] = useState('')
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (edit) {
      setTxt(v == null ? '' : String(v))
      setTimeout(() => ref.current?.select(), 0)
    }
  }, [edit, v])
  const commit = () => {
    const n = Number(txt.replace(',', '.'))
    if (txt.trim() === '') onSet(null)
    else if (Number.isFinite(n)) onSet(Math.min(d.max, Math.max(d.min, Math.round(n / d.step) * d.step)))
    setEdit(false)
  }
  const empty = v == null
  return (
    <div
      className={`group inline-flex h-10 items-center gap-2 rounded-[10px] border pl-3 pr-2 text-[13px] transition-colors duration-150 ${
        empty ? 'border-dashed border-alert/50 bg-alert-soft/60' : 'border-line bg-white'
      } ${edit ? '!border-accent ring-2 ring-accent/15' : ''}`}
    >
      <span className="text-muted">{d.label}</span>
      {edit ? (
        <span className="inline-flex items-center gap-1">
          <input
            ref={ref}
            value={txt}
            inputMode="decimal"
            onChange={(e) => setTxt(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit()
              if (e.key === 'Escape') setEdit(false)
              e.stopPropagation()
            }}
            className="w-14 rounded-md bg-line-soft px-1.5 py-0.5 text-right font-semibold text-ink outline-none tnum"
            aria-label={`${d.label} (${d.unit}, ${d.min} à ${d.max})`}
          />
          <span className="text-muted">{d.unit === 'semaine' ? '' : d.unit}</span>
        </span>
      ) : (
        <button
          onClick={() => setEdit(true)}
          className={`rounded-md px-1 font-semibold tnum ${empty ? 'text-alert' : 'text-ink'} hover:bg-line-soft`}
          aria-label={`Modifier ${d.label}`}
        >
          {empty ? '[à fixer]' : fmtParam(d, v)}
        </button>
      )}
      {!empty && <OriginBadge o="SIM" />}
      {!empty && lu && <span className="text-[10.5px] text-faint">lu</span>}
    </div>
  )
}

/** Frise 52 semaines : fenêtre du choc et coût cumulé de chaque plan. */
function Frise({ i, plan, risk }: { i: Impact; plan: string; risk: RiskId }) {
  const W = 1040
  const H = 180
  const top = 22
  const band = 34
  const x = (w: number) => ((w - 1) / 52) * W
  const chiffres = i.plans.filter((p) => p.cout != null)
  const max = Math.max(...chiffres.map((p) => p.cout!), 1e-6)
  const yc = (v: number) => H - 6 - (v / max) * (H - top - band - 18)
  const path = (c: number) =>
    cumul(i, c)
      .map((v, k) => `${k ? 'L' : 'M'}${x(k + 1) + W / 104},${yc(v)}`)
      .join(' ')
  const ctrl = risk === 'R7' ? Math.min(i.fin, i.debut + 12) : null
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Choc de la semaine ${i.debut} à ${i.fin}`}>
      {Array.from({ length: 52 }, (_, k) => {
        const w = k + 1
        const on = w >= i.debut && w <= i.fin
        return (
          <rect
            key={w}
            x={x(w) + 1}
            y={top}
            width={W / 52 - 2}
            height={band}
            rx={3}
            fill={on ? 'rgba(180,35,24,0.14)' : '#EEF0F3'}
            stroke={on ? 'rgba(180,35,24,0.35)' : 'none'}
          />
        )
      })}
      {[1, 13, 26, 39, 52].map((w) => (
        <text key={w} x={x(w) + W / 104} y={14} textAnchor="middle" fontSize="11" fill="#9AA3B0" fontFamily="Inter">
          S{w}
        </text>
      ))}
      {ctrl && (
        <g>
          <line x1={x(ctrl) + W / 52} x2={x(ctrl) + W / 52} y1={top - 4} y2={top + band + 4} stroke="#1B5FC1" strokeWidth="2" />
          <text x={x(ctrl) + W / 52 + 5} y={top + band - 6} fontSize="11" fill="#154C9C" fontFamily="Inter" fontWeight="600">
            contrôle €/kg
          </text>
        </g>
      )}
      <line x1={0} x2={W} y1={H - 6} y2={H - 6} stroke="#E3E6EB" />
      {chiffres.map((p) => (
        <path
          key={p.id}
          d={path(p.cout!)}
          fill="none"
          stroke={p.id === plan ? '#1B5FC1' : '#9AA3B0'}
          strokeWidth={p.id === plan ? 2.5 : 1.5}
          strokeDasharray={p.id === plan ? undefined : '4 4'}
          style={{ transition: 'stroke 200ms' }}
        />
      ))}
    </svg>
  )
}

export function Disruption() {
  const { choc, leviers, setRisk, setParam, valider, setPlan, setPalette } = useSim()
  const r = RISKS[choc.risk]
  const dossier = B.risques.find((x) => x.id === choc.risk)!
  const ok = valid(choc.risk, choc.params)
  const manque = missing(choc.risk, choc.params)
  const imp = choc.valide ? impact(choc.risk, choc.params, leviers) : null
  const best = imp ? meilleur(imp) : null
  const planId = choc.plan ?? best?.id ?? null
  const plan = imp?.plans.find((p) => p.id === planId) ?? null
  const base = budget(leviers)
  const total = base.total + (plan?.cout ?? 0)
  const over = total > base.plafond
  const lus = new Set(choc.lus)
  const autres = B.risques.filter((x) => !['R1', 'R2', 'R7'].includes(x.id)).length
  const appelerMatrice = useCrise((s) => s.appelerMatrice)

  return (
    <div className="space-y-6">
      <motion.div {...enter(0)}>
        <Crise />
      </motion.div>

      {/* ---------- scénario + paramètres ---------- */}
      <motion.section {...enter(1)} id="choc" className="card scroll-mt-4 p-7">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-4 border-b border-line-soft pb-5">
          <div className="max-w-[760px]">
            <div className="eyebrow">Simulateur de choc · moteur de calcul, sans IA</div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">
              Rejouez un choc chiffrable (R1, R2 ou R7) : fixez son début, sa durée et son amplitude, validez, et le moteur calcule le budget avec le
              choc, la frise des 52 semaines et le classement des plans de repli. Les paramètres se remplissent seuls depuis la cellule de crise
              (« Valider et chiffrer le choc ») ou se saisissent ici.
            </p>
          </div>
          <button
            onClick={() => appelerMatrice(choc.risk)}
            className="inline-flex h-9 shrink-0 items-center gap-2 rounded-[9px] bg-ink px-3.5 text-[13px] font-semibold text-white transition-colors duration-150 hover:bg-ink-2"
          >
            <ArrowUp size={14} /> Lancer la matrice · {choc.risk}
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            {(['R1', 'R2', 'R7'] as RiskId[]).map((id) => (
              <button
                key={id}
                onClick={() => setRisk(id)}
                aria-pressed={choc.risk === id}
                className={`inline-flex h-9 items-center gap-2 rounded-[9px] border px-3 text-[13px] font-medium transition-colors duration-150 ${
                  choc.risk === id ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink-2 hover:border-faint'
                }`}
              >
                <span className={`font-display text-[11px] font-semibold ${choc.risk === id ? 'text-white/70' : 'text-faint'}`}>{id}</span>
                {RISKS[id].court}
              </button>
            ))}
            <span className="ml-2 hidden text-[12px] text-faint xl:inline">{autres} autres risques du dossier, non rejouables en V1</span>
          </div>
          <button
            onClick={() => setPalette(true)}
            className="inline-flex h-9 items-center gap-2 rounded-[9px] border border-line bg-white px-3 text-[13px] text-muted transition-colors hover:border-faint hover:text-ink-2"
          >
            Décrire en une phrase
            <kbd className="inline-flex items-center gap-0.5 rounded border border-line px-1 text-[11px] leading-[16px] text-faint">
              <Command size={10} />K
            </kbd>
          </button>
        </div>

        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-[22px] font-semibold leading-snug tracking-[-0.02em] text-ink">{r.titre}</h2>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-muted">
              <span>Flux : <span className="text-ink-2">{dossier.flux}</span></span>
              <span>Probabilité : <span className="text-ink-2">{dossier.probabilite}</span></span>
              <span>Impact : <span className="text-ink-2">{dossier.impact}</span></span>
              <OriginBadge o="D" />
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-ink-2">
              <span className="font-medium text-ink">Parade du dossier : </span>
              {dossier.parade_dossier}.
            </p>
            {dossier.sources && <p className="mt-2 text-[12px] text-faint">{dossier.statut} · {dossier.sources}</p>}
          </div>

          <div className="rounded-[12px] bg-[#FBFBFC] p-5 ring-1 ring-line">
            <div className="flex items-center justify-between">
              <div className="eyebrow">Paramètres du choc</div>
              <span className="text-[11.5px] text-muted">hypothèses de l’équipe, absentes du dossier</span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {r.params.map((d) => (
                <ParamChip key={d.id} d={d} v={choc.params[d.id] ?? null} lu={lus.has(d.id)} onSet={(v) => setParam(d.id, v)} />
              ))}
            </div>
            <div className="mt-5 flex items-center justify-between gap-4">
              <span className="text-[12.5px] text-muted">
                {ok ? (choc.valide ? 'Paramètres validés.' : 'Tous les paramètres sont fixés.') : `${manque.length} paramètre${manque.length > 1 ? 's' : ''} à fixer.`}
              </span>
              <button
                onClick={valider}
                disabled={!ok || choc.valide}
                className="inline-flex h-9 items-center gap-2 rounded-[9px] bg-accent px-4 text-[13px] font-semibold text-white transition-colors duration-150 hover:bg-accent-ink disabled:cursor-default disabled:bg-track disabled:text-faint"
              >
                <Check size={15} /> {choc.valide ? 'Validé' : 'Valider'}
              </button>
            </div>
          </div>
        </div>
      </motion.section>

      {/* ---------- résultats ---------- */}
      <AnimatePresence mode="wait">
        {!imp ? (
          <motion.section
            key="vide"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="card grid min-h-[300px] place-items-center p-10 text-center"
          >
            <div className="max-w-md">
              <div className="eyebrow">Résultats masqués</div>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
                L’impact s’affiche une fois les paramètres fixés et validés. Le dossier ne donne pas l’amplitude des chocs : c’est à l’équipe
                de la fixer.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <button
                  onClick={() => appelerMatrice(choc.risk)}
                  className="inline-flex h-9 items-center gap-2 rounded-[9px] bg-ink px-3.5 text-[13px] font-semibold text-white transition-colors duration-150 hover:bg-ink-2"
                >
                  <ArrowUp size={14} /> Générer une crise {choc.risk} dans la matrice
                </button>
                <span className="text-[12px] text-faint">ou saisissez les paramètres ci-dessus</span>
              </div>
              <p className="mt-3 text-[12px] text-muted">
                Exemple de saisie libre : <span className="text-ink-2">« Durban congestionné 6 semaines à partir de S10, retard 12 jours »</span> dans la
                barre de commande (⌘K).
              </p>
            </div>
          </motion.section>
        ) : (
          <motion.div key={choc.risk + JSON.stringify(choc.params)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }} className="space-y-6">
            <section className="card grid gap-0 overflow-hidden lg:grid-cols-[360px_1fr]">
              <div className="border-b border-line p-7 lg:border-b-0 lg:border-r">
                <div className="eyebrow">Budget avec le choc</div>
                <div className="mt-3 flex items-end gap-2">
                  <AnimatedNumber
                    value={total}
                    from={base.total}
                    format={(v) => num(v)}
                    className={`font-display text-[64px] font-semibold leading-[0.9] tracking-[-0.035em] ${over ? 'text-alert' : 'text-ink'}`}
                  />
                  <span className="mb-1 font-display text-[20px] font-medium text-muted">M€</span>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px]">
                  <span className={`rounded-full px-2.5 py-1 font-semibold tnum ${over ? 'bg-alert-soft text-alert' : 'bg-accent-soft text-accent-ink'}`}>
                    {over ? `${num(total - base.plafond)} M€ au-dessus du plafond` : `${num(base.plafond - total)} M€ sous le plafond`}
                  </span>
                </div>
                <p className="mt-4 text-[12.5px] leading-relaxed text-muted">
                  Réglage actuel {num(base.total)} M€, {plan?.cout != null ? montant(plan.cout) : ''} avec le plan « {plan?.titre.toLowerCase()} ».
                </p>
                <dl className="mt-5 space-y-2.5 border-t border-line pt-5">
                  {imp.faits.map((f) => (
                    <div key={f.k} className="flex items-center justify-between gap-3">
                      <dt className="min-w-0 flex-1 text-[12px] leading-snug text-muted">{f.k}</dt>
                      <dd className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
                        <span className={`text-[13px] font-semibold tnum ${f.tone === 'alert' ? 'text-alert' : 'text-ink'}`}>{f.v}</span>
                        <OriginBadge o={f.o} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="p-7">
                <div className="flex items-baseline justify-between">
                  <div className="eyebrow">Frise sur 52 semaines</div>
                  <span className="text-[12px] text-muted tnum">
                    S{imp.debut} → S{imp.fin} · {imp.semaines} semaine{imp.semaines > 1 ? 's' : ''}
                    {imp.tronque ? ' · tronqué à la fin de l’année' : ''}
                  </span>
                </div>
                <div className="mt-4">
                  <Frise i={imp} plan={planId!} risk={choc.risk} />
                </div>
                <div className="mt-2 flex items-center gap-5 text-[11.5px] text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-3.5 rounded-[3px] bg-alert/15 ring-1 ring-alert/35" /> semaines du choc
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-[2.5px] w-4 rounded-full bg-accent" /> coût cumulé du plan retenu
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0 w-4 border-t-[1.5px] border-dashed border-faint" /> autres plans
                  </span>
                </div>
              </div>
            </section>

            <section>
              <div className="mb-3 flex items-baseline justify-between px-1">
                <h3 className="eyebrow">Plans de repli</h3>
                <span className="text-[12px] text-muted">Surcoût sur l’année, sur le réglage actuel des leviers</span>
              </div>
              <div className={`grid gap-4 ${imp.plans.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}>
                {imp.plans.map((p, k) => {
                  const on = p.id === planId
                  const chiffrable = p.cout != null
                  return (
                    <motion.button
                      key={p.id}
                      {...enter(k)}
                      onClick={() => chiffrable && setPlan(p.id)}
                      disabled={!chiffrable}
                      aria-pressed={on}
                      className={`card relative flex flex-col p-6 text-left transition-[border-color,box-shadow] duration-200 ${
                        on ? '!border-accent shadow-[var(--shadow-lift)]' : chiffrable ? 'hover:border-faint' : 'cursor-default opacity-80'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {p.dossier && <span className="rounded-[5px] bg-ink px-1.5 py-[3px] text-[10px] font-semibold tracking-[0.06em] text-white">DOSSIER</span>}
                        {best?.id === p.id && <span className="rounded-[5px] bg-accent-soft px-1.5 py-[3px] text-[10px] font-semibold tracking-[0.06em] text-accent-ink">LE MOINS COÛTEUX</span>}
                      </div>
                      <h4 className="mt-3 text-[15px] font-semibold text-ink">{p.titre}</h4>
                      <div className="mt-3 flex items-baseline gap-2">
                        <span className={`font-display text-[32px] font-semibold leading-none tracking-[-0.03em] tnum ${chiffrable ? 'text-ink' : 'text-faint'}`}>
                          {chiffrable ? montant(p.cout!) : 'n.c.'}
                        </span>
                        <OriginBadge o={p.origin} className="ml-auto" />
                      </div>
                      {chiffrable && (
                        <div className={`mt-2 text-[12.5px] tnum ${base.total + p.cout! > base.plafond ? 'text-alert' : 'text-muted'}`}>
                          Budget {num(base.total + p.cout!, 3)} M€
                          {base.total + p.cout! > base.plafond && (
                            <span className="ml-1 inline-flex items-center gap-1">
                              <TriangleAlert size={12} /> plafond dépassé
                            </span>
                          )}
                        </div>
                      )}
                      <p className="mt-3 text-[12.5px] leading-relaxed text-ink-2">{p.detail}</p>
                    </motion.button>
                  )
                })}
              </div>
            </section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
