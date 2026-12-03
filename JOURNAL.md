# Journal

## Phase 1 · socle et cœur (27/11/2026)

### Décisions
- **Dépôt** : git propre au dossier `Ms_Technopuce/` (le dépôt parent était le dossier personnel), remote `adamsabor/MsTechnopuce`.
- **Fichiers de référence** : `baseline.json`, `check.json` et `model7.py` sont dans `reference/`. Le dossier V9 n'est pas modifié.
- **Modèle V7** : le simulateur n'exécute pas de Python. `scripts/export_model7.py` (`npm run export:model7`) écrit `reference/model7_export.json` :
  - le coût Afrique de 0 à 80 % de mer, par pas de 5 %, au total et par gateway ;
  - le point mort (24,6 %) ;
  - les écarts Afrique et Inde des 3 scénarios.
- **Correspondance des scénarios** : favorable = `ambitieux`, stress = `prudent`. Recalculés : 69,06 et 70,13, comme dans le dossier, ce qui ferme la question des deltas Inde (−0,376 et −0,196).
- **Scénario central** : il reprend le réglage V9 (écart Inde 0,335 du dossier) et non l'arrondi du modèle (0,3345), pour que le pont 70 − 0,09 − 0,34 = 69,57 tombe juste à l'écran.
- **Leviers Inde** : le dossier donne deux courbes à une dimension (mer à 1 400 m², surface à 60 %). Le gain combiné vaut gain(mer) + [gain(surface) − gain(1 400)]. Hypothèse : la surface ne touche que les coûts fixes et la mer que les variables. C'est exact aux points du dossier.
- **Bornes** : curseurs limités à l'étendue des points connus (mer 0–80 %, surface 700–2 000 m²). Pas d'extrapolation.
- **Couleur** : un seul accent (#1B5FC1). Le rouge (#B42318) ne sert qu'au franchissement d'un seuil (mer Afrique < 25 %, budget > plafond).
- **Conteneurs / an** : tonnage par mer ÷ 8 t (hypothèse `CONT_T` du modèle), badge Simulateur.
- **Arrondi** : demi vers l'extérieur avec tolérance binaire (−0,335 → −0,34).

### Fait
- Vite 6, React 18, TS, Tailwind 4.1, Framer Motion, ECharts (rendu SVG, import modulaire), zustand. Polices embarquées (@fontsource), tout fonctionne hors ligne.
- `src/engine.ts` : fonctions pures, interpolation bornée. `src/copy.ts` : textes du copilote sur gabarits.
- `npm run check` : 10/10.
- Vue d'ensemble :
  - grand chiffre animé ;
  - scénarios Favorable / Central / Stress ;
  - fourchette du dossier avec plafond ;
  - pont budgétaire ;
  - 3 cartes de flux ;
  - titre de page qui suit le scénario.
- Leviers :
  - 3 curseurs accessibles au clavier, double-clic pour revenir à V9, baseline en filigrane (anneau pointillé, barres fantômes du pont) ;
  - budget recalculé en direct, lecture rédigée par gabarit ;
  - courbe du levier actif avec les points du dossier et le seuil.
- Raccourcis : 1–4 pour les onglets, R pour revenir à la baseline.

### Revue visuelle (captures à 1 440 et 1 280 px)
- Corrigé : arrondi Inde (−0,33 → −0,34), libellé vertical du seuil dans le graphique, graduations Y (1,86 → pas de 0,2), axe X coupé (« 2 000 m »).
- Corrigé : en stress, le titre affirmait « sous le plafond » ; la pastille disait « au-dessus le » ; l'indicateur s'appelait « gain » alors que la valeur était négative.
- Retiré : flou de la barre du haut (proche du glassmorphism interdit).

### Pour la phase 2
- `model7_export.json` contient déjà, par pays : km, mode, aéroport, port, coût. Les coordonnées sont dans `reference/model7.py` (liste `C`) : à exporter pour la carte.
- Le bundle fait plus de 500 kB (ECharts + Framer). À découper quand deck.gl et MapLibre arriveront.

## Phase 2 · carte (27/11/2026)

### Décisions
- **Fond hors ligne** : MapLibre sans tuiles ni glyphes ; pays Natural Earth 1:50m (`world-atlas`), chargés depuis le bundle. Océan #E8EDF3, terres blanches, pays destinataires teintés selon leur tonnage (couche Pays).
- **Géographie** (`src/geo.ts`) :
  - coordonnées publiques des sites et des 19 villes ;
  - aéroports des 24 pays repris de `model7.py` (désormais exportés) ;
  - routes maritimes par points de passage réels (détroit de Taïwan, Malacca, sud du Sri Lanka, sud de Madagascar, cap de Bonne-Espérance), lissées en Catmull-Rom.
- **Flux** (`src/flows.ts`) :
  - géométrie calculée une seule fois ;
  - tonnages tirés des leviers : mer = part × tonnage des gateways (216 t JNB, 469 t BZV, 433 t Inde), avion = le reste, dernier tronçon = tonnage du pays ou de la ville ;
  - mode du dernier tronçon Afrique selon le modèle V7 ;
  - Londres : 360 t en avion.
- **Rendu** :
  - deck.gl via `MapboxOverlay` ;
  - épaisseur = 0,9 px + 0,032 px par tonne (plafond 14 px) ;
  - mer en accent, air en ardoise, route en gris ;
  - une impulsion `TripsLayer` par liaison, plus lente sur mer (9 s) qu'en avion (3,6 s) ;
  - animation coupée si `prefers-reduced-motion`.
- **Libellés** : le `CollisionFilterExtension` de deck.gl n'affiche rien en mode superposé. Je l'ai remplacé par un placement maison (`components/labels.ts`) :
  - glouton, par priorité (sites, puis tonnage) ;
  - 4 positions candidates ;
  - les points et les panneaux de la carte comptent comme obstacles ;
  - un site peut recouvrir un petit point de destination s'il n'a pas d'autre place ;
  - recalcul à chaque mouvement de la carte.
- **Tiroir** (`src/sites.ts`) : chaque chiffre porte son origine. Une valeur qui dépend des leviers est « D » au réglage V9 et « Simulateur » ailleurs.
- **Caméra** : vues Monde, Afrique et Inde. Le tiroir ne recadre plus la carte ; si le site sélectionné est caché, la carte se recentre à l'horizontale.

### Revue visuelle (captures à 1 440 et 1 280 px)
- Corrigé : carte vide, car `.maplibregl-map` imposait `position: relative` et écrasait `absolute inset-0`.
- Corrigé : libellés absents avec le filtre anti-collision, puis superposés sans lui ; ensuite « Johannesburg » masqué par les points voisins.
- Corrigé : arcs aériens Shanghai → Afrique qui traversaient l'Inde (courbure inversée, ils passent maintenant au-dessus de l'océan Indien).
- Corrigé : à l'ouverture du tiroir, la carte dézoomait et cachait le site sélectionné ; le déplacement vers l'est était aussi bloqué (`renderWorldCopies`).

### Pour la phase 3
- La carte est chargée à part (`lazy`) : environ 480 ko gzip, plus 233 ko pour les pays.
- Pour rejouer R1 (Durban) et R2 (mer Rouge) sur la carte : `ROUTES_MER` et `GEOMS` permettent de griser ou dévier une route.

## Phase 3 · disruption et effet « wow » (27/11/2026)

### Décisions
- **Amplitudes des chocs** : non fournies. Tous les paramètres de R1, R2 et R7 démarrent `[à fixer]`, avec le badge Simulateur une fois saisis. Les résultats sont masqués tant que tout n'est pas fixé et validé. Modifier un paramètre annule la validation.
- **Moteur des chocs** (`src/disruption.ts`, fonctions pures). Chaque plan est chiffré avec le dossier, le modèle V7 et les paramètres saisis :
  - **R1, Durban congestionné** :
    - « Air consolidé par Johannesburg » (dossier) : écart du coût de la gateway JNB entre 0 % de mer et le réglage, sur la durée du choc ;
    - « Maintenir la mer » : tonnage par mer × jours de retard × coût de portage (carte 0,50 € × 100 000/600 cartes par kg × 8 % / 365) ; signale l'allongement du délai client (R3) ;
    - « Second port d'entrée » : n.c. (non qualifié dans le dossier).
  - **R2, mer Rouge** :
    - « Garder le Cap et l'océan Indien » (dossier) : hausse saisie × fret maritime annuel aux tarifs Marché 2026 ;
    - « Basculer en avion » : courbes Afrique et Inde ramenées à 0 % de mer.
  - **R7, tarifs et change** :
    - hausse des tarifs × fret (Afrique + avion et mer Inde), plus baisse de l'euro × postes Inde en roupies (livraison, loyer, 3PL, WMS = 0,38 M€) ;
    - « Contrôle au 3e mois » (dossier) : exposition limitée à 13 semaines, avec l'hypothèse affichée d'un retour au niveau V9 ;
    - nombre de pays au-dessus de 3,58 €/kg, avant → après (le modèle V7 en compte déjà 13).
- **Petits montants** : affichés en k€ sous 0,1 M€. Les chocs sont petits à l'échelle de 70 M€ : c'est un résultat, pas un défaut.
- **Barre Ctrl/⌘ K** (`src/parser.ts`) :
  - analyseur à mots-clés hors ligne ;
  - lit le risque, la semaine de début (S10), la durée (semaines ou mois), les jours de retard et les pourcentages ;
  - sert aussi à naviguer et aux actions (présenter, comparer, enregistrer, baseline) ;
  - point d'extension LLM prévu : il renverrait le même objet `Commande`.
- **Comparer** : baseline V9, jusqu'à 4 réglages enregistrés (gardés dans le navigateur, sans erreur si le stockage est indisponible) et le réglage en cours. Le plus bas est signalé ; on peut charger, renommer ou supprimer un réglage.
- **Présentation** : 6 étapes plein écran (constat, Afrique, Inde, Londres, budget, déploiement), sur la baseline V9 du dossier.
- **Non fait** : widgets déplaçables (cités dans CLAUDE.md, absents du prompt de phase 3).

### Parcours de soutenance au clavier (≈ 5 min)
1. `P` : présentation, `→` × 5 (constat → déploiement), `Échap`.
2. `1` : vue d'ensemble ; souris sur Favorable / Stress pour la fourchette.
3. `2` : carte ; curseur Afrique au clavier (Tab puis ←), clic sur Brazzaville, `Échap`.
4. `3` : leviers ; `→` sur un curseur, `S` pour enregistrer, `R` pour revenir à V9.
5. `⌘K` : « Durban congestionné 6 semaines à partir de S10, retard 12 jours », `Entrée`, puis Tab jusqu'à « Valider », `Entrée`.
6. `C` : comparer les réglages.

### Revue visuelle
- Corrigé : montants illisibles (+0,002 M€ → +2 k€), phrase « 69,57 M€ 0,00 M€ ».
- Corrigé : l'indicateur R7 attribuait au choc 16 pays au-dessus du plafond, dont 13 l'étaient déjà (affichage avant → après).
- Corrigé : titre de présentation non sourcé (« presque tout par avion »).
- Vérifié : l'écran Comparer vide sur une capture venait de l'outil de capture (DOM et opacité corrects).

## Itération 4 · carte réaliste et pilotage intégré (27/11/2026)

Demande : tracés réalistes « type Waze », légendes plus parlantes, carte plus spectaculaire et compréhensible, leviers intégrés à la carte.

### Décisions
- **Tracés réels précalculés** (`scripts/build_routes.py`, exécuté une fois hors de l'application, résultat embarqué dans `src/data/routes.json`, 24 ko) :
  - mer : réseau maritime mondial du paquet `searoute` (Shanghai → Durban 12 943 km, → Pointe-Noire 17 599 km, → Nhava Sheva 8 782 km) ;
  - route : plus court chemin sur les routes Natural Earth 1:10m (domaine public). Contrôle : Durban → Johannesburg = 570 km, la valeur du dossier ;
  - Brazzaville → Kinshasa : il n'y a pas de pont, la traversée du fleuve est tracée en ligne directe.
- **Avion** : arcs de grand cercle. Comme le pointillé de deck.gl disparaît sur les traits épais, les tirets sont découpés géométriquement (320 km pleins sur une période de 520 km).
- **Style « Waze »** :
  - mer et route liserées de blanc, avion en tirets ;
  - pastilles navire, avion et camion animées et orientées selon le cap (navire lent, avion rapide) ;
  - bulles de transit sur les liaisons principales (mode · tonnage · délai, avec leur origine : D, H ou S) ;
  - camions de distribution affichés seulement en vue rapprochée.
- **Lisibilité** :
  - survol = la chaîne logistique est isolée, le reste s'estompe ;
  - clic sur un tracé = tiroir « liaison » (tonnage, distance, transit, tarif, rapport mer/avion) ;
  - légende en bandeau explicite (modes, épaisseur, symboles), repliable ;
  - la taille du point Bhiwandi suit la surface louée.
- **Aujourd'hui / Nouveau schéma** : bascule qui montre les vols directs actuels (24 pays, 19 villes, convoi BRINKS) face au réseau consolidé. Les sites futurs sont masqués en mode « Aujourd'hui ».
- **Choc sur la carte** : un choc R1 ou R2 validé dans Disruption s'affiche (halo pulsé, tronçon en rouge, bandeau « Choc actif »).
- **Leviers fusionnés dans la carte** : panneau de pilotage à gauche (budget, pont, 3 curseurs, lecture, courbe repliable, Enregistrer et Baseline). La navigation passe à 3 onglets (1 Vue d'ensemble, 2 Carte et leviers, 3 Disruption). L'ancienne adresse `#/leviers` redirige vers la carte.

### Revue visuelle
- Corrigé : pointillé invisible sur les traits épais (tirets géométriques), légende qui masquait l'Afrique australe (bandeau), cadrage « Monde » qui coupait Durban (recadrage au redimensionnement tant que l'utilisateur n'a pas bougé la carte), camions agglutinés sur l'Inde, axe du pont compact qui se chevauchait, libellés tronqués dans le panneau.

### Parcours de soutenance (mis à jour)
`P` présentation → `1` vue d'ensemble → `2` carte : « Aujourd'hui » puis « Nouveau schéma », curseurs à gauche, survol et clic sur une liaison → `⌘K` choc Durban → `3` Disruption → `2` le choc apparaît sur la carte → `C` comparer.

## Itération 5 · schéma des flux Afrique révisé (27/11/2026)

Demande de l'équipe : refaire la carte animée selon le schéma Afrique revu (modes, ports de transbordement, destinations finales).

### Décisions
- **Source unique** : `reference/schema_flux_afrique.json`, qui décrit les liaisons seulement (nœuds, couloirs maritimes, chaîne par pays), sans aucun chiffre. Il est lu par l'application (`src/schemaAfrique.ts`) et par `scripts/build_routes.py`.
- **Gateway Congo (hub principal, 19 pays)** :
  - feeders maritimes depuis Pointe-Noire, puis route locale :
    - côte ouest et Méditerranée : Lagos, Cotonou, Tema, Abidjan, Monrovia, Conakry, Dakar, Tanger Med, Alger, Radès, Tripoli, Alexandrie ;
    - côte est, par Le Cap : Dar es Salaam, Mombasa ;
  - route depuis Brazzaville : Douala (Cameroun, 1 672 km), Kinshasa (RD Congo, traversée du fleuve) ;
  - distribution locale : Congo.
- **Gateway Johannesburg (5 pays)** : tout par la route vers Gaborone, Harare et Maputo ; route consolidée Johannesburg → Windhoek → Luanda pour l'Angola ; distribution locale en Afrique du Sud.
- **Transbordements visibles** : losange noir et libellé « … transbordement vers … ».
  - Abidjan : Mali, par la route Abidjan → Bamako (1 120 km) ;
  - Mombasa : Ouganda, par Mombasa → Nairobi → Kampala ;
  - Windhoek : relais routier vers l'Angola.
- **Tronçons fusionnés** : quand plusieurs pays empruntent le même couloir (côte ouest, Mombasa → Nairobi), un seul trait cumule leurs tonnages du dossier. Le survol d'un pays ou d'un tronçon isole tout son trajet depuis Shanghai.
- **Pointe-Noire ⇄ Brazzaville** : liaison dans les deux sens. Montent à Brazzaville les arrivées mer pour le Congo, la RDC et le Cameroun ; redescendent vers Pointe-Noire les arrivées avion destinées aux feeders. Les deux sont animés.
- **Tracés** : `searoute` escale par escale (couloir ouest 11 779 km de Pointe-Noire à Alexandrie, couloir est 8 227 km) et routes Natural Earth. Les liaisons port → ville de moins de 40 km sont en ligne directe. Les tracés Inde et Durban sont inchangés (vérifié octet par octet).

### Chiffres et rattachement
- Aucun chiffre du dossier modifié ; `npm run check` donne 10/10.
- Quatre pays changent de gateway : Kenya, Tanzanie et Ouganda passent de Johannesburg au Congo ; l'Angola fait le chemin inverse.
- La carte suit le nouveau rattachement : 532 t pour le Congo, 153 t pour Johannesburg, contre 469 t et 216 t dans le dossier.
- Les coûts V9 et V7 restent ceux du dossier. Ils ont été calculés sur l'ancien rattachement et avec l'ancien dernier tronçon (souvent l'avion). Le tiroir de chaque gateway et de chaque pays le signale.
- La page Disruption garde la base du dossier : son calcul de coût dépend des courbes V7.

### Revue visuelle
- Corrigé :
  - cadrage Afrique qui coupait la Méditerranée sous la barre des couches ;
  - bulles de transbordement qui masquaient la route Abidjan → Bamako (remplacées par les libellés des losanges) ;
  - sélecteur Monde / Afrique / Inde qui chevauchait les couches quand le tiroir est ouvert.

## Itération 6 · système de scénarios (27/11/2026)

Demande : remplacer les réglages libres par des scénarios établis, montrer leurs différences sur la carte, et ne garder que des curseurs pertinents.

### Décisions
- **Scénarios** :
  - Aujourd'hui (envois directs, 70,00 M€, budget du sujet) ;
  - les trois scénarios du modèle V7 de l'équipe : Stress / prudent (70,13 M€), Central = dossier V9 (69,57 M€) et Favorable / ambitieux (69,06 M€).
  - Chaque scénario est un jeu complet de leviers, `PRESETS` dans `src/engine.ts`. Choisir un scénario charge ses leviers partout : carte, Vue d'ensemble, Disruption, Comparer.
- **Comparaison sur la carte** : « Comparer sur la carte avec… ».
  - Le scénario de référence est dessiné en gris sous les flux.
  - Entre deux scénarios du nouveau schéma, les bulles montrent les écarts de tonnage (ex. « Mer −80 t/an vs Central »).
  - Le panneau ajoute un tableau d'écarts : budget, coût Afrique, coût Inde, tonnage par mer, point mort.
  - Quand on personnalise, la comparaison avec le scénario de départ s'active d'elle-même.
- **Personnalisation** : 9 curseurs pertinents, en deux groupes repliables.
  - Choix logistiques : part par mer Afrique, part par mer Inde, surface de Bhiwandi.
  - Hypothèses de marché du modèle V7 : prix du fret maritime, remise du contrat aérien, tarifs régionaux, coût de passage au hub, valeur d'une carte en stock, coûts fixes de Bhiwandi (loyer + 3PL + WMS).
  - Le loyer seul a été écarté (±0,007 M€) au profit des coûts fixes complets (0,21 → 0,32 M€).
  - Chaque curseur est borné aux valeurs favorable → stress du modèle et porte des repères cliquables. Il affiche son effet sur le budget par rapport au scénario de départ.
- **Moteur** :
  - `scripts/export_model7.py` exporte les valeurs des hypothèses par scénario et les écarts de coût Afrique au central, pour chaque valeur et chaque part de mer (total et par gateway). Le modèle est additif par hypothèse : l'export le vérifie (assertion), et les trois scénarios sont reproduits exactement.
  - Inde : courbes du dossier, plus les écarts du modèle (fret mer rendu et valeur de la carte, proportionnels à la part de mer ; coûts fixes). Pour Stress et Favorable, on part de l'écart du modèle, déplacé de la même façon quand on s'écarte de leurs valeurs.
  - Point mort de la part de mer recalculé avec les hypothèses : 25 % au central (dossier), 66 % en stress, rentable dès 0 % en favorable.
- **Écrans** :
  - l'onglet 2 devient « Scénarios et carte » ;
  - Comparer affiche les trois scénarios et les scénarios personnalisés enregistrés, avec toutes leurs hypothèses ;
  - les réglages déjà enregistrés sont complétés aux valeurs centrales.
- `npm run check` : 10/10. C8 est désormais calculé à partir des leviers des scénarios.

## Itération 7 · cellule de crise : modèle de langue + RAG (27/11/2026)

Demande : faire analyser les perturbations par une IA (Ling 3.2 Flash demandé), avec du contexte et une logique RAG, pour un vrai effet « waouw ».

### Décisions
- **Modèle** :
  - Ling 3.2 Flash n'a plus de version gratuite sur OpenRouter (0,30 $ / 0,90 $ par million de tokens). Choix de l'utilisateur : un modèle gratuit.
  - Par défaut : `nvidia/nemotron-3.5-super-vl:free`, avec en secours `baidu/ernie-5.5-flash-preview:free` puis `google/gemma-4-31b-it:free`.
  - Configurable dans `.env.local` (`OPENROUTER_MODEL`) ; Ling 3.2 Flash reste à une ligne près.
- **Clé côté serveur** : le relais `scripts/ia-proxy.ts` est un plugin Vite, actif en `dev` et en `preview`. La clé `OPENROUTER_API_KEY` ne quitte jamais le serveur et le navigateur ne choisit pas le modèle. Flux SSE relayé tel quel.
- **RAG hors ligne** (`src/ia/`) :
  - corpus de passages citables, écrits depuis les données : registre des risques, chocs rejouables et plans, budget, scénarios V7, gateways, 24 pays avec itinéraires du schéma révisé, transbordements, Inde, Londres, paramètres, KPI, déploiement, arbre de réflexion, état du simulateur ;
  - recherche BM25 avec synonymes métier (grève → congestion, Houthis → mer Rouge, roupie → change…) et bonus pour les noms propres du réseau ;
  - 9 passages retenus, plus 5 toujours fournis : état du simulateur, chocs R1, R2, R7 et KPI.
- **Arbre de réflexion de l'équipe** : transcrit dans `reference/arbre_reflexion.json`. Il est indexé dans le RAG et fourni au modèle, qui indique les nœuds concernés et choisit 2 à 4 indicateurs du dossier à suivre. Cibles, seuils d'alerte, fréquences et sources sont affichés depuis le dossier.
- **Réponse structurée** (schéma JSON strict) : titre, risque R1–R12, gravité, confiance, analyse citée [S#], branches de l'arbre, indicateurs, points touchés, paramètres avec la citation exacte de l'alerte, plan recommandé et justification, questions, signaux.
- **Garde-fous** :
  - montants des plans calculés par le moteur ;
  - chaque chiffre du modèle est cherché dans les sources, l'alerte et le moteur, en tenant compte de l'unité (un pourcentage doit être retrouvé comme pourcentage). Les chiffres non retrouvés sont soulignés ;
  - citations invalides signalées ;
  - le moteur vérifie le plan recommandé : « le moteur confirme » ou « à arbitrer » ;
  - les amplitudes lues sont à valider par l'équipe (« Valider et chiffrer le choc ») ;
  - si la clé manque ou si le modèle échoue : repli par mots-clés, avec le RAG et une correspondance fixe risque → branches, indicateurs et points.
- **Effet domino** : propagation calculée par le code dans le réseau (schéma révisé). Un port d'escale fermé ne bloque pas les navires qui continuent leur route. « Voir sur la carte » fait pulser les points touchés, colore la chaîne en rouge et estompe le reste.
- **Barre de commande** : un texte long propose « Analyser cette alerte dans la cellule de crise ».
- Testé de bout en bout avec un faux OpenRouter local (réponse en flux) et en mode hors ligne. `npm run check` : 10/10.

### Essais réels avec la clé OpenRouter (27/11/2026)
- Nemotron 3.5 Super avec raisonnement : 40 s, 6 000 tokens de réflexion et aucune réponse. Raisonnement désactivé (`reasoning.enabled = false`) : 5 à 7 s, JSON valide.
- ERNIE 5.5 Flash : 5,5 s et une analyse plus riche (9 citations contre 3). Il passe en premier ; Nemotron prend le relais s'il est saturé. Gemma 4 est souvent saturé (erreur 429).
- Alertes testées :
  - Durban → R1 (S48, 3 semaines, 14 j, plan air) ;
  - mer Rouge → R2 (8 semaines, +35 %, plan cap confirmé par le moteur) ;
  - roupie → R7 (+5 %, −7 %, durée laissée à fixer).
- Confiance ramenée entre 0 et 1 : un modèle a répondu sur 5.

## Itération 8 · matrice des risques (27/11/2026)

Retour : taper une alerte n'est pas ergonomique. Choix de l'utilisateur : une matrice des risques.

- **Matrice probabilité × impact** des 12 risques du registre, placés selon le dossier. Repères : chiffrable par le moteur (R1, R2, R7) et déjà analysé.
- **Un risque + une intensité = une crise** :
  - fiche du risque (parade, statut, sources du dossier) ;
  - trois boutons : modérée, forte, extrême ;
  - le modèle imagine une dépêche fictive plausible (mission « génération »), puis l'analyse comme une alerte réelle avec le RAG, l'arbre de réflexion et les indicateurs. Le moteur chiffre et propage.
- **Dépêche marquée « crise simulée · fictive »**. Ses amplitudes sont des hypothèses à valider par l'équipe. Le contrôle des chiffres accepte les chiffres du scénario dans l'analyse, mais pas ailleurs.
- **Hors ligne** : dépêche type sans chiffre et amplitudes « à fixer ».
- **Saisie libre d'une alerte réelle** : conservée, repliée sous la matrice.
- **Étapes en bandeau horizontal** ; défilement automatique vers le résultat.
- Essais réels :
  - R1 forte : 4 semaines, 28 j, plan air ;
  - R7 modérée : +12 % / −8 %, plan contrôle confirmé par le moteur ;
  - R10 extrême : non chiffrable, effet domino sur Nhava Sheva, Bhiwandi et 19 villes.
  - Durée 6 à 21 s selon la disponibilité des modèles gratuits.
- **Glisser-déposer dans la matrice** : on déplace un risque pour le recoter (probabilité × impact). Le dossier n'est pas modifié :
  - la case d'origine reste en pointillés et la fiche affiche « Simulateur », la cotation du dossier et « rétablir » ;
  - cotations gardées dans le navigateur (`technopuce.cotations.v1`) ; bouton « Cotations du dossier » ;
  - la cotation recotée est transmise au modèle, qui en tient compte pour la gravité et le ton.

## Itération 9 · historique et prévisions (27/11/2026)

Suggestion du professeur : alimenter l'IA par des données historiques (CSV) pour des prédictions. Choix de l'utilisateur : des sources publiques réelles.

- **Données** (`reference/historique/`), toutes sourcées avec lien :
  - `evenements.csv` : 11 perturbations réelles, 2020–2026 :
    - production en Chine : Wuhan 2020, Shanghai 2022 ;
    - Suez (Ever Given) 2021 ;
    - KwaZulu-Natal : émeutes et N3 fermée en 2021, cyberattaque Transnet en 2021, inondations en 2022, grève Transnet en 2022, congestion de Durban en 2023 ;
    - licences d'importation en Inde, 2023 ;
    - mer Rouge depuis décembre 2023 ;
    - frontière du Mozambique, 2024.
  - Durées, attentes et hausses de fret relevées dans les sources ; la fin de la crise de la mer Rouge est marquée « non vérifiée ».
  - `change_mensuel.csv` : moyennes mensuelles BCE EUR/INR, ZAR, CNY, USD, de 2015-01 à 2026-10 (`scripts/maj_change_bce.py`).
  - `saisonnalite.csv` : nouvel an chinois 2015–2027, mousson indienne, saison cyclonique du sud-ouest de l'océan Indien.
- **Statistiques calculées par le code** (`src/historique/donnees.ts`) :
  - par groupe : épisodes, fréquence annuelle, probabilité de base sur 12 mois (Poisson), durées médiane et maximale, attente maximale ;
  - change : variations de l'euro sur 3 mois (médiane, 9 sur 10, pire) et volatilité.
- **Prévision par l'IA** (`src/historique/prevision.ts`) : le modèle reçoit l'historique [H#], les statistiques, la saisonnalité, le change et le dossier [S#]. Pour 7 groupes (R1, R2, R7, R10, R12, production Chine, risque pays Afrique), il rend :
  - une probabilité sur 12 mois (écart de plus de 15 points à la base à justifier) ;
  - un profil de vigilance mois par mois, les mois critiques et l'intensité attendue ;
  - une justification citée et des signaux précurseurs.
  - Chiffres contrôlés ; repli hors ligne sur la base et la saisonnalité.
- **Écran Historique** (onglet 4) :
  - frise depuis 2020, avec les 12 mois de vigilance prévue projetés sur le même axe ;
  - fréquences observées et courbe de change BCE ;
  - cartes de prévision avec base et écart ;
  - « Recoter la matrice des risques » : passe les probabilités prévues dans la matrice de Disruption, ou confirme les cotations du dossier ;
  - import CSV de l'équipe et modèle CSV téléchargeable.
- **Lien avec la cellule de crise** : les événements historiques sont indexés dans le RAG. Les crises générées calibrent leurs amplitudes sur les précédents réels (modérée ≈ médiane, extrême ≈ maximum observé).
- **Essai réel (ERNIE 5.5 Flash, 12 s, 35/35 chiffres retrouvés)** :
  - R1 Durban à 70 % (base 52 %), critique en novembre-décembre 2026 ;
  - production Chine en pic autour du nouvel an chinois 2027 ;
  - la prévision confirme les probabilités du dossier pour les 5 risques du registre.

## Itération 10 · Réalignement sur le dossier technique du 30/11/2026

- **Résumé du dossier** : `docs/RESUME_DOSSIER_TECHNIQUE.md` (problème, solution, Afrique, Inde, Londres, budget, garde-fous, risques, carbone, et ce que cela change dans l'outil).
- **Décisions appliquées** :
  - Afrique 100 % par mer jusqu'aux gateways, dans les trois scénarios ;
  - Égypte rattachée à Johannesburg : mer jusqu'à Durban, puis avion Johannesburg → Le Caire. C'est la seule liaison aérienne depuis un gateway ;
  - Inde 100 % par mer (Nhava Sheva puis camion).
- **Modèle** : `export_model7.py` applique ces décisions au modèle V7 sans toucher à ses formules. Il retrouve le dossier :
  - Afrique 1,78 / 2,23 / 1,47 M€ ;
  - seuils 28 % et 70 % ;
  - budget central 68,79 M€.
  - La courbe est exportée de 0 à 100 % de mer.
- **Baseline** (`reference/baseline.json`) :
  - budgets 68,79 / 69,38 / 68,46 ;
  - Afrique 2,45 → 1,78 ; Inde 1,386 → 0,845 ;
  - courbes Inde à 100 % ;
  - gateways 18 / 6 pays (chiffrage 16 / 8) ;
  - Égypte, risques R1 / R3 / R9, indicateurs (mer 100 %, alerte 70 %, CO2e), vagues, bilan carbone.
- **Contrôle** : `npm run check` vérifie les 10 chiffres clés du 30/11 (10/10).
- **Inde, stress et favorable** : le dossier recalcule l'Inde à partir de la V9 (+0,21). Le modèle seul donne 69,39 / 68,45 ; l'outil se cale sur les budgets publiés, soit environ 0,01 M€ d'écart, signalé comme point ouvert.
- **Carte** :
  - arc avion Johannesburg → Le Caire (45 t) ;
  - Alexandrie retirée du couloir maritime ouest ;
  - la congestion de Durban se propage désormais jusqu'au Caire.
- **Écrans** :
  - textes « V9 » remplacés par « dossier du 30/11 » ;
  - présentation : « Sous le plafond dans les trois scénarios » ;
  - fait carbone sur la vue d'ensemble ;
  - axe budgétaire élargi (68,1 → 70,8) ;
  - étiquettes de la fourchette écartées quand elles sont proches ;
  - R9 « Moyen-Orient via Le Caire » ;
  - corpus de la cellule de crise mis à jour, avec un passage carbone.

## Itération 11 · lisibilité premium : chiffres expliqués, arbitrage, transformation, IA transparente

- **« D'où vient ce chiffre ? »** (`src/provenance.ts`, `src/components/Pourquoi.tsx`) :
  - 7 chiffres clés sont cliquables ; un panneau latéral donne le calcul, la règle, la source, les leviers et l'écart au dossier ;
  - toutes les valeurs sont relues dans le moteur et la baseline.
- **Coût · délai · carbone** (panneau des scénarios) :
  - `delais()` : jours de transit du modèle V7, exportés pour l'Inde (20 / 4 j) ;
  - `carbone()` : points du livrable 8 (800 t par tranche de 10 % en Afrique, 921 t de 60 à 100 % en Inde), interpolation bornée.
- **Présentation** : nouvelle étape 2 « La transformation ». La carte passe d'aujourd'hui au nouveau schéma, l'ancien réseau reste en filigrane, et trois compteurs suivent la bascule. Le composant est chargé à la demande (2,5 kB).
- **IA** :
  - bouton « Comment l'IA travaille » (4 rôles et garde-fous) ;
  - trace « Comment cette note a été produite » en 6 étapes, avec les vraies données de l'analyse ;
  - `lire()` compte les identifiants écartés par les listes fermées ;
  - méthode de la prévision en 3 étapes dans l'historique.
- **Essai réel** (R1 forte, ERNIE 5.5 Flash) : 9 passages sur 77, 9 sources citées, 5/5 chiffres retrouvés, aucun identifiant inventé ; plan « attendre » confirmé par le moteur.

## Itération 12 · Disruption : mini-carte de la crise

- `src/components/CriseCarte.tsx`, chargé à la demande, s'affiche dans le bloc « Effet domino », à côté de la note de l'IA :
  - points touchés en rouge ;
  - propagation animée tronçon par tronçon (420 ms par tronçon, ordre du parcours en largeur de `propager`) ;
  - compteur de tronçons et de t/an exposées ;
  - bouton « Rejouer ».
- `MapCanvas` accepte un `cadre` facultatif : la mini-carte se cale sur les points touchés et les pays en aval.
- `positionPoint` est déplacé dans `schemaAfrique.ts`, partagé avec la grande carte.
- Choix de l'équipe : les amplitudes restent proposées par l'IA puis validées (pas de calage automatique).
- Essai réel (R1 forte) : Durban touché, 8 tronçons, 6 pays, 198 t/an exposées.

## Itération 13 · Simulateur de choc expliqué, bouton « Lancer la matrice »

- Le bloc du bas porte désormais un titre et une phrase : « Simulateur de choc · moteur de calcul, sans IA ». Elle explique que l'on fixe début, durée et amplitude, que l'on valide, et que le moteur calcule le budget, la frise sur 52 semaines et les plans de repli. Les paramètres viennent de la cellule de crise ou d'une saisie.
- Bouton « Lancer la matrice · R# », ajouté aussi dans « Résultats masqués » : il remonte à la matrice, sélectionne le même risque et l'entoure brièvement.
- Le risque choisi dans la matrice est partagé dans `useCrise` (`choisi`, `appelerMatrice`).

## Itération 14 · Simulateur de choc : « Envoyer » vers la matrice

- Retiré à la demande de l'équipe : le paragraphe d'explication et le bouton « Lancer la matrice ».
- Nouveau parcours : on saisit les paramètres du choc, puis « Envoyer ». Ce bouton :
  - valide le choc pour le moteur (budget, frise sur 52 semaines, plans de repli) ;
  - lance la cellule de crise sur ce risque avec ces valeurs (`useCrise.envoyer`, mission `generation` avec `imposes`) ;
  - fait défiler jusqu'à la note.
- Le modèle reçoit la consigne de reprendre les valeurs telles quelles ; le code les réimpose de toute façon, y compris en mode hors ligne. La note s'affiche « Crise simulée · paramètres de l'équipe ».
- Essai réel (R1, S50, 4 semaines, 18 jours) : valeurs reprises à l'identique, 14/14 chiffres retrouvés, 6,9 s.

## Itération 15 · Disruption refondue en « salle de crise »

- **Nouvel écran unique** (`src/screens/SalleCrise.tsx`), qui remplace la cellule de crise et l'ancien simulateur de choc :
  - **barre de lancement** :
    - « Crise simulée » ou « Alerte réelle » ;
    - les 12 risques triés par criticité (point bleu = chiffrable par le moteur) ;
    - la matrice repliable, avec recotation par glisser-déposer ;
    - l'intensité et le bouton « Lancer la crise ».
  - **trois colonnes** :
    - **Briefing** : étapes, dépêche, note de l'IA citée et contrôlée, paramètres proposés modifiables ;
    - **Carte** : la crise se propage tronçon par tronçon, cadrée sur la zone touchée ;
    - **Décision** : budget en direct, validation des amplitudes, plans de repli comparés sur le coût, le retard client et le carbone, avec les badges « IA » et « moins coûteux » et un message d'accord ou « à arbitrer ».
  - **sous les colonnes** : la frise des 52 semaines, les indicateurs à suivre, l'arbre de réflexion, les questions et signaux, la trace « Comment cette note a été produite » et les sources.
- **Moteur** : chaque plan a désormais un `retard` (jours) et un `co2` (t), calculés avec les facteurs du livrable 8 : Afrique (8 497 − 498) / 685 t et Inde (2 150 − 132) / 433 t de CO2e par tonne passée en avion.
- **Propagation** : un vol qui décolle d'un point touché n'est plus bloqué. Le vol Singapour → Londres n'est plus atteint par une crise maritime.
- **Supprimé** : l'ancien bloc « choc » (onglets R1, R2, R7, « Envoyer », « Résultats masqués ») et les doublons de fiche.
- **Essais réels** :
  - R1 forte : 9 tronçons, 198 t/an, 15/15 chiffres ; l'avion coûte +24 k€, aucun retard, +176 t de CO2e ; attendre coûte +5 k€, +18 j, sans carbone supplémentaire ;
  - R2 modérée : aucun point touché, ce qui est cohérent avec un schéma sans Suez.

## Itération 16 · Historique plus parlant

- **Guide en trois étapes** en tête d'écran :
  1. le passé (les crises réelles, comptées) ;
  2. l'avis de l'IA, sur un bouton ;
  3. le report dans la matrice, avec un lien vers la salle de crise.
- **Le verdict, risque par risque** : une carte par famille, triée de la plus à la moins probable. Chaque carte donne :
  - un mot simple : Probable (50 % et plus), Possible (20 à 50 %), Peu probable (moins de 20 %) ou Pas de précédent ;
  - une phrase : « Arrivé 5 fois depuis 2020, soit environ 5 chances sur 10… » ;
  - la dernière crise réelle, cliquable ;
  - l'avis de l'IA dans la même carte (confirme, relève ou abaisse, avec le chiffre du passé), sa justification citée et les mois à surveiller ;
  - le rappel de la cotation du dossier.
- **Synthèse de l'IA** affichée en tête des verdicts. Le prompt impose désormais un français simple pour un décideur (« ni base, ni Poisson »).
- **Frise** : des noms courts (« Congestion Durban », « Ever Given »…) remplacent les codes H##. Un clic ouvre une fiche « Ce qui s'est passé / Ce qu'elle nous apprend », qui relie la crise au risque du registre et à sa parade, avec la source.
- **Change** : une phrase de verdict (« 1 fois sur 139 périodes… »), et le graphique en dessous.
- **Méthode, chiffres détaillés, import CSV** : section repliée en bas d'écran, avec un exemple concret pour Durban.
- **Essai réel** (Nemotron puis ERNIE) : 20/20 chiffres vérifiés ; R1 passe de 51 % à 62 %, mois à surveiller déc. 2026 à févr. 2027 ; R7 et R10 recotés.

## Itération 17 · Historique : « D'où viennent ces données ? »

- Nouveau bloc visible sous le guide, en trois colonnes :
  - **les données** : 11 crises publiques sourcées avec lien, 142 mois de change de la série officielle de la BCE, 15 repères saisonniers (service météo indien, Météo-France La Réunion) ;
  - **comment elles ont été construites** : faits publics et datés seulement, limités à nos routes et nos sites ; durées reprises telles que la source les donne ; calcul fait par le code, jamais par l'IA ;
  - **ce qu'elles ne disent pas** : période courte (6,9 ans), crises médiatisées seulement (risque plutôt sous-estimé), Durban mieux documenté, pas de conclusion sans épisode (R7, R12).
- Étape 1 du guide : « déjà intégrées, rien à saisir ». L'import CSV sert seulement à ajouter les incidents internes, pour réduire ces biais.

## Itération 18 · Historique par défaut plus fourni (24 crises réelles)

- `reference/historique/evenements.csv` passe de 11 à 24 crises, toutes publiques, datées et sourcées avec un lien :
  - **départ de Chine** : Yantian (mai-juin 2021), typhon In-Fa (juillet 2021), Ningbo Meishan (août 2021), typhon Muifa (sept. 2022), typhon Bebinca (sept. 2024) ;
  - **Inde** : cyclone Tauktae à Nhava Sheva (mai 2021), rançongiciel au terminal JNPCT (févr. 2022), grève des camionneurs (janv. 2024) ;
  - **R7** : l'indice Drewry du fret dépasse 10 000 $ par 40 pieds (sept. 2021) ;
  - **R12** : saisie du MSC Aries à Ormuz (avr. 2024), congestion record à Singapour (mai-juill. 2024), brouillage GPS à Ormuz pendant la guerre Israël–Iran (juin 2025) ;
  - **R2** : deux vraquiers coulés en mer Rouge (juill. 2025).
- Nouveau groupe hors registre « Ports et routes en Inde ». « Production en Chine » devient « Départ de Chine (usines, ports) ».
- Une crise sans date de fin est ponctuelle, sauf si sa source la marque « fin non vérifiée » (mer Rouge 2023, toujours en cours).
- Frise : une étiquette ne s'affiche que si elle ne chevauche pas la crise suivante ; les autres se lisent au survol.
- Le texte sur les biais se calcule désormais à partir des données (risques sans épisode, risques à un seul épisode).
- Non retenus faute de source sûre : grève Transnet de 2025 (issue non confirmée), incidents de Pointe-Noire (aucun trouvé), vents à Durban en 2024 (port non identifié).

## Itération 19 · La soutenance dans « Présenter »

- Le mode Présentation devient la soutenance de l'équipe : les 20 diapositives du support (`docs/MS TECHNOPUCE · Soutenance Équipe 3.pptx`), rubriques, titres, problématiques, textes et notes repris **mot pour mot**, dans le design du simulateur. Seule adaptation : « barre orange » → « barre bleue ».
- **Scène 16:9** (1600 × 900 à l'échelle) ; rythme du support gardé (sombre pour 1, 4, 19, 20 ; bleu pour l'Inde, diapo 9).
- **Graphiques tirés de `baseline.json`** : budget par poste, scores des sites, coût Inde par poste, cascade Afrique, émissions, matrice des 12 risques.
- **Diapos vivantes** : réseau tracé en ouverture ; carte qui se replie sur les gateways (diapo 6) ; preuve des quatre pondérations (diapo 7) ; curseur « part par mer » du moteur (diapo 10, 50 % → central −8 %, prudent +6 %) ; échanges TMS ⇄ WMS animés (diapo 15).
- **Démonstrations** : carte, leviers, salle de crise (R1 ou risque cliqué), vue d'ensemble ; bandeau « Retour à la soutenance · diapo n ».
- **Plan « Le fil des titres »** avec recherche pour les questions du jury ; **notes** (N) ; **mode orateur** (O) dans une seconde fenêtre synchronisée (BroadcastChannel) : diapo courante et suivante, relais entre orateurs, chronomètres, notes. Écran noir (B), saut par numéro.
- Vérifié dans le navigateur : 20 diapos capturées, aucune erreur console ; flèche dans la fenêtre orateur → la diapo projetée passe de 9 à 10 ; démonstration diapo 18 → salle de crise sur R1 → retour à la diapo 18. `npm run check` 10/10, build OK.
- À relire par l'équipe (textes laissés tels quels) : « Dossier du 2/12 » (diapo 17) face au dossier du 30/11 de l'outil ; « 11 perturbations » dans les notes de la diapo 16 contre 24 crises ; phrase répétée dans les prochaines étapes (diapo 20).

## Itération 20 · Nouvelle version du support (2/12)

- Notes de l'orateur remplacées par celles du nouveau support, mot pour mot, lignes et intertitres compris (15 diapos sur 20 changent : 1 à 9 et 15 à 20 ; celles d'Ahlam, 10 à 14, sont identiques).
- Diapo 5 : « Statu quo » devient « L'organisation actuelle ». Diapo 12 : trois mesures au lieu de quatre (le convoyage Londres et l'encadré « Ce que vaut un point de remise » sont retirés), mises en ligne 1 → 2 → 3.
- Nouveau `src/soutenance/TexteNotes.tsx` : les notes se lisent par blocs (ouverture, messages en liste, question probable du jury en encadré, conclusion), dans le panneau N et dans le mode orateur.
- Durée par diapo : lue dans les notes quand elles la donnent, sinon 1 minute (soutenance de 20 minutes inchangée).
- Diapo 5 : tableau agrandi pour mieux occuper la diapo.
- Résolu par l'équipe : les notes de la diapo 16 parlent maintenant de 24 crises. À relire encore : « Dossier du 2/12 » (diapo 17), phrase répétée (diapo 20), notes de la diapo 12 qui annoncent quatre mesures.

## Itération 21 · Support du 2/12, dernière version

- Notes d'Ahmet-Emre (diapos 1 à 4 et 20) remplacées par celles de la dernière version, mot pour mot : discours tourné vers le client (« votre budget », « notre offre »), décisions attendues en conclusion.
- Diapo 13 : l'encadré « +777 t de marge en 2030 » est retiré comme dans le support ; restent −94 % et 87 %, en grand.
- À relire par l'équipe : les notes de la diapo 2 gardent l'ancien paragraphe « Regardez la répartition du budget » après le nouveau, qui dit la même chose.

## Itération 22 · Support du 3/12 et retours du jury (oral blanc)

- Support du 3/12 intégré mot pour mot (notes inchangées) :
  - diapo 3 : chantiers sans description, planning de la MS ajouté (Gantt redessiné : 15 tâches, 5 phases, L1 à L10, repère au 03/12) ;
  - diapo 9 sur fond sombre, « Gain : 0,541 M€ (−39 %) » en titre de carte ;
  - diapo 10 : seuil « 28 % > 25 % », encadré « Sensibilité » retiré ;
  - diapo 11 : « essai sur 8 vols » retiré ;
  - diapo 12 : quatre mesures et « Ce que vaut un point de remise : 0,16 M€ » ;
  - diapo 13 : « +777 t » de retour ;
  - diapo 16 : quatre écrans chiffrés (70 M€, 4, Durban, 24) et « D'où vient ce chiffre ? » ;
  - diapo 17 : limite retirée ;
  - diapo 18 : nouvelle problématique, tableau question → décision ;
  - diapo 20 : phrase en double corrigée ;
  - mentions « Présente : … » retirées.
- Retours du jury :
  - **couleurs de sens** sur toutes les diapos (vert = gain, rouge = critique, orange = à surveiller, bleu = information clé) ;
  - **chiffres clés plus grands**, textes et tableaux agrandis, espace mieux rempli ;
  - **matrice des risques colorée par criticité** (probabilité × impact), sur la diapo 14 et dans la salle de crise (`src/criticite.ts`) ;
  - **transitions** : fil des cinq parties en pied de diapo, bandeau « Partie n · orateur » à chaque changement de partie.
- Vérifié dans le navigateur : 20 diapos capturées, aucune erreur console ; bandeau de transition affiché sur la diapo 5 ; matrice de la salle de crise colorée.
- À relire par l'équipe : « 28 % > 25 % » (diapo 10), « conditionnelle » (diapo 12), « Dossier du 2/12 » (diapo 17), planning figé au 03/12 (diapo 3), paragraphe en double dans les notes de la diapo 2.
