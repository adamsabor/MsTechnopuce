/**
 * « D'où vient ce chiffre ? » : pour chaque chiffre clé, le calcul pas à pas, la règle, la source du
 * dossier et ce qui le fait bouger. Fonctions pures : tout est relu dans le moteur et la baseline.
 */
import {
  B,
  LEVIER_IDS,
  M7,
  PRESETS,
  budget,
  carbone,
  delais,
  estPreset,
  leviersModifies,
  pointMortMer,
  seuilMer,
  type LevierId,
  type Leviers,
  type Origin,
} from './engine'
import { int, meur, num, pct, signed } from './format'

export type PourquoiId = 'budget' | 'afrique' | 'inde' | 'londres' | 'seuil' | 'delai' | 'carbone'

export interface Ligne {
  k: string
  v: string
  o: Origin
  /** Ligne de résultat (trait au-dessus, gras). */
  total?: boolean
  /** Détail discret sous la ligne. */
  d?: string
}

export interface Pourquoi {
  titre: string
  valeur: string
  unite: string
  o: Origin
  resume: string
  lignes: Ligne[]
  regle: string
  source: string
  /** Leviers qui font bouger ce chiffre. */
  leviers: LevierId[]
  /** Écart au dossier quand le réglage a changé. */
  ecart?: string
}

export const NOM_LEVIER: Record<LevierId, string> = {
  merAfrique: 'Part par mer Afrique',
  merInde: 'Part par mer Inde',
  surfaceM2: 'Surface de Bhiwandi',
  fretMer: 'Prix du fret maritime',
  valeurCarte: 'Valeur d’une carte en stock',
  remiseAir: 'Remise du contrat aérien',
  coutHub: 'Coût de passage au hub',
  tarifsRegion: 'Tarifs régionaux',
  fixesInde: 'Coûts fixes de Bhiwandi',
}

const AFRIQUE: LevierId[] = ['merAfrique', 'fretMer', 'valeurCarte', 'remiseAir', 'coutHub', 'tarifsRegion']
const INDE: LevierId[] = ['merInde', 'surfaceM2', 'fretMer', 'valeurCarte', 'fixesInde']

export function pourquoi(id: PourquoiId, l: Leviers): Pourquoi {
  const dossier = estPreset(l)
  const o: Origin = dossier ? 'D' : 'SIM'
  const b = budget(l)
  const ref = budget(PRESETS.central)

  switch (id) {
    case 'budget':
      return {
        titre: 'Budget transport et douane',
        valeur: num(b.total),
        unite: 'M€ par an',
        o,
        resume: 'Le budget de 70 M€ du sujet, corrigé des seuls écarts calculés : l’Afrique et l’Inde. Ce qui n’a pas de donnée chiffrée (Londres, négociation, douane) n’y entre pas.',
        lignes: [
          { k: 'Budget du sujet', v: num(b.sujet), o: 'S', d: 'douane 30 + transport et logistique 40' },
          { k: 'Écart Afrique', v: signed(b.afrique.delta), o, d: `${num(b.afrique.avant)} → ${num(b.afrique.apres)} M€` },
          { k: 'Écart Inde', v: signed(b.inde.delta, 3), o, d: `${num(b.inde.avant, 3)} → ${num(b.inde.apres, 3)} M€` },
          { k: 'Londres', v: 'non compté', o: 'N', d: 'coût du convoi BRINKS inconnu, accord VISA/MasterCard à obtenir' },
          { k: 'Budget', v: num(b.total), o, total: true },
        ],
        regle: 'Budget = 70 M€ + écart Afrique + écart Inde. La ligne « logistique » (1 → 1,41 M€) est un reclassement : elle ne s’ajoute pas.',
        source: 'Dossier du 30/11 · section 6.1 (avant → après) et 7.1 (formule du budget)',
        leviers: LEVIER_IDS,
        ecart: dossier ? undefined : `Le dossier donne ${num(ref.total)} M€ au central ; votre réglage donne ${signed(b.total - ref.total)} M€ d’écart.`,
      }

    case 'afrique': {
      const d = B.afrique.cout.decomposition
      const pont = dossier && l.base === 'central'
      return {
        titre: 'Coût Afrique après gateways',
        valeur: num(b.afrique.apres),
        unite: 'M€ par an',
        o,
        resume: `Aujourd’hui, ${int(B.afrique.totaux.envois_an_actuel)} envois directs en avion. Demain, un départ groupé par semaine vers Brazzaville et Johannesburg, ${pct(l.merAfrique)} du tonnage par mer.`,
        lignes: pont
          ? [
              { k: 'Coût actuel', v: num(B.afrique.cout.avant), o: 'S', d: `${int(B.afrique.totaux.envois_an_actuel)} envois × ${int(B.afrique.envoi_actuel.eur)} € (20 000 CNY)` },
              { k: 'Avion retiré', v: signed(d.avion_retire), o: 'D' },
              { k: 'Fret maritime', v: signed(d.fret_mer), o: 'D' },
              { k: 'Stock immobilisé en mer', v: signed(d.stock_transit), o: 'D', d: 'carte à 0,50 €, capital à 8 %, transit + 7 j de stock de sécurité' },
              { k: 'Manutention aux gateways', v: signed(d.manutention), o: 'D' },
              { k: 'Dernier tronçon', v: signed(d.dernier_troncon), o: 'D', d: 'route, feeders, avion Johannesburg → Le Caire' },
              { k: 'Coût après', v: num(b.afrique.apres), o: 'D', total: true },
            ]
          : [
              { k: 'Coût actuel', v: num(b.afrique.avant), o: 'S' },
              { k: `Courbe du modèle à ${pct(l.merAfrique)} de mer`, v: num(b.afrique.apres), o: 'SIM', d: 'interpolation entre deux points du modèle, jamais au-delà' },
              { k: 'Écart', v: signed(b.afrique.delta), o: 'SIM', total: true },
            ],
        regle: 'Coût = courbe du modèle V7 de l’équipe selon la part par mer, plus l’écart de chaque hypothèse de marché (le modèle est additif). Entre deux points connus : interpolation linéaire.',
        source: 'Dossier du 30/11 · section 5.3 (pont de l’Afrique) ; modèle V7 avec les décisions des 29 et 30/11',
        leviers: AFRIQUE,
        ecart: dossier ? undefined : `Dossier : ${num(B.afrique.cout.apres)} M€ au central (stress ${num(B.afrique.cout.stress)}, favorable ${num(B.afrique.cout.favorable)}).`,
      }
    }

    case 'inde': {
      const d = B.inde.cout.decomposition
      const pont = dossier && l.base === 'central'
      return {
        titre: 'Coût Inde avec l’entrepôt de Bhiwandi',
        valeur: num(b.inde.apres, 3),
        unite: 'M€ par an',
        o,
        resume: `Les ${int(B.inde.totaux.tonnes)} t arrivent par conteneur à Nhava Sheva, un camion les porte à Bhiwandi (60 km), puis un départ par semaine vers chacune des ${B.inde.villes.length} villes.`,
        lignes: pont
          ? [
              { k: 'Coût actuel', v: num(B.inde.cout.avant, 3), o: 'H', d: `${int(B.inde.totaux.tonnes)} t × ${num(B.inde.cout.cout_actuel_eur_kg)} €/kg (avion, prix de marché 2026)` },
              { k: 'Mer vers Bhiwandi, stock compris', v: num(d.mer_stock_inclus, 3), o: 'D' },
              { k: 'Livraison express vers 19 villes', v: num(d.livraison, 3), o: 'D' },
              { k: 'Loyer 1 400 m²', v: num(d.loyer, 3), o: 'M' },
              { k: 'Exploitation 3PL', v: num(d.exploitation_3pl, 3), o: 'H', d: 'calcul 0,12 + 35 %' },
              { k: 'WMS du 3PL', v: num(d.wms, 3), o: 'H' },
              { k: 'Coût après', v: num(b.inde.apres, 3), o: 'D', total: true },
            ]
          : [
              { k: 'Coût actuel', v: num(b.inde.avant, 3), o: 'H' },
              { k: `Gain à ${pct(l.merInde)} de mer et ${int(l.surfaceM2)} m²`, v: signed(-b.inde.delta, 3), o: 'SIM', d: 'courbes du dossier (part par mer, surface), plus les écarts du modèle' },
              { k: 'Coût après', v: num(b.inde.apres, 3), o: 'SIM', total: true },
            ],
        regle: `Sans aucun bateau, le gain tombe à ${num(B.inde.gain_selon_part_mer[0].gain)} M€ : la mer fait environ 95 % du gain indien. La surface ne pèse presque pas (${num(B.inde.gain_selon_surface_m2[0].gain, 3)} M€ à 700 m², ${num(B.inde.gain_selon_surface_m2[4].gain, 3)} à 2 000 m²).`,
        source: 'Dossier du 30/11 · sections 5.5 et 6.1 (coût de l’Inde, après)',
        leviers: INDE,
        ecart: dossier ? undefined : `Dossier : ${num(B.inde.cout.apres, 3)} M€ (gain ${num(B.inde.cout.gain, 3)}).`,
      }
    }

    case 'londres':
      return {
        titre: 'Londres : gain non chiffré',
        valeur: num(B.londres.gain_par_10pct_meur, 1),
        unite: 'M€ par tranche de 10 % du poste sécurisé',
        o: 'D',
        resume: 'Le vol direct est conservé ; seul le convoi blindé change. Son coût n’est ni dans le sujet ni public : le dossier refuse de l’inventer.',
        lignes: [
          { k: 'Vols par an', v: int(B.londres.envois_an), o: 'S', d: `${B.londres.vols_par_semaine} par semaine, ${num(B.londres.t_par_envoi, 1)} t chacun` },
          { k: 'Poste « transport sécurisé »', v: `${int(B.londres.poste_securise_meur)} M€`, o: 'S', d: 'contient d’autres flux que Londres' },
          { k: 'Coût du convoi BRINKS', v: 'n.c.', o: 'N' },
          { k: 'Repère : 1 000 € économisés par vol', v: '0,10 M€ / an', o: 'D' },
          { k: 'Compté dans le budget', v: 'non', o: 'D', total: true },
        ],
        regle: 'Aucun gain de Londres tant que VISA et MasterCard n’ont pas accepté l’emballage scellé (risque R6).',
        source: 'Dossier du 30/11 · sections 5.4 et 6.1',
        leviers: [],
      }

    case 'seuil': {
      const pm = pointMortMer(l)
      const s = seuilMer(l)
      return {
        titre: 'Seuil de la part par mer Afrique',
        valeur: pm == null ? 'jamais' : num(s * 100, 0),
        unite: pm == null ? 'atteint' : '% du tonnage par mer',
        o,
        resume: 'Sous ce seuil, les gateways coûtent plus cher que les 900 envois directs actuels : la mer est la condition du gain.',
        lignes: [
          { k: 'Coût actuel à égaler', v: meur(b.afrique.avant), o: 'S' },
          { k: 'Recherche par dichotomie', v: pm == null ? '—' : pct(pm, 1), o: 'SIM', d: 'part de mer où le coût Afrique égale le coût actuel' },
          { k: 'Dossier, scénario central', v: pct(B.afrique.part_mer.seuil_critique), o: 'D' },
          { k: 'Dossier, scénario prudent', v: pct(B.afrique.part_mer.seuil_prudent), o: 'D' },
          { k: 'Cible', v: pct(B.afrique.part_mer.cible), o: 'C', total: true },
        ],
        regle: 'Le seuil est l’indicateur n° 1 du tableau de bord : alerte sous 70 % (seuil du scénario prudent).',
        source: 'Dossier du 30/11 · sections 5.3, 6.2 et 6.5',
        leviers: AFRIQUE,
      }
    }

    case 'delai': {
      const dl = delais(l)
      const hp = M7.afrique.hub_params
      const g = B.afrique.gateways
      return {
        titre: 'Délai de transit principal',
        valeur: num(dl.afrique, 0),
        unite: 'jours en moyenne vers l’Afrique',
        o: dossier ? 'H' : 'SIM',
        resume: `Le prix de la mer, c’est le temps : ${num(dl.afrique - dl.afriqueAvion, 0)} jours de plus qu’en avion vers l’Afrique, ${num(dl.inde - dl.indeAvion, 0)} vers l’Inde. Le stock de sécurité de 7 jours et des commandes planifiées l’absorbent (risque R3).`,
        lignes: [
          { k: `Pointe-Noire · ${int(g.BZV.chiffrage.tonnes)} t`, v: `${hp.BZV.d_sea} j mer · ${hp.BZV.d_air} j avion`, o: 'H', d: 'Shanghai → Pointe-Noire 30 à 45 jours' },
          { k: `Durban · ${int(g.JNB.chiffrage.tonnes)} t`, v: `${hp.JNB.d_sea} j mer · ${hp.JNB.d_air} j avion`, o: 'H', d: 'Shanghai → Durban 22 à 35 jours' },
          { k: `Afrique à ${pct(l.merAfrique)} de mer`, v: `${num(dl.afrique, 0)} j`, o: 'SIM', d: `tout en avion : ${num(dl.afriqueAvion, 0)} j` },
          { k: `Inde à ${pct(l.merInde)} de mer`, v: `${num(dl.inde, 0)} j`, o: 'SIM', d: `mer 14 à 18 j + dédouanement ; avion ${dl.indeAvion} j` },
          { k: 'Londres, vol direct', v: `≤ ${dl.londres} j`, o: 'S', total: true },
        ],
        regle: 'Délai = part par mer × jours en mer + part en avion × jours en avion, pondéré par le tonnage de chaque gateway. Trajet principal seulement, sans le dernier tronçon.',
        source: 'Modèle V7 (jours de transit) ; dossier du 30/11 · section 3.6, risque R3',
        leviers: ['merAfrique', 'merInde'],
      }
    }

    case 'carbone': {
      const c = carbone(l)
      const du = B.durable
      return {
        titre: 'Émissions de CO2e',
        valeur: num(c.total / 1000, 1),
        unite: `kt par an (avant : ${num(c.avant / 1000, 1)} kt)`,
        o: dossier ? 'D' : 'SIM',
        resume: `Le report vers la mer réduit les émissions de ${num((1 - c.total / c.avant) * 100, 0)} %. Ce qui reste vient surtout de l’avion : Londres, et l’Égypte au départ de Johannesburg.`,
        lignes: [
          { k: `Afrique à ${pct(l.merAfrique)} de mer`, v: `${int(c.afrique)} t`, o: dossier ? 'D' : 'SIM', d: `avant ${int(du.co2e_t.afrique[0])} t ; chaque 10 % repassé en avion ajoute ${int(du.afrique_par_10pct_avion_t)} t` },
          { k: `Inde à ${pct(l.merInde)} de mer`, v: `${int(c.inde)} t`, o: dossier ? 'D' : 'SIM', d: c.borneInde ? 'sous 60 % de mer : valeur bornée au dernier point du dossier' : `avant ${int(du.co2e_t.inde[0])} t ; de 60 % à 100 % : −${int(du.inde_60_100_t)} t` },
          { k: 'Londres, vol direct', v: `${int(c.londres)} t`, o: 'D', d: 'inchangé : le délai de 4 jours impose l’avion' },
          { k: 'Total', v: `${int(c.total)} t`, o: dossier ? 'D' : 'SIM', total: true, d: `dossier : ${int(du.co2e_t.total[1])} t (arrondis)` },
        ],
        regle: 'Émissions = tonnes × km × facteur d’émission (ISO 14083, facteurs ADEME). Entre les points du dossier : interpolation linéaire, jamais au-delà.',
        source: 'Dossier du 30/11 · section 8 (livrable 8, bilan carbone)',
        leviers: ['merAfrique', 'merInde'],
      }
    }
  }
}

/** Leviers du réglage qui diffèrent du scénario de départ, parmi ceux qui font bouger le chiffre. */
export const leviersEnJeu = (p: Pourquoi, l: Leviers) => leviersModifies(l).filter((k) => p.leviers.includes(k))

