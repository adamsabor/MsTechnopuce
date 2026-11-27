# Prompts de phase (un par session, `/clear` entre deux)

## Phase 0 : à coller en premier (mode Plan)
Lis CLAUDE.md et reference/. Propose un plan en 3 phases courtes, sans code, et liste tes questions bloquantes (clé LLM ? scripts model7.py présents ?). Attends mon accord.

## Phase 1 : socle + cœur (~1 session)
Crée le projet Vite/React/TS/Tailwind, le design (tokens, nav 4 onglets, chip « Baseline V9 verrouillée »), `src/engine.ts` à partir de baseline.json, `npm run check` sur check.json. Construis la Vue d'ensemble et Leviers : sliders en direct, baseline en filigrane, chiffres animés. Critère : déplacer un curseur met à jour le budget sans à-coup et `npm run check` est vert.

## Phase 2 : carte (~1 session)
Lis JOURNAL.md. Construis la Carte : MapLibre avec fond embarqué, arcs deck.gl animés (épaisseur = tonnage, couleur = mer/air), couches Mer/Air/Sites/Pays, curseur « part par mer » sur la carte, tiroir par site avec l'origine de chaque chiffre. Plan d'abord. Critère : la carte est l'écran le plus beau, libellés sans chevauchement.

## Phase 3 : disruption + wow (~1 session)
Lis JOURNAL.md. Construis Disruption : barre Ctrl/⌘ K (analyseur à mots-clés, LLM optionnel), puces éditables avec badge Simulateur, frise 52 semaines, plans de repli du dossier avec coûts calculés. Puis le mode Présentation (6 étapes) et Comparer. Les résultats ne s'affichent qu'une fois les paramètres validés. Critère : parcours de soutenance de 5 minutes au clavier.
