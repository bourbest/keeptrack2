# Étape 8 — Spike glisser-déposer : pragmatic-drag-and-drop contre @dnd-kit/react

[← étape 8](step-8.md)

(2026-10-25). Prototype jetable (Vite + MUI 9, `@atlaskit/pragmatic-drag-and-drop` 4.0.0 + `-hitbox` 3.0.0, `@dnd-kit/react` 0.5.1), supprimé. Décision : **pragmatic-drag-and-drop** (journal de `step-8.md`). `@dnd-kit/core` 6 écarté d'office : sans version depuis décembre 2024, remplacé par `@dnd-kit/react`.

## Cas testé

Le besoin de l'ancien éditeur (dragula) : sections en grille de 1 à 4 colonnes ; copie depuis la palette vers une section ; déplacement d'un champ dans sa section ou vers une autre (vide comprise) ; réordonnancement des sections par une poignée. Six scénarios pilotés dans Chrome par événements synthétiques (pointeur pour dnd-kit, HTML5 natif pour pragmatic).

## Résultats

| Critère | pragmatic-drag-and-drop 4 | @dnd-kit/react 0.5 |
|---|---|---|
| Scénarios | 6/6 | 4/6 par défaut : un champ qui traverse une section y reste ; dépôt depuis la palette sur la mauvaise cible. Pire avec `pointerIntersection` |
| Modèle | Indicateur d'insertion (bord le plus proche), état modifié au dépôt ; index calculé à la main (~25 lignes) | Réorganisation du DOM pendant le drag ; dans une grille de largeurs variables, l'élément change de forme et la détection de cible s'en ressent |
| Poids gzip (lib seule) | 6,4 kB (avec hitbox) | 42 kB |
| Maintenance | Stable, active (Atlassian) | Pas en 1.0, API mouvante, active |
| React 19 | Indépendant de React : `useEffect` + `draggable` / `dropTargetForElements` / `monitorForElements`, `combine` pour le nettoyage | Hooks avec refs, dépendance déclarée `^19` |
| Clavier | Aucun DnD clavier : actions alternatives (recommandation Atlassian) | Capteur clavier intégré (non vérifié) |
| Tests | Événements `DragEvent` synthétiques acceptés tels quels | Drag synthétique : `setPointerCapture` à neutraliser, délai après le dépôt |

## À retenir pour l'étape 8

- Imports : `@atlaskit/pragmatic-drag-and-drop/element/adapter`, `/combine` ; bord : `@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge` (`attachClosestEdge`, `extractClosestEdge`), type `Edge` depuis `-hitbox/types`.
- **Pas** de `@atlaskit/pragmatic-drag-and-drop-react-drop-indicator` : il tire `@atlaskit/tokens` et `@compiled/react`. Indicateur = un `Box` MUI de 3 px positionné sur le bord.
- Défilement automatique : `@atlaskit/pragmatic-drag-and-drop-auto-scroll` à ajouter (non testé).
- Bords autorisés : `top` / `bottom` en grille 1 colonne, `left` / `right` sinon. Index d'insertion calculé après retrait du champ déplacé ; cible = champ (avant / après selon le bord) ou corps de section (fin).
- Données du drag : `{ kind: 'palette' | 'field' | 'section', ... }` ; un seul `monitorForElements` applique le changement, `dropTargets[0]` = cible la plus profonde.
- Section : `draggable` avec `dragHandle` sur la poignée ; le `dragstart` part de l'élément `draggable`, pas de la poignée (à retenir pour les tests).
- Accessibilité : actions clavier « monter / descendre / déplacer vers la section… » sur les champs et les sections.
