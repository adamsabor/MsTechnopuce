/**
 * Salle de crise : un seul écran autour de la carte.
 *  - Lancer : un risque du registre et une intensité (ou une alerte réelle) ;
 *  - Briefing : l'IA rédige la dépêche et l'analyse, citations et chiffres contrôlés ;
 *  - Carte : la crise se propage sur le réseau (parcours calculé par le code) ;
 *  - Décision : le moteur chiffre les plans de repli (coût, retard client, carbone), l'équipe valide.
 */
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronDown, CircleAlert, Grid3x3, Loader2, Play, Square, TriangleAlert, X } from 'lucide-react'
import { B, budget } from '../engine'
import { RISKS, impact, meilleur, missing, valid, type RiskId } from '../disruption'
import { int, montant, num, pct } from '../format'
import { useSim } from '../store'
import { useCrise } from '../ia/store'
import { INTENSITES, paramsChoc, statut, type Intensite, type Statut } from '../ia/analyse'
import { AnimatedNumber } from '../components/AnimatedNumber'
import { OriginBadge } from '../components/OriginBadge'
import { Segmented } from '../components/Segmented'
import { Frise, ParamChip } from '../components/Choc'
import { Arbre, Bloc, COURT, CommentCaMarche, ETAPES, EXEMPLES, Gravite, KPI_NOM, Matrice, ORDRE, Texte, Trace, nomModele } from './Crise'

const CriseCarte = lazy(() => import('../components/CriseCarte'))

const NIVEAU: Record<string, number> = {
  Faible: 0,
  Moyenne: 1,
  Moyen: 1,
  Élevée: 2,
  Élevé: 2,
}
/** Risques triés du plus critique au moins critique (probabilité × impact du dossier). */
const RISQUES = [...B.risques].sort((a, b) => (NIVEAU[b.probabilite] + 1) * (NIVEAU[b.impact] + 1) - (NIVEAU[a.probabilite] + 1) * (NIVEAU[a.impact] + 1))

const chiffrable = (id: string): id is RiskId => id in RISKS
const jours = (v: number | null) => (v == null ? 'n.c.' : v === 0 ? 'aucun' : `+${int(v)} j`)
const tonnes = (v: number | null) => (v == null ? 'n.c.' : v < 0.5 ? 'aucune' : `+${int(v)} t`)

export function SalleCrise() {
  const leviers = useSim((s) => s.leviers)
  const { choc, setRisk, setParam, remplirChoc, valider, setPlan } = useSim()
  const c = useCrise()
  const risque = c.choisi
  const [intensite, setIntensite] = useState<Intensite>('forte')
  const [mode, setMode] = useState<'crise' | 'alerte'>('crise')
  const [voirMatrice, setVoirMatrice] = useState(false)
  const [aide, setAide] = useState(false)
  const [st, setSt] = useState<Statut | null>(null)
  const [cite, setCite] = useState<number | null>(null)
  const [voirSources, setVoirSources] = useState(false)
  const sourcesRef = useRef<HTMLDivElement>(null)
  const [faits, setFaits] = useState<Set<string>>(new Set())
  useEffect(() => {
    statut().then(setSt)
  }, [])

  const enCours = !['vide', 'fini', 'erreur'].includes(c.etape)
  const r = c.resultat
  const douteux = useMemo(() => new Set(c.chiffres.filter((x) => !x.ok).map((x) => x.brut)), [c.chiffres])
  const verifies = c.chiffres.filter((x) => x.ok).length

  // Fin d'analyse : le risque retenu devient le risque courant, ses paramètres passent au moteur (à valider).
  useEffect(() => {
    if (c.etape !== 'fini' || !r) return
    if (r.risque !== 'hors_dossier') {
      c.setChoisi(r.risque)
      setFaits((f) => new Set(f).add(r.risque))
    }
    const pc = paramsChoc(r)
    if (pc) remplirChoc(pc.risk, pc.params)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.etape, r])

  const choisir = (id: string) => {
    c.setChoisi(id)
    if (chiffrable(id)) setRisk(id)
  }
  const lancer = () => {
    if (enCours) return c.annuler()
    if (mode === 'alerte') c.lancer(leviers)
    else {
      if (chiffrable(risque)) setRisk(risque)
      c.generer(risque, intensite, leviers)
    }
  }
  const onCite = (n: number) => {
    setCite(n)
    setVoirSources(true)
    setTimeout(() => sourcesRef.current?.querySelector(`[data-s="${n}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60)
  }
  const cx = (t: string) => <Texte t={t} src={c.sources} douteux={douteux} onCite={onCite} />

  // Moteur : choc courant (paramètres proposés par l'IA ou saisis), une fois validé.
  const risqueChoc = chiffrable(risque) ? risque : null
  const synchro = risqueChoc && choc.risk === risqueChoc
  const imp = synchro && choc.valide ? impact(choc.risk, choc.params, leviers) : null
  const best = imp ? meilleur(imp) : null
  const planId = choc.plan ?? (r?.plan_recommande && imp?.plans.some((p) => p.id === r.plan_recommande && p.cout != null) ? r.plan_recommande : best?.id) ?? null
  const plan = imp?.plans.find((p) => p.id === planId) ?? null
  const base = budget(leviers)
  const total = base.total + (plan?.cout ?? 0)
  const fiche = B.risques.find((x) => x.id === risque)!
  const idx = ORDRE.indexOf(c.etape)
  // Paramètres du choc : proposés par l'IA (ou lus par la barre de commande), modifiables, à valider.
  const blocParams =
    risqueChoc && synchro && (r || choc.lus.length > 0) ? (
      <div className="mt-4 rounded-[10px] border border-line bg-[#FBFBFC] p-3">
        <div className="mb-2 flex items-baseline justify-between">
          <h4 className="eyebrow">Paramètres proposés</h4>
          <span className="text-[11px] text-faint">modifiables</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {RISKS[risqueChoc].params.map((d) => (
            <ParamChip key={d.id} d={d} v={choc.params[d.id] ?? null} lu={choc.lus.includes(d.id)} onSet={(v) => setParam(d.id, v)} />
          ))}
        </div>
        {r && r.extraits.length > 0 && (
          <ul className="mt-2 space-y-1">
            {r.extraits.slice(0, 3).map((e, i) => (
              <li key={i} className="text-[11px] leading-snug text-muted">
                <span className="text-faint">{RISKS[risqueChoc].params.find((d) => d.id === e.parametre)?.label ?? e.parametre} ← </span>« {e.citation} »
              </li>
            ))}
          </ul>
        )}
      </div>
    ) : null

  return (
    <section className="card overflow-hidden" aria-label="Salle de crise">
      {/* ---------- en-tête ---------- */}
      <div className="flex flex-wrap items-end justify-between gap-4 px-7 pb-4 pt-6">
        <div>
          <div className="eyebrow">Salle de crise</div>
          <h2 className="mt-1 font-display text-[24px] font-semibold tracking-[-0.02em] text-ink">Choisissez un risque, l’IA déroule la crise</h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setAide((v) => !v)}
            aria-expanded={aide}
            className={`rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors duration-150 ${aide ? 'border-ink bg-ink text-white' : 'border-line text-ink-2 hover:border-faint hover:text-ink'}`}
          >
            Comment l’IA travaille
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[11.5px] text-ink-2">
            <span className={`h-1.5 w-1.5 rounded-full ${st?.actif ? 'bg-accent' : 'bg-faint'}`} />
            {st == null ? 'Connexion…' : st.actif ? `Modèle ${nomModele(c.modele ?? st.modele)}` : 'Hors ligne · analyse par mots-clés'}
          </span>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {aide && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden px-7"
          >
            <div className="pb-4">
              <CommentCaMarche />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---------- barre de lancement ---------- */}
      <div className="border-y border-line bg-[#FBFBFC] px-7 py-4">
        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            layoutId="salle-mode"
            size="sm"
            value={mode}
            onChange={setMode}
            options={[
              { id: 'crise', label: 'Crise simulée' },
              { id: 'alerte', label: 'Alerte réelle' },
            ]}
          />
          {mode === 'crise' ? (
            <>
              <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
                {RISQUES.map((x) => {
                  const on = x.id === risque
                  return (
                    <button
                      key={x.id}
                      onClick={() => choisir(x.id)}
                      aria-pressed={on}
                      title={`${x.titre} · probabilité ${x.probabilite.toLowerCase()}, impact ${x.impact.toLowerCase()}`}
                      className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[8px] border px-2.5 text-[12px] transition-colors duration-150 ${
                        on ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink-2 hover:border-faint hover:text-ink'
                      }`}
                    >
                      <span className={`font-display text-[11px] font-semibold ${on ? 'text-white/70' : 'text-faint'}`}>{x.id}</span>
                      {COURT[x.id]}
                      {chiffrable(x.id) && <span className={`h-1.5 w-1.5 rounded-full ${on ? 'bg-white' : 'bg-accent'}`} title="Chiffrable par le moteur" />}
                      {faits.has(x.id) && <Check size={11} className={on ? 'text-white/80' : 'text-accent'} />}
                    </button>
                  )
                })}
              </div>
              <button
                onClick={() => setVoirMatrice((v) => !v)}
                aria-expanded={voirMatrice}
                title="Matrice probabilité × impact (glisser pour recoter)"
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[8px] border px-2.5 text-[12px] font-medium transition-colors duration-150 ${
                  voirMatrice ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink-2 hover:border-faint hover:text-ink'
                }`}
              >
                <Grid3x3 size={13} /> Matrice
              </button>
            </>
          ) : (
            <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
              {EXEMPLES.map((e) => (
                <button
                  key={e.titre}
                  onClick={() => c.setAlerte(e.texte)}
                  className="rounded-full border border-line bg-white px-2.5 py-[3px] text-[11.5px] text-ink-2 hover:border-faint hover:text-ink"
                >
                  {e.titre}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          {mode === 'crise' ? (
            <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Intensité">
              {INTENSITES.map((i, k) => {
                const on = intensite === i.id
                return (
                  <button
                    key={i.id}
                    role="radio"
                    aria-checked={on}
                    onClick={() => setIntensite(i.id)}
                    title={i.guide}
                    className={`inline-flex h-10 items-center gap-2 rounded-[9px] border px-3 text-[12.5px] font-semibold transition-colors duration-150 ${
                      on ? (i.id === 'extreme' ? 'border-alert bg-alert text-white' : 'border-ink bg-ink text-white') : 'border-line bg-white text-ink-2 hover:border-faint'
                    }`}
                  >
                    {i.label}
                    <span className="flex gap-[2px]">
                      {[0, 1, 2].map((j) => (
                        <span
                          key={j}
                          className={`h-[4px] w-2.5 rounded-full ${j <= k ? (on ? 'bg-white' : i.id === 'extreme' ? 'bg-alert' : 'bg-ink-2') : on ? 'bg-white/30' : 'bg-track'}`}
                        />
                      ))}
                    </span>
                  </button>
                )
              })}
            </div>
          ) : (
            <textarea
              value={c.alerte}
              onChange={(e) => c.setAlerte(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') (e.preventDefault(), lancer())
                e.stopPropagation()
              }}
              rows={2}
              placeholder="Collez une dépêche, un message de transporteur ou une note de veille…"
              className="min-w-[280px] flex-1 resize-none rounded-[10px] border border-line bg-white px-3.5 py-2.5 text-[13px] leading-relaxed text-ink outline-none placeholder:text-faint focus:border-accent focus:ring-2 focus:ring-accent/15"
              aria-label="Alerte à analyser"
            />
          )}
          <span className="hidden flex-1 text-[12px] text-muted md:block">
            {mode === 'crise'
              ? `${risque} · ${fiche.titre}${chiffrable(risque) ? ' · chiffrable par le moteur' : ' · analyse sans chiffrage'}`
              : 'L’IA rattache l’alerte au risque le plus proche du registre.'}
          </span>
          <button
            onClick={lancer}
            disabled={!enCours && mode === 'alerte' && c.alerte.trim().length < 12}
            className={`ml-auto inline-flex h-10 shrink-0 items-center gap-2 rounded-[10px] px-5 text-[13.5px] font-semibold text-white transition-colors duration-150 disabled:bg-track disabled:text-faint ${
              enCours ? 'bg-ink hover:bg-ink-2' : 'bg-accent hover:bg-accent-ink'
            }`}
          >
            {enCours ? <Square size={13} /> : <Play size={14} />}
            {enCours ? 'Arrêter' : mode === 'crise' ? 'Lancer la crise' : 'Analyser l’alerte'}
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {voirMatrice && mode === 'crise' && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-b border-line"
          >
            <div className="px-7 py-5">
              <Matrice choisi={risque} onChoisir={choisir} faits={faits} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---------- briefing · carte · décision ---------- */}
      <div className="grid lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.3fr)_minmax(0,0.95fr)]">
        {/* briefing */}
        <div className="min-w-0 border-b border-line p-6 lg:max-h-[640px] lg:overflow-y-auto lg:border-b-0 lg:border-r">
          <div className="flex items-baseline justify-between">
            <h3 className="eyebrow">Briefing</h3>
            {c.etape === 'fini' && (
              <span className="flex items-center gap-2 text-[11px] text-faint tnum">
                {num(c.duree / 1000, 1)} s
                <button onClick={c.effacer} className="rounded p-0.5 hover:bg-line-soft hover:text-ink-2" aria-label="Effacer l’analyse">
                  <X size={12} />
                </button>
              </span>
            )}
          </div>

          {c.etape === 'vide' ? (
            <div className="mt-3">
              <div className="flex items-center gap-2">
                <span className="rounded-[6px] bg-ink px-2 py-[3px] text-[11px] font-semibold text-white">{fiche.id}</span>
                <span className="inline-flex items-center gap-1.5 text-[11.5px] text-muted">
                  probabilité {fiche.probabilite.toLowerCase()} · impact {fiche.impact.toLowerCase()} <OriginBadge o="D" />
                </span>
              </div>
              <h4 className="mt-2.5 font-display text-[19px] font-semibold leading-snug tracking-[-0.01em] text-ink">{fiche.titre}</h4>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
                <span className="font-medium text-ink">Parade du dossier : </span>
                {fiche.parade_dossier}.
              </p>
              <p className="mt-1.5 text-[11.5px] text-faint">
                Flux {fiche.flux.toLowerCase()} · {fiche.statut}
                {fiche.sources ? ` · ${fiche.sources}` : ''}
              </p>
              {blocParams}
              <ol className="mt-6 space-y-3 border-t border-line-soft pt-5">
                {[
                  ['L’IA imagine la crise', 'Une dépêche plausible, calibrée sur les précédents réels de l’historique.'],
                  ['Elle l’analyse avec le dossier', 'Chaque affirmation est citée, chaque chiffre est vérifié.'],
                  ['Le moteur la chiffre', 'Plans de repli comparés sur le coût, le retard client et le carbone.'],
                ].map(([t, d], k) => (
                  <li key={t} className="grid grid-cols-[22px_1fr] gap-2.5">
                    <span className="grid h-[22px] w-[22px] place-items-center rounded-full border border-line text-[10.5px] font-semibold text-ink-2">{k + 1}</span>
                    <div>
                      <div className="text-[12.5px] font-semibold text-ink">{t}</div>
                      <div className="text-[12px] leading-snug text-muted">{d}</div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          ) : (
            <div className="mt-3">
              {/* étapes */}
              <ol className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                {ETAPES.map((e, k) => {
                  const pos = ORDRE.indexOf(e.id)
                  const fait = idx > pos
                  const actif = c.etape === e.id
                  return (
                    <li key={e.id} className="flex items-center gap-1.5">
                      <span
                        className={`grid h-4 w-4 shrink-0 place-items-center rounded-full text-[9.5px] font-semibold ${fait ? 'bg-accent text-white' : actif ? 'bg-accent-soft text-accent-ink' : 'bg-line-soft text-faint'}`}
                      >
                        {fait ? <Check size={9} /> : actif ? <Loader2 size={9} className="animate-spin" /> : k + 1}
                      </span>
                      <span className={`truncate text-[11.5px] ${fait || actif ? 'text-ink-2' : 'text-faint'}`}>{e.titre}</span>
                    </li>
                  )
                })}
              </ol>
              {c.erreur && (
                <div className="mt-3 flex items-start gap-2 rounded-[9px] bg-[#FBF3E6] px-3 py-2 text-[11.5px] text-[#8A5A00]">
                  <CircleAlert size={13} className="mt-[1px] shrink-0" /> Modèle indisponible ({c.erreur}) : analyse par mots-clés.
                </div>
              )}

              {c.scenario && (
                <div className="mt-4 rounded-[10px] border border-line bg-[#FBFBFC] px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="eyebrow !text-[10px]">{c.mission?.type === 'generation' ? 'Dépêche · crise simulée' : 'Alerte analysée'}</span>
                    {c.mission?.type === 'generation' && <span className="text-[10.5px] text-faint">fictive</span>}
                  </div>
                  <p className="mt-1 text-[13px] italic leading-relaxed text-ink">{c.scenario}</p>
                </div>
              )}

              {r ? (
                <>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <span className="rounded-[6px] bg-ink px-2 py-[3px] text-[11px] font-semibold text-white">{r.risque === 'hors_dossier' ? 'Hors dossier' : r.risque}</span>
                    <Gravite n={r.gravite} />
                    <span className="text-[11.5px] text-muted">
                      Confiance <span className="font-semibold text-ink-2 tnum">{pct(r.confiance)}</span>
                    </span>
                  </div>
                  <h4 className="mt-2 font-display text-[18px] font-semibold leading-snug tracking-[-0.01em] text-ink">{r.titre}</h4>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 text-[11.5px]">
                    {c.chiffres.length > 0 && (
                      <span className={douteux.size ? 'text-alert' : 'text-accent-ink'}>
                        {douteux.size ? `${douteux.size} chiffre${douteux.size > 1 ? 's' : ''} non retrouvé${douteux.size > 1 ? 's' : ''}` : `${verifies} chiffres vérifiés`}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-muted">
                      {c.locale ? 'gabarit local' : nomModele(c.modele)} <OriginBadge o={c.locale ? 'SIM' : 'LLM'} />
                    </span>
                  </div>
                </>
              ) : (
                <div className="mt-4 h-[20px] w-48 animate-pulse rounded-[6px] bg-line-soft" />
              )}
              {blocParams}
              <p className="mt-3 whitespace-pre-line text-[13px] leading-[1.7] text-ink-2">
                {cx(c.partiel)}
                {enCours && c.etape === 'modele' && <span className="ml-0.5 inline-block h-[14px] w-[2px] translate-y-[2px] animate-pulse bg-accent" />}
              </p>
            </div>
          )}
        </div>

        {/* carte */}
        <div className="min-w-0 border-b border-line p-3 lg:border-b-0">
          <Suspense fallback={<div className="h-[614px] rounded-[12px] border border-line bg-[#E4EAF2]" />}>
            <CriseCarte className="h-[420px] lg:h-[614px]" risque={risque} />
          </Suspense>
        </div>

        {/* décision */}
        <div className="min-w-0 p-6 lg:max-h-[640px] lg:overflow-y-auto lg:border-l lg:border-line">
          <h3 className="eyebrow">Décision</h3>
          <div className="mt-3 text-[12px] text-muted">{imp && plan ? `Budget avec le plan « ${plan.titre.toLowerCase()} »` : 'Budget actuel'}</div>
          <div className="mt-1 flex items-end gap-1.5">
            <AnimatedNumber
              value={total}
              from={base.total}
              format={(v) => num(v, imp ? 3 : 2)}
              className={`font-display text-[44px] font-semibold leading-[0.95] tracking-[-0.035em] ${total > base.plafond ? 'text-alert' : 'text-ink'}`}
            />
            <span className="mb-1 font-display text-[15px] font-medium text-muted">M€</span>
            <OriginBadge o={imp ? 'SIM' : 'D'} className="mb-1.5 ml-1" />
          </div>
          <div className="mt-1.5 text-[12px] tnum text-muted">
            {total > base.plafond ? (
              <span className="text-alert">{num(total - base.plafond)} M€ au-dessus du plafond</span>
            ) : (
              `${num(base.plafond - total)} M€ sous le plafond de ${int(base.plafond)} M€`
            )}
          </div>

          <div className="mt-5 border-t border-line pt-4">
            {!r && !imp && !blocParams ? (
              <p className="text-[12.5px] leading-relaxed text-muted">
                Lancez une crise : le moteur chiffrera ici chaque plan de repli sur trois critères, le <span className="text-ink-2">coût</span>, le{' '}
                <span className="text-ink-2">retard client</span> et le <span className="text-ink-2">carbone</span>.
              </p>
            ) : r && !risqueChoc ? (
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-semibold text-ink">Parade recommandée</span>
                  <span className="rounded-[5px] bg-line-soft px-1.5 py-[2px] text-[10px] font-semibold text-muted">NON CHIFFRABLE EN V1</span>
                </div>
                <p className="mt-2 text-[12.5px] leading-relaxed text-ink-2">{r.justification_plan ? cx(r.justification_plan) : `${fiche.parade_dossier}.`}</p>
              </div>
            ) : risqueChoc && synchro && !valid(choc.risk, choc.params) ? (
              <p className="text-[12.5px] leading-relaxed text-muted">
                {missing(choc.risk, choc.params).length} paramètre
                {missing(choc.risk, choc.params).length > 1 ? 's' : ''} à fixer dans le briefing (
                {missing(choc.risk, choc.params)
                  .map((d) => d.label.toLowerCase())
                  .join(', ')}
                ) avant de chiffrer.
              </p>
            ) : risqueChoc && synchro && !choc.valide ? (
              <div>
                <p className="text-[12.5px] leading-relaxed text-ink-2">
                  Les amplitudes proposées sont des <span className="font-semibold">hypothèses</span> : le dossier ne les donne pas. Vous les validez avant tout chiffrage.
                </p>
                <button
                  onClick={valider}
                  className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-[10px] bg-accent text-[13.5px] font-semibold text-white transition-colors duration-150 hover:bg-accent-ink"
                >
                  <Check size={15} /> Valider et chiffrer
                </button>
              </div>
            ) : imp ? (
              <div className="space-y-2">
                {imp.plans.map((p, k) => {
                  const on = p.id === planId
                  const ok = p.cout != null
                  const ia = r?.plan_recommande === p.id
                  return (
                    <motion.button
                      key={p.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22, delay: 0.06 * k }}
                      onClick={() => ok && setPlan(p.id)}
                      disabled={!ok}
                      aria-pressed={on}
                      className={`w-full rounded-[11px] border bg-white p-3.5 text-left transition-[border-color,box-shadow] duration-150 ${
                        on ? 'border-accent shadow-[0_0_0_3px_rgba(27,95,193,.12)]' : ok ? 'border-line hover:border-faint' : 'cursor-default border-dashed border-line opacity-75'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[13px] font-semibold text-ink">{p.titre}</span>
                        {ia && <span className="rounded-[5px] bg-ink px-1.5 py-[2px] text-[9.5px] font-semibold tracking-[0.04em] text-white">IA</span>}
                        {best?.id === p.id && (
                          <span className="rounded-[5px] bg-accent-soft px-1.5 py-[2px] text-[9.5px] font-semibold tracking-[0.04em] text-accent-ink">MOINS COÛTEUX</span>
                        )}
                      </div>
                      <div className="mt-2.5 grid grid-cols-3 gap-2">
                        {[
                          ['Coût', ok ? montant(p.cout!) : 'n.c.'],
                          ['Retard client', jours(p.retard)],
                          ['Carbone', tonnes(p.co2)],
                        ].map(([k, v]) => (
                          <div key={k}>
                            <div className="text-[10.5px] text-muted">{k}</div>
                            <div className={`text-[13.5px] font-semibold tnum ${v === 'n.c.' ? 'text-faint' : 'text-ink'}`}>{v}</div>
                          </div>
                        ))}
                      </div>
                      {ok && base.total + p.cout! > base.plafond && (
                        <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-alert">
                          <TriangleAlert size={11} /> plafond dépassé
                        </div>
                      )}
                    </motion.button>
                  )
                })}
                {r?.plan_recommande && best && (
                  <div
                    className={`mt-1 flex items-start gap-2 rounded-[9px] px-3 py-2 text-[11.5px] leading-relaxed ${
                      r.plan_recommande === best.id ? 'bg-accent-soft text-accent-ink' : 'bg-[#FBF3E6] text-[#8A5A00]'
                    }`}
                  >
                    {r.plan_recommande === best.id ? <Check size={13} className="mt-[2px] shrink-0" /> : <CircleAlert size={13} className="mt-[2px] shrink-0" />}
                    {r.plan_recommande === best.id
                      ? 'L’IA et le moteur sont d’accord : c’est aussi le moins coûteux.'
                      : 'L’IA privilégie un autre critère que le coût (délai, sécurité) : à arbitrer par l’équipe.'}
                  </div>
                )}
                {r?.justification_plan && <p className="pt-1 text-[11.5px] leading-relaxed text-muted">{cx(r.justification_plan)}</p>}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* ---------- frise ---------- */}
      {imp && planId && (
        <div className="border-t border-line px-7 py-5">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h3 className="eyebrow">Coût cumulé sur 52 semaines</h3>
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-muted">
              {imp.faits.map((f) => (
                <span key={f.k} className="inline-flex items-center gap-1">
                  {f.k} <span className={`font-semibold tnum ${f.tone === 'alert' ? 'text-alert' : 'text-ink-2'}`}>{f.v}</span>
                </span>
              ))}
            </span>
          </div>
          <div className="mt-3">
            <Frise i={imp} plan={planId} risk={choc.risk} />
          </div>
        </div>
      )}

      {/* ---------- à suivre ---------- */}
      {r && c.etape === 'fini' && (
        <div className="grid gap-6 border-t border-line px-7 py-5 md:grid-cols-3">
          {r.indicateurs.length > 0 && (
            <Bloc titre="Indicateurs à suivre" droite={<OriginBadge o="D" />}>
              <ul className="space-y-2">
                {r.indicateurs.map((i) => {
                  const k = B.kpis.find((x) => x.id === i.id)!
                  return (
                    <li key={i.id}>
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-[12.5px] font-semibold text-ink">{KPI_NOM[i.id] ?? i.id}</span>
                        <span className="shrink-0 text-[11px] tnum text-ink-2">cible {k.cible}</span>
                      </div>
                      {i.pourquoi && <p className="mt-0.5 text-[11.5px] leading-snug text-muted">{cx(i.pourquoi)}</p>}
                    </li>
                  )
                })}
              </ul>
            </Bloc>
          )}
          {r.branches.length > 0 && (
            <Bloc titre="Arbre de réflexion de l’équipe">
              <Arbre actifs={r.branches} />
            </Bloc>
          )}
          {(r.questions.length > 0 || r.signaux.length > 0) && (
            <Bloc titre="Questions et signaux">
              <ul className="list-disc space-y-1 pl-4 text-[12px] leading-snug text-ink-2 marker:text-faint">
                {[...r.questions, ...r.signaux].map((q) => (
                  <li key={q}>{cx(q)}</li>
                ))}
              </ul>
            </Bloc>
          )}
        </div>
      )}

      {c.etape === 'fini' && <Trace c={c} leviers={leviers} />}

      {/* ---------- sources ---------- */}
      {c.sources.length > 0 && (
        <div className="border-t border-line px-7 py-3">
          <button
            onClick={() => setVoirSources((v) => !v)}
            aria-expanded={voirSources}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ink-2 hover:text-ink"
          >
            <ChevronDown size={14} className={`transition-transform duration-200 ${voirSources ? 'rotate-180' : ''}`} />
            Sources consultées · {c.sources.length} passages du dossier, de l’arbre de réflexion et de l’historique
          </button>
          {voirSources && (
            <div ref={sourcesRef} className="mt-3 grid max-h-[360px] gap-2 overflow-y-auto pr-1 md:grid-cols-2">
              {c.sources.map((s) => (
                <div
                  key={s.n}
                  data-s={s.n}
                  className={`rounded-[10px] border bg-white px-3 py-2.5 transition-colors duration-200 ${cite === s.n ? 'border-accent ring-2 ring-accent/15' : 'border-line'}`}
                >
                  <div className="flex items-center gap-2">
                    <span className="rounded-[4px] bg-accent-soft px-1 text-[10.5px] font-semibold text-accent-ink tnum">S{s.n}</span>
                    <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-ink">{s.p.titre}</span>
                    <OriginBadge o={s.p.o} />
                  </div>
                  <div className="mt-1 truncate text-[10.5px] text-faint">{s.p.source}</div>
                  <p className="mt-1.5 line-clamp-4 text-[11.5px] leading-snug text-muted">{s.p.texte}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
