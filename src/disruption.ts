/**
 * Chocs rejouables (R1, R2, R7) : fonctions pures.
 *
 * Les amplitudes sont des hypothèses de l'équipe, absentes du dossier : elles arrivent vides
 * (`[à fixer]`) et aucun résultat n'est calculé tant qu'elles ne sont pas toutes saisies et validées.
 * Les coûts des plans de repli n'utilisent que le dossier du 30/11, le modèle V7 et ces paramètres.
 */
import { B, M7, afriqueApres, afriqueGateways, indeGain, type Leviers, type Origin } from './engine'
import { T_BZV, T_INDE, T_JNB } from './flows'

export type RiskId = 'R1' | 'R2' | 'R7'

export interface ParamDef {
  id: string
  label: string
  unit: string
  min: number
  max: number
  step: number
}

export interface Plan {
  id: string
  titre: string
  detail: string
  /** Surcoût sur l'année (M€) ; null = non chiffrable avec le dossier. */
  cout: number | null
  /** Retard supplémentaire pour le client (jours) ; null = non communiqué. */
  retard: number | null
  /** Émissions supplémentaires (t CO2e) ; null = non communiqué. */
  co2: number | null
  origin: Origin
  dossier: boolean
}

export interface Impact {
  debut: number
  fin: number
  semaines: number
  tronque: boolean
  plans: Plan[]
  /** Indicateurs complémentaires (texte court + valeur). */
  faits: { k: string; v: string; o: Origin; tone?: 'alert' }[]
}

const DEBUT: ParamDef = { id: 'debut', label: 'Début', unit: 'semaine', min: 1, max: 52, step: 1 }
const DUREE: ParamDef = { id: 'duree', label: 'Durée', unit: 'semaines', min: 1, max: 52, step: 1 }

export const RISKS: Record<RiskId, { titre: string; court: string; params: ParamDef[] }> = {
  R1: {
    titre: B.risques.find((r) => r.id === 'R1')!.titre,
    court: 'Durban congestionné',
    params: [DEBUT, DUREE, { id: 'retard', label: 'Retard au port', unit: 'jours', min: 1, max: 60, step: 1 }],
  },
  R2: {
    titre: B.risques.find((r) => r.id === 'R2')!.titre,
    court: 'Mer Rouge fermée',
    params: [DEBUT, DUREE, { id: 'hausse_mer', label: 'Hausse du fret maritime', unit: '%', min: 1, max: 300, step: 1 }],
  },
  R7: {
    titre: B.risques.find((r) => r.id === 'R7')!.titre,
    court: 'Tarifs et change',
    params: [
      DEBUT,
      DUREE,
      { id: 'hausse_fret', label: 'Hausse des tarifs de fret', unit: '%', min: 0, max: 100, step: 1 },
      { id: 'baisse_euro', label: 'Baisse de l’euro face à la roupie', unit: '%', min: 0, max: 50, step: 1 },
    ],
  },
}

export type Params = Record<string, number | null>

export const emptyParams = (r: RiskId): Params => Object.fromEntries(RISKS[r].params.map((p) => [p.id, null]))

export const missing = (r: RiskId, p: Params) => RISKS[r].params.filter((d) => p[d.id] == null)

export function valid(r: RiskId, p: Params) {
  return RISKS[r].params.every((d) => {
    const v = p[d.id]
    return v != null && Number.isFinite(v) && v >= d.min && v <= d.max
  })
}

// ---------------------------------------------------------------------------
// Paramètres du dossier utiles aux chocs
// ---------------------------------------------------------------------------

const param = (id: string) => B.parametres_modele.find((p) => p.id === id)!.valeur
const nombre = (s: string) => Number(s.replace(/\s/g, '').replace(',', '.').match(/[\d.]+/)![0])

/** Coût de portage du stock par kg et par jour de retard : valeur carte × cartes/kg × coût du capital / 365. */
export const PORTAGE_EUR_KG_JOUR =
  (nombre(param('carte')) * (B.inde.surface.cartes_par_palette / B.inde.surface.palette_kg) * (nombre(param('capital')) / 100)) / 365

/** Postes Inde payés en roupies au 3PL (décomposition du dossier, M€/an). */
const INDE_INR = (() => {
  const d = B.inde.cout.decomposition
  return d.livraison + d.loyer + d.exploitation_3pl + d.wms
})()
/** Fret Inde (avion groupé + mer, stock inclus), M€/an. */
const INDE_FRET = B.inde.cout.decomposition.avion_groupe + B.inde.cout.decomposition.mer_stock_inclus

/**
 * Carbone d'une tonne qui passe de la mer à l'avion (t CO2e par t), d'après le livrable 8 :
 * Afrique (8 497 − 498) / 685 t, Inde (2 150 − 132) / 433 t.
 */
const CO2_T_AFRIQUE = (B.durable.co2e_t.afrique[0] - B.durable.co2e_t.afrique[1]) / B.afrique.totaux.tonnes
const CO2_T_INDE = (B.durable.co2e_t.inde[0] - B.durable.co2e_t.inde[1]) / B.inde.totaux.tonnes

const CONTROLE_SEMAINES = 13 // contrôle du €/kg au 3e mois (dossier, déploiement vague 2 et parade R7)

// ---------------------------------------------------------------------------
// Impact
// ---------------------------------------------------------------------------

export function impact(r: RiskId, p: Params, l: Leviers): Impact | null {
  if (!valid(r, p)) return null
  const debut = p.debut!
  const fin = Math.min(52, debut + p.duree! - 1)
  const semaines = fin - debut + 1
  const f = semaines / 52
  const base = {
    debut,
    fin,
    semaines,
    tronque: debut + p.duree! - 1 > 52,
  }

  if (r === 'R1') {
    const kgMer = l.merAfrique * T_JNB * 1000 * f
    const attendre = (kgMer * p.retard! * PORTAGE_EUR_KG_JOUR) / 1e6
    const air = (afriqueGateways(0, l).JNB - afriqueGateways(l.merAfrique, l).JNB) * f
    return {
      ...base,
      plans: [
        {
          id: 'air',
          titre: 'Air consolidé par Johannesburg',
          detail: `La mer vers Durban bascule en avion pendant ${semaines} semaines (coût de la gateway à 0 % de mer, modèle V7).`,
          cout: air,
          retard: 0,
          co2: (kgMer / 1000) * CO2_T_AFRIQUE,
          origin: 'SIM',
          dossier: true,
        },
        {
          id: 'attendre',
          titre: 'Maintenir la mer et absorber le retard',
          detail: `${Math.round(kgMer / 1000)} t retenues ${p.retard} jours au port : coût de portage du stock (carte 0,50 €, capital 8 %). Allonge d’autant le délai client (R3).`,
          cout: attendre,
          retard: p.retard!,
          co2: 0,
          origin: 'SIM',
          dossier: false,
        },
        {
          id: 'port',
          titre: 'Second port d’entrée',
          detail: 'Prévu par le dossier mais non qualifié : coût non communiqué.',
          cout: null,
          retard: null,
          co2: null,
          origin: 'N',
          dossier: true,
        },
      ],
      faits: [
        { k: 'Tonnage par mer exposé', v: `${Math.round(kgMer / 1000)} t`, o: 'SIM' },
        { k: 'Transit Shanghai → Durban', v: `22–35 j + ${p.retard} j`, o: 'D', tone: 'alert' },
        { k: 'Seuil de part par mer', v: `${Math.round(B.afrique.part_mer.seuil_critique * 100)} %`, o: 'D' },
      ],
    }
  }

  if (r === 'R2') {
    const coutMer =
      (l.merAfrique * T_JNB * 1000 * B.afrique.tarifs.mer_durban_eur_kg +
        l.merAfrique * T_BZV * 1000 * B.afrique.tarifs.mer_pointe_noire_eur_kg +
        l.merInde * T_INDE * 1000 * B.inde.tarifs.conteneur_40_nhava_sheva_eur_kg) /
      1e6
    const absorber = (p.hausse_mer! / 100) * coutMer * f
    const air = (afriqueApres(0, l) - afriqueApres(l.merAfrique, l) + (indeGain(l.merInde, l.surfaceM2) - indeGain(0, l.surfaceM2))) * f
    return {
      ...base,
      plans: [
        {
          id: 'cap',
          titre: 'Garder le Cap et l’océan Indien',
          detail: `Le schéma ne passe pas par Suez : seule la hausse de ${p.hausse_mer} % du fret maritime s’applique (${num2(coutMer)} M€/an de fret mer).`,
          cout: absorber,
          retard: 0,
          co2: 0,
          origin: 'SIM',
          dossier: true,
        },
        {
          id: 'air',
          titre: 'Basculer la mer en avion',
          detail: 'Afrique et Inde repassent à 0 % de mer pendant le choc (courbes du modèle V7 et du dossier).',
          cout: air,
          retard: 0,
          co2: (l.merAfrique * (T_JNB + T_BZV) * CO2_T_AFRIQUE + l.merInde * T_INDE * CO2_T_INDE) * f,
          origin: 'SIM',
          dossier: false,
        },
      ],
      faits: [
        { k: 'Fret maritime annuel exposé', v: `${num2(coutMer)} M€`, o: 'SIM' },
        { k: 'Dépendance à Suez', v: 'Aucune', o: 'D' },
        { k: 'Tarifs mer (Durban · Pointe-Noire · Nhava Sheva)', v: `${num2(B.afrique.tarifs.mer_durban_eur_kg)} · ${num2(B.afrique.tarifs.mer_pointe_noire_eur_kg)} · ${num2(B.inde.tarifs.conteneur_40_nhava_sheva_eur_kg)} €/kg`, o: 'M' },
      ],
    }
  }

  // R7
  const fret = afriqueApres(l.merAfrique, l) + INDE_FRET
  const annuel = (p.hausse_fret! / 100) * fret + (p.baisse_euro! / 100) * INDE_INR
  const subir = annuel * f
  const ctrl = annuel * (Math.min(semaines, CONTROLE_SEMAINES) / 52)
  const pays = B.afrique.pays.length
  const audessus = (k: number) => M7.afrique.pays_central.filter((x) => x.unit * k > B.plafond_eur_kg).length
  const avant = audessus(1)
  const apres = audessus(1 + p.hausse_fret! / 100)
  return {
    ...base,
    plans: [
      {
        id: 'controle',
        titre: 'Contrôle du €/kg au 3e mois',
        detail: `Écart détecté au contrôle mensuel, prix renégociés après ${Math.min(semaines, CONTROLE_SEMAINES)} semaines (hypothèse : retour au niveau du dossier).`,
        cout: ctrl,
        retard: 0,
        co2: 0,
        origin: 'SIM',
        dossier: true,
      },
      {
        id: 'subir',
        titre: 'Attendre la révision annuelle',
        detail: `La dérive s’applique sur toute la durée du choc (${semaines} semaines).`,
        cout: subir,
        retard: 0,
        co2: 0,
        origin: 'SIM',
        dossier: false,
      },
    ],
    faits: [
      { k: 'Fret exposé (Afrique + Inde)', v: `${num2(fret)} M€/an`, o: 'SIM' },
      { k: 'Postes Inde en roupies', v: `${num2(INDE_INR)} M€/an`, o: 'D' },
      {
        k: `Pays au-dessus de ${num2(B.plafond_eur_kg)} €/kg (modèle V7)`,
        v: `${avant} → ${apres} sur ${pays}`,
        o: 'SIM',
        tone: apres > avant ? 'alert' : undefined,
      },
    ],
  }
}

const num2 = (v: number) => v.toFixed(2).replace('.', ',')

/** Meilleur plan chiffré (coût le plus bas). */
export const meilleur = (i: Impact) =>
  i.plans.filter((p) => p.cout != null).reduce((a, b) => (b.cout! < a.cout! ? b : a))

/** Coût cumulé semaine par semaine (M€) pour la frise. */
export function cumul(i: Impact, cout: number): number[] {
  const out: number[] = []
  let c = 0
  for (let w = 1; w <= 52; w++) {
    if (w >= i.debut && w <= i.fin) c += cout / i.semaines
    out.push(c)
  }
  return out
}

