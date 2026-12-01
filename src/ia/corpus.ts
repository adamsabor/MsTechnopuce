/**
 * Corpus de la cellule de crise : le dossier du 30/11, le modèle V7, le schéma Afrique et l'état du simulateur,
 * découpés en passages courts et citables. Chaque passage garde son origine.
 *
 * Le texte des passages est écrit ici à partir des données (aucun chiffre ajouté) : c'est ce que le
 * modèle de langue reçoit, et ce contre quoi ses chiffres sont contrôlés.
 */
import { B, M7, PRESETS, SCENARIOS, budget, seuilMer, type Leviers, type Origin } from '../engine'
import { int, meur, num, pct } from '../format'
import { RISKS, type RiskId } from '../disruption'
import { GEOMS, TS_BZV, TS_JNB } from '../flows'
import { SITES, norm, PAYS_AF } from '../geo'
import { CHANGEMENTS, NOEUDS, SCHEMA_PAYS, itineraire } from '../schemaAfrique'
import arbre from '../../reference/arbre_reflexion.json'
import { EVENEMENTS_SOURCES, groupeDe } from '../historique/donnees'

/** Arbre de réflexion de l'équipe : question, branches, nœuds (identifiants « branche.noeud »). */
export const ARBRE = arbre
export const NOEUDS_ARBRE: { id: string; branche: string; titre: string; feuilles: string[] }[] = arbre.branches.flatMap((b) =>
  b.noeuds.map((n) => ({ id: `${b.id}.${n.id}`, branche: b.id, titre: n.titre, feuilles: n.feuilles })),
)
/** Indicateurs du dossier que le modèle peut recommander de suivre. */
export const KPIS = B.kpis

export interface Passage {
  id: string
  titre: string
  texte: string
  /** Mots-clés supplémentaires pour la recherche (noms propres, synonymes). */
  tags: string[]
  source: string
  o: Origin
}

const GW = { JNB: 'Johannesburg', BZV: 'Gateway Congo (Brazzaville)' } as const
const kmMer = (id: string) => GEOMS.find((f) => f.id === id)?.km ?? 0

function statiques(): Passage[] {
  const out: Passage[] = []

  // --- Registre des risques ---
  for (const r of B.risques) {
    out.push({
      id: `risque:${r.id}`,
      titre: `Risque ${r.id} · ${r.titre}`,
      texte: `${r.titre}. Flux concerné : ${r.flux}. Probabilité ${r.probabilite.toLowerCase()}, impact ${r.impact.toLowerCase()}. Parade prévue par le dossier : ${r.parade_dossier}. Statut : ${r.statut}${r.sources ? `. Sources : ${r.sources}` : ''}. ${r.rejouable_v1 ? 'Choc rejouable dans le simulateur.' : 'Non rejouable dans le simulateur (V1).'}`,
      tags: [r.id],
      source: 'Dossier 30/11 · registre des risques',
      o: 'D',
    })
  }

  // --- Chocs rejouables et plans de repli ---
  const plans: Record<RiskId, string> = {
    R1: 'plan « air » : air consolidé par Johannesburg pendant le choc ; plan « attendre » : maintenir la mer et absorber le retard (coût de portage du stock) ; plan « port » : second port d’entrée, prévu mais non qualifié (coût n.c.)',
    R2: 'plan « cap » : garder la route du Cap et de l’océan Indien et subir la hausse du fret maritime ; plan « air » : basculer la mer en avion pendant le choc',
    R7: 'plan « controle » : contrôle du €/kg au 3e mois puis renégociation ; plan « subir » : attendre la révision annuelle des prix',
  }
  for (const id of ['R1', 'R2', 'R7'] as RiskId[]) {
    const d = RISKS[id]
    out.push({
      id: `choc:${id}`,
      titre: `Choc rejouable ${id} · ${d.court}`,
      texte: `Le simulateur rejoue ${id} (${d.titre}) avec les paramètres : ${d.params.map((p) => `${p.id} (${p.label}, ${p.unit}, de ${p.min} à ${p.max})`).join(' ; ')}. Plans de repli chiffrés par le moteur : ${plans[id]}. Les amplitudes sont des hypothèses de l’équipe, à valider avant tout chiffrage.`,
      tags: [id, d.court],
      source: 'Simulateur · module Disruption',
      o: 'SIM',
    })
  }

  // --- Budget ---
  const s = B.budget_sujet
  out.push({
    id: 'budget',
    titre: 'Budget transport et douane',
    texte: `Budget du sujet ${num(s.total)} M€ par an : douane et frais postaux ${int(s.douane_frais_postaux)} M€, transport et logistique ${int(s.transport_logistique)} M€ (international ${int(s.detail.transport_international)}, sécurisé ${int(s.detail.transport_securise)}, domestique ${int(s.detail.transport_domestique)}, express ${int(s.detail.express)}, logistique ${int(s.detail.logistique)}). Plafond ${num(B.budget_scenarios.plafond)} M€. Budget = 70 M€ + écart Afrique + écart Inde ; Londres non compté. Scénarios du dossier : favorable ${num(B.budget_scenarios.favorable)} M€, central ${num(B.budget_scenarios.central)} M€, stress ${num(B.budget_scenarios.stress)} M€ (${num(B.budget_scenarios.stress_hors_cout_financier_stock)} M€ hors coût financier du stock) ; gain ${num(B.budget_scenarios.gain.stress)} / ${num(B.budget_scenarios.gain.central)} / ${num(B.budget_scenarios.gain.favorable)} M€, sous le plafond dans les trois cas. Ligne logistique 1 → 1,41 M€ : reclassement, sans effet sur le total. PFO ${int(B.budget_scenarios.pfo_meur)} M€.`,
    tags: ['plafond', 'budget', 'pfo'],
    source: 'Sujet et dossier 30/11',
    o: 'D',
  })

  // --- Scénarios du modèle V7 ---
  for (const sc of SCENARIOS) {
    const l = PRESETS[sc.id]
    const b = budget(l)
    const pm = seuilMer(l)
    out.push({
      id: `scenario:${sc.id}`,
      titre: `Scénario ${sc.label} (modèle V7 ${sc.model7})`,
      texte: `Scénario ${sc.label.toLowerCase()} : budget ${num(b.total)} M€ (Afrique ${num(b.afrique.delta)} M€, Inde ${num(b.inde.delta)} M€). Part par mer Afrique ${pct(l.merAfrique)}, Inde ${pct(l.merInde)}. Fret maritime ×${num(l.fretMer)}, remise du contrat aérien ${pct(l.remiseAir)}, coût de passage au hub ${num(l.coutHub)} €/kg, tarifs régionaux ×${num(l.tarifsRegion)}, valeur d’une carte ${num(l.valeurCarte)} €, coûts fixes Bhiwandi ${meur(l.fixesInde)}. Point mort de la part de mer Afrique : ${pm >= 1 ? 'jamais atteint' : pct(pm)}.`,
      tags: [sc.label, sc.model7, 'scénario', 'hypothèses'],
      source: 'Modèle V7 de l’équipe',
      o: 'D',
    })
  }

  // --- Afrique ---
  const a = B.afrique
  out.push({
    id: 'afrique:actuel',
    titre: 'Afrique · envois actuels',
    texte: `Aujourd’hui : ${int(a.totaux.envois_an_actuel)} envois directs par avion par an depuis Shanghai vers ${a.pays.length} pays, ${int(a.totaux.tonnes)} t par an, ${int(a.totaux.kg_par_envoi_actuel)} kg par envoi en moyenne, ${int(a.envoi_actuel.eur)} € par envoi (${num(a.envoi_actuel.eur_par_kg)} €/kg, CIP). Cible : ${int(a.totaux.envois_an_cible)} envois groupés par an, ${num(a.totaux.t_par_envoi_cible, 1)} t par envoi. Coût Afrique ${num(a.cout.avant)} → ${num(a.cout.apres)} M€ (${a.cout.delta_pct} %) ; stress ${num(a.cout.stress)} M€, favorable ${num(a.cout.favorable)} M€. Pont : avion retiré ${num(a.cout.decomposition.avion_retire)} M€, fret mer +${num(a.cout.decomposition.fret_mer)}, stock en transit +${num(a.cout.decomposition.stock_transit)}, manutention +${num(a.cout.decomposition.manutention)}, dernier tronçon +${num(a.cout.decomposition.dernier_troncon)} M€.`,
    tags: ['afrique', 'cip', 'envois'],
    source: 'Sujet et dossier 30/11',
    o: 'D',
  })
  out.push({
    id: 'afrique:mer',
    titre: 'Afrique · part par mer, tarifs et transits',
    texte: `Part par mer Afrique : cible ${pct(a.part_mer.cible)} (tout le volume par mer jusqu’aux gateways, décision du 29/11), seuil critique ${pct(a.part_mer.seuil_critique)} au central et ${pct(a.part_mer.seuil_prudent)} en prudent (en dessous, les gateways coûtent plus que l’existant ; point mort du modèle ${pct(M7.afrique.seuil_rentabilite, 1)}). Tarifs mer depuis Shanghai : Durban ${num(a.tarifs.mer_durban_eur_kg)} €/kg, Pointe-Noire ${num(a.tarifs.mer_pointe_noire_eur_kg)} €/kg (marché 2026). Transit modèle V7 : Durban ${M7.afrique.hub_params.JNB.d_sea} j par mer, ${M7.afrique.hub_params.JNB.d_air} j par avion ; Pointe-Noire ${M7.afrique.hub_params.BZV.d_sea} j par mer, ${M7.afrique.hub_params.BZV.d_air} j par avion. Routes maritimes : Shanghai → Durban ${int(kmMer('afr-mer-durban'))} km, → Pointe-Noire ${int(kmMer('afr-mer-pn'))} km, par Malacca et le Cap ; aucune dépendance à Suez.`,
    tags: ['durban', 'pointe-noire', 'conteneur', 'fret', 'mer', 'cap', 'suez', 'malacca'],
    source: 'Dossier 30/11 et modèle V7',
    o: 'D',
  })
  for (const code of ['JNB', 'BZV'] as const) {
    const g = a.gateways[code]
    const pays = Object.values(SCHEMA_PAYS).filter((p) => p.gateway === code)
    const tot = code === 'JNB' ? TS_JNB : TS_BZV
    out.push({
      id: `gateway:${code}`,
      titre: `Gateway ${GW[code]}`,
      texte: `${GW[code]} : entrée par la mer ${g.entree_mer}. Schéma révisé : ${pays.length} pays, ${int(tot)} t par an (${pays.map((p) => p.nom).join(', ')}). Dossier 30/11 : ${g.pays} pays, ${int(g.tonnes)} t, ${num(g.t_par_depart, 1)} t par départ ; desserte : ${g.desserte}. Chiffrage sur le rattachement V9 avec l’Égypte à Johannesburg (${g.chiffrage.pays} pays, ${int(g.chiffrage.tonnes)} t) : coût ${num(g.cout_avant)} → ${num(g.cout_apres)} M€ (${g.delta_pct > 0 ? '+' : ''}${g.delta_pct} %).${code === 'BZV' ? ' Feeders maritimes depuis Pointe-Noire vers la côte ouest, la Méditerranée et, par le Cap, Dar es Salaam et Mombasa.' : ' Afrique australe par la route ; l’Égypte est la seule destination servie en avion depuis un gateway (Johannesburg → Le Caire).'}`,
      tags: [code, GW[code], code === 'JNB' ? 'durban afrique du sud' : 'brazzaville pointe-noire congo feeder'],
      source: 'Dossier 30/11 et schéma Afrique révisé',
      o: 'D',
    })
  }
  for (const p of a.pays) {
    const sc = SCHEMA_PAYS[p.nom]
    const m = PAYS_AF[norm(p.nom)]
    const ex = CHANGEMENTS.find((c) => c.nom === p.nom)
    const noeuds = sc ? [...sc.escales, ...sc.route, ...sc.air, sc.local ?? ''].filter(Boolean).map((x) => NOEUDS[x]?.nom ?? x) : []
    out.push({
      id: `pays:${p.nom}`,
      titre: `${p.nom} · destination Afrique`,
      texte: `${p.nom} : ${int(p.kg_an / 1000)} t par an, ${p.envois_mois} envois par mois aujourd’hui. ${sc ? `Gateway ${GW[sc.gateway]}${ex ? ` (ex-${ex.avant})` : ''}. Itinéraire : ${itineraire(p.nom)}.` : ''}${m ? ` Coût rendu du modèle V7 : ${num(m.unit)} €/kg (plafond ${num(B.plafond_eur_kg)} €/kg par liaison).` : ''}`,
      tags: [p.nom, ...noeuds, m?.port ?? ''].filter(Boolean),
      source: 'Sujet, modèle V7 et schéma Afrique révisé',
      o: 'S',
    })
  }
  for (const n of Object.values(NOEUDS).filter((x) => x.transbordement)) {
    out.push({
      id: `noeud:${n.id}`,
      titre: `${n.nom} · ${n.type === 'relais' ? 'relais routier' : 'port de transbordement'}`,
      texte: `${n.nom} : ${n.type === 'relais' ? 'relais routier' : 'transbordement mer → route'} pour ${n.transbordement}. ${itineraire(n.transbordement!)}.`,
      tags: [n.nom, n.transbordement!, 'transbordement'],
      source: 'Schéma Afrique révisé',
      o: 'C',
    })
  }
  out.push({
    id: 'afrique:relais',
    titre: 'Afrique · relais futurs',
    texte: `Relais futurs évoqués : Afrique du Nord ${int(a.relais_futurs.afrique_du_nord_t)} t (détour ${num(a.relais_futurs.detour_cout_meur)} M€), Accra ${int(a.relais_futurs.accra_t)} t. Volumes du Moyen-Orient inconnus ; Le Caire pressenti comme porte d’entrée, déjà relié par avion à Johannesburg (R9). Égypte : ${int(a.egypte.tonnes)} t, ${a.egypte.mode}, ${num(a.egypte.cout_meur)} M€ par an ; variante à étudier : vol direct Shanghai → Le Caire, environ ${num(a.egypte.variante_direct_shanghai_caire_meur)} M€.`,
    tags: ['relais', 'accra', 'afrique du nord', 'moyen-orient', 'égypte', 'le caire', 'avion'],
    source: 'Dossier 30/11',
    o: 'D',
  })

  // --- Inde ---
  const i = B.inde
  out.push({
    id: 'inde:couts',
    titre: 'Inde · coûts et tarifs',
    texte: `Inde : ${int(i.totaux.tonnes)} t par an vers ${i.villes.length} villes, coût ${num(i.cout.avant, 3)} → ${num(i.cout.apres, 3)} M€ (gain ${num(i.cout.gain, 3)} M€, ${i.cout.gain_pct} %). Coût actuel ${num(i.cout.cout_actuel_eur_kg)} €/kg. Décomposition après (100 % par mer jusqu’à Nhava Sheva, puis camion ; avion seulement sur urgence validée) : mer stock inclus ${num(i.cout.decomposition.mer_stock_inclus, 3)}, livraison ${num(i.cout.decomposition.livraison, 3)}, loyer ${num(i.cout.decomposition.loyer, 3)}, exploitation 3PL ${num(i.cout.decomposition.exploitation_3pl, 3)}, WMS ${num(i.cout.decomposition.wms, 3)} M€. Tarifs : avion Chine → Inde ${num(i.tarifs.avion_chine_inde_eur_kg)} €/kg, conteneur 40 pieds Nhava Sheva ${num(i.tarifs.conteneur_40_nhava_sheva_eur_kg)} €/kg, express routier ${num(i.tarifs.express_routier_eur_kg)} €/kg. Part par mer cible ${pct(i.part_mer.cible)} ; sans aucun bateau, le gain tombe à ${num(i.gain_selon_part_mer[0].gain, 2)} M€ ; en stress, il reste ${num(i.cout.gain_stress, 2)} M€. Pire cas tous chiffres : surcoût ${num(i.pire_cas_tous_chiffres.surcout)} M€ (${i.pire_cas_tous_chiffres.note}).`,
    tags: ['inde', 'nhava sheva', 'mumbai', 'roupie', 'inr', '3pl', 'wms'],
    source: 'Dossier 30/11 et marché 2026',
    o: 'D',
  })
  out.push({
    id: 'inde:entrepot',
    titre: 'Inde · entrepôt de Bhiwandi',
    texte: `Entrepôt de Bhiwandi exploité par un 3PL : ${int(i.surface.louee_m2)} m² loués (besoin ${int(i.surface.besoin_m2_an1)} m² an 1, ${int(i.surface.besoin_m2_an5)} m² an 5 ; ${i.surface.note}). Options sur 5 ans : louer + 3PL ${num(i.options_5_ans.louer_3pl.cout)} M€ (ouverture ${i.options_5_ans.louer_3pl.ouverture_mois.join('–')} mois, retenue), louer et exploiter ${num(i.options_5_ans.louer_exploiter.cout)} M€, construire ${num(i.options_5_ans.construire.cout)} M€. Score du site : Bhiwandi ${i.sites.scores[0].score}/100, plan B ${i.sites.plan_b}. Engagements du 3PL : livraisons dans le délai ≥ 98 %, exactitude du stock ≥ 99,9 %, mise en stock < 48 h.`,
    tags: ['bhiwandi', 'entrepôt', 'pune', '3pl', 'surface'],
    source: 'Dossier 30/11',
    o: 'D',
  })
  out.push({
    id: 'inde:villes',
    titre: 'Inde · villes livrées',
    texte: `Villes livrées depuis Bhiwandi, un départ par semaine : ${i.villes.map((v) => `${v.nom} ${int(v.kg_an / 1000)} t (${v.delai_jours_ouvres} j)`).join(', ')}.`,
    tags: i.villes.map((v) => v.nom),
    source: 'Sujet et dossier 30/11',
    o: 'S',
  })

  // --- Londres ---
  const L = B.londres
  out.push({
    id: 'londres',
    titre: 'Londres · Singapour → Heathrow',
    texte: `Londres : ${int(L.tonnes)} t par an, ${L.vols_par_semaine} vols par semaine, ${num(L.t_par_envoi, 1)} t par envoi, délai maximal ${L.delai_max_jours} jours (${L.incoterm}). Poste sécurisé ${int(L.poste_securise_meur)} M€ ; coût BRINKS n.c. Retenu : ${L.retenu}. Gain ${num(L.gain_par_10pct_meur, 1)} M€ par tranche de 10 %, non compté dans le budget.`,
    tags: ['londres', 'heathrow', 'singapour', 'brinks', 'visa', 'mastercard'],
    source: 'Sujet et dossier 30/11',
    o: 'S',
  })

  // --- Arbre de réflexion de l'équipe ---
  for (const b of arbre.branches) {
    out.push({
      id: `arbre:${b.id}`,
      titre: `Arbre de réflexion · ${b.titre}`,
      texte: `Branche « ${b.titre} » de la question « ${arbre.question} » : ${b.noeuds
        .map((n) => `${n.titre}${n.feuilles.length ? ` (${n.feuilles.join(', ')})` : ''} [${b.id}.${n.id}]`)
        .join(' ; ')}.`,
      tags: [b.titre, ...b.noeuds.flatMap((n) => [n.titre, ...n.feuilles])],
      source: 'Équipe · arbre de réflexion',
      o: 'C',
    })
  }

  // --- Historique sourcé : précédents réels ---
  for (const e of EVENEMENTS_SOURCES) {
    out.push({
      id: `hist:${e.id}`,
      titre: `Historique ${e.id} · ${e.titre}`,
      texte: `${e.titre} (${e.lieu}), du ${e.debut}${e.fin ? ` au ${e.fin}` : ' (fin non vérifiée)'}${e.duree != null ? `, ${e.duree} jours` : ''}${e.retard != null ? `, retard ou attente jusqu'à ${e.retard} jours` : ''}${e.hausseFret != null ? `, fret +${e.hausseFret} %` : ''}. ${e.mesure}. Source : ${e.source}.`,
      tags: [e.risque, groupeDe(e), e.categorie, e.lieu, 'historique', 'précédent'],
      source: `Historique sourcé · ${e.source}`,
      o: 'HIST',
    })
  }

  // --- Carbone (livrable 8) ---
  const du = B.durable
  out.push({
    id: 'carbone',
    titre: 'Bilan carbone avant → après',
    texte: `Émissions CO2e (ISO 14083, facteurs ADEME) : Afrique ${int(du.co2e_t.afrique[0])} → ${int(du.co2e_t.afrique[1])} t, Inde ${int(du.co2e_t.inde[0])} → ${int(du.co2e_t.inde[1])} t, Londres ${int(du.co2e_t.londres[0])} → ${int(du.co2e_t.londres[1])} t ; total ${int(du.co2e_t.total[0])} → ${int(du.co2e_t.total[1])} t (${du.co2e_variation_pct} %). ${int(du.tonnes_reportees_mer_total)} t reportées vers la mer. L’avion ne porte plus que ${pct(du.part_avion_tonnage)} du tonnage (Londres et l’Égypte) mais ${pct(du.part_avion_emissions)} des émissions ; l’Égypte pèse ${pct(du.egypte_part_emissions_afrique)} des émissions africaines cibles. Objectif 2030 : ${int(du.objectif_2030_t)} t ; marge ${int(du.marge_2030_t.sans_londres)} t sans levier Londres, ${int(du.marge_2030_t.avec_londres)} t avec. Chaque tranche de 10 % du volume Afrique qui repasse en avion ajoute environ 800 t.`,
    tags: ['carbone', 'co2', 'émissions', 'durable', 'ademe', 'avion', 'égypte'],
    source: du.source,
    o: 'D',
  })

  // --- Paramètres, indicateurs, déploiement ---
  out.push({
    id: 'parametres',
    titre: 'Paramètres du modèle',
    texte: B.parametres_modele.map((p) => `${p.label} : ${p.valeur}`).join(' ; ') + '.',
    tags: ['change', 'roupie', 'dollar', 'capital', 'loyer', 'manutention', 'croissance'],
    source: 'Dossier 30/11',
    o: 'H',
  })
  out.push({
    id: 'kpis',
    titre: 'Indicateurs de pilotage',
    texte: B.kpis.map((k) => `[${k.id}] ${k.id.replace(/_/g, ' ')} : cible ${k.cible}${'alerte' in k && k.alerte ? `, alerte ${k.alerte}` : ''} (${k.freq}, ${k.source})`).join(' ; ') + '.',
    tags: ['kpi', 'indicateur', 'tms', 'wms'],
    source: 'Dossier 30/11',
    o: 'D',
  })
  out.push({
    id: 'deploiement',
    titre: 'Déploiement par vagues',
    texte: B.deploiement.map((v) => `vague ${v.vague} ${v.nom} : ${v.perimetre}${'condition' in v && v.condition ? ` (condition : ${v.condition})` : ''}`).join(' ; ') + '.',
    tags: ['vague', 'déploiement', 'planning'],
    source: 'Dossier 30/11',
    o: 'D',
  })
  return out
}

let cache: Passage[] | null = null

/** Passage dynamique : l'état du simulateur au moment de l'analyse. */
function etat(l: Leviers): Passage {
  const b = budget(l)
  const sc = SCENARIOS.find((s) => s.id === l.base)!
  const tMerJ = l.merAfrique * TS_JNB
  const tMerB = l.merAfrique * TS_BZV
  return {
    id: 'etat',
    titre: 'État actuel du simulateur',
    texte: `Scénario de départ ${sc.label.toLowerCase()}${l === PRESETS[l.base] ? '' : ' (personnalisé)'} : budget ${num(b.total)} M€ (${b.marge > 0 ? `${num(b.marge)} M€ au-dessus` : `${num(-b.marge)} M€ sous`} le plafond). Afrique ${num(b.afrique.apres)} M€, Inde ${num(b.inde.apres, 3)} M€. Part par mer Afrique ${pct(l.merAfrique)} : ${int(tMerJ)} t par an par Durban, ${int(tMerB)} t par an par Pointe-Noire ; Inde ${pct(l.merInde)} : ${int(l.merInde * B.inde.totaux.tonnes)} t par an par Nhava Sheva. Surface Bhiwandi ${int(l.surfaceM2)} m².`,
    tags: ['actuel', 'scénario', 'réglage'],
    source: 'Simulateur (moteur)',
    o: 'SIM',
  }
}

export function corpus(l: Leviers): Passage[] {
  cache ??= statiques()
  return [etat(l), ...cache]
}

/** Points du réseau que le modèle peut désigner (identifiant → nom). */
export const POINTS: { id: string; nom: string }[] = [
  ...SITES.map((s) => ({ id: s.id, nom: s.name })),
  ...Object.values(NOEUDS)
    .filter((n) => !SITES.some((s) => s.id === n.id))
    .map((n) => ({ id: `n:${n.id}`, nom: n.nom })),
  ...B.afrique.pays.map((p) => ({ id: `pays:${p.nom}`, nom: p.nom })),
  ...B.inde.villes.map((v) => ({ id: `ville:${v.nom}`, nom: v.nom })),
]
