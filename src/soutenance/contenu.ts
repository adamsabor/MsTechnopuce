/**
 * Soutenance de l'équipe 3 (docs/MS TECHNOPUCE · Soutenance Équipe 3.pptx) : 20 diapositives.
 * Textes repris mot pour mot du support : rubrique, titre, problématique, notes de l'orateur.
 * Le contenu de chaque diapo est dans Diapos.tsx ; ici, ce qui sert à la navigation, au plan et au mode orateur.
 */

export type OrateurId = 'kuzu' | 'berdjeghloul' | 'chemlali' | 'sabor'
export type Fond = 'clair' | 'sombre' | 'accent'

export const ORATEURS: Record<OrateurId, { role: string; nom: string; prenom: string; diapos: string }> = {
  kuzu: { role: 'Chef de projet', nom: 'KUZU', prenom: 'Ahmet-Emre', diapos: 'Slides 1 à 4 et 20' },
  berdjeghloul: { role: 'Logistique', nom: 'BERDJEGHLOUL', prenom: 'Mehdi', diapos: 'Slides 5 à 9' },
  chemlali: { role: 'Transport', nom: 'CHEMLALI', prenom: 'Ahlam', diapos: 'Slides 10 à 14' },
  sabor: { role: 'Systèmes d’information', nom: 'SABOR', prenom: 'Adam', diapos: 'Slides 15 à 19' },
}

export const ORDRE_ORATEURS: OrateurId[] = ['kuzu', 'berdjeghloul', 'chemlali', 'sabor']

export interface MetaDiapo {
  rubrique: string
  titre: string
  probleme: string
  orateur: OrateurId
  /** Mention « Présente : … » en pied de diapo, là où le support l'affiche. */
  presente?: string
  fond: Fond
  notes: string
}

export const DIAPOS: MetaDiapo[] = [
  {
    rubrique: 'Master 1 TLTE · ISTELI × AFTRAL · Mise en situation · Équipe 3',
    titre: 'MS TECHNOPUCE',
    probleme: 'Comment réduire les coûts de transport de 70 M€ tout en sécurisant les délais, la conformité et le développement durable ?',
    orateur: 'kuzu',
    fond: 'sombre',
    notes:
      'Introduction (1 minute). Nous sommes l’équipe 3 : Ahmet-Emre, chef de projet ; Mehdi, logistique ; Ahlam, transport ; Adam, systèmes d’information. Chacun présente une partie de l’oral et peut répondre sur l’ensemble de la MS. Notre fil rouge tient en une question : comment réduire un budget transport de 70 M€ sans dégrader les délais, la conformité ni l’empreinte carbone ? Chaque diapositive rappelle la problématique qu’elle traite.',
  },
  {
    rubrique: 'Contexte',
    titre: 'Un budget transport de 70 M€, soit 3,2 % du CA',
    probleme: 'Où se situe le levier d’économie dans un budget de 70 M€ et une production à la commande ?',
    orateur: 'kuzu',
    fond: 'clair',
    notes:
      'Contexte (1 minute). TECHNOPUCE est le leader mondial de la sécurité numérique : 2,2 Md€ de chiffre d’affaires en 2022, des clients dans 190 pays. Le transport et la douane pèsent 70 M€, soit 3,2 % du CA et près de 23 % du PFO : chaque point économisé libère 0,7 M€. Autre contrainte : la production est lancée à la commande (MTO), donc le délai de transport est celui que l’on promet au client. Sur ce budget, 30 M€ vont à la douane et 18 M€ au transport international, qui est là où nos scénarios agissent.',
  },
  {
    rubrique: 'Problématique et démarche',
    titre: 'Trois chantiers, une démarche en sept étapes',
    probleme: 'Comment réduire le coût du transport tout en sécurisant délais, conformité et carbone ?',
    orateur: 'kuzu',
    fond: 'clair',
    notes:
      'Problématique et démarche (1 minute). Le sujet se décline en trois chantiers : les cartes SIM de la Chine vers l’Afrique, les cartes bancaires de Singapour vers Heathrow sans convoi blindé, et une unité logistique en Inde. Notre démarche suit sept étapes : cadrage avec l’arbre de réflexion, état des lieux, diagnostic, scénarios, chiffrage dans un modèle unique, spécification des systèmes d’information, puis pilotage avec le simulateur, l’arbre de décision et le bilan carbone.',
  },
  {
    rubrique: 'Diagnostic de l’existant',
    titre: 'Diagnostic : 1 478 t sans aucun relais',
    probleme: 'Où le réseau actuel perd-il de l’argent et de la fiabilité ?',
    orateur: 'kuzu',
    fond: 'sombre',
    notes:
      'Diagnostic (1 minute). Nous avons cartographié trois flux, 1 478 t par an au total, et aucun ne passe par un relais : chaque envoi part de l’usine vers le client final. Cela produit cinq points de friction : flux fragmentés, absence de gateway, dépendance à l’avion, convoi blindé onéreux, Inde sans relais local. Point d’honnêteté : Afrique et Inde ne représentent que 9,6 % du budget transport et logistique. Les gros postes manquent de données, et nous refusons d’inventer des chiffres. Mehdi présente maintenant la stratégie.',
  },
  {
    rubrique: 'Stratégie cible',
    titre: 'Stratégie : massifier et reporter vers la mer',
    probleme: 'Quelle option retenir pour chaque chantier au regard du coût, du délai et de la conformité ?',
    orateur: 'berdjeghloul',
    presente: 'BERDJEGHLOUL Mehdi',
    fond: 'clair',
    notes:
      'Stratégie (1 minute). Pour chaque chantier nous avons comparé les options aux critères du sujet. En Afrique, les gateways en avion seul coûtent 2,67 M€, plus que les 2,45 M€ actuels : la mer est indispensable à l’équilibre. En Inde, louer et confier à un 3PL ouvre en 2 à 4 mois pour 1,33 M€, contre 1,98 M€ et jusqu’à deux ans pour construire. À Londres, le délai de 4 jours impose l’avion, et la sécurité passe par l’emballage. Trois principes : massifier avant de négocier, sécuriser l’emballage plutôt que le transport, piloter par garde-fous.',
  },
  {
    rubrique: 'Afrique · Schéma cible',
    titre: 'Afrique : deux gateways pour 24 pays',
    probleme: 'Comment massifier les flux vers 24 pays sans allonger les délais promis aux clients ?',
    orateur: 'berdjeghloul',
    presente: 'BERDJEGHLOUL Mehdi',
    fond: 'clair',
    notes:
      'Afrique (1 minute). Les deux sites d’assemblage africains existent déjà : rien à construire. Brazzaville dessert 18 pays, 487 t, avec une entrée par Pointe-Noire, des feeders maritimes vers 14 ports et des routes vers Douala et Kinshasa. Johannesburg dessert 6 pays, 198 t, avec une entrée par Durban, de la route, et un avion vers Le Caire pour l’Égypte. Tout arrive par mer, un départ groupé par semaine et par site : 900 envois deviennent 104, et le poids moyen par envoi passe de 761 kg à environ 6,6 t. Ahlam détaillera le chiffrage.',
  },
  {
    rubrique: 'Inde · Choix du site',
    titre: 'Inde : Bhiwandi arrive en tête sur six sites',
    probleme: 'Où implanter l’unité logistique pour desservir 19 villes indiennes depuis la Chine ?',
    orateur: 'berdjeghloul',
    presente: 'BERDJEGHLOUL Mehdi',
    fond: 'clair',
    notes:
      'Inde, choix du site (1 minute). Six sites ont reçu une note sur 100 : 35 % coût, 25 % délai, 25 % marché des entrepôts, 15 % accès à l’aérien. Le coût ne départage presque pas Bhiwandi, Pune, Hyderabad et Nagpur, à moins de 0,01 M€ par an d’écart. Ce qui fait la différence : le port de Nhava Sheva à 60 km, le marché d’entrepôts le plus fourni et l’aéroport de Mumbai pour les urgences. Bhiwandi reste premier avec quatre pondérations différentes. Plan B : Pune. Précision : le marché et l’aérien sont des appréciations de l’équipe.',
  },
  {
    rubrique: 'Inde · Dimensionnement',
    titre: 'Bhiwandi : 1 400 m² loués, exploités par un 3PL',
    probleme: 'Quelle surface prévoir, et faut-il construire, louer ou externaliser ?',
    orateur: 'berdjeghloul',
    presente: 'BERDJEGHLOUL Mehdi',
    fond: 'clair',
    notes:
      'Inde, dimensionnement (1 minute). La surface se calcule zone par zone à partir des flux : le besoin est de 634 m² aujourd’hui et environ 660 m² dans cinq ans, circulation comprise. Nous louons 1 400 m², et nous le disons clairement : c’est un choix de prudence, pas un calcul. La réserve coûte 0,026 M€ par an, 2,5 % du coût de l’Inde. Sur le modèle économique, construire coûte 1,98 M€ avec 12 à 24 mois de délai, louer et exploiter 1,37 M€, louer avec un 3PL 1,33 M€ et une ouverture en 2 à 4 mois. Le WMS du 3PL est inclus et le contrat est résiliable à 12 mois.',
  },
  {
    rubrique: 'Inde · Chiffrage',
    titre: 'Inde : −39 % de coût, 95 % du gain par la mer',
    probleme: 'Qu’est-ce qui décide du gain indien : la surface de l’entrepôt ou la mer ?',
    orateur: 'berdjeghloul',
    presente: 'BERDJEGHLOUL Mehdi',
    fond: 'accent',
    notes:
      'Inde, chiffrage (1 minute). Aujourd’hui, 433 t partent en avion à 3,20 €/kg : 1,386 M€. Demain, tout arrive par mer à Nhava Sheva, puis camion jusqu’à Bhiwandi, puis express vers les 19 villes : 0,845 M€, soit 1,95 €/kg et un gain de 0,541 M€, soit 39 %. Le message clé : 0,51 M€ du gain vient du report vers la mer, et seulement 0,03 M€ de l’entrepôt. La surface ne décide pas du projet, la mer décide. D’où l’indicateur numéro un : la part par mer, suivie chaque mois. Ahlam enchaîne avec l’Afrique.',
  },
  {
    rubrique: 'Afrique · Chiffrage',
    titre: 'Afrique : de 2,45 à 1,78 M€ par an (−27 %)',
    probleme: 'Le report vers la mer est-il rentable, et à partir de quelle part de volume ?',
    orateur: 'chemlali',
    fond: 'clair',
    notes:
      'Afrique, chiffrage (1 minute). Aujourd’hui, 900 envois en avion à 3,58 €/kg : 2,45 M€. Supprimer l’avion économise 2,08 M€ ; la mer coûte en retour 1,42 M€ : fret maritime 0,41, stock immobilisé pendant la traversée 0,43, manutention 0,17, dernier tronçon 0,40. Solde : 1,78 M€, soit −27 %. Le seuil critique est la part du volume qui passe par la mer : sous 28 % au central et 70 % en prudent, la solution coûte plus cher qu’aujourd’hui. Notre cible est 100 %. Un audit indépendant du 30 novembre donne une plage défendable de −22 % à −35 %. Le chiffrage reste à relancer sur le schéma révisé des gateways.',
  },
  {
    rubrique: 'Londres · Cartes bancaires',
    titre: 'Londres : vol direct conservé, convoi allégé',
    probleme: 'Comment sécuriser 360 t de cartes bancaires sans convoi blindé, en 4 jours maximum ?',
    orateur: 'chemlali',
    fond: 'clair',
    notes:
      'Londres (1 minute). La principale usine de cartes bancaires est à Singapour : 360 t par an, 104 vols de 3,5 t, 4 jours maximum rendu Heathrow. Le délai impose l’avion, donc nous le conservons. La sécurité passe par l’emballage : contenants verrouillés et scellés, scellé électronique et suivi GPS. À l’arrivée, un véhicule non blindé accompagné, avec double contrôle et radio, remplace le convoi blindé, conformément à l’annexe 2 de VISA/MasterCard. Nous ne chiffrons pas le gain : le coût du convoi BRINKS n’est ni dans le sujet ni public. Condition : l’accord de VISA/MasterCard, avec un essai sur 8 vols.',
  },
  {
    rubrique: 'Transport · Négociation',
    titre: 'Négocier des volumes plutôt que des colis',
    probleme: 'Comment transformer la massification en levier tarifaire durable ?',
    orateur: 'chemlali',
    fond: 'clair',
    notes:
      'Négociation (1 minute). Avec 104 départs hebdomadaires au lieu de 900 envois dispersés, TECHNOPUCE négocie des volumes plutôt que des colis. Quatre mesures : des contrats cadres avec SDV, Kuehne-Nagel et UTI, avec un plafond de 3,58 €/kg par liaison ; des scénarios tarifaires avec le Purchase Simulation tool du TMS ; un processus d’achat redéfini entre Achat, Transport et Logistique ; un nouveau contrat de convoyage pour Londres. Chaque point de remise obtenu vaut 0,16 M€ par an sur une assiette de 15,55 M€. Nous ne chiffrons pas la remise : aucun appel d’offres n’a eu lieu.',
  },
  {
    rubrique: 'Développement durable · Bilan carbone',
    titre: 'Carbone : −67 % et objectif 2030 tenu',
    probleme: 'Comment réduire de moitié l’empreinte carbone d’ici 2030 sans dépasser 70 M€ ?',
    orateur: 'chemlali',
    fond: 'clair',
    notes:
      'Bilan carbone (1 minute). Méthode ISO 14083 : tonnes × kilomètres × facteur d’émission, avec les tableaux ADEME. Les émissions passent de 14,9 à 4,9 kt de CO2e par an, soit −67 %. Afrique et Inde baissent de 94 %, et le carbone va dans le même sens que le coût. Mais 87 % du résiduel vient d’un seul vol, Singapour vers Heathrow. En 2030, avec des volumes multipliés par 1,5, l’objectif de −50 % est tenu de 133 t seulement sans levier sur Londres, et de 777 t avec l’emballage allégé de 10 % et le convoi électrique. Hypothèse à mesurer : le poids réel de l’emballage. Sans l’accord VISA/MasterCard, ce gain disparaît.',
  },
  {
    rubrique: 'Risques géopolitiques et opérationnels',
    titre: 'Risques : douze suivis, deux d’actualité',
    probleme: 'Quels événements peuvent casser le réseau, et comment s’en protéger ?',
    orateur: 'chemlali',
    fond: 'clair',
    notes:
      'Risques (1 minute). Notre registre compte douze risques, dont deux d’actualité vérifiés au 26 novembre : la congestion du terminal de Durban, avec des attentes de plusieurs jours, et la situation en mer Rouge. Parades : un suivi mensuel des délais d’escale, de l’air consolidé par Johannesburg en secours et un second port à qualifier ; un schéma qui ne dépend pas de Suez. Le délai MTO allongé par la mer est couvert par 7 jours de stock de sécurité. La dépendance au 3PL est encadrée par un contrat résiliable à 12 mois et des données propriété de Technopuce. Adam présente maintenant les systèmes d’information.',
  },
  {
    rubrique: 'Systèmes d’information',
    titre: 'SI : le WMS du 3PL branché sur le TMS',
    probleme: 'Comment tracer chaque carte de Shanghai à la remise sans WMS propre à financer ?',
    orateur: 'sabor',
    fond: 'clair',
    notes:
      'Systèmes d’information (1 minute). Le seul système décrit par le sujet est le TMS DDS-Shipper. Notre principe : le TMS commande les mouvements, le WMS les exécute et rend compte à chaque étape. Six flux d’échange relient les deux, de l’avis d’expédition à la preuve de livraison sous 24 heures, plus les prestations du mois envoyées à l’Invoice Control. Nous retenons le WMS du 3PL plutôt que le nôtre : en service en 2 à 4 mois, 0,04 M€ par an, sans investissement. La dépendance est compensée par quatre garde-fous : l’interface TMS, la propriété des données, la recette avant démarrage et cinq contrôles d’efficacité. Le cahier des charges exige 27 fonctions, dont 25 obligatoires.',
  },
  {
    rubrique: 'Outil de simulation · Livrable 7',
    titre: 'Un simulateur web pour décider en cas de crise',
    probleme: 'Comment comparer des scénarios et réagir vite à une disruption de la chaîne ?',
    orateur: 'sabor',
    fond: 'clair',
    notes:
      'Simulateur (1 minute). Le sujet demande un outil de simulation basé sur l’IA et la data pour disposer d’alternatives fiables en cas de disruption. Nous avons réalisé un simulateur web à quatre écrans : vue d’ensemble du budget face au plafond de 70 M€ ; scénarios avec neuf curseurs bornés, point mort de la part par mer et carte animée ; disruption avec la matrice des 12 risques et une cellule de crise ; historique de 11 perturbations réelles de 2020 à 2026. Principe directeur : aucun chiffre inventé. Chaque valeur affiche son origine, et un contrôle automatique vérifie 10 chiffres clés du dossier. Le simulateur est un démonstrateur d’aide à la décision, pas un outil d’exploitation quotidienne.',
  },
  {
    rubrique: 'IA encadrée',
    titre: 'L’IA lit et rédige, le moteur chiffre',
    probleme: 'Comment exploiter l’IA sans jamais laisser un chiffre inventé entrer dans le dossier ?',
    orateur: 'sabor',
    fond: 'clair',
    notes:
      'IA encadrée (1 minute). Le partage des rôles est strict : l’IA lit, rédige et cite ; le moteur chiffre ; un humain valide. L’IA intervient sur trois missions : analyser une alerte, générer puis analyser une crise, prévoir les 12 prochains mois. Elle ne produit jamais un montant. Cinq garde-fous : une recherche dans le dossier avec citations obligatoires, un contrôle des chiffres qui souligne tout nombre introuvable, une validation humaine avant d’appliquer un choc, des listes fermées d’identifiants, et un repli automatique en cas de panne. Limite assumée : les amplitudes des chocs R1, R2 et R7 sont des hypothèses à valider, donc nous ne publions aucun résultat chiffré de choc.',
  },
  {
    rubrique: 'Arbre de décision · Livrable 9',
    titre: 'Arbre de décision : quatre questions, des seuils',
    probleme: 'Comment formaliser nos choix pour décider vite et les justifier devant un jury ?',
    orateur: 'sabor',
    fond: 'clair',
    notes:
      'Arbre de décision (1 minute). Les choix du dossier tiennent en quatre questions, chacune avec un seuil chiffré. Gateway ou envoi direct : un gateway n’est justifié que si un départ groupé par semaine est rempli. Mer ou avion : la mer jusqu’aux gateways et jusqu’à Nhava Sheva, avec un seuil critique de 28 % au central et 70 % en prudent ; l’avion reste pour Londres et pour l’Égypte. Construire, louer ou externaliser : 1,98, 1,37 ou 1,33 M€, avec le délai d’ouverture. Convoi ou emballage scellé : tout dépend de l’accord VISA/MasterCard. Cas d’usage : si Durban se bloque, le simulateur chiffre l’air consolidé par Johannesburg face au maintien.',
  },
  {
    rubrique: 'Budget',
    titre: 'Budget : de 70 à 68,79 M€ au scénario central',
    probleme: 'Quel gain, avec quelle marge d’erreur, et que reste-t-il à chiffrer ?',
    orateur: 'sabor',
    fond: 'sombre',
    notes:
      'Budget (1 minute). Le modèle de chiffrage ramène le budget de 70 à 68,79 M€ au scénario central : 1,21 M€ économisés par an, soit 1,7 % du budget et 3,0 % du budget transport. Fourchette : de 0,63 M€ en stress à 1,54 M€ en favorable ; le budget reste sous le plafond de 70 M€ dans tous les cas. Ce gain est calculé sur l’Afrique, 0,66 M€, et l’Inde, 0,541 M€. Londres et la négociation ne sont pas chiffrées, faute de données : coût du convoi BRINKS, part de Londres dans les 9 M€ du poste sécurisé, remises à obtenir. Nous préférons un gain modeste et défendable à un chiffre spectaculaire et inventé.',
  },
  {
    rubrique: 'Conclusion et déploiement',
    titre: 'Un réseau plus simple, plus sûr, moins carboné',
    probleme: 'Notre réponse réduit-elle les coûts sans dégrader délais, conformité ni carbone ?',
    orateur: 'kuzu',
    presente: 'KUZU Ahmet-Emre',
    fond: 'sombre',
    notes:
      'Conclusion (1 minute). Notre réponse tient en un réseau plus simple : deux gateways approvisionnés par mer en Afrique, un entrepôt loué et exploité par un 3PL en Inde, le vol direct conservé vers Londres avec un emballage scellé, le tout piloté par le TMS et des WMS reliés. Budget central 68,79 M€, sous le plafond ; délais tenus ; conformité tracée ; émissions réduites de 67 %. Déploiement par vagues : préparation, Johannesburg, Inde, Brazzaville, Londres, puis relais. Limites assumées : modèle et simulateur à réaligner sur le schéma Afrique révisé, données manquantes sur BRINKS et le Moyen-Orient. Merci, nous sommes prêts pour vos questions.',
  },
]

/** Durée prévue d'une diapo, lue dans ses notes (« (1 minute) »), en secondes. */
export function dureeCible(i: number): number {
  const m = DIAPOS[i]?.notes.match(/\((\d+(?:,\d+)?) minutes?\)/)
  return m ? Math.round(Number(m[1].replace(',', '.')) * 60) : 60
}

export const DUREE_TOTALE = DIAPOS.reduce((s, _, i) => s + dureeCible(i), 0)

/** Recherche plein texte (titre, rubrique, problématique, notes), sans accents ni casse. */
const plat = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

const INDEX = DIAPOS.map((d) => plat([d.rubrique, d.titre, d.probleme, d.notes].join(' ')))

export function chercher(q: string): number[] {
  const mots = plat(q).split(/\s+/).filter((m) => m.length > 1)
  if (!mots.length) return []
  return INDEX.flatMap((t, i) => (mots.every((m) => t.includes(m)) ? [i] : []))
}

/** Passage de relais : prochaine diapo où l'orateur change. */
export function relais(i: number): { a: number; orateur: OrateurId } | null {
  const o = DIAPOS[i]?.orateur
  for (let k = i + 1; k < DIAPOS.length; k++) if (DIAPOS[k].orateur !== o) return { a: k, orateur: DIAPOS[k].orateur }
  return null
}
