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

## Réalisé (2026-10-25)

- ✅ 1–2. `oxlint` 1.88.0 + `oxlint-tsgolint` 7.0.2004 (épinglés, ceux du spike ; 1.89 / 7.0.2005 bloqués par `minimumReleaseAge`). `oxlint.config.ts` généré par `@oxlint/migrate` 1.88, règles groupées par preset d'origine ; règle locale `keeptrack/no-spinner-in-button` dans `lint/keeptrack-plugin.ts` (TS, type stripping de Node). `pnpm lint` ≈ 4,8 s. Parité vérifiée sur un fichier de violations jetable, contre ESLint encore installé : mêmes détections, sauf `no-leaked-conditional-rendering` (acceptée) et `no-unresolved` (tsc) ; `no-extraneous-dependencies` vérifiée avec un paquet résolvable non déclaré.
- ✅ 3. ESLint retiré (`eslint.config.mts`, `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-config-prettier`, `jiti`, `globals`). Les JS plugins se chargent sans `eslint`. Commentaires passés en `oxlint-disable-next-line` (`import-x/no-named-as-default-member` → `import/no-named-as-default-member`, natif), tous utilisés (`--report-unused-disable-directives`).
- ✅ 4. `.vscode` sur `oxc.oxc-vscode` (`source.fixAll.oxc`), `structure.md` (`import-js/no-restricted-paths`, `import/no-cycle`), commande `pnpm lint` dans `CLAUDE.md`.
- `pnpm check`, `pnpm lint`, `pnpm build`, vitest (78 tests) au vert.

Écarts :

- `eslint-import-resolver-typescript` **gardé** (prévu au retrait) : le résolveur legacy `'import-x/resolver': { typescript: … }` de la JS plugin import-x le charge par son nom.
- `globals` retiré en plus (ne servait qu'à la config ESLint ; oxlint a `env`).
- Règles « nursery » sautées par le migrateur : `no-useless-assignment` et `typescript/prefer-optional-chain` activées explicitement (testées) ; `no-undef`, `import/named`, `import/export` laissées à `tsc`.
- `react/jsx-key` (catégorie `correctness`) coupée : doublon de `@eslint-react/no-missing-key`.
- Nouveaux diagnostics corrigés : `typescript/no-misused-spread` (spread d'une chaîne dans le seed du mock) ; `no-unsafe-member-access` dans `ClientForm` : tsgolint (TS 7) résout le générique `TExtraSchema` de `TemplateForm` à sa contrainte (`AnyObjectSchema`, donc `data: any`) quand il n'y a ni `extraSchema` ni autre source d'inférence, là où TS 6 prend la valeur par défaut ; paramètre de `onSubmit` annoté `TemplateFormValues`.
- `oxlint.config.ts` et `lint/` ajoutés à l'`include` du `tsconfig` (sans quoi les règles typées voient la config en `error type`).

Reports : `typescript` 7 (décision ouverte du plan) ; la divergence d'inférence ci-dessus est un premier indice de ce que `tsc` 7 changera.

## Journal des décisions

| Date | Décision | Raison |
|---|---|---|
| 2026-10-25 | Remplacer ESLint par oxlint + tsgolint ; import-x (frontières, dépendances), TanStack Query et @eslint-react en JS plugins, règle locale pour CircularProgress dans un Button ([spike](step-4.5-spike-oxlint.md)) | ≈ 4,8 s contre 97 s sur le repo ; parité vérifiée sauf `@eslint-react/no-leaked-conditional-rendering` (typée, inaccessible aux JS plugins) ; règles typées via TS 7, seule voie vers `typescript` 7 |
| 2026-10-25 | Perte de `@eslint-react/no-leaked-conditional-rendering` acceptée, sans convention écrite | Cas rare ici (conditions booléennes ou objets), visible à l'écran ; garder ESLint pour une règle annule l'étape ; une convention non vérifiée s'oublie |
| 2026-10-25 | `typescript` 7 hors de l'étape, reporté sans échéance | Rien n'y oblige : tsgolint embarque son typescript-go, Vite / vitest ne passent pas par `tsc` ; risques non testés (JS plugins `import-x` / `@eslint-react` qui chargent l'API JS de `typescript`, absente en 7 ; `typescript.tsdk` de l'IDE) ; gain limité à la vitesse de `pnpm check` |
| 2026-10-25 | Config en `oxlint.config.ts` (format expérimental) | Garde les zones de frontières calculées ; une liste JSON à la main dérive à chaque container |
| 2026-10-25 | Parité + catégorie `correctness` d'oxlint | Défaut d'oxlint, quasi sans faux positifs ; `suspicious` / `perf` hors d'un simple changement d'outil |
| 2026-10-25 | Extension VS Code `oxc.oxc-vscode` (`source.fixAll.oxc`) | Équivalent direct de l'intégration ESLint |
| 2026-10-25 | `no-useless-assignment` et `typescript/prefer-optional-chain` (nursery) activées ; `react/jsx-key` coupée | Parité avec ESLint ; pas de double signalement (même principe qu'à l'étape 0.5) |
| 2026-10-25 | Commentaires en `oxlint-disable-next-line`, règle native quand elle existe | ESLint n'est plus là ; le nom ne doit pas laisser croire qu'il l'est |
| 2026-10-25 | `ClientForm` : paramètre de `onSubmit` annoté plutôt que `TemplateForm` modifié | Seul appel sans `extraSchema` ; `NoInfer` sur `onSubmit` ne change rien sous TS 7 ; à revoir avec `typescript` 7 si d'autres appels suivent |
