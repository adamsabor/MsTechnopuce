/**
 * Soutenance de l'équipe 3 (docs/MS TECHNOPUCE · Soutenance Équipe 3.pptx, version du 3/12) : 20 diapositives.
 * Textes repris mot pour mot du support : rubrique, titre, problématique, notes de l'orateur.
 * Les notes gardent leurs lignes (une chaîne par ligne, '' pour un saut) et leurs intertitres
 * (« Phrase d’ouverture », « Messages à faire passer », « Question probable »…), mis en forme par TexteNotes.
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

/** Les cinq parties de l'oral (une par orateur, plus la conclusion) : fil conducteur en pied de diapo et transitions. */
export const PARTIES: { titre: string; orateur: OrateurId; de: number; a: number }[] = [
  { titre: 'Contexte et diagnostic', orateur: 'kuzu', de: 0, a: 3 },
  { titre: 'Logistique', orateur: 'berdjeghloul', de: 4, a: 8 },
  { titre: 'Transport', orateur: 'chemlali', de: 9, a: 13 },
  { titre: 'Systèmes d’information', orateur: 'sabor', de: 14, a: 18 },
  { titre: 'Conclusion', orateur: 'kuzu', de: 19, a: 19 },
]

export const partie = (i: number) => Math.max(0, PARTIES.findIndex((p) => i >= p.de && i <= p.a))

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

/** Notes sur plusieurs lignes, telles que dans le support. */
const l = (...lignes: string[]) => lignes.join('\n')

export const DIAPOS: MetaDiapo[] = [
  {
    rubrique: 'Master 1 TLTE · ISTELI × AFTRAL · Mise en situation · Équipe 3',
    titre: 'MS TECHNOPUCE',
    probleme: 'Comment réduire les coûts de transport de 70 M€ tout en sécurisant les délais, la conformité et le développement durable ?',
    orateur: 'kuzu',
    fond: 'sombre',
    notes: l(
      'Votre budget transport et douane s’élève à 70 millions d’euros par an. Vous nous avez demandé comment le réduire sans dégrader vos délais, votre conformité ni votre empreinte carbone.',
      '',
      'Notre offre tient en une phrase : un réseau plus simple, qui ramène ce budget à 68,79 millions, réduit les émissions des deux tiers et respecte vos engagements de délai et de sécurité.',
      '',
      'Nous allons vous présenter le diagnostic, nos recommandations, et les décisions que nous attendons de vous. Je suis Ahmet-Emre Kuzu, chef de projet. Mehdi Berdjeghloul vous présentera la logistique, Ahlam Chemlali le transport, et Adam Sabor les systèmes d’information et le budget.',
    ),
  },
  {
    rubrique: 'Contexte',
    titre: 'Un budget transport de 70 M€, soit 3,2 % du CA',
    probleme: 'Où se situe le levier d’économie dans un budget de 70 M€ et une production à la commande ?',
    orateur: 'kuzu',
    fond: 'clair',
    notes: l(
      'Où se situe le levier d’économie ?',
      'Avec 2,2 milliards d’euros de chiffre d’affaires, votre transport pèse 3,2 % du chiffre d’affaires. Mais il représente près de 23 % de votre résultat opérationnel. Chaque point gagné se voit directement dans votre marge.',
      '',
      'Votre modèle de production à la commande impose une contrainte forte : le transport doit tenir le délai promis au client. C’est pourquoi l’avion a longtemps été votre seul mode international.',
      '',
      'Sur les 70 millions, 51 relèvent de la douane, du transport sécurisé, du domestique et de l’express. Le gain que nous avons chiffré porte sur le transport international, ces 18 millions. Le transport sécurisé reste un levier, mais nous ne pourrons le chiffrer qu’avec le coût réel du convoi BRINKS.',
      'Regardez la répartition du budget. La douane, le sécurisé, le domestique et l’express pèsent 51 millions. Le gain que nous avons calculé ne porte pas sur eux : il se loge dans le transport international, les 18 millions de la barre bleue. Le sécurisé reste un levier, mais sans le coût de BRINKS, nous ne l’avons pas chiffré.',
    ),
  },
  {
    rubrique: 'Problématique et démarche',
    titre: 'Trois chantiers, une démarche en sept étapes',
    probleme: 'Comment réduire le coût du transport tout en sécurisant délais, conformité et carbone ?',
    orateur: 'kuzu',
    fond: 'clair',
    notes: l(
      'Comment avons-nous travaillé ?',
      '',
      'Nous avons traité trois chantiers. D’abord, vos cartes SIM expédiées de Chine vers l’Afrique et le Moyen-Orient. Ensuite, vos cartes bancaires entre Singapour et Londres, aujourd’hui sous convoi blindé. Enfin, l’implantation d’une unité logistique en Inde.',
      '',
      'Pour chacun, nous avons suivi la même démarche en sept étapes : comprendre l’existant, le chiffrer, comparer les options, puis seulement recommander. Nous nous sommes appuyés sur le référentiel SCOR, le standard de la supply chain.',
      '',
      'Chaque chiffre que nous vous présentons indique son origine : vos données, le marché 2026, ou une hypothèse de notre part. Vous pouvez donc juger de la solidité de chaque résultat.',
    ),
  },
  {
    rubrique: 'Diagnostic de l’existant',
    titre: 'Diagnostic : 1 478 t sans aucun relais',
    probleme: 'Où le réseau actuel perd-il de l’argent et de la fiabilité ?',
    orateur: 'kuzu',
    fond: 'sombre',
    notes: l(
      'Où votre réseau actuel perd-il de l’argent et de la fiabilité ?',
      '',
      'Vos trois flux représentent 1 478 tonnes par an, et aucun ne passe par un relais : tout part en direct de l’usine.',
      '',
      'Vers l’Afrique, ce sont 685 tonnes réparties en 900 envois de 761 kilos en moyenne, à 2 722 euros l’envoi. Vers Londres, 360 tonnes sous convoi blindé, un choix jugé onéreux. Vers l’Inde, 433 tonnes pour 19 villes, sans aucune unité logistique sur place.',
      '',
      'Le constat est clair : des flux fragmentés, une forte dépendance à l’avion, qui pesait 55 % de vos coûts de transport en 2022, et aucun point de regroupement.',
      '',
      'Deux précisions pour que vous lisiez nos chiffres correctement. Vos données ne précisent pas le mode actuel vers l’Afrique et l’Inde : nous avons retenu l’avion, et c’est signalé. Et ces deux flux pèsent 3,84 millions, moins de 10 % de votre budget transport et logistique. Le plus gros potentiel se trouve dans la douane et le transport sécurisé, que nous pourrons chiffrer dès que nous aurons les données.',
      '',
      'Mehdi va vous présenter la stratégie que nous vous recommandons.',
    ),
  },
  {
    rubrique: 'Stratégie cible',
    titre: 'Stratégie : massifier et reporter vers la mer',
    probleme: 'Quelle option retenir pour chaque chantier au regard du coût, du délai et de la conformité ?',
    orateur: 'berdjeghloul',
    fond: 'clair',
    notes: l(
      'Phrase d’ouverture',
      '',
      'Pour chaque chantier, nous avons recherché le meilleur compromis entre coût, délai et conformité.',
      '',
      'Messages à faire passer',
      'Afrique → massifier via 2 gateways.',
      'Inde → louer et confier à un 3PL.',
      'Londres → conserver l’aérien mais changer le mode de sécurisation.',
      'Objectif principal : réduire les coûts en augmentant les volumes par flux.',
      'On privilégie les infrastructures existantes avant de créer de nouvelles capacités.',
      'Phrase de conclusion',
      '',
      'Notre logique est simple : massifier avant de négocier.',
    ),
  },
  {
    rubrique: 'Afrique · Schéma cible',
    titre: 'Afrique : deux gateways pour 24 pays',
    probleme: 'Comment massifier les flux vers 24 pays sans allonger les délais promis aux clients ?',
    orateur: 'berdjeghloul',
    fond: 'clair',
    notes: l(
      'Phrase d’ouverture',
      '',
      'Aujourd’hui les flux sont dispersés sur 24 pays africains.',
      '',
      'Messages à faire passer',
      '685 tonnes à distribuer sur 24 pays.',
      'Création de 2 gateways : Congo et Johannesburg.',
      'Congo = hub principal (18 pays).',
      'Johannesburg = Afrique australe + Égypte.',
      'Forte réduction du nombre d’expéditions.',
      'Augmentation du poids moyen par envoi.',
      'Question probable',
      '',
      'Pourquoi le Congo ?',
      '',
      'Site existant, pas d’investissement supplémentaire.',
      '',
      'Phrase de conclusion',
      '',
      'On remplace des flux dispersés par deux flux massifiés et pilotables.',
    ),
  },
  {
    rubrique: 'Inde · Choix du site',
    titre: 'Inde : Bhiwandi arrive en tête sur six sites',
    probleme: 'Où implanter l’unité logistique pour desservir 19 villes indiennes depuis la Chine ?',
    orateur: 'berdjeghloul',
    fond: 'clair',
    notes: l(
      'Phrase d’ouverture',
      '',
      'Le choix du site a été réalisé via une analyse multicritère.',
      '',
      'Messages à faire passer',
      '6 sites étudiés.',
      'Bhiwandi obtient le meilleur score.',
      'Proximité du port de Nhava Sheva.',
      'Proximité de l’aéroport de Mumbai.',
      'Plus grand marché logistique indien.',
      'Question probable',
      '',
      'Pourquoi pas Nagpur ?',
      '',
      'Bon barycentre théorique mais moins performant sur les autres critères.',
      '',
      'Phrase de conclusion',
      '',
      'Bhiwandi reste premier quelle que soit la pondération utilisée.',
    ),
  },
  {
    rubrique: 'Inde · Dimensionnement',
    titre: 'Bhiwandi : 1 400 m² loués, exploités par un 3PL',
    probleme: 'Quelle surface prévoir, et faut-il construire, louer ou externaliser ?',
    orateur: 'berdjeghloul',
    fond: 'clair',
    notes: l(
      'Phrase d’ouverture',
      '',
      'Une fois le site retenu, nous avons dimensionné la plateforme.',
      '',
      'Messages à faire passer',
      'Besoin calculé ≈ 660 m².',
      'Choix retenu = 1400 m².',
      'Réserve pour absorber la croissance.',
      'Comparaison construire / louer / 3PL.',
      'Le 3PL ressort comme la meilleure solution.',
      'Question probable',
      '',
      'Pourquoi 1400 m² alors que le besoin est de 660 ?',
      '',
      'Anticipation de la croissance de plus de 10 % par an.',
      '',
      'Phrase de conclusion',
      '',
      'C’est un choix de prudence plus qu’un besoin immédiat.',
    ),
  },
  {
    rubrique: 'Inde · Chiffrage',
    titre: 'Inde : −39 % de coût, 95 % du gain par la mer',
    probleme: 'Qu’est-ce qui décide du gain indien : la surface de l’entrepôt ou la mer ?',
    orateur: 'berdjeghloul',
    fond: 'sombre',
    notes: l(
      'Phrase d’ouverture',
      '',
      'Cette slide montre d’où vient le gain économique.',
      '',
      'Messages à faire passer',
      'Coût annuel : 1,386 M€ → 0,845 M€.',
      'Gain : 541 k€.',
      'Réduction : 39 %.',
      '95 % du gain vient du maritime.',
      'L’entrepôt a un impact limité.',
      'Question probable',
      '',
      'Pourquoi un gain aussi important ?',
      '',
      'Parce que la majorité des volumes passe de l’aérien au maritime.',
      '',
      'Phrase de conclusion',
      '',
      'Ce n’est pas l’entrepôt qui génère le gain, c’est la stratégie transport.',
    ),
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
    notes: l(
      'Début',
      '« Merci Ahlam. Moi, je vous montre comment on suit, comment on teste, et comment on calcule. »',
      '',
      'Slide 15 · Les deux logiciels',
      '« Notre question : comment suivre chaque carte, de l’usine jusqu’au client ?',
      'On utilise deux logiciels.',
      'Le TMS gère le transport. Il commande.',
      'Le WMS gère l’entrepôt. Il exécute et il rend compte.',
      'Six informations passent entre eux. Par exemple : “un lot arrive”, “prépare cette livraison”, “voici la preuve de livraison”.',
      'On prend le WMS du prestataire. Il est prêt en 2 à 4 mois, et on n’achète rien.',
      'Et nos données restent chez nous. »',
    ),
  },
  {
    rubrique: 'Outil de simulation · Livrable 7',
    titre: 'Un simulateur web pour décider en cas de crise',
    probleme: 'Comment comparer des scénarios et réagir vite à une disruption de la chaîne ?',
    orateur: 'sabor',
    fond: 'clair',
    notes: l(
      'Slide 16 · Le simulateur',
      '« On a aussi construit un simulateur. Il a quatre écrans.',
      'Un : le budget. On voit si on reste sous 70 millions.',
      'Deux : les scénarios. On bouge un curseur, et tout se recalcule.',
      'Trois : les crises. Exemple : le port de Durban est bloqué. L’outil calcule le surcoût et compare les solutions de secours.',
      'Quatre : l’historique. 24 crises réelles depuis 2020.',
      'Notre règle : aucun chiffre inventé. Chaque valeur dit d’où elle vient. »',
    ),
  },
  {
    rubrique: 'IA encadrée',
    titre: 'L’IA lit et rédige, le moteur chiffre',
    probleme: 'Comment exploiter l’IA sans jamais laisser un chiffre inventé entrer dans le dossier ?',
    orateur: 'sabor',
    fond: 'clair',
    notes: l(
      'Slide 17 · L’IA',
      '« Et l’IA ? Notre règle tient en une phrase : l’IA écrit, le calcul fait les chiffres.',
      'L’IA lit le dossier et rédige l’analyse. Mais elle ne calcule jamais un montant.',
      'Les montants viennent d’un programme fixe : mêmes réglages, mêmes résultats.',
      'Elle cite ses sources. Chaque chiffre est vérifié. Et un humain valide.',
      'Une limite, qu’on assume : l’ampleur des crises est une hypothèse de notre équipe. »',
    ),
  },
  {
    rubrique: 'Arbre de décision · Livrable 9',
    titre: 'Arbre de décision : quatre questions, des seuils',
    probleme: 'Quelles règles simples nous permettent de décider à chaque étape ?',
    orateur: 'sabor',
    fond: 'clair',
    notes: l(
      'Slide 18 · L’arbre de décision',
      '« Pour décider, on a quatre questions.',
      'Un : un site relais ? Oui, si le volume remplit un départ par semaine.',
      'Deux : mer ou avion ? La mer, si le client peut attendre. Et au moins 28 % du volume par bateau.',
      'Trois : construire ou louer ? On loue, avec un prestataire. C’est moins cher : 1,33 million contre 1,98.',
      'Quatre : le convoi blindé ? On le garde tant que VISA et MasterCard n’ont pas dit oui.',
      'Exemple : Durban se bloque. Le simulateur compare l’avion depuis Johannesburg et l’attente. »',
    ),
  },
  {
    rubrique: 'Budget',
    titre: 'Budget : de 70 à 68,79 M€ au scénario central',
    probleme: 'Quel gain, avec quelle marge d’erreur, et que reste-t-il à chiffrer ?',
    orateur: 'sabor',
    fond: 'sombre',
    notes: l(
      'Slide 19 · Le budget',
      '« Le résultat d’abord : on passe de 70 à 68,79 millions. Soit 1,21 million économisé par an. Même dans le pire cas, on reste sous 70.',
      'Comment on a calculé ? En trois étapes.',
      'Étape un : on part du tarif du sujet. 3,58 euros le kilo, tout en avion.',
      'Étape deux : on retire l’avion. Ça économise 2,08 millions. Puis on ajoute chaque étape de la nouvelle chaîne : la mer, le stock en route, la manutention, la livraison finale.',
      'Étape trois : le budget, c’est 70 millions, plus l’écart de l’Afrique, plus l’écart de l’Inde.',
      'Et on est honnêtes : Londres et la négociation ne sont pas chiffrées, faute de données. On n’invente rien. »',
    ),
  },
  {
    rubrique: 'Conclusion et déploiement',
    titre: 'Un réseau plus simple, plus sûr, moins carboné',
    probleme: 'Notre réponse réduit-elle les coûts sans dégrader délais, conformité ni carbone ?',
    orateur: 'kuzu',
    fond: 'sombre',
    notes: l(
      'Pour conclure : notre offre réduit-elle vos coûts sans rien dégrader ? Oui, sur les quatre critères que vous nous avez fixés.',
      '',
      'Le coût : 68,79 millions en scénario central, sous le plafond de 70 millions dans tous les scénarios.',
      'Les délais : Londres reste à 4 jours maximum, et le passage par la mer est couvert par 7 jours de stock de sécurité.',
      'La conformité : toutes les palettes sont scannées, et rien ne change à Londres sans l’accord de VISA et MasterCard.',
      'Le carbone : vos émissions passent de 14,9 à 4,9 kilotonnes, soit moins 67 %, et l’objectif 2030 est tenu.',
      '',
      'Nous vous proposons un déploiement par vagues, du plus rentable au moins risqué : l’appel d’offres 3PL et les contrats cadres, puis Johannesburg, l’Inde, Brazzaville, Londres, et enfin les relais d’Accra, d’Afrique du Nord et du Moyen-Orient.',
      '',
      'Pour engager cette offre, nous avons besoin de trois décisions de votre part : votre feu vert pour la première vague, la transmission du coût réel du convoi BRINKS, et l’ouverture de la démarche auprès de VISA et MasterCard. De notre côté, nous finalisons le chiffrage sur le schéma Afrique révisé.',
      '',
      'Merci de votre attention. Nous sommes à votre disposition pour vos questions.',
    ),
  },
]

/** Durée prévue d'une diapo, lue dans ses notes (« (1 minute) »), en secondes ; 1 minute si les notes ne la donnent pas. */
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
