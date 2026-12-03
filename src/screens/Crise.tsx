import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronDown, RotateCcw } from 'lucide-react'
import { B } from '../engine'
import { RISKS } from '../disruption'
import { int, montant, num } from '../format'
import { OriginBadge } from '../components/OriginBadge'
import { useCrise, type Etape } from '../ia/store'
import { chiffrage, citationsInvalides, INTENSITES, NIVEAUX_I, NIVEAUX_P, nombresDe, requete, type Cotation, type Source } from '../ia/analyse'
import { ARBRE, corpus } from '../ia/corpus'
import { CRITICITE, ORDRE_CRITICITE, criticite } from '../criticite'

// ---------------------------------------------------------------------------
// Alertes d'exemple (fictives, rédigées pour la démonstration)
// ---------------------------------------------------------------------------

export const EXEMPLES: { titre: string; texte: string }[] = [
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

export const KPI_NOM: Record<string, string> = {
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

export const ETAPES: { id: Etape; titre: string }[] = [
  { id: 'recherche', titre: 'Recherche dans le dossier' },
  { id: 'modele', titre: 'Lecture par le modèle' },
  { id: 'chiffrage', titre: 'Chiffrage par le moteur' },
  { id: 'controle', titre: 'Contrôle des chiffres' },
]
export const ORDRE: Etape[] = ['vide', 'recherche', 'modele', 'chiffrage', 'controle', 'fini']

export const nomModele = (m: string | null) => (m ? m.split('/').pop()!.replace(/:free$/, '').replace(/-/g, ' ') : '')

// ---------------------------------------------------------------------------
// Texte de l'analyse : citations cliquables, chiffres non retrouvés soulignés
// ---------------------------------------------------------------------------

export function Texte({ t, src, douteux, onCite }: { t: string; src: Source[]; douteux: Set<string>; onCite: (n: number) => void }) {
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

export function Gravite({ n }: { n: number }) {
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

export function Bloc({ titre, children, droite }: { titre: string; children: React.ReactNode; droite?: React.ReactNode }) {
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

export function Arbre({ actifs }: { actifs: string[] }) {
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


// ---------------------------------------------------------------------------
// Composant
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Matrice des risques et fiche du risque choisi
// ---------------------------------------------------------------------------

/** Libellés courts des risques du registre (affichage de la matrice). */
export const COURT: Record<string, string> = {
  R1: 'Durban congestionné',
  R2: 'Mer Rouge fermée',
  R3: 'Délais allongés par la mer',
  R4: 'Dépendance au 3PL',
  R5: 'Vol ou perte de cartes',
  R6: 'Accord VISA/MasterCard',
  R7: 'Tarifs et change',
  R8: 'Douane à équiper',
  R9: 'Moyen-Orient via Le Caire',
  R10: 'Import Chine → Inde',
  R11: 'Droits et sanctions',
  R12: 'Malacca et Ormuz',
}
const NIVEAU: Record<string, number> = { Faible: 0, Moyenne: 1, Moyen: 1, Élevée: 2, Élevé: 2 }
const AXE_P = ['Faible', 'Moyenne', 'Élevée']
const AXE_I = ['Faible', 'Moyen', 'Élevé']

const coteDossier = (id: string): Cotation => {
  const r = B.risques.find((x) => x.id === id)!
  return { p: NIVEAU[r.probabilite], i: NIVEAU[r.impact] }
}

/**
 * Matrice probabilité × impact. Les risques se déplacent par glisser-déposer : la cotation recotée
 * est gardée dans le navigateur, la case du dossier reste visible en filigrane.
 */
export function Matrice({ choisi, onChoisir, faits }: { choisi: string; onChoisir: (id: string) => void; faits: Set<string> }) {
  const { cotations, recoter, retablirCotations } = useCrise()
  const [glisse, setGlisse] = useState<string | null>(null)
  const [cible, setCible] = useState<string | null>(null)
  const cote = (id: string) => cotations[id] ?? coteDossier(id)
  const ici = (p: number, i: number) => B.risques.filter((r) => cote(r.id).p === p && cote(r.id).i === i)
  const fantomes = (p: number, i: number) => B.risques.filter((r) => cotations[r.id] && coteDossier(r.id).p === p && coteDossier(r.id).i === i)
  const deposer = (p: number, i: number) => {
    if (!glisse) return
    const d = coteDossier(glisse)
    recoter(glisse, d.p === p && d.i === i ? null : { p, i })
    onChoisir(glisse)
    setGlisse(null)
    setCible(null)
  }
  const nRecotes = Object.keys(cotations).length

  return (
    <div>
      <div className="grid grid-cols-[64px_repeat(3,minmax(0,1fr))] gap-1.5">
        {[2, 1, 0].map((i) => (
          <div key={i} className="contents">
            <div className="flex items-center justify-end pr-2 text-right text-[11px] leading-tight text-muted">
              {i === 2 ? (
                <span>
                  Impact
                  <br />
                  <span className="font-semibold text-ink-2">{AXE_I[i]}</span>
                </span>
              ) : (
                <span className="font-semibold text-ink-2">{AXE_I[i]}</span>
              )}
            </div>
            {[0, 1, 2].map((p) => {
              const niveau = CRITICITE[criticite((p + 1) * (i + 1))]
              const k = `${p}-${i}`
              return (
                <div
                  key={p}
                  onDragOver={(e) => {
                    if (!glisse) return
                    e.preventDefault()
                    e.dataTransfer.dropEffect = 'move'
                    if (cible !== k) setCible(k)
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) setCible((c) => (c === k ? null : c))
                  }}
                  onDrop={(e) => (e.preventDefault(), deposer(p, i))}
                  title={`Criticité ${niveau.t.toLowerCase()}`}
                  style={{ background: niveau.fond, boxShadow: `inset 0 0 0 1px ${niveau.trait}33` }}
                  className={`flex min-h-[86px] flex-wrap content-start gap-1.5 rounded-[10px] p-2 transition-[box-shadow,background] duration-150 ${
                    cible === k ? 'ring-2 ring-accent ring-offset-1' : glisse ? 'ring-1 ring-dashed ring-faint/60' : ''
                  }`}
                >
                  {ici(p, i).map((r) => {
                    const on = r.id === choisi
                    const chiffrable = r.id in RISKS
                    const recote = !!cotations[r.id]
                    return (
                      <motion.div key={r.id} layout layoutId={`risque-${r.id}`} transition={{ duration: 0.22, ease: [0.2, 0.7, 0.2, 1] }} className="max-w-full">
                        <button
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.effectAllowed = 'move'
                            e.dataTransfer.setData('text/plain', r.id)
                            setGlisse(r.id)
                          }}
                          onDragEnd={() => (setGlisse(null), setCible(null))}
                          onClick={() => onChoisir(r.id)}
                          aria-pressed={on}
                          title={`${r.titre}${recote ? ' · recoté par l’équipe' : ''} · glisser pour recoter`}
                          className={`inline-flex max-w-full cursor-grab items-center gap-1.5 rounded-[8px] border px-2 py-1 text-left text-[11.5px] transition-colors duration-150 active:cursor-grabbing ${
                            on ? 'border-ink bg-ink text-white' : recote ? 'border-accent bg-white text-ink hover:border-accent-ink' : 'border-line bg-white text-ink-2 hover:border-faint hover:text-ink'
                          } ${glisse === r.id ? 'opacity-40' : ''}`}
                        >
                          <span className={`font-display text-[11px] font-semibold tnum ${on ? 'text-white/70' : 'text-faint'}`}>{r.id}</span>
                          <span className="truncate">{COURT[r.id] ?? r.titre}</span>
                          {chiffrable && <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${on ? 'bg-white' : 'bg-accent'}`} title="Chiffrable par le moteur" />}
                          {faits.has(r.id) && <Check size={11} className={on ? 'text-white/80' : 'text-accent'} />}
                        </button>
                      </motion.div>
                    )
                  })}
                  {fantomes(p, i).map((r) => (
                    <span
                      key={`f-${r.id}`}
                      title={`${r.id} : case du dossier`}
                      className="inline-flex items-center rounded-[8px] border border-dashed border-faint/70 px-2 py-1 text-[11px] text-faint tnum"
                    >
                      {r.id}
                    </span>
                  ))}
                </div>
              )
            })}
          </div>
        ))}
        <div />
        {[0, 1, 2].map((p) => (
          <div key={p} className="pt-1 text-center text-[11px] text-muted">
            {p === 1 ? (
              <>
                <span className="font-semibold text-ink-2">{AXE_P[p]}</span> · probabilité
              </>
            ) : (
              <span className="font-semibold text-ink-2">{AXE_P[p]}</span>
            )}
          </div>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 pl-[70px] text-[11px] text-muted">
        <span className="font-semibold text-ink-2">Criticité</span>
        {ORDRE_CRITICITE.map((c) => (
          <span key={c} className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: CRITICITE[c].fond, boxShadow: `inset 0 0 0 1px ${CRITICITE[c].trait}` }} />
            {CRITICITE[c].t}
          </span>
        ))}
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 pl-[70px] text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-accent" /> chiffrable par le moteur
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Check size={11} className="text-accent" /> déjà analysé
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-5 rounded-[4px] border border-dashed border-faint/70" /> case du dossier
        </span>
        <span>Glisser un risque pour le recoter</span>
        {nRecotes > 0 && (
          <button onClick={retablirCotations} className="ml-auto inline-flex items-center gap-1 font-medium text-accent hover:underline">
            <RotateCcw size={11} /> Cotations du dossier ({nRecotes} recoté{nRecotes > 1 ? 's' : ''})
          </button>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Transparence : qui fait quoi, et ce qui s'est passé pour cette analyse
// ---------------------------------------------------------------------------

const ROLES = [
  { n: '1', qui: 'Le dossier', fait: 'Les passages utiles sont retrouvés par recherche plein texte (BM25), dans le navigateur, sans réseau.', o: 'D' as const },
  { n: '2', qui: 'Le modèle de langue', fait: 'Lit ces passages, rédige la note et cite chaque affirmation [S#]. Il n’écrit aucun montant.', o: 'LLM' as const },
  { n: '3', qui: 'Le moteur', fait: 'Chiffre les plans de repli et propage la crise sur le réseau. Fonctions pures, toujours le même résultat.', o: 'SIM' as const },
  { n: '4', qui: 'Vous', fait: 'Validez les paramètres avant tout chiffrage : les amplitudes restent des hypothèses de l’équipe.', o: 'C' as const },
]

export function CommentCaMarche() {
  return (
    <div className="mt-4 rounded-[12px] border border-line bg-[#FBFBFC] p-4">
      <ol className="grid gap-4 md:grid-cols-4">
        {ROLES.map((r) => (
          <li key={r.n} className="relative">
            <div className="flex items-center gap-2">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-ink text-[10.5px] font-semibold text-white">{r.n}</span>
              <span className="text-[12.5px] font-semibold text-ink">{r.qui}</span>
              <OriginBadge o={r.o} />
            </div>
            <p className="mt-1.5 text-[12px] leading-relaxed text-muted">{r.fait}</p>
          </li>
        ))}
      </ol>
      <p className="mt-4 border-t border-line-soft pt-3 text-[11.5px] leading-relaxed text-muted">
        <span className="font-semibold text-ink-2">Garde-fous · </span>
        citations obligatoires · chaque chiffre de la note est recherché dans les sources (souligné s’il est introuvable) · points du réseau, indicateurs et branches de l’arbre
        limités à des listes fermées · réglages stables (température 0,2, format de réponse imposé) · sans clé ni réseau, analyse par mots-clés.
      </p>
    </div>
  )
}

export function Trace({ c, leviers }: { c: ReturnType<typeof useCrise.getState>; leviers: import('../engine').Leviers }) {
  const [ouvert, setOuvert] = useState(false)
  const r = c.resultat
  if (!r || !c.mission) return null
  const total = corpus(leviers).length
  const trouves = c.sources.filter((s) => s.score != null)
  const top = [...trouves].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, 3)
  const max = Math.max(...trouves.map((s) => s.score ?? 0), 1)
  const ch = chiffrage(r, leviers)
  const verifies = c.chiffres.filter((x) => x.ok).length
  const ec = r.ecartes ?? { points: 0, branches: 0, indicateurs: 0, plan: false }
  const nEcartes = ec.points + ec.branches + ec.indicateurs + (ec.plan ? 1 : 0)
  const textes = [r.analyse, r.justification_plan, ...r.indicateurs.map((i) => i.pourquoi)].join(' ')
  const citInval = citationsInvalides(textes, c.sources.length).length
  const nCit = new Set([...textes.matchAll(/\[S(\d+)\]/g)].map((m) => m[1])).size
  const m = c.mission
  const question =
    m.type === 'generation'
      ? `Imaginer puis analyser une crise ${m.risque}, ${m.imposes ? 'aux paramètres saisis par l’équipe' : `intensité ${INTENSITES.find((x) => x.id === m.intensite)?.label.toLowerCase()}`}${m.cotation ? `, cotation recotée : probabilité ${NIVEAUX_P[m.cotation.p]}, impact ${NIVEAUX_I[m.cotation.i]}` : ''}.`
      : `Analyser une alerte réelle de ${int(m.texte.split(/\s+/).length)} mots.`
  const params = ch
    ? RISKS[ch.risk].params
        .map((d) => {
          const v = ch.params[d.id]
          if (v == null) return null
          return d.id === 'debut' ? `début semaine ${v}` : `${d.label.toLowerCase()} ${num(v, d.step < 1 ? 1 : 0)} ${d.unit}`
        })
        .filter(Boolean)
    : []
  const resume = [
    `${trouves.length} passages retenus sur ${total}`,
    `${nCit} source${nCit > 1 ? 's' : ''} citée${nCit > 1 ? 's' : ''}`,
    c.chiffres.length ? `${verifies}/${c.chiffres.length} chiffres retrouvés` : 'aucun chiffre à contrôler',
    '0 montant écrit par l’IA',
  ]
  const etapes: { t: string; d: React.ReactNode }[] = [
    { t: 'La question posée', d: <>{question} <span className="text-faint">Requête envoyée à la recherche : « {requete(m).slice(0, 110)}{requete(m).length > 110 ? '…' : ''} »</span></> },
    {
      t: 'La recherche dans le dossier',
      d: (
        <>
          {trouves.length} passages les plus proches sur les {total} du corpus (dossier, modèle, schéma Afrique, arbre de réflexion, historique), plus{' '}
          {c.sources.length - trouves.length} toujours fournis (état du simulateur, chocs rejouables, indicateurs).
          <span className="mt-2 grid gap-1">
            {top.map((s) => (
              <span key={s.n} className="flex items-center gap-2 text-[11.5px]">
                <span className="rounded-[4px] bg-accent-soft px-1 font-semibold text-accent-ink tnum">S{s.n}</span>
                <span className="min-w-0 flex-1 truncate text-ink-2">{s.p.titre}</span>
                <span className="h-[4px] w-16 overflow-hidden rounded-full bg-line-soft">
                  <span className="block h-full bg-accent/70" style={{ width: `${((s.score ?? 0) / max) * 100}%` }} />
                </span>
              </span>
            ))}
          </span>
        </>
      ),
    },
    {
      t: 'La rédaction',
      d: c.locale ? (
        <>Sans modèle (clé absente, réseau coupé ou modèle saturé) : analyse par mots-clés sur les mêmes passages, rédigée par gabarit.</>
      ) : (
        <>
          Modèle {nomModele(c.modele)}, réglé pour être stable : température 0,2, raisonnement désactivé, réponse dans un format JSON imposé (titre, risque, paramètres,
          plan, indicateurs…). Consigne : citer chaque affirmation, n’écrire aucun chiffre absent des sources, aucun montant.
        </>
      ),
    },
    {
      t: 'Les contrôles',
      d: (
        <>
          {c.chiffres.length ? `${verifies} chiffre${verifies > 1 ? 's' : ''} sur ${c.chiffres.length} retrouvé${verifies > 1 ? 's' : ''} dans l’alerte, les sources ou le moteur` : 'Aucun chiffre à contrôler'}
          {c.chiffres.length - verifies > 0 ? ` ; ${c.chiffres.length - verifies} souligné${c.chiffres.length - verifies > 1 ? 's' : ''} dans la note` : ''}.{' '}
          {nEcartes ? `${nEcartes} identifiant${nEcartes > 1 ? 's' : ''} inventé${nEcartes > 1 ? 's' : ''} écarté${nEcartes > 1 ? 's' : ''} (hors des listes fermées).` : 'Aucun identifiant inventé.'}{' '}
          {citInval ? `${citInval} citation${citInval > 1 ? 's' : ''} vers une source inexistante.` : 'Toutes les citations renvoient à une source fournie.'}
        </>
      ),
    },
    {
      t: 'Le chiffrage par le moteur',
      d: ch ? (
        <>
          Le modèle a proposé : {params.join(' · ')}. Le moteur en tire le coût de chaque plan de repli ({ch.imp.plans.filter((p) => p.cout != null).map((p) => `${p.titre.toLowerCase()} ${montant(p.cout!)}`).join(', ')}), avec
          la formule du dossier : portage du stock = valeur de la carte × cartes par kg × 8 % / 365 × jours de retard.
          {c.propagation && c.propagation.pays.length > 0 && <> Propagation sur le réseau : {c.propagation.pays.length} pays et {int(c.propagation.tonnes)} t en aval des points touchés.</>}
        </>
      ) : (
        <>
          {r.risque in RISKS ? 'Paramètres incomplets : le moteur attend votre saisie avant de chiffrer.' : `${r.risque === 'hors_dossier' ? 'Hors registre' : r.risque} n’est pas chiffrable par le moteur (seuls R1, R2 et R7 le sont) : la note reste qualitative.`}
          {c.propagation && c.propagation.pays.length > 0 && <> Propagation sur le réseau : {c.propagation.pays.length} pays et {int(c.propagation.tonnes)} t en aval des points touchés.</>}
        </>
      ),
    },
    { t: 'Votre décision', d: <>Rien n’est appliqué au budget tant que vous n’avez pas cliqué sur « Valider et chiffrer le choc ». Les amplitudes restent des hypothèses à fixer par l’équipe.</> },
  ]
  return (
    <div className="border-t border-line px-7 py-3">
      <button onClick={() => setOuvert((v) => !v)} aria-expanded={ouvert} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 text-left">
        <ChevronDown size={14} className={`text-ink-2 transition-transform duration-200 ${ouvert ? 'rotate-180' : ''}`} />
        <span className="text-[12px] font-medium text-ink-2 hover:text-ink">Comment cette note a été produite</span>
        <span className="flex flex-wrap gap-1.5">
          {resume.map((x) => (
            <span key={x} className="rounded-full border border-line bg-white px-2 py-[1px] text-[11px] text-muted tnum">
              {x}
            </span>
          ))}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {ouvert && (
          <motion.ol
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="mt-3 overflow-hidden"
          >
            {etapes.map((e, k) => (
              <li key={e.t} className="relative grid grid-cols-[28px_1fr] gap-3 pb-4 last:pb-1">
                {k < etapes.length - 1 && <span className="absolute left-[11px] top-6 h-[calc(100%-20px)] w-px bg-line" />}
                <span className="z-[1] grid h-[22px] w-[22px] place-items-center rounded-full border border-line bg-white text-[10.5px] font-semibold text-ink-2">{k + 1}</span>
                <div className="min-w-0">
                  <div className="text-[12.5px] font-semibold text-ink">{e.t}</div>
                  <div className="mt-0.5 text-[12px] leading-relaxed text-muted">{e.d}</div>
                </div>
              </li>
            ))}
          </motion.ol>
        )}
      </AnimatePresence>
    </div>
  )
}
