import { ArrowRight } from 'lucide-react'
import { motion } from 'framer-motion'
import { B, PRESETS, afriqueEnvoisAn, budget, carbone, estPreset, scenarioBudget, seuilMer, SCENARIOS, type ScenarioId } from '../engine'
import { meur, num, pct, signed, int } from '../format'
import { useSim } from '../store'
import { AnimatedNumber } from '../components/AnimatedNumber'
import { Bridge } from '../components/Bridge'
import { Runway } from '../components/Runway'
import { Segmented } from '../components/Segmented'
import { OriginBadge } from '../components/OriginBadge'
import { Explicable } from '../components/Pourquoi'

type View = ScenarioId | 'leviers'

const enter = (i: number) => ({
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.25, delay: 0.04 * i, ease: [0.2, 0.7, 0.2, 1] },
})

/** Barres avant / après d'une région. */
function BeforeAfter({ avant, apres, max }: { avant: number; apres: number; max: number }) {
  const rows = [
    { k: "Aujourd'hui", v: avant, c: 'bg-ink/15' },
    { k: 'Après', v: apres, c: 'bg-accent' },
  ]
  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <div key={r.k} className="grid grid-cols-[76px_1fr_64px] items-center gap-3">
          <span className="text-[12px] text-muted">{r.k}</span>
          <div className="h-[8px] rounded-full bg-line-soft">
            <div className={`h-full rounded-full ${r.c}`} style={{ width: `${(r.v / max) * 100}%`, transition: 'width 220ms ease-out' }} />
          </div>
          <span className="text-right text-[13px] font-medium text-ink tnum">{meur(r.v)}</span>
        </div>
      ))}
    </div>
  )
}

function Fact({ k, v, o }: { k: string; v: string; o?: 'S' | 'M' | 'H' | 'C' | 'D' | 'N' }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] text-muted">{k}</div>
      <div className="mt-0.5 flex items-center gap-1.5 text-[13px] font-medium text-ink">
        <span className="truncate tnum">{v}</span>
        {o && <OriginBadge o={o} />}
      </div>
    </div>
  )
}

function RegionCard({
  i,
  code,
  title,
  meta,
  children,
  onClick,
  cta,
}: {
  i: number
  code: string
  title: string
  meta: string
  children: React.ReactNode
  onClick?: () => void
  cta?: string
}) {
  return (
    <motion.article {...enter(i)} className="card group flex flex-col p-6">
      <header className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-[5px] bg-ink px-1.5 py-[3px] font-display text-[10px] font-semibold tracking-[0.08em] text-white">{code}</span>
            <h3 className="font-display text-[17px] font-semibold tracking-[-0.01em] text-ink">{title}</h3>
          </div>
          <p className="mt-1.5 text-[12px] text-muted">{meta}</p>
        </div>
        {onClick && (
          <button
            onClick={onClick}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-medium text-accent transition-colors duration-150 hover:bg-accent-soft"
          >
            {cta ?? 'Ajuster'} <ArrowRight size={13} className="transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>
        )}
      </header>
      {children}
    </motion.article>
  )
}

export function Overview() {
  const { leviers, scenario, setScenario, setTab } = useSim()
  const modified = !estPreset(leviers) || leviers.base !== scenario
  const live = budget(leviers)
  const view: View = scenario
  const sc = scenarioBudget(scenario)
  const shown = { total: sc.total, afrique: sc.afrique, inde: sc.inde }
  const plafond = B.budget_scenarios.plafond
  const marge = shown.total - plafond
  const over = marge > 0

  const options: { id: View; label: string }[] = SCENARIOS.map((s) => ({ id: s.id, label: s.label }))
  const runway = [
    ...SCENARIOS.map((s) => ({ id: s.id, label: s.label, value: scenarioBudget(s.id).total })),
  ]

  const central = budget(leviers)
  const afMax = Math.max(central.afrique.avant, central.afrique.apres)
  const inMax = Math.max(central.inde.avant, central.inde.apres)

  return (
    <div className="space-y-6">
      {/* ---------- héros ---------- */}
      <motion.section {...enter(0)} className="card overflow-hidden">
        <div className="grid lg:grid-cols-[1.35fr_1fr]">
          <div className="p-8 lg:p-10">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="eyebrow">Budget transport et douane · annuel</div>
              <Segmented layoutId="sc-pill" size="sm" value={view} onChange={(v) => setScenario(v as ScenarioId)} options={options} />
            </div>

            <div className="mt-6 flex items-end gap-3">
              <Explicable id="budget" l={PRESETS[scenario]}>
                <AnimatedNumber
                  value={shown.total}
                  from={B.budget_sujet.total}
                  format={(v) => num(v)}
                  className="font-display text-[88px] font-semibold leading-[0.9] tracking-[-0.035em] text-ink sm:text-[112px]"
                />
              </Explicable>
              <span className="mb-2 font-display text-[28px] font-medium text-muted">M€</span>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-[14px]">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-1 text-[13px] font-semibold tnum ${
                  over ? 'bg-alert-soft text-alert' : 'bg-accent-soft text-accent-ink'
                }`}
              >
                {over ? `${num(marge)} M€ au-dessus du plafond` : `${num(-marge)} M€ sous le plafond`}
              </span>
              <span className="text-ink-2">
                plafond {num(plafond, 0)} M€ · {over ? 'surcoût' : 'économie'} de {pct(Math.abs(marge) / B.budget_sujet.total, 1)} du budget
              </span>
              <OriginBadge o="D" />
            </div>
            {scenario === 'stress' && (
              <p className="mt-3 max-w-[52ch] text-[13px] leading-relaxed text-muted">
                Même en stress, le budget reste sous le plafond ; hors coût financier du stock, il descend à {num(B.budget_scenarios.stress_hors_cout_financier_stock)} M€.
              </p>
            )}
            {scenario !== 'stress' && (
              <p className="mt-3 max-w-[52ch] text-[13px] leading-relaxed text-muted">
                Budget = 70 M€ du sujet + écart Afrique + écart Inde. Le gain Londres n'est pas compté tant que l'accord VISA/MasterCard
                n'est pas obtenu.
              </p>
            )}

            <div className="mt-8">
              <div className="eyebrow mb-1">Fourchette du dossier</div>
              <Runway points={runway} active={view} plafond={plafond} onPick={(id) => setScenario(id as ScenarioId)} />
            </div>
          </div>

          <div className="border-t border-line bg-[#FBFBFC] p-8 lg:border-l lg:border-t-0 lg:p-10">
            <div className="eyebrow">D'où vient l'écart</div>
            <p className="mt-1 text-[13px] text-muted">Scénario {SCENARIOS.find((s) => s.id === scenario)?.label.toLowerCase()}, modèle V7 de l'équipe</p>
            <div className="mt-7">
              <Bridge sujet={B.budget_sujet.total} plafond={plafond} v={shown} />
            </div>
            <div className="mt-8 grid grid-cols-2 gap-4 border-t border-line pt-6">
              <Fact
                k={`${shown.total > B.budget_sujet.total ? 'Surcoût' : 'Gain'} en % du PFO (${int(B.budget_scenarios.pfo_meur)} M€)`}
                v={pct(Math.abs(shown.total - B.budget_sujet.total) / B.budget_scenarios.pfo_meur, 2)}
                o="D"
              />
              <Explicable id="carbone" l={PRESETS[scenario]} className="block">
                <Fact
                  k={`CO2e, ${int(B.durable.tonnes_reportees_mer_total)} t reportées vers la mer`}
                  v={`${num(B.durable.co2e_t.total[0] / 1000, 1)} → ${num(carbone(PRESETS[scenario]).total / 1000, 1)} kt (${B.durable.co2e_variation_pct} %)`}
                  o="D"
                />
              </Explicable>
            </div>
            {modified && (
              <button
                onClick={() => setTab('carte')}
                className="mt-6 flex w-full items-center justify-between rounded-[10px] border border-accent-line bg-accent-soft px-4 py-3 text-left transition-colors duration-150 hover:bg-[#e1ebf9]"
              >
                <span className="text-[13px] text-accent-ink">
                  Votre scénario personnalisé donne <span className="font-semibold tnum">{meur(live.total)}</span>
                </span>
                <ArrowRight size={15} className="text-accent" />
              </button>
            )}
          </div>
        </div>
      </motion.section>

      {/* ---------- régions ---------- */}
      <div className="flex items-baseline justify-between px-1 pt-2">
        <h2 className="eyebrow">Par flux · {modified ? 'scénario personnalisé' : `scénario ${SCENARIOS.find((s) => s.id === scenario)?.label.toLowerCase()}`}</h2>
      </div>
      <section className="-mt-2 grid gap-6 lg:grid-cols-3">
        <RegionCard
          i={1}
          code="AFR"
          title="Afrique"
          meta={`${B.afrique.pays.length} pays · ${int(B.afrique.totaux.tonnes)} t · 2 gateways`}
          onClick={() => setTab('carte')}
        >
          <div className="mt-6 flex items-baseline gap-2">
            <Explicable id="afrique">
              <span className={`font-display text-[40px] font-semibold leading-none tracking-[-0.03em] tnum ${central.afrique.delta > 0 ? 'text-alert' : 'text-ink'}`}>
                {signed(central.afrique.delta)}
              </span>
            </Explicable>
            <span className="text-[15px] text-muted">M€ / an</span>
          </div>
          <div className="mt-5">
            <BeforeAfter avant={central.afrique.avant} apres={central.afrique.apres} max={afMax} />
          </div>
          <div className="mt-6 grid grid-cols-3 gap-3 border-t border-line pt-5">
            <Fact k="Envois / an" v={`${int(afriqueEnvoisAn())} → ${int(B.afrique.totaux.envois_an_cible)}`} o="D" />
            <Fact k="Part par mer" v={pct(leviers.merAfrique)} o="C" />
            <Explicable id="seuil" className="block">
              <Fact k="Seuil" v={pct(seuilMer(leviers))} o="D" />
            </Explicable>
          </div>
        </RegionCard>

        <RegionCard
          i={2}
          code="IND"
          title="Inde"
          meta={`${B.inde.villes.length} villes · ${int(B.inde.totaux.tonnes)} t · entrepôt Bhiwandi`}
          onClick={() => setTab('carte')}
        >
          <div className="mt-6 flex items-baseline gap-2">
            <Explicable id="inde">
              <span className="font-display text-[40px] font-semibold leading-none tracking-[-0.03em] text-ink tnum">{signed(central.inde.delta)}</span>
            </Explicable>
            <span className="text-[15px] text-muted">M€ / an</span>
            <span className="ml-1 text-[13px] font-medium text-accent-ink tnum">{pct(central.inde.delta / central.inde.avant)}</span>
          </div>
          <div className="mt-5">
            <BeforeAfter avant={central.inde.avant} apres={central.inde.apres} max={inMax} />
          </div>
          <div className="mt-6 grid grid-cols-3 gap-3 border-t border-line pt-5">
            <Fact k="Surface louée" v={`${int(leviers.surfaceM2)} m²`} o="C" />
            <Fact k="Part par mer" v={pct(leviers.merInde)} o="C" />
            <Fact k="Ouverture 3PL" v={`${B.inde.options_5_ans.louer_3pl.ouverture_mois.join('–')} mois`} o="D" />
          </div>
        </RegionCard>

        <RegionCard i={3} code="LON" title="Londres" meta={`Singapour → Heathrow · ${int(B.londres.tonnes)} t · ${B.londres.incoterm}`}>
          <div className="mt-6 flex items-baseline gap-2">
            <Explicable id="londres">
              <span className="font-display text-[40px] font-semibold leading-none tracking-[-0.03em] text-ink tnum">{num(B.londres.gain_par_10pct_meur, 1)}</span>
            </Explicable>
            <span className="text-[15px] text-muted">M€ par tranche de 10 %</span>
          </div>
          <p className="mt-5 text-[13px] leading-relaxed text-ink-2">
            Gain potentiel sur le poste sécurisé de {num(B.londres.poste_securise_meur, 0)} M€, <span className="font-medium text-ink">non compté</span> dans le
            budget tant que VISA/MasterCard n'a pas validé l'emballage scellé.
          </p>
          <div className="mt-auto grid grid-cols-3 gap-3 border-t border-line pt-5">
            <Fact k="Vols / semaine" v={String(B.londres.vols_par_semaine)} o="S" />
            <Fact k="Délai max" v={`${B.londres.delai_max_jours} jours`} o="S" />
            <Fact k="Coût BRINKS" v="n.c." o="N" />
          </div>
        </RegionCard>
      </section>

    </div>
  )
}
