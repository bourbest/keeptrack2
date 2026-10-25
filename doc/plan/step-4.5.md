# Étape 4.5 — Lint : oxlint + tsgolint

[← plan](../../plan.md)

(brainstorm le 2026-10-25 ; spike : [oxlint + tsgolint](step-4.5-spike-oxlint.md)). Remplacer ESLint par oxlint + tsgolint, sans perte de règle hors celle acceptée au journal. Outillage seulement : aucune fonctionnalité de l'ancienne app. `typescript` 7 hors périmètre (journal). Un commit par sous-étape ; `pnpm check`, `pnpm lint`, `pnpm build`, vitest.

## Périmètre (couverture actuelle d'ESLint, à conserver)

- Règles : `@eslint/js` recommended ; typescript-eslint `recommendedTypeChecked` + `stylisticTypeChecked` ; surcharges : `no-unused-vars` (motifs `^_`, `ignoreRestSiblings`), `no-misused-promises` sans `checksVoidReturn`, `no-deprecated` en warn, `prefer-nullish-coalescing` et `no-empty-function` coupées.
- React : react-hooks 7 (compilateur inclus, `exhaustive-deps` en error) ; `@eslint-react` `recommended-type-checked`, ses doublons des règles de hooks coupés.
- Imports : frontières `no-restricted-paths` (zones calculées depuis `src/containers`, voir `doc/conventions/structure.md`), `no-cycle`, `no-extraneous-dependencies`, `core-modules: virtual:msw`.
- TanStack Query recommended ; `no-console` (sauf `warn` / `error`) ; CircularProgress interdit dans un Button / IconButton.
- Ignorés : `dist`, `spikes/**`.
- Points de contact : `eslint-disable` de `form-engine/HtmlContent.tsx` et `i18n/index.ts` ; `package.json` (`lint`, `lint:fix`, devDeps) ; `tsconfig.json` (`include` de la config) ; `.vscode/settings.json` et `extensions.json` ; `doc/conventions/structure.md` ; `CLAUDE.md`.
- Pertes : `@eslint-react/no-leaked-conditional-rendering` (acceptée, journal) ; `import-x/no-unresolved`, couverte par `tsc`.

## Sous-étapes

1. **oxlint en place** : `oxlint` et `oxlint-tsgolint` épinglés (versions exactes, JS plugins hors semver). `oxlint.config.ts` (`defineConfig`) porté depuis `eslint.config.mts` à partir de `@oxlint/migrate --type-aware` :
   - catégorie `correctness` active en plus des règles en parité ;
   - JS plugins : `eslint-plugin-import-x` (alias `import-js`, résolveur en forme legacy `'import-x/resolver': { typescript: … }`, pas de `resolver-next`), `@tanstack/eslint-plugin-query`, `@eslint-react` (`no-leaked-conditional-rendering` coupée) ;
   - règle locale (plugin ESLint brut) pour CircularProgress dans un Button / IconButton ;
   - zones de frontières calculées comme aujourd'hui ; `ignorePatterns` relatifs à la config.
   Scripts `lint` / `lint:fix` sur oxlint. Diagnostics nouveaux (`correctness`) corrigés dans le code, ou règle coupée avec sa raison au journal.
2. **Parité vérifiée** : fichier jetable de violations connues (liste du spike), une détection par règle attendue ; supprimé ensuite.
3. **ESLint retiré** : `eslint.config.mts`, `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-import-resolver-typescript`, `eslint-config-prettier`, `jiti` (s'il ne sert plus). `eslint` gardé en devDep seulement si un JS plugin l'importe à l'exécution (peer déclaré ne suffit pas). `tsconfig.json` : `include` de `oxlint.config.ts`. Commentaires `eslint-disable` : noms de règles adaptés à oxlint (règles natives `import/…`, JS plugins sous leur alias).
4. **IDE et docs** : extension `oxc.oxc-vscode` recommandée, `source.fixAll.oxc` à la place de `source.fixAll.eslint`, réglages `eslint.*` retirés ; `doc/conventions/structure.md` (règles et fichier de config, exemple de `disable`) ; `CLAUDE.md` si concerné.

## Journal des décisions

| Date | Décision | Raison |
|---|---|---|
| 2026-10-25 | Remplacer ESLint par oxlint + tsgolint ; import-x (frontières, dépendances), TanStack Query et @eslint-react en JS plugins, règle locale pour CircularProgress dans un Button ([spike](step-4.5-spike-oxlint.md)) | ≈ 4,8 s contre 97 s sur le repo ; parité vérifiée sauf `@eslint-react/no-leaked-conditional-rendering` (typée, inaccessible aux JS plugins) ; règles typées via TS 7, seule voie vers `typescript` 7 |
| 2026-10-25 | Perte de `@eslint-react/no-leaked-conditional-rendering` acceptée, sans convention écrite | Cas rare ici (conditions booléennes ou objets), visible à l'écran ; garder ESLint pour une règle annule l'étape ; une convention non vérifiée s'oublie |
| 2026-10-25 | `typescript` 7 hors de l'étape, reporté sans échéance | Rien n'y oblige : tsgolint embarque son typescript-go, Vite / vitest ne passent pas par `tsc` ; risques non testés (JS plugins `import-x` / `@eslint-react` qui chargent l'API JS de `typescript`, absente en 7 ; `typescript.tsdk` de l'IDE) ; gain limité à la vitesse de `pnpm check` |
| 2026-10-25 | Config en `oxlint.config.ts` (format expérimental) | Garde les zones de frontières calculées ; une liste JSON à la main dérive à chaque container |
| 2026-10-25 | Parité + catégorie `correctness` d'oxlint | Défaut d'oxlint, quasi sans faux positifs ; `suspicious` / `perf` hors d'un simple changement d'outil |
| 2026-10-25 | Extension VS Code `oxc.oxc-vscode` (`source.fixAll.oxc`) | Équivalent direct de l'intégration ESLint |
