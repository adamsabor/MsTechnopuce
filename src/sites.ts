/**
 * Contenu du tiroir par site : chaque chiffre porte son origine (dossier, modèle ou simulateur).
 */
import { B, M7, LEVIERS_V9, afriqueGateways, budget, estPreset, scoreSite, type Leviers, type Origin } from './engine'
import { GEOMS, T_INDE, TS_BZV, TS_JNB, flows, tronconsDe } from './flows'
import { norm, PAYS_AF, SITE } from './geo'
import { CHANGEMENTS, NOEUDS, SCHEMA_PAYS, itineraire } from './schemaAfrique'
import { int, meur, num, signed } from './format'

export interface Row {
  k: string
  v: string
  o: Origin
  tone?: 'accent' | 'alert'
}

export interface Split {
  label: string
  mer: number
  air: number
}

export interface Details {
  eyebrow: string
  title: string
  sub?: string
  rows: Row[]
  split?: Split
  chips?: string[]
  note?: { title: string; text: string; o: Origin; tone?: 'alert' }
}

const t = (v: number) => `${int(v)} t`
const MODE_FR: Record<string, string> = { air: 'Avion', route: 'Route', local: 'Sur place', mer: 'Mer puis route' }
const GW_NOM = { JNB: 'Johannesburg', BZV: 'Gateway Congo' } as const
const KM = Object.fromEntries(GEOMS.map((f) => [f.id, f.km]))
const kmDe = (ids: string[]) => ids.reduce((s, id) => s + (KM[id] ?? 0), 0)
const kgDe = (noms: string[]) => noms.reduce((s, n) => s + (B.afrique.pays.find((p) => p.nom === n)?.kg_an ?? 0), 0) / 1000
const nomCourt = (n: string) => n.replace(/\s*\(.*\)$/, '')

/** Origine d'une valeur dépendant des leviers : celle du dossier au réglage du dossier, Simulateur sinon. */
const live = (l: Leviers, dossier: Origin = 'D'): Origin => (estPreset(l) ? dossier : 'SIM')

function gateway(code: 'JNB' | 'BZV', l: Leviers): Details {
  const g = B.afrique.gateways[code]
  const tot = code === 'JNB' ? TS_JNB : TS_BZV
  const apres = afriqueGateways(l.merAfrique, l)[code]
  const d = apres / g.cout_avant - 1
  const pays = Object.values(SCHEMA_PAYS)
    .filter((p) => p.gateway === code)
    .map((p) => p.nom)
  const ex = (n: string) => CHANGEMENTS.find((c) => c.nom === n)
  const change = CHANGEMENTS.some((c) => c.avant === code || c.apres === code)
  return {
    eyebrow: code === 'JNB' ? 'Gateway · Afrique australe par la route, Égypte par avion' : 'Gateway Congo · hub principal, feeders maritimes',
    title: g.nom,
    sub: `Entrée par la mer : ${g.entree_mer}.${change ? ` Coûts du dossier calculés sur le rattachement V9, Égypte à Johannesburg (${g.chiffrage.pays} pays, ${int(g.chiffrage.tonnes)} t).` : ''}`,
    rows: [
      { k: 'Pays servis', v: String(pays.length), o: 'C' },
      { k: 'Tonnage', v: t(tot), o: 'S' },
      { k: 'Coût aujourd’hui', v: meur(g.cout_avant), o: 'D' },
      { k: 'Coût après', v: meur(apres), o: live(l), tone: d > 0 ? 'alert' : 'accent' },
      { k: 'Écart', v: `${signed(d * 100, 0)} %`, o: live(l), tone: d > 0 ? 'alert' : 'accent' },
    ],
    split: { label: 'Arrivées', mer: l.merAfrique * tot, air: (1 - l.merAfrique) * tot },
    chips: pays.map((n) => (ex(n) ? `${n} (ex-${ex(n)!.avant})` : n)),
    note:
      code === 'BZV'
        ? { title: 'Point ouvert', text: 'Afrique de l’Est desservie par la mer depuis Pointe-Noire, par Le Cap (8 691 km jusqu’à Nairobi) : délai et coût à confirmer par l’équipe.', o: 'D' }
        : { title: 'Risque R1 · probabilité élevée', text: `${B.risques[0].titre}. ${B.risques[0].parade_dossier}.`, o: 'D', tone: 'alert' },
  }
}

const nomDe = (id: string) =>
  id.startsWith('n:') ? nomCourt(NOEUDS[id.slice(2)]?.nom ?? id) : id.startsWith('pays:') ? id.slice(5) : id.startsWith('ville:') ? id.slice(6) : (SITE[id]?.name ?? id)

/** Tarif au kg d'une liaison quand le dossier le donne. */
function tarif(fid: string): { v: number; o: Origin; k: string } | null {
  if (fid === 'afr-mer-durban') return { v: B.afrique.tarifs.mer_durban_eur_kg, o: 'M', k: 'Tarif mer' }
  if (fid === 'afr-mer-pn') return { v: B.afrique.tarifs.mer_pointe_noire_eur_kg, o: 'M', k: 'Tarif mer' }
  if (fid === 'ind-mer') return { v: B.inde.tarifs.conteneur_40_nhava_sheva_eur_kg, o: 'M', k: 'Tarif conteneur 40 pieds' }
  if (fid === 'ind-air') return { v: B.inde.tarifs.avion_chine_inde_eur_kg, o: 'M', k: 'Tarif avion' }
  if (fid.startsWith('ind-dt-')) return { v: B.inde.tarifs.express_routier_eur_kg, o: 'M', k: 'Tarif express routier' }
  if (fid.startsWith('av-afr-')) return { v: B.afrique.envoi_actuel.eur_par_kg, o: 'S', k: 'Coût actuel (CIP)' }
  if (fid.startsWith('av-ind-')) return { v: B.inde.cout.cout_actuel_eur_kg, o: 'H', k: 'Coût actuel' }
  return null
}

function flux(fid: string, l: Leviers): Details | null {
  const f = flows(l, fid.startsWith('av-') ? 'avant' : 'apres').find((x) => x.id === fid)
  if (!f) return null
  const vehicule = f.mode === 'mer' ? 'Navire' : f.mode === 'air' ? 'Avion' : 'Camion'
  const zone = f.region === 'afrique' ? 'Afrique' : f.region === 'inde' ? 'Inde' : 'Londres'
  const dep = fid.startsWith('av-') || f.pays ? 'S' : ['afr-mer', 'afr-air', 'afr-route', 'ind-mer', 'ind-air', 'ind-route'].some((p) => fid.startsWith(p)) ? live(l, 'C') : 'S'
  const tf = tarif(fid)
  const rows: Row[] = [
    { k: 'Tonnage', v: t(f.tonnes), o: dep },
    { k: 'Distance du tracé', v: `${int(f.km)} km`, o: 'SIM' },
  ]
  if (f.transit) rows.push({ k: 'Transit', v: f.transit.v, o: f.transit.o })
  if (tf) rows.push({ k: tf.k, v: `${num(tf.v)} €/kg`, o: tf.o })
  let note: Details['note']
  if (f.mode === 'mer' && tf) {
    const ref = f.region === 'inde' ? B.inde.tarifs.avion_chine_inde_eur_kg : B.afrique.envoi_actuel.eur_par_kg
    note = {
      title: 'Lent, mais bien moins cher',
      text: `${num(tf.v)} €/kg par la mer contre ${num(ref)} €/kg par avion : environ ${Math.round(ref / tf.v)} fois moins cher, au prix de ${f.transit?.v ?? 'plusieurs semaines'} de transit.`,
      o: f.region === 'inde' ? 'M' : 'S',
    }
  }
  // Schéma Afrique révisé : transbordements et liaison Pointe-Noire ⇄ Brazzaville.
  const nTo = f.to.startsWith('n:') ? NOEUDS[f.to.slice(2)] : undefined
  const nFrom = f.from.startsWith('n:') ? NOEUDS[f.from.slice(2)] : undefined
  const tb = nTo?.transbordement ? nTo : nFrom?.transbordement && f.pays?.includes(nFrom.transbordement) ? nFrom : undefined
  if (tb) {
    const p = SCHEMA_PAYS[tb.transbordement!]
    note = { title: tb.type === 'relais' ? `Relais routier · ${tb.nom}` : `Transbordement à ${nomCourt(tb.nom)}`, text: `${p.nom} : ${itineraire(p.nom)}.`, o: 'C' }
  }
  if (fid === 'afr-route-bzv') {
    note = {
      title: 'Liaison dans les deux sens',
      text: 'Les arrivées par mer pour le Congo, la RDC et le Cameroun montent à Brazzaville ; les arrivées par avion destinées aux feeders redescendent à Pointe-Noire.',
      o: 'SIM',
    }
  }
  if (fid === 'av-lon') note = { title: 'Aujourd’hui', text: `Convoi blindé BRINKS, coût non communiqué. Nouveau schéma : ${B.londres.retenu.toLowerCase()}.`, o: 'S' }
  const sorte = f.pays ? (f.mode === 'mer' ? ' · feeder' : ' · distribution') : ''
  return {
    eyebrow: `${vehicule} · ${zone}${sorte}${fid.startsWith('av-') ? ' · aujourd’hui' : ''}`,
    title: `${nomDe(f.from)} ${f.retour ? '⇄' : '→'} ${nomDe(f.to)}`,
    rows,
    chips: f.pays,
    note,
  }
}

export function details(id: string, l: Leviers): Details | null {
  if (id.startsWith('flux:')) return flux(id.slice(5), l)
  if (id === 'jnb') return gateway('JNB', l)
  if (id === 'bzv') return gateway('BZV', l)

  if (id === 'shanghai') {
    return {
      eyebrow: 'Usine · Mobile Communication',
      title: 'Shanghai',
      sub: 'Production à la commande : le stock reste faible.',
      rows: [
        { k: 'Vers l’Afrique', v: t(B.afrique.totaux.tonnes), o: 'S' },
        { k: 'Envois Afrique / an', v: `${int(B.afrique.totaux.envois_an_actuel)} → ${int(B.afrique.totaux.envois_an_cible)}`, o: 'D' },
        { k: 'Vers l’Inde', v: t(B.inde.totaux.tonnes), o: 'S' },
        { k: 'Départs Inde / an', v: int(B.inde.totaux.departs_an), o: 'D' },
        { k: 'Une palette', v: `${int(B.inde.surface.cartes_par_palette)} cartes · ${int(B.inde.surface.palette_kg)} kg`, o: 'S' },
      ],
      split: {
        label: 'Départs de Shanghai',
        mer: l.merAfrique * B.afrique.totaux.tonnes + l.merInde * T_INDE,
        air: (1 - l.merAfrique) * B.afrique.totaux.tonnes + (1 - l.merInde) * T_INDE,
      },
    }
  }

  if (id === 'singapour' || id === 'heathrow') {
    const L = B.londres
    return {
      eyebrow: id === 'singapour' ? 'Usine · Secure Transactions' : 'Aéroport · banques britanniques',
      title: id === 'singapour' ? 'Singapour → Heathrow' : 'Londres Heathrow',
      sub: L.retenu,
      rows: [
        { k: 'Tonnage', v: t(L.tonnes), o: 'S' },
        { k: 'Vols / semaine', v: String(L.vols_par_semaine), o: 'S' },
        { k: 'Par envoi', v: `${num(L.t_par_envoi, 1)} t`, o: 'S' },
        { k: 'Délai maximal', v: `${L.delai_max_jours} jours`, o: 'S' },
        { k: 'Poste sécurisé', v: meur(L.poste_securise_meur, 0), o: 'S' },
        { k: 'Coût BRINKS', v: 'n.c.', o: 'N' },
      ],
      note: {
        title: 'Gain non compté',
        text: `${num(L.gain_par_10pct_meur, 1)} M€ par tranche de 10 % du poste sécurisé, sous réserve de l’accord VISA/MasterCard sur l’emballage scellé (${L.incoterm}).`,
        o: 'D',
      },
    }
  }

  if (id === 'durban' || id === 'pointe-noire') {
    const jnb = id === 'durban'
    const g = B.afrique.gateways[jnb ? 'JNB' : 'BZV']
    const tot = jnb ? TS_JNB : TS_BZV
    return {
      eyebrow: jnb ? 'Port d’entrée · vers Johannesburg' : 'Port d’entrée · départ des feeders maritimes',
      title: jnb ? 'Durban' : 'Pointe-Noire',
      sub: g.entree_mer,
      rows: [
        { k: 'Tarif mer depuis Shanghai', v: `${num(jnb ? B.afrique.tarifs.mer_durban_eur_kg : B.afrique.tarifs.mer_pointe_noire_eur_kg)} €/kg`, o: 'M' },
        { k: 'Tarif actuel (avion)', v: `${num(B.afrique.envoi_actuel.eur_par_kg)} €/kg`, o: 'S' },
        { k: 'Transit mer', v: `${M7.afrique.hub_params[jnb ? 'JNB' : 'BZV'].d_sea} jours`, o: 'H' },
        { k: 'Par mer', v: t(l.merAfrique * tot), o: live(l) },
      ],
      split: { label: `Flux ${g.nom}`, mer: l.merAfrique * tot, air: (1 - l.merAfrique) * tot },
      note: jnb
        ? { title: 'Risque R1 · actualité vérifiée', text: `${B.risques[0].titre}. ${B.risques[0].sources}.`, o: 'D', tone: 'alert' }
        : { title: 'Risque R3', text: B.risques.find((r) => r.id === 'R3')!.parade_dossier + '.', o: 'D' },
    }
  }

  if (id === 'nhava-sheva') {
    const merT = l.merInde * T_INDE
    return {
      eyebrow: 'Port d’entrée · Inde',
      title: 'Nhava Sheva',
      sub: 'Conteneurs de 40 pieds depuis Shanghai, puis route vers Bhiwandi.',
      rows: [
        { k: 'Tarif conteneur 40 pieds', v: `${num(B.inde.tarifs.conteneur_40_nhava_sheva_eur_kg)} €/kg`, o: 'M' },
        { k: 'Tarif avion', v: `${num(B.inde.tarifs.avion_chine_inde_eur_kg)} €/kg`, o: 'M' },
        { k: 'Par mer', v: t(merT), o: live(l) },
        { k: 'Conteneurs / an', v: `≈ ${int(Math.ceil(merT / 8))}`, o: estPreset(l) ? 'D' : 'SIM' },
      ],
      split: { label: 'Arrivées Inde', mer: merT, air: T_INDE - merT },
      note: { title: 'Risque R3', text: B.risques.find((r) => r.id === 'R3')!.titre + '.', o: 'D' },
    }
  }

  if (id === 'bom') {
    const airT = (1 - l.merInde) * T_INDE
    return {
      eyebrow: 'Aéroport · fret aérien groupé',
      title: 'Aéroport de Mumbai',
      rows: [
        { k: 'Tarif avion Chine → Inde', v: `${num(B.inde.tarifs.avion_chine_inde_eur_kg)} €/kg`, o: 'M' },
        { k: 'Par avion', v: t(airT), o: live(l) },
        { k: 'Moyenne hebdomadaire', v: `${num(airT / 52, 1)} t`, o: live(l) },
      ],
      split: { label: 'Arrivées Inde', mer: T_INDE - airT, air: airT },
    }
  }

  if (id === 'bhiwandi') {
    const opt = B.inde.options_5_ans.louer_3pl
    return {
      eyebrow: 'Entrepôt · exploité par un 3PL',
      title: 'Bhiwandi',
      sub: `${B.inde.villes.length} villes livrées, un départ par semaine et par ville.`,
      rows: [
        { k: 'Surface louée', v: `${int(l.surfaceM2)} m²`, o: l.surfaceM2 === LEVIERS_V9.surfaceM2 ? 'C' : 'SIM' },
        { k: 'Besoin an 1 · an 5', v: `${int(B.inde.surface.besoin_m2_an1)} · ${int(B.inde.surface.besoin_m2_an5)} m²`, o: 'D' },
        { k: 'Score du site', v: `${int(scoreSite('Bhiwandi'))} / 100`, o: 'D' },
        { k: 'Plan B', v: `${B.inde.sites.plan_b} · ${int(scoreSite('Pune'))} / 100`, o: 'D' },
        { k: 'Location + 3PL, 5 ans', v: `${meur(opt.cout)} · ouverture ${opt.ouverture_mois.join('–')} mois`, o: 'D' },
        { k: 'Gain Inde', v: meur(-budget(l).inde.delta, 3), o: live(l), tone: 'accent' },
      ],
      split: { label: 'Arrivées', mer: l.merInde * T_INDE, air: (1 - l.merInde) * T_INDE },
      note: { title: 'Engagements du 3PL', text: 'Livraisons dans le délai ≥ 98 % · exactitude du stock ≥ 99,9 % · mise en stock < 48 h.', o: 'D' },
    }
  }

  if (id.startsWith('pays:')) {
    const nom = id.slice(5)
    const p = B.afrique.pays.find((x) => x.nom === nom)
    const m = PAYS_AF[norm(nom)]
    const sc = SCHEMA_PAYS[nom]
    if (!p || !m || !sc) return null
    const mode = sc.local ? 'local' : sc.mer ? 'mer' : 'route'
    const ex = CHANGEMENTS.find((c) => c.nom === nom)
    const dist = kmDe(tronconsDe(nom))
    const plafond = m.unit > B.plafond_eur_kg
    const notes: string[] = []
    if (plafond) notes.push(`Le dossier plafonne chaque liaison à ${num(B.plafond_eur_kg)} €/kg (risque R7).`)
    if (m.mode !== mode)
      notes.push(
        `Le coût du modèle V7 suppose l’ancien dernier tronçon (${MODE_FR[m.mode].toLowerCase()} depuis ${p.gateway === 'JNB' ? 'Johannesburg' : 'Brazzaville'}) : à recalculer avec le schéma révisé.`,
      )
    return {
      eyebrow: `Pays · via ${GW_NOM[sc.gateway]}`,
      title: nom,
      sub: `${itineraire(nom)}.`,
      rows: [
        { k: 'Tonnage', v: t(p.kg_an / 1000), o: 'S' },
        { k: 'Envois / mois aujourd’hui', v: String(p.envois_mois), o: 'S' },
        { k: 'Gateway', v: ex ? `${sc.gateway} (ex-${ex.avant})` : sc.gateway, o: 'C' },
        { k: 'Mode', v: MODE_FR[mode], o: 'C' },
        ...(dist ? [{ k: sc.mer ? 'Distance depuis Pointe-Noire' : 'Distance depuis la gateway', v: `${int(dist)} km`, o: 'SIM' as Origin }] : []),
        { k: 'Coût après (modèle V7)', v: `${num(m.unit)} €/kg`, o: 'D', tone: plafond ? 'alert' : 'accent' },
      ],
      note: notes.length
        ? { title: plafond ? 'Au-dessus du plafond par liaison' : 'Coût à mettre à jour', text: notes.join(' '), o: plafond ? 'D' : 'C', tone: plafond ? 'alert' : undefined }
        : undefined,
    }
  }

  if (id.startsWith('n:')) {
    const n = NOEUDS[id.slice(2)]
    if (!n) return null
    const servis = Object.values(SCHEMA_PAYS).filter((p) => p.mer === n.id || (n.type === 'relais' && p.route.includes(n.id)))
    const noms = servis.map((p) => p.nom)
    const escales = servis[0]?.escales ?? []
    const kmMer = kmDe(escales.slice(1).map((x, i) => `afr-mer-${escales[i]}>${x}`))
    const tb = n.transbordement ? SCHEMA_PAYS[n.transbordement] : undefined
    return {
      eyebrow: n.type === 'relais' ? 'Relais routier · consolidation' : n.transbordement ? 'Port de transbordement · mer → route' : 'Port d’arrivée · feeder depuis Pointe-Noire',
      title: nomCourt(n.nom),
      sub: n.nom !== nomCourt(n.nom) ? n.nom : undefined,
      rows: [
        { k: noms.length > 1 ? 'Pays desservis' : 'Pays desservi', v: noms.join(', '), o: 'C' },
        { k: 'Tonnage', v: t(kgDe(noms)), o: 'S' },
        ...(kmMer ? [{ k: 'Mer depuis Pointe-Noire', v: `${int(kmMer)} km`, o: 'SIM' as Origin }] : []),
        ...servis.map((p) => ({
          k: `Route vers ${NOEUDS[p.fin].nom} (${p.nom})`,
          v: `${int(kmDe(tronconsDe(p.nom).filter((x) => x.startsWith('afr-route'))))} km`,
          o: 'SIM' as Origin,
        })),
      ],
      note: tb ? { title: n.type === 'relais' ? 'Route consolidée' : 'Transbordement', text: `${tb.nom} : ${itineraire(tb.nom)}.`, o: 'C' } : undefined,
    }
  }

  if (id.startsWith('ville:')) {
    const nom = id.slice(6)
    const v = B.inde.villes.find((x) => x.nom === nom)
    if (!v) return null
    return {
      eyebrow: 'Ville · livrée depuis Bhiwandi',
      title: nom,
      rows: [
        { k: 'Volume annuel', v: t(v.kg_an / 1000), o: 'S' },
        { k: 'Poids moyen par départ', v: `${int(v.kg_par_depart)} kg`, o: 'S' },
        { k: 'Délai cible', v: `${v.delai_jours_ouvres} jour${v.delai_jours_ouvres > 1 ? 's' : ''} ouvré${v.delai_jours_ouvres > 1 ? 's' : ''}`, o: 'D' },
        { k: 'Fréquence', v: '1 départ / semaine', o: 'S' },
        { k: 'Livraison', v: `Route · ${num(B.inde.tarifs.express_routier_eur_kg)} €/kg`, o: 'M' },
      ],
    }
  }
  return null
}

