# Étape 4.5 — Lint : oxlint + tsgolint

[← plan](../../plan.md)

Brainstorm à faire. Spike : [oxlint + tsgolint](step-4.5-spike-oxlint.md).

## Journal des décisions

| Date | Décision | Raison |
|---|---|---|
| 2026-10-25 | Remplacer ESLint par oxlint + tsgolint ; import-x (frontières, dépendances), TanStack Query et @eslint-react en JS plugins, règle locale pour CircularProgress dans un Button ([spike](step-4.5-spike-oxlint.md)) | ≈ 4,8 s contre 97 s sur le repo ; parité vérifiée sauf `@eslint-react/no-leaked-conditional-rendering` (typée, inaccessible aux JS plugins) ; règles typées via TS 7, seule voie vers `typescript` 7 |
