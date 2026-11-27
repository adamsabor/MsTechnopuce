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
