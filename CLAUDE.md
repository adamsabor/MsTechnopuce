# Simulateur TECHNOPUCE (démo MS fictive, ISTELI × AFTRAL)

Objectif : une démo **premium, fluide, juste**. Pas de sur-ingénierie : pas de backend obligatoire, pas de Docker, pas de suite de tests lourde.

## Règles
1. Les chiffres viennent de `reference/baseline.json` (dossier technique du 30/11/2026, résumé dans `docs/RESUME_DOSSIER_TECHNIQUE.md`). Ne jamais les modifier ni en inventer. Absent du dossier = badge `Simulateur` ou `n.c.`.
   Les courbes du modèle V7 de l'équipe viennent de `reference/model7_export.json`, généré par `npm run export:model7` depuis `reference/model7.py` ; l'export applique les décisions des 29 et 30/11 (Afrique 100 % mer, Égypte à Johannesburg par avion, Inde 100 % mer) sans toucher aux formules.
   Scénarios = jeux de leviers (`PRESETS`, moteur) : Stress / Central (dossier) / Favorable du modèle V7, tous à 100 % de mer. Les curseurs d'hypothèses restent bornés aux valeurs favorable → stress du modèle.
   Le schéma des flux Afrique (modes, ports de transbordement, destinations) vient de `reference/schema_flux_afrique.json` ; les tracés de la carte sont précalculés par `scripts/build_routes.py`.
   L'arbre de réflexion de l'équipe (`reference/arbre_reflexion.json`) guide la cellule de crise : branches concernées et indicateurs à suivre.
   L'historique (`reference/historique/`) ne contient que des faits publics vérifiés, chacun avec sa source et son lien (événements 2020–2026, change BCE via `scripts/maj_change_bce.py`, saisonnalité). Aucune ligne inventée ; l'équipe peut en ajouter par import CSV (origine Choix équipe).
2. Stack : Vite + React + TypeScript + Tailwind, MapLibre + deck.gl (carte), ECharts (courbes), Framer Motion. Tout tourne dans le navigateur, hors-ligne, `npm run dev`.
3. Le moteur est un fichier TypeScript (`src/engine.ts`) : fonctions pures. Entre les points du dossier, interpolation linéaire, bornée aux points connus (jamais d'extrapolation).
4. Un seul script `npm run check` vérifie les 10 chiffres clés de `reference/check.json`. Rien d'autre à tester.
5. Le texte du copilote vient de gabarits remplis par le moteur. Exception : la cellule de crise (Disruption) fait rédiger une analyse par un modèle de langue (OpenRouter, relais `scripts/ia-proxy.ts`, clé dans `.env.local`). Cadre : RAG sur le dossier (`src/ia/`), citations [S#] obligatoires, réponse JSON structurée, montants calculés par le moteur uniquement, chaque chiffre du modèle contrôlé contre les sources, amplitudes à valider par l'équipe, repli hors ligne par mots-clés.

## Design
Fond #F6F7F9, cartes blanches, texte #0F1B2D, **un seul accent** #1B5FC1. Inter + Space Grotesk, chiffres tabulaires. Rayon 12, animations 150–250 ms, gros chiffres animés. Max 7 éléments d'information par écran.
Interdits : dégradés violets, glow, glassmorphism, emojis, icônes étincelles, bulles de chat, badge « IA » partout.
Exception demandée par le jury (oral blanc du 3/12) : dans la soutenance et la matrice des risques, couleurs de sens en plus du bleu (vert = gain, rouge = critique, orange = à surveiller) ; matrice colorée par criticité (`src/criticite.ts`).
Référence visuelle : `reference/maquette/`. Faire mieux : plus d'air, plus de hiérarchie.

## Écrans (V1)
1. Vue d'ensemble : un grand chiffre (budget 68,79 M€ vs plafond 70), 3 cartes Afrique / Inde / Londres.
2. Carte : arcs animés mer/air proportionnels au tonnage, couches activables, curseur « part par mer » sur la carte, tiroir par site.
3. Leviers : part de mer Afrique, part de mer Inde, surface Bhiwandi. Baseline en filigrane, résultats en direct.
4. Disruption : salle de crise sur un seul écran. On choisit un risque et une intensité, ou une alerte réelle. La colonne Briefing donne l'analyse IA citée et contrôlée, avec les paramètres proposés. La carte montre la propagation. La colonne Décision demande la validation, puis compare les plans sur le coût, le retard client et le carbone. Sous les colonnes : la frise des 52 semaines. La matrice est repliable, avec recotation par glisser-déposer.
Plus : mode Présentation = la soutenance de l'équipe (20 diapos du support, textes mot pour mot, `src/soutenance/`), avec démonstrations en direct et mode orateur synchronisé ; vue Comparer. Modularité simple : widgets déplaçables et vues enregistrées.

## Points ouverts (ne pas trancher seul)
- Chocs R1/R2/R7 : amplitudes = hypothèses de l'équipe, champs `[à fixer]` tant que non fournis.
- Ligne logistique 1→1,42 M€ : reclassement, ne s'ajoute pas. Budget = 70 + ΔAfrique + ΔInde.
- Schéma Afrique révisé (27/11/2026) et Égypte à Johannesburg (30/11) : Kenya, Tanzanie, Ouganda → Congo ; Angola → Johannesburg par Windhoek ; Égypte = mer jusqu'à Durban puis avion Johannesburg → Le Caire (seule liaison aérienne depuis un gateway). Les coûts restent ceux du rattachement V9 + Égypte (424 / 261 t) tant que l'équipe n'a pas relancé `model7.py`.
- Inde stress / favorable : l'outil se cale sur les budgets du dossier (69,38 / 68,46) ; le modèle seul donne 69,39 / 68,45.

## Méthode
Une phase à la fois, commit à chaque phase. Après chaque écran : ouvre-le, une capture, critique avec la liste des interdits, corrige. Fin de phase : 5 lignes de bilan, puis j'attends mon feu vert. Journal dans `JOURNAL.md`.
