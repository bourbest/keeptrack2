# Étape 4.5 — Spike lint : oxlint + tsgolint contre ESLint

[← étape 4.5](step-4.5.md)

(2026-10-25). Prototype jetable dans un worktree détaché (`oxlint` 1.88.0, `oxlint-tsgolint` 7.0.2004 ; config de départ générée par `@oxlint/migrate` 1.89 avec `--type-aware`), supprimé. Décision : **oxlint + tsgolint** (journal de `step-4.5.md`).

## Cas testé

Le lint complet du repo (180 fichiers) avec les deux outils, puis un fichier de violations connues (promesse flottante, `any`, `set-state-in-effect`, deps manquantes, `queryKey` incomplète, rest sur `useQuery`, `key` manquante, rendu conditionnel fuyant, CircularProgress dans un Button, import d'un container depuis `api/` et `hooks/` par chemin relatif et par `@src/`, cycle d'imports, dépendance non déclarée) comparé règle par règle.

## Résultats

| Critère | ESLint 10 | oxlint + tsgolint |
|---|---|---|
| Durée (repo entier) | 97 s | ≈ 4,8 s (3,2 s sans règles typées) |
| `src/` actuel | 0 diagnostic | 0 diagnostic ; `eslint-disable` existants respectés |
| typescript-eslint (63 règles actives) | ✓ | 63/63 natives, règles typées par tsgolint (TS 7 / typescript-go) |
| react-hooks 7 (compilateur inclus) | ✓ | Natif 14/16 (`config`, `gating` sans objet) |
| `import-x/no-cycle` | ✓ | Natif |
| `import-x/no-restricted-paths`, `no-extraneous-dependencies` | ✓ | `eslint-plugin-import-x` en JS plugin (alias `import-js`), `@src/` résolu |
| `no-restricted-syntax` (CircularProgress dans un Button) | ✓ | Non supporté : règle locale (~20 lignes) en JS plugin |
| `@tanstack/eslint-plugin-query` | ✓ | JS plugin |
| `@eslint-react` | ✓ | JS plugin, sauf `no-leaked-conditional-rendering` (règle typée : les JS plugins n'ont pas les types) |
| `import-x/no-unresolved` | ✓ | Non supporté ; couvert par `tsc` |

## À retenir pour l'implémentation

- Config en TS (`oxlint.config.ts`, `defineConfig` de `oxlint`) : les zones de frontières sont calculées (`readdirSync` des containers). Format expérimental.
- Les `settings` passés aux JS plugins sont sérialisés en JSON : `import-x/resolver-next` (objet avec fonctions) est perdu. Utiliser la forme legacy `'import-x/resolver': { typescript: { alwaysTryTypes: true, project: 'tsconfig.json' } }` et ne pas garder le `resolver-next` produit par `@oxlint/migrate`.
- `@eslint-react/no-leaked-conditional-rendering` à désactiver (erreur « requires type information » sinon).
- Plugin local : objet ESLint brut (`{ meta, rules: { name: { create } } }`) ; `oxlint/plugins` n'est pas exporté (seulement `./plugins-dev`).
- `ignorePatterns` relatifs au fichier de config.
- JS plugins en alpha, hors semver : épingler `oxlint` / `oxlint-tsgolint`.
- Retirer ensuite `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-import-resolver-typescript`, `eslint-config-prettier`, `jiti` si plus utilisé ; `eslint-plugin-import-x`, `@eslint-react/eslint-plugin` et `@tanstack/eslint-plugin-query` restent (JS plugins). Mettre à jour `doc/conventions/structure.md` (frontières lint), `CLAUDE.md` et les commentaires `eslint-disable` (oxlint les lit tels quels).
- Débloque `typescript` 7 (bloqué à l'étape 0.5 par typescript-eslint).
