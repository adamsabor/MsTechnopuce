# Simulateur TECHNOPUCE — Cahier des charges

> MS ISTELI × AFTRAL · équipe 3 · chiffres du dossier du 30/11/2026 · cahier mis à jour le 01/12/2026
> Démonstrateur web d'aide à la décision transport : budget, réseau, scénarios, crises et prévisions.

---

## 1. Contexte et objectif

Technopuce fabrique des cartes à puce à **Shanghai** et **Singapour**. Elle livre trois zones :

| Zone | Destinations | Volume |
|---|---|---|
| Afrique | 24 pays | 685 t/an |
| Inde | 19 villes | 433 t/an |
| Londres | Heathrow | 360 t/an |

Le budget transport et douane du sujet est de **70 M€ par an**. L'objectif du dossier est de le réduire sans dépasser le **plafond de 70 M€**, tout en sécurisant les délais, la conformité et la durabilité.

Le simulateur rend le dossier de l'équipe (version du 30/11/2026, résumé dans `docs/RESUME_DOSSIER_TECHNIQUE.md`) **visible, manipulable et défendable** :

- chiffrer le nouveau schéma de transport (gateways Afrique, entrepôt de Bhiwandi) face à la situation actuelle ;
- comparer des **scénarios** (stress, central, favorable) et en créer de personnalisés ;
- visualiser le réseau sur une **carte animée** (mer, avion, route, transbordements) ;
- simuler des **crises** dans une salle de crise : l'IA les imagine et les analyse avec le dossier, le moteur les chiffre (coût, retard client, carbone) ;
- s'appuyer sur un **historique réel sourcé** (24 crises depuis 2020) pour dire quels risques peuvent arriver dans les 12 prochains mois.

**Principe directeur** : aucun chiffre n'est inventé. Chaque valeur affichée porte son origine. Les montants sont toujours calculés par le moteur, jamais par l'IA.

---

## 2. Sources de données

| Fichier | Contenu | Producteur | Modifiable par l'outil |
|---|---|---|---|
| `reference/baseline.json` | Dossier du 30/11 verrouillé : budget, pays, villes, tarifs, gateways, Égypte, risques R1–R12, KPI, déploiement, carbone | Équipe | **Non** (lecture seule) |
| `reference/check.json` | 10 chiffres clés de contrôle | Équipe | Non |
| `reference/model7.py` | Modèle de coûts V7 (Python) : scénarios prudent / central / ambitieux | Équipe | Non |
| `reference/model7_export.json` | Courbes et sensibilités exportées du modèle V7 | `npm run export:model7` | Régénéré |
| `reference/schema_flux_afrique.json` | Schéma Afrique révisé : nœuds, couloirs maritimes, itinéraire par pays | Équipe (27/11/2026) | Non |
| `reference/arbre_reflexion.json` | Arbre de réflexion de l'équipe : 6 branches, 32 nœuds | Équipe | Non |
| `reference/historique/evenements.csv` | 24 crises réelles 2020–2026 (Chine, Durban, mer Rouge, Ormuz, Singapour, Inde, fret), sourcées avec lien | Sources publiques vérifiées | Non (import séparé) |
| `reference/historique/change_mensuel.csv` | EUR/INR, ZAR, CNY, USD, moyennes mensuelles BCE 2015–2026 | BCE (`scripts/maj_change_bce.py`) | Régénéré |
| `reference/historique/saisonnalite.csv` | Nouvel an chinois 2015–2027, mousson indienne, saison cyclonique | Sources publiques | Non |
| `src/data/routes.json` | Tracés réels précalculés (mer, route) | `scripts/build_routes.py` | Régénéré |

### 2.1 Origine des chiffres (badge affiché à côté de chaque valeur)

| Code | Signification |
|---|---|
| **S** | Sujet |
| **M** | Marché 2026 |
| **H** | Hypothèse de l'équipe |
| **C** | Choix de l'équipe |
| **D** | Dossier du 30/11 (calcul de l'équipe) |
| **n.c.** | Non communiqué |
| **Simulateur** | Valeur produite par le moteur (réglage modifié, propagation, statistique) |
| **Modèle** | Texte rédigé par le modèle de langue (sources citées, chiffres contrôlés) |
| **Hist.** | Événement historique réel, source publique citée |

---

## 3. Règles de gestion

1. **Intégrité du dossier**
   - `baseline.json` n'est jamais modifié.
   - Toute valeur absente du dossier porte le badge « Simulateur » ou « n.c. ».
2. **Interpolation bornée**
   - Entre deux points connus, le calcul est linéaire. Au-delà, la valeur reste bloquée au point extrême, sans extrapolation.
   - Les curseurs d'hypothèses sont bornés aux valeurs favorable → stress du modèle V7.
3. **Formule du budget** : budget = 70 M€ + écart Afrique + écart Inde.
   - Londres n'est pas compté : le gain dépend de l'accord VISA/MasterCard.
   - La ligne logistique 1 → 1,41 M€ est un reclassement : elle ne s'ajoute pas.
4. **Contrôle automatique** : `npm run check` vérifie les 10 chiffres clés de `check.json`. Il doit afficher 10/10.
5. **Amplitudes des chocs**
   - Les amplitudes R1, R2 et R7 sont des hypothèses de l'équipe : elles s'affichent `[à fixer]` tant qu'elles ne sont pas validées.
   - Les amplitudes proposées par l'IA ne sont chiffrées qu'après validation explicite (« Valider et chiffrer » dans la salle de crise).
6. **Encadrement de l'IA**
   - L'IA rédige des analyses, mais :
     - chaque affirmation cite sa source ([S#] dossier, [H#] historique) ;
     - les montants viennent du moteur ;
     - chaque chiffre écrit par l'IA est recherché dans les sources ; ceux qu'on ne retrouve pas sont soulignés.
   - Sans clé ou en cas d'échec : repli automatique sur une analyse locale par mots-clés.
7. **Recotations**
   - Une recotation de risque (glisser-déposer ou prévision) est une donnée simulateur : la case du dossier reste visible en filigrane.
   - Les recotations sont conservées dans le navigateur et réversibles.
8. **Historique**
   - Seuls des faits publics vérifiés, chacun avec sa source et son lien.
   - Les lignes importées par l'équipe sont distinguées des lignes sourcées (couleur et origine).

---

## 4. Chiffres de référence (dossier du 30/11/2026)

| Indicateur | Valeur |
|---|---|
| Budget sujet | 70,00 M€ |
| Budget scénario central | **68,79 M€** (gain 1,21 M€, 1,7 % du budget) |
| Scénario favorable | 68,46 M€ (gain 1,54) |
| Scénario stress | 69,38 M€ (gain 0,63 ; 68,55 hors coût financier du stock) |
| Afrique | 2,45 → 1,78 M€ (−27 %), 900 envois directs → 104 départs groupés par an |
| Inde | 1,386 → 0,845 M€ (gain 0,541 M€, −39 %), 988 départs par an |
| Part par mer Afrique | cible 100 % jusqu'aux gateways ; seuil critique 28 % (central), 70 % (prudent) |
| Part par mer Inde | cible 100 % (avion seulement sur urgence validée) |
| Égypte | mer jusqu'à Durban, puis avion Johannesburg → Le Caire (seule liaison aérienne depuis un gateway) |
| Carbone | 14,9 → 4,9 kt CO2e par an (−67 %) |
| Bhiwandi | 1 400 m² loués (besoin 662 m² à 5 ans), score 97/100, plan B Pune 86/100 |
| Plafond par liaison | 3,58 €/kg |

---

## 5. Architecture technique

| Couche | Choix |
|---|---|
| Interface | Vite 6 + React 18 + TypeScript + Tailwind 4 + Framer Motion |
| Carte | MapLibre GL 5 + deck.gl 9 (fond Natural Earth / world-atlas) |
| Graphiques | ECharts 5 (rendu SVG) |
| État | Zustand ; réglages, cotations et imports conservés dans le navigateur (`localStorage`, avec repli si indisponible) |
| Moteur | `src/engine.ts` : fonctions pures, sans état |
| IA | Relais local `scripts/ia-proxy.ts` (plugin Vite) → OpenRouter |
| Fonctionnement | Entièrement local, `npm run dev`. Hors ligne, tout fonctionne ; l'IA bascule sur l'analyse locale. |

### 5.1 Organisation du code

```
src/
  engine.ts            moteur de calcul (budget, scénarios, sensibilités V7, point mort)
  flows.ts             flux de la carte (géométrie fixe, tonnages calculés)
  geo.ts               sites, coordonnées, géodésiques
  schemaAfrique.ts     schéma Afrique révisé (itinéraires, transbordements)
  sites.ts             contenu des tiroirs de détail
  disruption.ts        chocs R1, R2, R7 et plans de repli chiffrés
  parser.ts            analyse par mots-clés (barre de commande, repli de l'IA)
  store.ts             état global (onglet, leviers, scénario, choc, réglages enregistrés)
  ia/                  corpus RAG, recherche BM25, analyse par modèle de langue, état de la salle de crise
  provenance.ts        « D'où vient ce chiffre ? » : calcul, règle, source et leviers de chaque chiffre clé
  historique/          lecture CSV, statistiques, prévision sur 12 mois
  screens/             Vue d'ensemble, Carte, Disruption (SalleCrise + briques de Crise), Historique, Comparer, Présentation
  soutenance/          les 20 diapos du support (contenu.ts : textes et notes ; Diapos.tsx : rendu), scène 16:9, mode orateur
  components/          carte, carte de crise, transformation, curseur, pont budgétaire, panneau « D'où vient ce chiffre ? », barre de commande…
scripts/
  check.ts             contrôle des 10 chiffres clés
  export_model7.py     export du modèle V7
  build_routes.py      précalcul des tracés réels
  maj_change_bce.py    mise à jour des cours BCE
  ia-proxy.ts          relais OpenRouter (la clé reste côté serveur)
```

---

## 6. Fonctionnalités par écran

Navigation : **1** Vue d'ensemble · **2** Scénarios et carte · **3** Disruption · **4** Historique · **C** Comparer · **P** Présenter · **⌘K** barre de commande.

### 6.1 Vue d'ensemble (onglet 1)

- Grand chiffre du budget du scénario actif, écart au plafond, gain en % du budget et du PFO (300 M€).
- Sélecteur Stress / Central / Favorable, et fourchette du dossier positionnée sous le plafond.
- Pont budgétaire : 70 M€ → écart Afrique → écart Inde → budget simulé.
- Cartes Afrique, Inde et Londres, avec renvoi vers la carte (« Ajuster »).
- Émissions de CO2e : 14,9 → 4,9 kt (−67 %), livrable 8.
- Chiffres cliquables (budget, Afrique, Inde, Londres, seuil, carbone) : panneau « D'où vient ce chiffre ? » (voir 6.8).
- Rappel du scénario personnalisé en cours s'il existe.

### 6.2 Scénarios et carte (onglet 2)

**Scénarios**
- Quatre scénarios : Aujourd'hui (envois directs, 70,00), Stress (69,38), Central / dossier (68,79), Favorable (68,46). Les trois scénarios du dossier sont à 100 % de mer ; ils diffèrent par les hypothèses de marché.
- Choisir un scénario recharge tout l'outil.
- **Comparer sur la carte** avec un autre scénario :
  - le scénario de référence apparaît en gris sous les flux ;
  - des bulles donnent l'écart de tonnage (« Mer −80 t/an vs Central ») ;
  - un tableau d'écarts donne le budget, le coût Afrique, le coût Inde, le tonnage par mer et le point mort.

**Personnalisation**
- 9 curseurs, en deux groupes repliables :
  - **Choix logistiques** : part par mer Afrique (0–100 %), part par mer Inde (0–100 %), surface de Bhiwandi ;
  - **Hypothèses de marché** (modèle V7) : prix du fret maritime (−20 % à +30 %), remise du contrat aérien (10–25 %), tarifs régionaux (±15 %), coût de passage au hub (0,20–0,30 €/kg), valeur d'une carte en stock (0,40–0,70 €), coûts fixes de Bhiwandi (0,21–0,32 M€).
- Chaque curseur affiche :
  - des repères Favorable / Central / Stress cliquables ;
  - son effet sur le budget en M€ ;
  - le seuil d'alerte (point mort recalculé selon les hypothèses : 28 % au central, 70 % en stress, rentable dès 0 % en favorable).
- Pont budgétaire, lecture rédigée par gabarit et courbe (coût Afrique selon la part par mer, gain Inde).
- **Coût · délai · carbone** : trois cases recalculées à chaque curseur, avec l'écart au scénario de départ (cliquables) :
  - délai = transit principal moyen pondéré par le tonnage (jours du modèle V7 : Pointe-Noire 38 j mer / 8 j avion, Durban 28 / 5, Inde 20 / 4) ;
  - carbone = interpolation entre les points du livrable 8 (Afrique 498 t à 100 % de mer, 8 497 t tout en avion ; Inde 132 t à 100 %, 1 053 t à 60 %), sans extrapolation.
- Enregistrer un scénario (touche S, 4 au plus) et « Rétablir » le scénario de départ.

**Carte**
- **Tracés réels** :
  - routes maritimes `searoute` par Malacca et le Cap, sans Suez ;
  - routes Natural Earth ;
  - avion en arc de grand cercle.
- **Schéma Afrique révisé** :
  - **Gateway Congo** (18 pays, 487 t) : feeders maritimes depuis Pointe-Noire vers 14 ports (côte ouest, Méditerranée, et côte est par Le Cap), routes vers Douala et Kinshasa, distribution locale au Congo ;
  - **Gateway Johannesburg** (6 pays, 198 t) : route vers l'Afrique australe, trajet consolidé Johannesburg → Windhoek → Luanda vers l'Angola, et **avion Johannesburg → Le Caire** pour l'Égypte (seule liaison aérienne depuis un gateway) ;
  - **Transbordements** signalés par un losange : Abidjan (vers le Mali), Mombasa (vers l'Ouganda), Windhoek (vers l'Angola).
- **Lecture de la carte** :
  - épaisseur des traits proportionnelle au tonnage ;
  - navires, avions et camions animés et orientés ;
  - bulles de transit (mode, tonnage, délai).
- **Interactions** :
  - le survol d'un pays ou d'un tronçon isole tout son trajet depuis Shanghai ;
  - le clic sur un site, un port, un pays ou un tronçon ouvre un tiroir de détail chiffré et sourcé ;
  - couches activables (Mer, Avion, Route, Sites, Clients, Véhicules) et vues Monde, Afrique, Inde.
- **Bascule Aujourd'hui / nouveau schéma** : vols directs vers 24 pays et 19 villes, et convoi BRINKS vers Londres.
- **Superpositions** :
  - choc rejoué (halo pulsé, tronçons en rouge) ;
  - crise analysée dans la salle de crise (points touchés, chaîne d'impact en rouge, reste du réseau estompé), via « Grande carte ».

### 6.3 Disruption (onglet 3) : salle de crise

Un seul écran, organisé en trois temps : **lancer**, **comprendre**, **décider**.

**Lancer** (barre du haut)
- « Crise simulée » ou « Alerte réelle » (dépêche ou message de transporteur collé ; exemples fournis).
- Les 12 risques du registre, triés du plus au moins critique ; un point bleu signale les risques chiffrables par le moteur (R1, R2, R7), une coche ceux déjà analysés.
- **Matrice** repliable probabilité × impact, avec recotation par glisser-déposer (la case du dossier reste en pointillés ; « Cotations du dossier » rétablit tout).
- Intensité : Modérée, Forte ou Extrême ; bouton **Lancer la crise** (ou **Arrêter** pendant l'analyse).
- « Comment l'IA travaille » : les quatre rôles (le dossier recherche, le modèle rédige et cite, le moteur chiffre, l'équipe valide) et les garde-fous.

**Comprendre** (colonnes Briefing et Carte)
- Au repos : fiche du risque (cotation, parade du dossier, statut, sources) et les trois étapes à venir.
- Pendant l'analyse : étapes visibles (recherche dans le dossier, lecture par le modèle, chiffrage par le moteur, contrôle des chiffres), texte écrit en direct.
- Note de crise : dépêche (fictive si simulée), risque, gravité (1–5), confiance, chiffres vérifiés, analyse citée ([S#] cliquables).
- **Paramètres proposés** (R1, R2, R7) : modifiables, chacun avec la citation qui le justifie.
- **Carte de crise** : le réseau au repos, puis les points touchés en rouge et la propagation tronçon par tronçon, cadrée sur la zone touchée, avec le compteur de tronçons et les t/an exposées. « Aucun point du réseau touché directement » si l'IA n'en désigne pas (cas de la mer Rouge : le schéma ne passe pas par Suez).

**Décider** (colonne Décision)
- Budget en direct (actuel, puis avec le plan choisi) et marge sous le plafond.
- « Valider et chiffrer » : les amplitudes sont des hypothèses, l'équipe les valide avant tout chiffrage.
- **Plans de repli** comparés sur trois critères (coût, retard client, carbone), avec les badges « IA » (plan recommandé par le modèle) et « Moins coûteux » (moteur) ; message d'accord ou « à arbitrer » :
  - R1 : air consolidé par Johannesburg, maintenir la mer et absorber le retard, second port (n.c.) ;
  - R2 : garder le Cap, basculer en avion ;
  - R7 : contrôle du €/kg au 3e mois, attendre la révision annuelle.
- Risque non chiffrable : parade recommandée, citée.

**Sous les colonnes**
- Frise sur 52 semaines (coût cumulé de chaque plan, semaines du choc).
- Indicateurs à suivre (KPI du dossier, cible, raison donnée par l'IA), arbre de réflexion (nœuds concernés), questions et signaux.
- « Comment cette note a été produite » (voir 6.8) et sources consultées avec leur pertinence.

### 6.4 Historique (onglet 4)

Question posée à l'écran : **« Ces crises peuvent-elles nous arriver cette année ? »**

- **Guide en trois étapes** :
  1. le passé : 24 crises réelles déjà intégrées, rien à saisir ;
  2. « Demander l'avis de l'IA » ;
  3. « Reporter » dans la matrice de la salle de crise (le dossier n'est jamais modifié), puis « Ouvrir la salle de crise ».
- **D'où viennent ces données ?** : les sources (crises publiques avec lien, change BCE, repères saisonniers), les règles de construction (faits publics datés, limités à nos routes et sites, calcul fait par le code) et les biais connus (période courte, crises médiatisées seulement, Durban mieux documenté, risques à un seul épisode fragiles).
- **Le verdict, risque par risque** : 8 familles (R1, R2, R7, R10, R12, départ de Chine, risque pays Afrique, ports et routes en Inde), triées de la plus à la moins probable. Chaque carte donne :
  - un mot simple : Probable (≥ 50 %), Possible (20 à 50 %), Peu probable (< 20 %), Pas de précédent ;
  - une phrase : « Arrivé N fois depuis 2020, soit environ N chances sur 10… » ;
  - la dernière crise réelle (cliquable vers la frise) ;
  - l'avis de l'IA : confirme, relève ou abaisse (avec le chiffre du passé), justification citée en français simple, mois à surveiller ;
  - le rappel de la cotation du dossier.
- **Synthèse de l'IA** en tête des verdicts (2 ou 3 phrases, sans jargon).
- **Frise depuis 2020** : noms courts lisibles, nouvel an chinois en losange, vigilance prévue mois par mois après l'avis de l'IA. Un clic ouvre une fiche « Ce qui s'est passé / Ce qu'elle nous apprend » (risque du registre, parade, source).
- **Change de l'euro** : une phrase de verdict (fortes baisses sur 3 mois, pire épisode), puis la courbe BCE (INR, ZAR, CNY, USD).
- **Méthode, chiffres détaillés et données de l'équipe** (replié) : exemple de calcul avec Durban, tableau des fréquences, import CSV et modèle téléchargeable.

### 6.5 Comparer (touche C)

- Colonnes : Stress, Central (dossier), Favorable et jusqu'à 4 scénarios personnalisés enregistrés.
- Lignes : budget, écart au plafond, écart au central, coûts Afrique et Inde, parts par mer, point mort, surface, tonnage par mer, et les 6 hypothèses de marché.
- Repère « le plus bas » ; actions « Charger », « Renommer » et « Supprimer ».

### 6.6 Présentation (touche P) : la soutenance de l'équipe

Le bouton « Présenter » déroule la soutenance de l'équipe 3 (`docs/MS TECHNOPUCE · Soutenance Équipe 3.pptx`), reconstruite dans le design du simulateur.

- **Fidélité au support** (version du 3/12) : 20 diapositives, mêmes rubriques, titres d'action, problématiques, textes et notes de l'orateur, mot pour mot. Seule adaptation : « barre orange » devient « barre bleue » (un seul accent dans l'outil).
- **Lisibilité (demande du jury)** : chiffres clés plus grands et en couleur de sens (vert = gain, rouge = critique, orange = à surveiller, bleu = information clé) ; espace mieux occupé ; matrice des risques colorée par criticité = probabilité × impact (faible, modérée, forte, critique), aussi dans la salle de crise.
- **Transitions** : en pied de chaque diapo, le fil des cinq parties (Contexte et diagnostic, Logistique, Transport, Systèmes d'information, Conclusion), la partie en cours allumée ; à la première diapo d'une partie, un bandeau « Partie n · titre, orateur » s'affiche puis s'efface.
- **Planning de la MS** (diapo 3) : le Gantt du support redessiné (15 tâches, 5 phases, livrables L1 à L10, repère « aujourd'hui »), lisible à l'écran.
- **Notes mises en forme sans changer un mot** : intertitres du support (« Phrase d'ouverture », « Messages à faire passer », « Question probable », « Phrase de conclusion », « Slide n · … ») en surtitre, messages en liste, question probable du jury en encadré.
- **Scène 16:9** dessinée en 1600 × 900 puis mise à l'échelle : même composition sur un vidéoprojecteur, une fenêtre ou un aperçu. Rythme du support conservé : ouverture, diagnostic, budget et conclusion sur fond sombre, chiffrage Inde sur fond bleu.
- **Graphiques tirés du dossier** (`baseline.json`) : répartition du budget, scores des six sites, coût Inde par poste, cascade Afrique (2,45 → 1,78), émissions avant/après, risques placés selon leur cotation. Les barres se posent pendant que l'orateur parle ; la cascade se construit poste par poste.
- **Diapos vivantes**, au clic, sans rien ajouter à l'écran projeté par défaut :
  - diapo 1 : le réseau de l'étude se trace (mer en trait plein, avion en pointillé) ;
  - diapo 6 : la carte passe des envois directs aux deux gateways ;
  - diapo 7 : « Reste premier avec quatre pondérations testées » ouvre la preuve (Bhiwandi face à Pune pour chaque pondération du dossier) ;
  - diapo 10 : curseur « part par mer », écart au coût actuel en central et en prudent, calculé par le moteur (badge Simulateur) ;
  - diapo 15 : un message circule entre TMS, WMS et Invoice Control, la ligne du tableau correspondante s'allume ;
  - chiffres clés (Inde, seuil, carbone, budget) : « D'où vient ce chiffre ? ».
- **Démonstrations** : certaines diapos ouvrent l'écran du simulateur (carte, leviers, salle de crise sur R1 ou sur le risque cliqué, vue d'ensemble, les quatre écrans de la diapo 16). Un bandeau « Retour à la soutenance · diapo n » ramène à la diapo quittée.
- **Commandes** qui s'effacent pendant l'oral (elles reviennent au mouvement de la souris) : ← →, rail de progression par orateur, « Présente : … ».
- **Plan « Le fil des titres »** (G) : les 20 titres par orateur, et une recherche plein texte (titres, problématiques, notes) pour retrouver une diapo pendant les questions. Après la dernière diapo, le plan s'ouvre en mode « Place aux questions ».
- **Notes** (N) dans la même fenêtre pour répéter, avec le chronomètre de la diapo (durée lue dans les notes quand elles la donnent, « (1 minute) », sinon 1 minute).
- **Mode orateur** (O) : seconde fenêtre (`?orateur`) synchronisée par BroadcastChannel, hors ligne : diapo courante et suivante, orateur, passage de relais, chronomètres de la diapo et de la soutenance (20 min), notes en grand. Les flèches de cette fenêtre pilotent l'écran projeté.
- **Écran noir** (B) et saut direct (numéro puis Entrée).

### 6.7 Barre de commande (⌘K) et raccourcis

- **Phrase courte** : analyse par mots-clés hors ligne, qui reconnaît le risque, la semaine, la durée, le retard et les pourcentages (exemple : « Durban congestionné 6 semaines S10, retard 12 jours »).
- **Texte long** : envoyé à la salle de crise pour analyse.
- Navigation et actions : présentation, retour à la baseline, enregistrement.

| Touche | Action |
|---|---|
| 1 / 2 / 3 / 4 | Changer d'onglet (en soutenance : numéro de diapo puis Entrée) |
| S | Enregistrer le scénario |
| R | Revenir au dossier |
| C | Comparer |
| P | Présenter (reprend à la dernière diapo) |
| G · N · O · B | En soutenance : plan et recherche, notes, mode orateur, écran noir |
| ⌘K ou / | Barre de commande |
| ⌘↵ | Analyser l'alerte saisie |
| Échap | Fermer le tiroir, le panneau « D'où vient ce chiffre ? » ou la barre de commande |

### 6.8 Lisibilité et transparence (tous écrans)

- **« D'où vient ce chiffre ? »** : un clic sur un chiffre clé ouvre un panneau latéral avec le calcul pas à pas (chaque ligne avec son origine), la règle appliquée, la source dans le dossier, les curseurs qui le font bouger (ceux déplacés en bleu) et l'écart au dossier, avec un retour en un clic.
- **« Comment cette note a été produite »** (salle de crise), pour chaque analyse : la question posée, les passages retenus sur le corpus avec leur pertinence, les réglages du modèle, les contrôles (chiffres retrouvés, identifiants inventés écartés, citations valides), le chiffrage par le moteur avec sa formule, la décision humaine.

---

## 7. Moteur de calcul

| Fonction | Règle |
|---|---|
| Coût Afrique | Courbe V7 selon la part par mer, plus la somme des écarts dus à chaque hypothèse. Le modèle étant additif par hypothèse, les 3 scénarios sont reproduits exactement. |
| Coût par gateway | Même principe, pour Brazzaville et Johannesburg |
| Écart Inde | Courbes du dossier (gain selon la part par mer et selon la surface, à 100 % de mer), plus les écarts V7 (fret mer rendu et valeur de la carte, proportionnels à la part par mer ; coûts fixes). Pour Stress et Favorable : écart calé sur les budgets du dossier (69,38 et 68,46), déplacé de la même façon. |
| Point mort de la part de mer | Recherche par dichotomie de la part pour laquelle le coût Afrique égale le coût actuel (2,45 M€) |
| Chocs | Portage du stock (valeur de la carte × cartes par kg × 8 % / 365 × jours de retard), bascule en avion (courbe à 0 % de mer), hausse du fret appliquée au fret mer annuel, dérive tarifaire et de change |
| Plans de repli : retard et carbone | Retard client = jours de retard au port (plan « attendre »), 0 sinon. Carbone = tonnes basculées en avion × facteur du livrable 8 (Afrique (8 497 − 498) / 685 t, Inde (2 150 − 132) / 433 t de CO2e par tonne). |
| Délai et carbone du scénario | Délai = part mer × jours mer + part avion × jours avion, pondéré par le tonnage des gateways. Carbone = interpolation bornée entre les points du livrable 8. |
| Propagation | Parcours du réseau en aval des points touchés. Un port d'escale fermé ne bloque pas les navires qui poursuivent leur route ; un vol qui décolle d'un point touché n'est pas bloqué. |
| Statistiques historiques | Fréquence = épisodes / années couvertes ; P(12 mois) = 1 − e^−fréquence ; variations de change sur 3 mois glissants. Une crise sans date de fin est ponctuelle, sauf si sa source la marque « fin non vérifiée » (en cours). |

---

## 8. Intelligence artificielle

| Élément | Spécification |
|---|---|
| Fournisseur | OpenRouter, appelé via un relais local : la clé reste côté serveur |
| Modèles | Par défaut, gratuits : ERNIE 5.5 Flash, puis Nemotron 3.5 Super et Gemma 4 en secours. Configurable (exemple : Ling 3.2 Flash, payant). |
| Réglages | Température 0,2 ; raisonnement désactivé (sinon le modèle épuise ses tokens) ; sortie JSON structurée (schéma strict) ; réponse en flux |
| RAG | Corpus de passages citables : registre des risques, chocs, budget, scénarios V7, gateways, 24 pays, transbordements, Inde, Londres, paramètres, KPI, déploiement, arbre de réflexion, historique, état du simulateur. Recherche BM25 hors ligne, avec synonymes métier et bonus pour les noms propres du réseau. |
| Missions | Analyser une alerte ; générer puis analyser une crise (risque × intensité × cotation) ; prévoir les 12 prochains mois (en français simple, sans jargon, pour un décideur) |
| Garde-fous | Citations obligatoires ; montants par le moteur ; contrôle des chiffres (unité comprise : un pourcentage doit être retrouvé comme pourcentage) ; validation humaine des amplitudes ; identifiants de points, nœuds et KPI filtrés contre des listes fermées |
| Repli | Pas de clé, réseau coupé ou modèle saturé : analyse par mots-clés et correspondances fixes, ou prévision de base calculée sur l'historique |
| Performance mesurée | 6 à 21 s par analyse, 10 à 12 s par prévision selon la disponibilité des modèles gratuits |

---

## 9. Formats d'échange

### 9.1 Import historique (CSV)

```
id,date_debut,date_fin,risque,categorie,lieu,points,titre,duree_jours,retard_jours,hausse_fret_pct,mesure,source,url
```

- **Obligatoires** : `id` (unique, hors H01–H24), `date_debut` (AAAA-MM-JJ) et `titre`.
- **`risque`** : R1 à R12, ou HD (hors registre). Avec HD : `categorie` = `risque pays` va dans « Risque pays Afrique » ; `production` ou un point `shanghai` dans « Départ de Chine » ; un point `nhava-sheva`, `bhiwandi` ou `bom` dans « Ports et routes en Inde ».
- **`date_fin`** : vide = crise ponctuelle ; pour une crise toujours en cours, laisser vide et écrire « fin non vérifiée » dans `mesure`.
- **`points`** : identifiants du réseau séparés par `;` (`durban`, `jnb`, `n:abidjan`, `pays:Kenya`, `ville:Chennai`…).
- **Format** : séparateur `,` ou `;` (détecté), UTF-8, décimales avec `,` ou `.`.

### 9.2 Configuration (`.env.local`, non versionné)

```
OPENROUTER_API_KEY=…            # obligatoire pour l'IA
OPENROUTER_MODEL=…              # facultatif, jusqu'à 3 modèles séparés par des virgules
OPENROUTER_BASE_URL=…           # facultatif, autre point d'accès compatible
```

---

## 10. Exigences non fonctionnelles

| Domaine | Exigence |
|---|---|
| Design | Fond #F6F7F9, cartes blanches, texte #0F1B2D, un seul accent #1B5FC1, couleur d'alerte réservée aux dépassements. Inter et Space Grotesk, chiffres tabulaires, rayon 12, animations de 150 à 250 ms, au plus 7 informations par écran. |
| Interdits visuels | Dégradés violets, effets de lueur, glassmorphisme, emojis, icônes étincelles, bulles de chat, badge « IA » répété |
| Langue | Français, ton factuel ; formats fr-FR (virgule décimale, signe moins typographique) |
| Fiabilité | Fonctionne hors ligne ; aucune dépendance réseau hors de l'IA ; stockage navigateur protégé (repli si indisponible) |
| Sécurité | Clé API côté serveur uniquement ; `.env*` ignoré par git ; le navigateur ne choisit ni le modèle ni les réglages |
| Traçabilité | Origine de chaque chiffre ; sources citées par l'IA ; lien vers la source de chaque événement historique ; journal des itérations dans `JOURNAL.md` |
| Accessibilité | Curseurs natifs pilotables au clavier, libellés ARIA, raccourcis clavier, mouvements réduits respectés sur la carte |

---

## 11. Installation et exploitation

```bash
npm install
cp .env.example .env.local      # puis renseigner OPENROUTER_API_KEY
npm run dev                     # http://localhost:5173
npm run check                   # 10/10 attendu
npm run build                   # version de production (dist/)
npm run export:model7           # après modification de model7.py
python3 scripts/maj_change_bce.py               # mise à jour des cours BCE
python3 scripts/build_routes.py <dossier_routes> # recalcul des tracés (prérequis dans le script)
```

---

## 12. Limites connues et points ouverts

- **Amplitudes des chocs** : R1, R2 et R7 restent des hypothèses de l'équipe, à fixer et à valider.
- **Rattachement des gateways** : le schéma Afrique révisé déplace Kenya, Tanzanie et Ouganda vers le Congo, et l'Angola vers Johannesburg. Les coûts du dossier (30/11) restent calculés sur le rattachement V9 avec l'Égypte à Johannesburg (16 et 8 pays, 424 et 261 t) tant que `model7.py` n'est pas relancé avec le nouveau schéma.
- **Inde, stress et favorable** : le dossier recalcule l'Inde à 100 % de mer à partir de la V9 ; le modèle V7 seul donne 0,387 et 0,568 M€ de gain. L'outil se cale sur les budgets publiés (69,38 et 68,46), soit environ 0,01 M€ d'écart avec le modèle.
- **Égypte** : 63 % des émissions africaines cibles pour 7 % du tonnage ; un vol direct Shanghai → Le Caire (environ 0,14 M€) ou la mer par Suez sont des variantes à étudier.
- **Afrique de l'Est** : la desservir par la mer depuis Pointe-Noire passe par Le Cap (8 691 km jusqu'à Nairobi), à arbitrer par l'équipe.
- **Liaison Pointe-Noire ⇄ Brazzaville** : les arrivées par avion destinées aux feeders redescendent à Pointe-Noire, ce qui grossit ce trajet routier.
- **Historique non exhaustif** : 24 crises publiques de 2020 à 2026 ; les petits incidents n'y figurent pas, Durban est mieux documenté que les autres sites, et R7 et R10 reposent sur un seul épisode. La date de fin de la crise de la mer Rouge (2023) n'est pas vérifiée. Non retenus faute de source sûre : grève Transnet de 2025, incidents de Pointe-Noire.
- **Modèles gratuits** : disponibilité et latence variables ; la qualité de rédaction dépend du modèle servi.
- **Glisser-déposer** de la matrice : prévu pour la souris et le trackpad ; une alternative tactile reste à faire.
- **GitHub Pages** : sans serveur, l'IA n'est pas disponible en ligne ; le site bascule sur l'analyse par mots-clés. Pour la soutenance avec l'IA : `npm run dev` en local.
- **Soutenance, points à relire par l'équipe** (textes repris tels quels) : la diapo 17 cite le « Dossier du 2/12 » alors que l'outil est calé sur le dossier du 30/11 ; la diapo 10 affiche « 28 % > 25 % » (le 25 % n'est pas dans le dossier, sens à préciser) ; la diapo 12 écrit « conditionnelle à l'accord Visa/MasterCard » ; le planning de la diapo 3 est figé au 03/12 (« aujourd'hui », « restitution demain ») ; les notes de la diapo 2 disent deux fois la répartition des 51 M€ (nouveau paragraphe et ancien paragraphe « Regardez la répartition du budget »). Les noms de l'équipe figurent sur la diapo 1 et sont publiés avec le site.
- **Durabilité** : le carbone suit les parts par mer (interpolation entre les points du livrable 8) mais pas les autres curseurs ; sous 60 % de mer en Inde, la valeur reste bornée au dernier point du dossier.
