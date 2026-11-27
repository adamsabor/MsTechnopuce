import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Check, ChevronDown, CircleAlert, Loader2, Map as MapIcon, Square, X } from 'lucide-react'
import { B } from '../engine'
import { RISKS } from '../disruption'
import { int, montant, num, pct } from '../format'
import { useSim } from '../store'
import { OriginBadge } from '../components/OriginBadge'
import { useCrise, type Etape } from '../ia/store'
import { chiffrage, nombresDe, paramsChoc, statut, type Resultat, type Source, type Statut } from '../ia/analyse'
import { ARBRE, POINTS } from '../ia/corpus'

// ---------------------------------------------------------------------------
// Alertes d'exemple (fictives, rédigées pour la démonstration)
// ---------------------------------------------------------------------------

const EXEMPLES: { titre: string; texte: string }[] = [
  {
    titre: 'Grève au port de Durban',
    texte:
      "Alerte transitaire, 27 novembre : grève générale des dockers au terminal à conteneurs de Durban. L'opérateur portuaire annonce 10 à 14 jours d'attente en rade pour les porte-conteneurs, pendant au moins trois semaines à partir de cette semaine. Les armateurs appliquent une surcharge de congestion.",
  },
  {
    titre: 'Mer Rouge fermée',
    texte:
      'Note de veille : reprise des attaques en mer Rouge, les principaux armateurs suspendent le transit par Bab el-Mandeb pour 8 semaines au moins. Les taux spot Asie → Afrique bondissent de 35 % dès la semaine prochaine, les capacités se tendent sur la route du Cap.',
  },
  {
    titre: 'Roupie en hausse',
    texte:
      "Message du 3PL de Bhiwandi : la roupie s'est fortement appréciée, l'euro perd 7 % face à l'INR depuis le début du mois. Le prestataire demande une révision de ses prix et les tarifs de fret aérien Chine → Inde augmentent de 5 % sur le trimestre.",
  },
  {
    titre: 'Import Inde restreint',
    texte:
      "Dépêche réglementaire : New Delhi durcit les contrôles sur les importations de composants électroniques en provenance de Chine. Licence préalable exigée, dédouanement allongé à Nhava Sheva, entrée en vigueur sous 30 jours.",
  },
]

const KPI_NOM: Record<string, string> = {
  part_mer_afrique: 'Part par mer Afrique',
  part_mer_inde: 'Part par mer Inde',
  cout_kg_liaison: 'Coût par kg et par liaison',
  gains_cumules: 'Gains cumulés',
  departs_tenus: 'Départs tenus',
  livraisons_delai_inde: 'Livraisons dans le délai (Inde)',
  exactitude_stock: 'Exactitude du stock',
  mise_en_stock: 'Mise en stock',
  pertes_dommages: 'Pertes et dommages',
  delai_singapour_heathrow: 'Délai Singapour → Heathrow',
}

const ETAPES: { id: Etape; titre: string }[] = [
  { id: 'recherche', titre: 'Recherche dans le dossier' },
  { id: 'modele', titre: 'Lecture par le modèle' },
  { id: 'chiffrage', titre: 'Chiffrage par le moteur' },
  { id: 'controle', titre: 'Contrôle des chiffres' },
]
const ORDRE: Etape[] = ['vide', 'recherche', 'modele', 'chiffrage', 'controle', 'fini']

const nomModele = (m: string | null) => (m ? m.split('/').pop()!.replace(/:free$/, '').replace(/-/g, ' ') : '')

// ---------------------------------------------------------------------------
// Texte de l'analyse : citations cliquables, chiffres non retrouvés soulignés
// ---------------------------------------------------------------------------

function Texte({ t, src, douteux, onCite }: { t: string; src: Source[]; douteux: Set<string>; onCite: (n: number) => void }) {
  const morceaux = useMemo(() => {
    const out: { k: 'txt' | 'cite' | 'num'; v: string }[] = []
    const re = /\[S(\d+)\]/g
    let last = 0
    for (const m of t.matchAll(re)) {
      if (m.index! > last) out.push({ k: 'txt', v: t.slice(last, m.index) })
      out.push({ k: 'cite', v: m[1] })
      last = m.index! + m[0].length
    }
    if (last < t.length) out.push({ k: 'txt', v: t.slice(last) })
    // Chiffres douteux dans les morceaux de texte.
    return out.flatMap((x) => {
      if (x.k !== 'txt' || douteux.size === 0) return [x]
      const parts: typeof out = []
      let rest = x.v
      for (const n of nombresDe(x.v)) {
        if (!douteux.has(n)) continue
        const i = rest.indexOf(n)
        if (i < 0) continue
        parts.push({ k: 'txt', v: rest.slice(0, i) }, { k: 'num', v: n })
        rest = rest.slice(i + n.length)
      }
      parts.push({ k: 'txt', v: rest })
      return parts
    })
  }, [t, douteux])
  return (
    <>
      {morceaux.map((m, i) =>
        m.k === 'txt' ? (
          <span key={i}>{m.v}</span>
        ) : m.k === 'num' ? (
          <span key={i} className="underline decoration-alert decoration-wavy decoration-1 underline-offset-[3px]" title="Chiffre introuvable dans le dossier, l'alerte ou le moteur">
            {m.v}
          </span>
        ) : (
          <button
            key={i}
            onClick={() => onCite(Number(m.v))}
            title={src.find((s) => s.n === Number(m.v))?.p.titre ?? 'Source inconnue'}
            className={`mx-[1px] inline-flex h-[17px] -translate-y-[1px] items-center rounded-[4px] px-1 align-middle text-[10.5px] font-semibold tnum transition-colors ${
              src.some((s) => s.n === Number(m.v)) ? 'bg-accent-soft text-accent-ink hover:bg-accent hover:text-white' : 'bg-alert-soft text-alert'
            }`}
          >
            S{m.v}
          </button>
        ),
      )}
    </>
  )
}

// ---------------------------------------------------------------------------
// Blocs du résultat
// ---------------------------------------------------------------------------

function Gravite({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11.5px] text-muted">
      Gravité
      <span className="inline-flex gap-[3px]">
        {[1, 2, 3, 4, 5].map((k) => (
          <span key={k} className={`h-[10px] w-[5px] rounded-[2px] ${k <= n ? (n >= 4 ? 'bg-alert' : 'bg-ink-2') : 'bg-track'}`} />
        ))}
      </span>
    </span>
  )
}

function Bloc({ titre, children, droite }: { titre: string; children: React.ReactNode; droite?: React.ReactNode }) {
  return (
    <section className="border-t border-line pt-4">
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <h4 className="eyebrow">{titre}</h4>
        {droite}
      </div>
      {children}
    </section>
  )
}

function Arbre({ actifs }: { actifs: string[] }) {
  const set = new Set(actifs)
  const branches = ARBRE.branches.map((b) => ({ b, hits: b.noeuds.filter((n) => set.has(`${b.id}.${n.id}`)) }))
  return (
    <div className="space-y-2">
      {branches
        .filter((x) => x.hits.length)
        .map(({ b }) => (
          <div key={b.id}>
            <div className="text-[11.5px] font-semibold text-ink">{b.titre}</div>
            <div className="mt-1 flex flex-wrap gap-1">
              {b.noeuds.map((n) => {
                const on = set.has(`${b.id}.${n.id}`)
                return (
                  <span
                    key={n.id}
                    title={n.feuilles.join(' · ') || undefined}
                    className={`rounded-[6px] px-1.5 py-[2px] text-[11px] ${on ? 'bg-accent text-white' : 'bg-line-soft text-faint'}`}
                  >
                    {n.titre}
                  </span>
                )
              })}
            </div>
          </div>
        ))}
      <div className="text-[11px] text-faint">
        Autres branches : {branches.filter((x) => !x.hits.length).map((x) => x.b.titre).join(' · ') || 'aucune'}
      </div>
    </div>
  )
}

function Recommandation({ r, cite }: { r: Resultat; cite: (t: string) => React.ReactNode }) {
  const leviers = useSim((s) => s.leviers)
  const c = useMemo(() => chiffrage(r, leviers), [r, leviers])
  const pc = paramsChoc(r)
  if (!pc) {
    return (
      <p className="text-[12.5px] leading-relaxed text-ink-2">
        {r.risque === 'hors_dossier' ? 'Aucun risque du dossier ne correspond.' : `${r.risque} n’est pas rejouable dans le simulateur : pas de chiffrage moteur.`} {cite(r.justification_plan)}
      </p>
    )
  }
  const choisi = c?.imp.plans.find((p) => p.id === r.plan_recommande) ?? null
  const accord = c && choisi && c.best.id === choisi.id
  return (
    <div>
      {choisi ? (
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[13.5px] font-semibold text-ink">{choisi.titre}</span>
          {choisi.cout != null ? (
            <span className="flex items-center gap-1.5 text-[13px] font-semibold tnum text-ink">
              {montant(choisi.cout)} <OriginBadge o="SIM" />
            </span>
          ) : (
            <span className="text-[12px] text-faint">n.c.</span>
          )}
        </div>
      ) : (
        <div className="text-[13px] font-semibold text-ink">
          {r.plan_recommande ? RISKS[pc.risk].court : 'Pas de plan recommandé'}
          {!c && <span className="ml-2 text-[12px] font-normal text-muted">chiffrage dès que les paramètres sont complets</span>}
        </div>
      )}
      {r.justification_plan && <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-2">{cite(r.justification_plan)}</p>}
      {c && choisi && (
        <div className={`mt-2.5 flex items-start gap-2 rounded-[9px] px-3 py-2 text-[12px] leading-relaxed ${accord ? 'bg-accent-soft text-accent-ink' : 'bg-[#FBF3E6] text-[#8A5A00]'}`}>
          {accord ? <Check size={14} className="mt-[2px] shrink-0" /> : <CircleAlert size={14} className="mt-[2px] shrink-0" />}
          {accord
            ? `Le moteur confirme : c’est le moins coûteux des ${c.imp.plans.filter((p) => p.cout != null).length} plans chiffrés.`
            : `Le moteur chiffre « ${c.best.titre.toLowerCase()} » moins cher (${montant(c.best.cout!)}). Le modèle privilégie un autre critère : à arbitrer.`}
        </div>
      )}
    </div>
  )
}

function Parametres({ r }: { r: Resultat }) {
  const { remplirChoc, setParam, valider } = useSim()
  const pc = paramsChoc(r)
  if (!pc) return <p className="text-[12.5px] text-muted">Risque non rejouable : aucun paramètre à reprendre.</p>
  const defs = RISKS[pc.risk].params
  const lus = defs.filter((d) => pc.params[d.id] != null)
  const fmt = (id: string, v: number) => (id === 'debut' ? `S${v}` : id === 'duree' ? `${v} sem.` : id === 'retard' ? `${v} j` : `${id === 'baisse_euro' ? '−' : '+'}${num(v, 0)} %`)
  const appliquer = () => {
    remplirChoc(pc.risk, pc.params)
    if (lus.length === defs.length) {
      for (const d of defs) setParam(d.id, pc.params[d.id] ?? null)
      valider()
    }
    document.getElementById('choc')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {defs.map((d) => {
          const v = pc.params[d.id]
          const ex = r.extraits.find((e) => e.parametre === d.id)
          return (
            <span
              key={d.id}
              title={ex ? `« ${ex.citation} »` : v == null ? 'Absent de l’alerte : à fixer par l’équipe' : undefined}
              className={`inline-flex items-center gap-1.5 rounded-[8px] border px-2 py-1 text-[12px] ${v == null ? 'border-dashed border-alert/50 text-alert' : 'border-line bg-white text-ink-2'}`}
            >
              {d.label}
              <span className="font-semibold tnum text-ink">{v == null ? '[à fixer]' : fmt(d.id, v)}</span>
            </span>
          )
        })}
      </div>
      {r.extraits.length > 0 && (
        <ul className="mt-2 space-y-1">
          {r.extraits.slice(0, 3).map((e, i) => (
            <li key={i} className="text-[11.5px] leading-snug text-muted">
              <span className="text-faint">{defs.find((d) => d.id === e.parametre)?.label ?? e.parametre} ← </span>« {e.citation} »
            </li>
          ))}
        </ul>
      )}
      <button
        onClick={appliquer}
        className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-ink px-3 text-[12.5px] font-semibold text-white transition-colors hover:bg-ink-2"
      >
        {lus.length === defs.length ? 'Valider et chiffrer le choc' : `Reprendre dans le choc ${pc.risk}`} <ArrowRight size={13} />
      </button>
      <span className="ml-2 text-[11.5px] text-muted">{lus.length === defs.length ? 'Vous validez les amplitudes lues.' : `${defs.length - lus.length} à fixer par l’équipe`}</span>
    </div>
  )
}

function Domino() {
  const p = useCrise((s) => s.propagation)
  const r = useCrise((s) => s.resultat)
  const { surCarte, setSurCarte } = useCrise()
  const setTab = useSim((s) => s.setTab)
  if (!p || !r) return null
  const max = Math.max(1, ...p.pays.map((x) => x.t))
  return (
    <Bloc
      titre="Effet domino sur le réseau"
      droite={
        r.points_touches.length > 0 && (
          <button
            onClick={() => (setSurCarte(true), setTab('carte'))}
            className="inline-flex items-center gap-1 text-[11.5px] font-medium text-accent hover:underline"
            title={surCarte ? 'Affiché sur la carte' : undefined}
          >
            <MapIcon size={12} /> Voir sur la carte
          </button>
        )
      }
    >
      {r.points_touches.length === 0 ? (
        <p className="text-[12.5px] text-muted">Le modèle n’a désigné aucun point précis du réseau.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
            {r.points_touches.map((id) => (
              <span key={id} className="rounded-[6px] bg-alert-soft px-1.5 py-[2px] font-semibold text-alert">
                {nomPoint(id)}
              </span>
            ))}
            <ArrowRight size={12} className="text-faint" />
            <span className="text-ink-2">
              <span className="font-semibold tnum text-ink">{int(p.tonnes)} t/an</span> exposées · {p.pays.length} pays{p.villes ? ` · ${p.villes} villes indiennes` : ''}
            </span>
            <OriginBadge o="SIM" />
          </div>
          {p.pays.length > 0 && (
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1">
              {p.pays.slice(0, 10).map((x) => (
                <li key={x.nom} className="flex items-center gap-2 text-[11.5px]">
                  <span className="w-[84px] shrink-0 truncate text-ink-2">{x.nom}</span>
                  <span className="h-[5px] flex-1 overflow-hidden rounded-full bg-line-soft">
                    <span className="block h-full rounded-full bg-alert/60" style={{ width: `${(x.t / max) * 100}%` }} />
                  </span>
                  <span className="w-9 shrink-0 text-right tnum text-muted">{int(x.t)} t</span>
                </li>
              ))}
            </ul>
          )}
          {p.pays.length > 10 && <p className="mt-1 text-[11px] text-faint">et {p.pays.length - 10} autres pays</p>}
        </>
      )}
    </Bloc>
  )
}

const NOMS = new Map(POINTS.map((p) => [p.id, p.nom]))
const nomPoint = (id: string) => NOMS.get(id) ?? id

// ---------------------------------------------------------------------------
// Composant
// ---------------------------------------------------------------------------

export function Crise() {
  const leviers = useSim((s) => s.leviers)
  const c = useCrise()
  const [st, setSt] = useState<Statut | null>(null)
  const [cite, setCite] = useState<number | null>(null)
  const [voirSources, setVoirSources] = useState(false)
  const sourcesRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    statut().then(setSt)
  }, [])

  const enCours = !['vide', 'fini', 'erreur'].includes(c.etape)
  const r = c.resultat
  const douteux = useMemo(() => new Set(c.chiffres.filter((x) => !x.ok).map((x) => x.brut)), [c.chiffres])
  const verifies = c.chiffres.filter((x) => x.ok).length
  const lancer = () => c.lancer(leviers)
  const onCite = (n: number) => {
    setCite(n)
    setVoirSources(true)
    setTimeout(() => sourcesRef.current?.querySelector(`[data-s="${n}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60)
  }
  const idx = ORDRE.indexOf(c.etape)

  return (
    <section className="card overflow-hidden" aria-label="Cellule de crise">
      {/* ---- saisie ---- */}
      <div className="grid gap-6 p-7 lg:grid-cols-[1fr_300px]">
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <div className="eyebrow">Cellule de crise</div>
              <h2 className="mt-1 font-display text-[22px] font-semibold tracking-[-0.02em] text-ink">Analyser une alerte</h2>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[11.5px] text-ink-2">
              <span className={`h-1.5 w-1.5 rounded-full ${st?.actif ? 'bg-accent' : 'bg-faint'}`} />
              {st == null ? 'Connexion…' : st.actif ? `Modèle ${nomModele(c.modele ?? st.modele)}` : 'Hors ligne · analyse par mots-clés'}
            </span>
          </div>
          <div className="mt-4 rounded-[12px] border border-line bg-white focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15">
            <textarea
              value={c.alerte}
              onChange={(e) => c.setAlerte(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') (e.preventDefault(), lancer())
              }}
              rows={4}
              placeholder="Collez une dépêche, un message de transporteur ou une note de veille…"
              className="block w-full resize-none rounded-[12px] bg-transparent px-4 py-3 text-[14px] leading-relaxed text-ink outline-none placeholder:text-faint"
              aria-label="Alerte à analyser"
            />
            <div className="flex items-center justify-between gap-3 border-t border-line-soft px-3 py-2">
              <div className="flex flex-wrap gap-1.5">
                {EXEMPLES.map((e) => (
                  <button
                    key={e.titre}
                    onClick={() => c.setAlerte(e.texte)}
                    className="rounded-full border border-line px-2.5 py-[3px] text-[11.5px] text-ink-2 transition-colors hover:border-faint hover:text-ink"
                  >
                    {e.titre}
                  </button>
                ))}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {(r || c.alerte) && !enCours && (
                  <button onClick={c.effacer} className="rounded-md p-1.5 text-faint hover:bg-line-soft hover:text-ink-2" aria-label="Effacer">
                    <X size={14} />
                  </button>
                )}
                {enCours ? (
                  <button onClick={c.annuler} className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-line px-3 text-[12.5px] font-medium text-ink-2 hover:border-faint">
                    <Square size={11} /> Arrêter
                  </button>
                ) : (
                  <button
                    onClick={lancer}
                    disabled={c.alerte.trim().length < 12}
                    className="inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-accent px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-accent-ink disabled:bg-track disabled:text-faint"
                  >
                    Analyser <kbd className="rounded bg-white/15 px-1 text-[10px]">⌘↵</kbd>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ---- étapes ---- */}
        <ol className="flex flex-col justify-center gap-3 lg:border-l lg:border-line lg:pl-6">
          {ETAPES.map((e, k) => {
            const pos = ORDRE.indexOf(e.id)
            const fait = c.etape !== 'vide' && idx > pos
            const actif = c.etape === e.id
            const detail =
              e.id === 'recherche'
                ? c.sources.length
                  ? `${c.sources.length} passages retenus sur le dossier`
                  : 'BM25 hors ligne sur le dossier V9'
                : e.id === 'modele'
                  ? c.locale && fait
                    ? c.erreur
                      ? 'Modèle indisponible : mots-clés'
                      : 'Hors ligne : mots-clés'
                    : actif && c.reflexion > 0 && !c.partiel
                      ? `Réflexion… ${int(c.reflexion)} caractères`
                      : nomModele(c.modele) || 'OpenRouter, réponse structurée'
                  : e.id === 'chiffrage'
                    ? 'Plans de repli et propagation'
                    : c.chiffres.length && fait
                      ? `${verifies}/${c.chiffres.length} chiffres retrouvés`
                      : 'Chaque chiffre du modèle est vérifié'
            return (
              <li key={e.id} className="flex items-start gap-3">
                <span
                  className={`mt-[1px] grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10.5px] font-semibold transition-colors duration-200 ${
                    fait ? 'bg-accent text-white' : actif ? 'bg-accent-soft text-accent-ink' : 'bg-line-soft text-faint'
                  }`}
                >
                  {fait ? <Check size={11} /> : actif ? <Loader2 size={11} className="animate-spin" /> : k + 1}
                </span>
                <div className="min-w-0">
                  <div className={`text-[12.5px] font-semibold ${fait || actif ? 'text-ink' : 'text-faint'}`}>{e.titre}</div>
                  <div className="truncate text-[11.5px] text-muted">{detail}</div>
                </div>
              </li>
            )
          })}
          {c.etape === 'fini' && <li className="pl-8 text-[11px] text-faint tnum">Terminé en {num(c.duree / 1000, 1)} s</li>}
        </ol>
      </div>

      {/* ---- résultat ---- */}
      <AnimatePresence>
        {(c.etape !== 'vide' && (c.partiel || r)) && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }} className="border-t border-line bg-[#FBFBFC]">
            {c.erreur && (
              <div className="flex items-start gap-2 border-b border-line bg-[#FBF3E6] px-7 py-2.5 text-[12px] text-[#8A5A00]">
                <CircleAlert size={14} className="mt-[1px] shrink-0" /> Modèle indisponible ({c.erreur}). Analyse locale par mots-clés à la place.
              </div>
            )}
            <div className="grid gap-8 p-7 lg:grid-cols-[1.25fr_1fr]">
              {/* note de crise */}
              <div className="min-w-0">
                {r ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-[6px] bg-ink px-2 py-[3px] text-[11px] font-semibold text-white">{r.risque === 'hors_dossier' ? 'Hors dossier' : r.risque}</span>
                    <span className="text-[12.5px] text-ink-2">{B.risques.find((x) => x.id === r.risque)?.titre ?? 'Aucun risque du registre'}</span>
                    {r.risque in RISKS ? (
                      <span className="rounded-[5px] bg-accent-soft px-1.5 py-[2px] text-[10.5px] font-semibold text-accent-ink">REJOUABLE</span>
                    ) : (
                      <span className="rounded-[5px] bg-line-soft px-1.5 py-[2px] text-[10.5px] font-semibold text-muted">NON REJOUABLE EN V1</span>
                    )}
                  </div>
                ) : (
                  <div className="h-[22px] w-64 animate-pulse rounded-[6px] bg-line-soft" />
                )}
                <h3 className="mt-3 font-display text-[21px] font-semibold leading-snug tracking-[-0.015em] text-ink">
                  {r?.titre ?? 'Rédaction de la note…'}
                </h3>
                {r && (
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                    <Gravite n={r.gravite} />
                    <span className="text-[11.5px] text-muted">
                      Confiance <span className="font-semibold text-ink-2 tnum">{pct(r.confiance)}</span>
                    </span>
                    {c.chiffres.length > 0 && (
                      <span className={`text-[11.5px] ${douteux.size ? 'text-alert' : 'text-accent-ink'}`}>
                        {douteux.size ? `${douteux.size} chiffre${douteux.size > 1 ? 's' : ''} non retrouvé${douteux.size > 1 ? 's' : ''}, soulignés` : `${verifies} chiffres vérifiés`}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-[11.5px] text-muted">
                      Rédigé par {c.locale ? 'gabarit local' : nomModele(c.modele)} <OriginBadge o={c.locale ? 'SIM' : 'LLM'} />
                    </span>
                  </div>
                )}
                <p className="mt-4 whitespace-pre-line text-[14px] leading-[1.7] text-ink-2">
                  <Texte t={c.partiel} src={c.sources} douteux={douteux} onCite={onCite} />
                  {enCours && c.etape === 'modele' && <span className="ml-0.5 inline-block h-[15px] w-[2px] translate-y-[2px] animate-pulse bg-accent" />}
                </p>

                {r && (
                  <div className="mt-6 space-y-5">
                    <Bloc titre="Plan recommandé">
                      <Recommandation r={r} cite={(t) => <Texte t={t} src={c.sources} douteux={douteux} onCite={onCite} />} />
                    </Bloc>
                    <Bloc titre="Paramètres lus dans l’alerte" droite={<span className="text-[11px] text-faint">à valider par l’équipe</span>}>
                      <Parametres r={r} />
                    </Bloc>
                  </div>
                )}
              </div>

              {/* colonne droite */}
              {r && (
                <div className="min-w-0 space-y-5">
                  <Domino />
                  {r.branches.length > 0 && (
                    <Bloc titre="Arbre de réflexion de l’équipe">
                      <Arbre actifs={r.branches} />
                    </Bloc>
                  )}
                  {r.indicateurs.length > 0 && (
                    <Bloc titre="Indicateurs à suivre" droite={<OriginBadge o="D" />}>
                      <ul className="space-y-2.5">
                        {r.indicateurs.map((i) => {
                          const k = B.kpis.find((x) => x.id === i.id)!
                          return (
                            <li key={i.id}>
                              <div className="flex items-baseline justify-between gap-3">
                                <span className="text-[12.5px] font-semibold text-ink">{KPI_NOM[i.id] ?? i.id}</span>
                                <span className="shrink-0 text-[11.5px] tnum text-ink-2">
                                  cible {k.cible}
                                  {'alerte' in k && k.alerte ? <span className="text-alert"> · alerte {k.alerte}</span> : null}
                                </span>
                              </div>
                              <div className="text-[11px] text-faint">
                                {k.freq} · {k.source}
                              </div>
                              {i.pourquoi && (
                                <p className="mt-0.5 text-[12px] leading-snug text-muted">
                                  <Texte t={i.pourquoi} src={c.sources} douteux={douteux} onCite={onCite} />
                                </p>
                              )}
                            </li>
                          )
                        })}
                      </ul>
                    </Bloc>
                  )}
                  {(r.questions.length > 0 || r.signaux.length > 0) && (
                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                      {r.questions.length > 0 && (
                        <Bloc titre="Questions à poser">
                          <ul className="list-disc space-y-1 pl-4 text-[12px] leading-snug text-ink-2 marker:text-faint">
                            {r.questions.map((q) => (
                              <li key={q}>
                                <Texte t={q} src={c.sources} douteux={douteux} onCite={onCite} />
                              </li>
                            ))}
                          </ul>
                        </Bloc>
                      )}
                      {r.signaux.length > 0 && (
                        <Bloc titre="Signaux à surveiller">
                          <ul className="list-disc space-y-1 pl-4 text-[12px] leading-snug text-ink-2 marker:text-faint">
                            {r.signaux.map((q) => (
                              <li key={q}>
                                <Texte t={q} src={c.sources} douteux={douteux} onCite={onCite} />
                              </li>
                            ))}
                          </ul>
                        </Bloc>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* sources */}
            {c.sources.length > 0 && (
              <div className="border-t border-line px-7 py-3">
                <button onClick={() => setVoirSources((v) => !v)} aria-expanded={voirSources} className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ink-2 hover:text-ink">
                  <ChevronDown size={14} className={`transition-transform duration-200 ${voirSources ? 'rotate-180' : ''}`} />
                  Sources consultées · {c.sources.length} passages du dossier, de l’arbre de réflexion et du simulateur
                </button>
                {voirSources && (
                  <div ref={sourcesRef} className="mt-3 grid max-h-[360px] gap-2 overflow-y-auto pr-1 md:grid-cols-2">
                    {c.sources.map((s) => {
                      const max = Math.max(...c.sources.map((x) => x.score ?? 0), 1)
                      return (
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
                          <div className="mt-1 flex items-center gap-2 text-[10.5px] text-faint">
                            <span className="truncate">{s.p.source}</span>
                            {s.score != null ? (
                              <span className="ml-auto inline-flex shrink-0 items-center gap-1">
                                pertinence
                                <span className="h-[4px] w-12 overflow-hidden rounded-full bg-line-soft">
                                  <span className="block h-full bg-accent/70" style={{ width: `${(s.score / max) * 100}%` }} />
                                </span>
                              </span>
                            ) : (
                              <span className="ml-auto shrink-0">toujours fourni</span>
                            )}
                          </div>
                          <p className="mt-1.5 line-clamp-4 text-[11.5px] leading-snug text-muted">{s.p.texte}</p>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

