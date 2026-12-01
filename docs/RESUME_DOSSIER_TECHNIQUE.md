# Résumé du dossier technique MS TECHNOPUCE (équipe 3)

> Source : `Dossier_technique_MS_TECHNOPUCE_equipe3 (6).docx`, version de travail du **30/11/2026** (remise le 3/12).
> Chiffres : modèle de chiffrage V9 de l'équipe (25/11) avec les décisions des **29 et 30/11**. Montants en M€ par an.
> Ce résumé sert de règle au simulateur : la section 10 dit comment chaque point y est appliqué.

---

## 1. Le problème

TECHNOPUCE (fictive, 2,2 Md€ de CA, PFO 300 M€) dépense **70 M€ par an** en transport :

- 30 M€ de douane et de frais postaux ;
- 40 M€ de transport et de logistique : international 18, sécurisé 9, domestique 8, express 4, logistique 1.

La production est faite à la commande (MTO), donc l'avion a longtemps été la règle.

**Problématique.** Réduire ce coût sans dégrader les délais, la conformité ni l'empreinte carbone.

Le sujet impose trois chantiers :

| Chantier | Flux | Volume |
|---|---|---|
| A · Afrique (+ Moyen-Orient) | Shanghai → 24 pays, cartes SIM | 685 t, 900 envois/an, 761 kg/envoi, 2 722 €/envoi (3,58 €/kg) |
| B · Londres | Singapour → Heathrow, cartes bancaires, convoi BRINKS | 360 t, 104 vols de 3,5 t, 4 jours max (CIP) |
| C · Inde | Shanghai → 19 villes | 433 t, de 4 à 51 t par ville |

Le diagnostic relève cinq points de friction, F1 à F5 :

- des flux fragmentés ;
- aucun gateway ;
- une dépendance à l'avion, qui pèse 55 % des coûts ;
- un convoi blindé onéreux ;
- aucune unité logistique en Inde.

Les flux Afrique et Inde ne pèsent que **3,84 M€**, soit 9,6 % des 40 M€.

---

## 2. Solution retenue, en une phrase

Deux gateways en Afrique approvisionnés **par la mer**, l'Égypte étant servie **en avion depuis Johannesburg**. Un entrepôt loué à Bhiwandi et exploité par un 3PL, avec **100 % par mer**. Le vol direct conservé vers Londres, avec un emballage scellé. Le tout piloté par le TMS DDS-Shipper et des WMS.

---

## 3. Afrique : deux gateways, puis 24 pays

| Gateway | Pays (schéma révisé 27/11, Égypte ajoutée le 30/11) | t/an | t/départ | Entrée mer | Desserte |
|---|---|---|---|---|---|
| **Brazzaville** (Congo) | 18 : Ghana, Nigeria, RD Congo, Côte d'Ivoire, Kenya, Maroc, Libye, Tanzanie, Mali, Tunisie, Ouganda, Guinée, Cameroun, Bénin, Libéria, Algérie, Congo, Sénégal | 487 | 9,4 | Pointe-Noire, 548 km (30 à 45 j) | Feeders mer depuis Pointe-Noire vers 14 ports ; route vers Douala et Kinshasa ; distribution locale |
| **Johannesburg** (Afrique du Sud) | 6 : Afrique du Sud, Mozambique, Botswana, Zimbabwe, Angola, **Égypte** | 198 | 3,8 | Durban, environ 570 km (22 à 35 j) | Route ; **avion Johannesburg → Le Caire** ; route consolidée Johannesburg → Windhoek → Luanda |

**Les règles du schéma**

- **Tout le volume arrive par mer** aux gateways : Shanghai → Singapour → Le Cap, sans passer par Suez. C'est une décision du 29/11.
- **L'Égypte (45 t) est la seule destination servie en avion depuis un gateway.** Elle arrive par mer à Durban, puis part en avion de Johannesburg vers Le Caire. Le Caire est pressenti comme porte d'entrée du futur relais Moyen-Orient. C'est une décision du 30/11.
- Il y a trois transbordements : Abidjan pour le Mali, Mombasa pour l'Ouganda, Windhoek pour l'Angola.
- La massification fait passer de 900 envois à **104 départs** (2 × 52), soit environ 6,6 t par envoi.

**Les chiffres**

- Le coût passe de 2,45 à **1,78 M€** au central, soit −0,665 (−27 %). En stress, il est de 2,23 M€ (−0,22) ; en scénario favorable, de 1,47 M€ (−0,98).
- Le pont des coûts : 2,08 M€ d'avion sont retirés. En face, 1,42 M€ sont ajoutés :
  - fret maritime : 0,41 ;
  - stock en transit : 0,43 ;
  - manutention : 0,17 ;
  - dernier tronçon : 0,40.
- **Seuil critique** de la part par mer : **28 %** au central et **70 %** en prudent. En favorable, la solution est rentable dès 0 %. Cible : **100 %**.
- Un audit du 30/11 donne une plage défendable de −22 % à −35 %.

**Encore à confirmer**

- Le chiffrage repose sur le rattachement V9 avec l'Égypte à Johannesburg : 16 pays et 424 t pour Brazzaville, 8 pays et 261 t pour Johannesburg. Le schéma révisé compte 18 et 6 pays. Le modèle est à relancer.
- L'Afrique de l'Est est desservie par la mer depuis Pointe-Noire via Le Cap (8 691 km jusqu'à Nairobi). C'est à arbitrer.
- Un vol direct Shanghai → Le Caire coûterait environ 0,14 M€, contre 0,18 M€ en passant par Johannesburg. C'est une variante à étudier.

---

## 4. Inde : Bhiwandi, 3PL, 100 % par mer

- **Site** : Bhiwandi, qui obtient un score de 97. Pune, en plan B, obtient 86, Hyderabad 81, Chennai 75, Nagpur 65 et New Delhi 50. La pondération est de 35 % coût, 25 % délai, 25 % marché et 15 % aérien. Bhiwandi reste premier avec les quatre pondérations testées.
- **Flux** : mer Shanghai → Nhava Sheva (14 à 18 j, 54 conteneurs de 40 pieds par an), puis 60 km en camion jusqu'à Bhiwandi, puis camion express vers les 19 villes. Cela fait un départ par semaine et par ville, soit 988 départs. L'avion ne sert que pour une urgence validée, hors budget.
- **Surface** : le besoin est de 634 m², puis 662 m² à 5 ans. La surface **louée est de 1 400 m²**, le double du besoin, par prudence et non par calcul. La réserve coûte 0,026 M€.
- **Options sur 5 ans** :

  | Option | Coût sur 5 ans | Ouverture |
  |---|---|---|
  | Construire | 1,98 M€ | 12 à 24 mois |
  | Louer et exploiter | 1,37 M€ | 4 à 6 mois |
  | **Louer et confier à un 3PL (retenu)** | **1,33 M€** | 2 à 4 mois |

- **Coût** : il passe de 1,386 à **0,845 M€**, soit **−0,541 (−39 %)** et 1,95 €/kg. Le détail :
  - mer, stock compris : 0,465 ;
  - express : 0,130 ;
  - loyer : 0,050 ;
  - 3PL : 0,16 ;
  - WMS : 0,04.
- **La mer fait le projet** : sans bateau, le gain tombe à 0,03 M€. En stress, il reste 0,41 M€. Le gain selon la surface louée (à 100 % de mer) :

  | Surface | 700 m² | 1 000 m² | 1 400 m² | 1 800 m² | 2 000 m² |
  |---|---|---|---|---|---|
  | Gain | 0,576 | 0,565 | 0,541 | 0,526 | 0,509 |

---

## 5. Londres

- Le vol direct est conservé (4 jours maximum). La sécurité passe par l'emballage : scellé électronique, suivi GPS et **véhicule non blindé accompagné** au lieu du convoi BRINKS.
- Condition : l'accord de **VISA/MasterCard** (risque R6).
- **Le gain n'est pas chiffré**, car le coût BRINKS n'est ni dans le sujet ni public. Repère : 1 000 € économisés par vol valent 0,10 M€ par an. Le suivi électronique coûte 175 à 385 US$ par vol (IAG Cargo).

---

## 6. Budget

| Ligne | Avant | Après (central) |
|---|---|---|
| Douane | 30,00 | 30,00 |
| Transport international | 18,00 | 16,38 (Afrique −0,665, Inde −0,541, reclassement −0,41) |
| Transport sécurisé | 9,00 | 9,00 (Londres non chiffré) |
| Domestique · express | 8,00 · 4,00 | inchangés |
| Logistique | 1,00 | 1,41 (reclassement, effet nul sur le total) |
| **Total** | **70,00** | **68,79** |

| | Stress | **Central** | Favorable |
|---|---|---|---|
| Gain | 0,63 | **1,21** | 1,54 |
| Budget | 69,38 | **68,79** | 68,46 |
| Part des 70 M€ | 0,9 % | 1,7 % | 2,2 % |
| Part des 40 M€ | 1,6 % | 3,0 % | 3,9 % |

Lecture des scénarios :

- Le stress donne 68,55 M€ hors coût financier du stock. La marge sous le plafond est d'au moins 0,62 M€.
- Le gain représente 0,40 % du PFO.

Plusieurs gains ne sont pas comptés :

- Londres ;
- la négociation : un point de remise sur une assiette de 15,55 M€ vaut 0,16 M€ ;
- la douane ;
- les frais documentaires par envoi, entre +0,08 et +0,24 M€.

Ce qui joue à la baisse :

- trois paramètres jugés favorables par l'audit, pour environ −0,28 M€ ;
- une lecture du tarif Afrique à 4,54 €/kg, à trancher, qui ajouterait 0,56 M€.

**Formule du simulateur** : budget = 70 + ΔAfrique + ΔInde. Londres n'y est pas compté, et la ligne logistique est un reclassement qui ne s'ajoute pas.

---

## 7. Garde-fous, déploiement, indicateurs

**Négociation**

- Contrats cadres avec SDV, Kuehne-Nagel et UTI.
- **Plafond de 3,58 €/kg par liaison**.
- Remise de groupage : 15 % en Afrique, 10 % en Inde (hypothèse de l'équipe).
- Purchase Simulation tool du TMS.
- Matrice RACI entre Achat, Transport, Logistique et Direction générale.

**Vagues de déploiement**

| Vague | Périmètre | Condition de passage |
|---|---|---|
| 0 | Préparation : appel d'offres 3PL, contrats, demande VISA/MasterCard | Offres reçues et comparées |
| 1 | **Johannesburg**, 6 pays, 198 t, dont l'Égypte en avion | Gain confirmé (−38 % en modèle) ; délais Durban tenus |
| 2 | **Inde** | Contrôle du €/kg au 3e mois |
| 3 | **Brazzaville**, 18 pays, 487 t | Coût sous le plafond ; délais par pays tenus |
| 4 | **Londres** | Accord VISA/MasterCard |
| 5 | **Relais** : Accra (265 t), Afrique du Nord (121 t), Moyen-Orient via Le Caire | Volumes connus |

**Indicateurs**

| Indicateur | Cible |
|---|---|
| Part par mer Afrique | **100 %**, alerte sous **70 %** |
| Part par mer Inde | **100 %** |
| Coût par liaison | ≤ 3,58 €/kg |
| Départs hebdomadaires tenus | 100 % |
| Livraisons dans le délai (Inde) | ≥ 98 % |
| Exactitude du stock | ≥ 99,9 % |
| Mise en stock | < 48 h |
| Pertes | ≤ 0,1 % |
| Singapour → Heathrow | ≤ 4 jours |
| CO2e | ≤ 4,9 kt par an |

---

## 8. Risques (registre R1 à R12)

| Réf. | Risque | Prob. · Impact | Parade |
|---|---|---|---|
| R1 | Congestion du terminal de Durban (navires détournés vers Ngqura le 18/11) | Élevée · **Élevé** | Suivi des escales, air consolidé par Johannesburg en secours (hors budget), second port |
| R2 | Mer Rouge et Bab el-Mandeb | Moyenne · Moyen | Schéma sans Suez (Le Cap, océan Indien) |
| R3 | Délai MTO allongé par la mer | Élevée · Élevé | Stock de sécurité de 7 j, commandes planifiées, avion Johannesburg → Le Caire et secours |
| R4 | Dépendance au 3PL et à son WMS | Moyenne · Élevé | Contrat résiliable à 12 mois, données propriété de Technopuce |
| R5 | Vol ou perte de cartes | Faible · Élevé | Zone sécurisée de 60 m², scellés, entrepôt sous douane |
| R6 | Refus de VISA/MasterCard | Moyenne · Moyen | BRINKS conservé ; aucun gain de Londres compté |
| R7 | Dérive des tarifs et du change | Moyenne · Moyen | Plafond 3,58 €/kg, contrôle au 3e mois |
| R8 | Entrepôts sous douane à équiper | Moyenne · Moyen | Prérequis de mise en œuvre |
| R9 | Moyen-Orient : volumes inconnus | Élevée · Faible | Liaison aérienne Johannesburg → Le Caire dès le départ |
| R10 | Restrictions d'import Chine → Inde | Moyenne · Élevé | Entrepôt sous douane, veille réglementaire |
| R11 | Droits de douane, sanctions, contrôles export | Moyenne · Élevé | Sortie bloquée sans déclaration |
| R12 | Détroits de Malacca et d'Ormuz | Faible · Moyen | À rejouer dans l'outil |

---

## 9. Carbone (livrable 8)

| Flux | Avant (t CO2e) | Après | Variation |
|---|---|---|---|
| Afrique | 8 497 | 498 | −94 % |
| Inde | 2 150 | 132 | −94 % |
| Londres | 4 238 | 4 238 | 0 % |
| **Total** | **14 885** | **4 867** | **−67 %** |

- 1 118 t sont reportées vers la mer.
- L'avion ne porte plus que 27 % du tonnage (Londres et l'Égypte), mais 93 % des émissions.
- **L'Égypte représente 63 % des émissions africaines cibles** pour 7 % du tonnage. Par mer, elle émettrait 8 à 12 t (arbitrage ouvert).
- Chaque tranche de 10 % du volume Afrique qui repasse en avion ajoute 800 t.
- Pour 2030 (volumes × 1,5, objectif ≤ 7 443 t) :
  - avec seulement l'Inde à 100 % par mer, l'objectif est tenu de justesse, à +133 t ;
  - avec en plus le paquet Londres (emballage allégé de 10 %, convoi électrique), la marge passe à +777 t.

---

## 10. Ce que cela change dans le simulateur

| Règle du dossier | Application dans l'outil |
|---|---|
| Baseline = dossier du 30/11 (central 68,79 M€) | `reference/baseline.json` réaligné ; `npm run check` vérifie les nouveaux chiffres clés |
| Afrique 100 % mer jusqu'aux gateways, dans tous les scénarios | Curseur « part par mer Afrique » de 0 à **100 %** ; les trois scénarios sont à 100 % |
| Seuil critique 28 % (central) et 70 % (prudent) | Point mort recalculé par le moteur, alerte sous le seuil |
| Égypte rattachée à Johannesburg, **seule liaison aérienne** depuis un gateway | Carte : mer Shanghai → Durban, puis **avion Johannesburg → Le Caire** ; Alexandrie n'est plus desservie |
| Modèle de coûts : rattachement V9 + Égypte à Johannesburg (424 / 261 t) | `export_model7.py` applique les décisions des 29 et 30/11 au modèle V7 sans toucher à ses formules |
| Inde 100 % par mer, gain 0,541 M€ | Courbes Inde du dossier prolongées au point à 100 % ; surface à 100 % de mer |
| Indicateurs : mer Afrique 100 % (alerte 70 %), Inde 100 %, CO2e ≤ 4,9 kt | Registre des indicateurs et corpus de la cellule de crise mis à jour |
| Risques R1, R3 et R9 révisés | Matrice des risques et corpus mis à jour |
