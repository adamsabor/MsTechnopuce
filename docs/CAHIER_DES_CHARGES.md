# Simulateur TECHNOPUCE — Cahier des charges

> MS ISTELI × AFTRAL · équipe 3 · version du 30/11/2026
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
- simuler des **crises** avec une IA ancrée dans le dossier, chiffrées par un moteur déterministe ;
- s'appuyer sur un **historique réel sourcé** pour prévoir les 12 prochains mois.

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
| `reference/historique/evenements.csv` | 11 perturbations réelles 2020–2026, sourcées avec lien | Sources publiques vérifiées | Non (import séparé) |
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
   - La ligne logistique 1 → 1,42 M€ est un reclassement : elle ne s'ajoute pas.
4. **Contrôle automatique** : `npm run check` vérifie les 10 chiffres clés de `check.json`. Il doit afficher 10/10.
5. **Amplitudes des chocs**
   - Les amplitudes R1, R2 et R7 sont des hypothèses de l'équipe : elles s'affichent `[à fixer]` tant qu'elles ne sont pas validées.
   - Une proposition de l'IA n'est appliquée qu'après validation explicite (« Valider et chiffrer le choc »).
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
  ia/                  corpus RAG, recherche BM25, analyse par modèle de langue, état de la cellule de crise
  historique/          lecture CSV, statistiques, prévision sur 12 mois
  screens/             Vue d'ensemble, Carte, Disruption (+ Crise), Historique, Comparer, Présentation
  components/          carte, curseur, pont budgétaire, courbe, barre de commande…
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
- Enregistrer un scénario (touche S, 4 au plus) et « Rétablir » le scénario de départ.

**Carte**
- **Tracés réels** :
  - routes maritimes `searoute` par Malacca et le Cap, sans Suez ;
  - routes Natural Earth ;
  - avion en arc de grand cercle.
- **Schéma Afrique révisé** :
  - **Gateway Congo** (19 pays) : feeders maritimes depuis Pointe-Noire vers 14 ports (côte ouest, Méditerranée, et côte est par Le Cap), routes vers Douala et Kinshasa, distribution locale au Congo ;
  - **Gateway Johannesburg** (5 pays) : tout par la route, avec un trajet consolidé Johannesburg → Windhoek → Luanda vers l'Angola ;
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
  - alerte analysée par la cellule de crise (points touchés, chaîne d'impact en rouge, reste du réseau estompé).

### 6.3 Disruption (onglet 3)

**Cellule de crise : matrice des risques**
- Les 12 risques du registre sont placés en matrice probabilité × impact. Des repères indiquent les risques chiffrables par le moteur (R1, R2, R7) et ceux déjà analysés.
- **Glisser-déposer pour recoter** un risque :
  - la case du dossier reste en pointillés ;
  - la fiche affiche « Simulateur », la cotation du dossier et un lien « rétablir » ;
  - le bouton « Cotations du dossier » rétablit tout.
- **Fiche du risque** : parade du dossier, statut et sources, puis **Générer une crise** en intensité Modérée, Forte ou Extrême.
- **Ce que fait l'IA** :
  - elle rédige une dépêche fictive plausible (« crise simulée ») ;
  - elle l'analyse avec le dossier, l'historique et l'arbre de réflexion ;
  - elle calibre les amplitudes sur les précédents réels : modérée ≈ médiane, extrême ≈ maximum observé.
- **Alerte réelle**, en option repliée ou via ⌘K : coller une dépêche ou un message de transporteur.
- **Pipeline visible** : recherche dans le dossier, lecture par le modèle (texte en direct), chiffrage par le moteur, contrôle des chiffres.

**Note de crise**
- Risque rattaché, statut rejouable ou non, gravité (1–5), confiance, titre et analyse citée ([S#] cliquables vers les passages).
- **Plan recommandé** : coût chiffré par le moteur, avec la mention « le moteur confirme » ou « à arbitrer » si un plan moins cher existe.
- **Paramètres lus** :
  - chaque paramètre est accompagné de la citation exacte qui le justifie ;
  - le bouton « Valider et chiffrer le choc » transmet les paramètres au module de choc.
- **Effet domino** : propagation calculée dans le réseau (pays et villes touchés, tonnage exposé), avec « Voir sur la carte ».
- **Arbre de réflexion** : nœuds concernés mis en évidence.
- **Indicateurs à suivre** : KPI du dossier avec cible, seuil d'alerte, fréquence et source ; l'IA donne la raison.
- Questions à poser au transporteur, signaux à surveiller, et liste des sources consultées avec leur pertinence.

**Choc rejouable (R1, R2, R7)**
- **Paramètres en puces éditables** : début, durée, retard, hausse du fret, baisse de l'euro.
- **Résultats** : budget avec le choc, frise sur 52 semaines (coût cumulé par plan) et plans de repli chiffrés :
  - R1 : air consolidé par Johannesburg, maintenir et absorber, second port (n.c.) ;
  - R2 : garder le Cap, basculer en avion ;
  - R7 : contrôle du €/kg au 3e mois, attendre la révision annuelle.

### 6.4 Historique et prévisions (onglet 4)

- **Frise depuis 2020** par famille de risques : R1, R2, R7, R10, R12, production en Chine, risque pays Afrique.
  - Événements réels en noir, lignes importées en gris, fin non vérifiée en pointillés, nouvel an chinois en losange.
  - Survol et clic : détail et lien vers la source.
- **Fréquences observées** (calcul) : épisodes, fréquence annuelle, probabilité de base sur 12 mois (Poisson : 1 − e^−λ), durées médiane et maximale.
- **Change BCE** : courbe EUR/INR, ZAR, CNY ou USD ; pire baisse de l'euro sur 3 mois (zone rouge) ; nombre de baisses de plus de 5 % ; volatilité.
- **Prévision IA sur 12 mois**, pour chaque famille :
  - probabilité, comparée à la base historique (tout écart de plus de 15 points doit être justifié) ;
  - profil de vigilance mois par mois, projeté sur la frise ;
  - mois critiques, intensité attendue, justification citée [H#]/[S#] et signaux précurseurs.
- **Recoter la matrice des risques** :
  - les probabilités prévues sont converties en niveaux (moins de 20 % : faible ; 20 à 50 % : moyenne ; 50 % et plus : élevée) et envoyées dans la matrice de Disruption ;
  - si elles retombent sur les cotations du dossier, l'écran affiche que la prévision les confirme.
- **Import CSV** de l'équipe (bouton ou glisser-déposer) et modèle CSV téléchargeable. Les lignes invalides sont rejetées et comptées, les doublons ignorés, et un lien « retirer » annule l'import.

### 6.5 Comparer (touche C)

- Colonnes : Stress, Central (dossier), Favorable et jusqu'à 4 scénarios personnalisés enregistrés.
- Lignes : budget, écart au plafond, écart au central, coûts Afrique et Inde, parts par mer, point mort, surface, tonnage par mer, et les 6 hypothèses de marché.
- Repère « le plus bas » ; actions « Charger », « Renommer » et « Supprimer ».

### 6.6 Présentation (touche P)

- 6 étapes plein écran pour la soutenance, navigation au clavier : constat, Afrique, Inde, Londres, budget et scénarios, conclusion.

### 6.7 Barre de commande (⌘K) et raccourcis

- **Phrase courte** : analyse par mots-clés hors ligne, qui reconnaît le risque, la semaine, la durée, le retard et les pourcentages (exemple : « Durban congestionné 6 semaines S10, retard 12 jours »).
- **Texte long** : envoyé à la cellule de crise.
- Navigation et actions : présentation, retour à la baseline, enregistrement.

| Touche | Action |
|---|---|
| 1 / 2 / 3 / 4 | Changer d'onglet |
| S | Enregistrer le scénario |
| R | Revenir au dossier |
| C | Comparer |
| P | Présenter |
| ⌘K ou / | Barre de commande |
| ⌘↵ | Analyser l'alerte saisie |
| Échap | Fermer le tiroir ou la barre de commande |

---

## 7. Moteur de calcul

| Fonction | Règle |
|---|---|
| Coût Afrique | Courbe V7 selon la part par mer, plus la somme des écarts dus à chaque hypothèse. Le modèle étant additif par hypothèse, les 3 scénarios sont reproduits exactement. |
| Coût par gateway | Même principe, pour Brazzaville et Johannesburg |
| Écart Inde | Courbes du dossier (gain selon la part par mer et selon la surface), plus les écarts V7 (fret mer rendu et valeur de la carte, proportionnels à la part par mer ; coûts fixes). Pour Stress et Favorable : écart du modèle, déplacé de la même façon. |
| Point mort de la part de mer | Recherche par dichotomie de la part pour laquelle le coût Afrique égale le coût actuel (2,45 M€) |
| Chocs | Portage du stock (valeur de la carte × cartes par kg × 8 % / 365 × jours de retard), bascule en avion (courbe à 0 % de mer), hausse du fret appliquée au fret mer annuel, dérive tarifaire et de change |
| Propagation | Parcours du réseau en aval des points touchés. Un port d'escale fermé ne bloque pas les navires qui poursuivent leur route. |
| Statistiques historiques | Fréquence = épisodes / années couvertes ; P(12 mois) = 1 − e^−fréquence ; variations de change sur 3 mois glissants |

---

## 8. Intelligence artificielle

| Élément | Spécification |
|---|---|
| Fournisseur | OpenRouter, appelé via un relais local : la clé reste côté serveur |
| Modèles | Par défaut, gratuits : ERNIE 5.5 Flash, puis Nemotron 3.5 Super et Gemma 4 en secours. Configurable (exemple : Ling 3.2 Flash, payant). |
| Réglages | Température 0,2 ; raisonnement désactivé (sinon le modèle épuise ses tokens) ; sortie JSON structurée (schéma strict) ; réponse en flux |
| RAG | Corpus de passages citables : registre des risques, chocs, budget, scénarios V7, gateways, 24 pays, transbordements, Inde, Londres, paramètres, KPI, déploiement, arbre de réflexion, historique, état du simulateur. Recherche BM25 hors ligne, avec synonymes métier et bonus pour les noms propres du réseau. |
| Missions | Analyser une alerte ; générer puis analyser une crise (risque × intensité × cotation) ; prévoir les 12 prochains mois |
| Garde-fous | Citations obligatoires ; montants par le moteur ; contrôle des chiffres (unité comprise : un pourcentage doit être retrouvé comme pourcentage) ; validation humaine des amplitudes ; identifiants de points, nœuds et KPI filtrés contre des listes fermées |
| Repli | Pas de clé, réseau coupé ou modèle saturé : analyse par mots-clés et correspondances fixes, ou prévision de base calculée sur l'historique |
| Performance mesurée | 6 à 21 s par analyse, 10 à 12 s par prévision selon la disponibilité des modèles gratuits |

---

## 9. Formats d'échange

### 9.1 Import historique (CSV)

```
id,date_debut,date_fin,risque,categorie,lieu,points,titre,duree_jours,retard_jours,hausse_fret_pct,mesure,source,url
```

- **Obligatoires** : `id` (unique, hors H01–H11), `date_debut` (AAAA-MM-JJ) et `titre`.
- **`risque`** : R1 à R12, ou HD (hors registre). Avec HD, `categorie` = `production` va dans « Production en Chine » et `risque pays` dans « Risque pays Afrique ».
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

## 11 bis. Lisibilité et transparence

- **« D’où vient ce chiffre ? »** : les chiffres clés sont cliquables. Ils se trouvent dans la vue d’ensemble (budget, Afrique, Inde, Londres, seuil, carbone) et dans le panneau des scénarios (budget, coût, délai, carbone).
  - Un panneau latéral détaille le calcul pas à pas, chaque ligne avec son origine.
  - Il donne aussi la règle appliquée, la source dans le dossier et les curseurs qui font bouger le chiffre (ceux que vous avez déplacés sont en bleu).
  - Il indique l’écart au dossier, avec un retour en un clic.
- **Coût · délai · carbone** : sous le budget du scénario, trois cases recalculées à chaque curseur, avec l’écart au scénario de départ.
  - Le délai est le transit principal moyen, pondéré par le tonnage, avec les jours du modèle V7.
  - Le carbone est interpolé entre les points du livrable 8 : 498 t à 100 % de mer, 8 497 t tout en avion ; Inde 132 t à 100 % de mer, 1 053 t à 60 %. Il n’y a jamais d’extrapolation.
- **Présentation, étape 2 « La transformation »** : la carte montre les envois directs d’aujourd’hui, puis se replie sur le nouveau schéma. L’ancien réseau reste en filigrane gris. Trois compteurs suivent la bascule : 900 → 104 envois, 70,00 → 68,79 M€, 14,9 → 4,9 kt. Un bouton permet de rejouer l’animation.
- **Mini-carte de la crise** (cellule de crise, bloc « Effet domino ») :
  - les points touchés apparaissent en rouge ;
  - la crise se propage tronçon par tronçon, dans l'ordre du parcours du réseau calculé par le code ;
  - la carte se cadre sur la zone touchée ;
  - un compteur de tronçons et de tonnes exposées suit la propagation ;
  - un bouton rejoue l'animation, et un lien ouvre la grande carte.
- **Salle de crise** (onglet Disruption) : on choisit un risque et une intensité, ou on colle une alerte réelle, puis « Lancer ». L'écran se découpe ainsi :
  - **Briefing** : la dépêche et l'analyse de l'IA, avec citations et chiffres contrôlés, et les paramètres proposés, modifiables ;
  - **Carte** : la crise se propage sur le réseau ;
  - **Décision** : on valide les amplitudes, puis les plans de repli sont comparés sur le coût, le retard client et le carbone, avec le budget recalculé ;
  - **Sous les colonnes** : la frise des 52 semaines, les indicateurs, l'arbre de réflexion, la trace de l'analyse et les sources.
- **Historique** : un guide en trois étapes (le passé, l'avis de l'IA, le report dans la matrice). Viennent ensuite un verdict simple par risque (Probable, Possible ou Peu probable, « environ N chances sur 10 », dernière crise réelle, avis de l'IA), puis une frise avec des noms lisibles et une fiche « ce qu'elle nous apprend ». Le change est résumé en une phrase ; la méthode et l'import sont repliés.
- **IA expliquée** :
  - « Comment l’IA travaille » présente les quatre rôles : le dossier recherche, le modèle rédige et cite, le moteur chiffre, l’équipe valide. La liste des garde-fous suit.
  - « Comment cette note a été produite » retrace, pour chaque analyse, les six étapes réelles :
    - la question posée ;
    - les passages retenus sur le corpus, avec leur pertinence ;
    - les réglages du modèle ;
    - les contrôles : chiffres retrouvés, identifiants inventés écartés, citations valides ;
    - le chiffrage par le moteur, avec sa formule ;
    - la décision humaine.
  - La prévision de l’historique explique en trois étapes comment la probabilité est construite.

## 12. Limites connues et points ouverts

- **Amplitudes des chocs** : R1, R2 et R7 restent des hypothèses de l'équipe, à fixer et à valider.
- **Rattachement des gateways** : le schéma Afrique révisé déplace Kenya, Tanzanie et Ouganda vers le Congo, et l'Angola vers Johannesburg. Les coûts du dossier (30/11) restent calculés sur le rattachement V9 avec l'Égypte à Johannesburg (16 et 8 pays, 424 et 261 t) tant que `model7.py` n'est pas relancé avec le nouveau schéma.
- **Inde, stress et favorable** : le dossier recalcule l'Inde à 100 % de mer à partir de la V9 ; le modèle V7 seul donne 0,387 et 0,568 M€ de gain. L'outil se cale sur les budgets publiés (69,38 et 68,46), soit environ 0,01 M€ d'écart avec le modèle.
- **Égypte** : 63 % des émissions africaines cibles pour 7 % du tonnage ; un vol direct Shanghai → Le Caire (environ 0,14 M€) ou la mer par Suez sont des variantes à étudier.
- **Afrique de l'Est** : la desservir par la mer depuis Pointe-Noire passe par Le Cap (8 691 km jusqu'à Nairobi), à arbitrer par l'équipe.
- **Liaison Pointe-Noire ⇄ Brazzaville** : les arrivées par avion destinées aux feeders redescendent à Pointe-Noire, ce qui grossit ce trajet routier.
- **Historique non exhaustif** : seuls les événements de 2020 à 2026 ont été recherchés ; R7 et R12 n'ont pas d'épisode recensé (le change BCE couvre R7). La date de fin de la crise de la mer Rouge n'est pas vérifiée.
- **Modèles gratuits** : disponibilité et latence variables ; la qualité de rédaction dépend du modèle servi.
- **Glisser-déposer** : prévu pour la souris et le trackpad ; une alternative tactile reste à faire.
- **Durabilité** : le bilan carbone du livrable 8 est repris tel quel (14,9 → 4,9 kt) ; il n'est pas recalculé quand on bouge les curseurs (module carbone à ajouter).
