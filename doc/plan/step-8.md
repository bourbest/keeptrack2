# Étape 8 — Éditeur de modèles de formulaire

[← plan](../../plan.md)

Brainstorm à faire. Spike : [glisser-déposer](step-8-spike-dnd.md).

## Journal des décisions

| Date | Décision | Raison |
|---|---|---|
| 2026-10-25 | Glisser-déposer : `@atlaskit/pragmatic-drag-and-drop` (+ `-hitbox`), indicateur d'insertion en MUI, actions clavier en alternative ([spike](step-8-spike-dnd.md)) | 6/6 scénarios de l'éditeur (grilles 1–4 colonnes, palette, sections) contre 4/6 pour `@dnd-kit/react` 0.5 ; 6 kB contre 42 kB ; API stable, sans réorganisation du DOM pendant le drag |
