# Étape 0.5 — Mise à jour des packages

[← plan](../../plan.md)

(brainstorm et réalisation le 2026-10-25, branche `step-0.5-packages`). À faire **avant le reste de l'étape 0** (gardes et `errorElement` écrits directement en react-router 8). Un commit par lot ; chaque lot se termine par `pnpm check`, `pnpm lint`, `pnpm build` et un test manuel (login + accueil). Aucun test automatisé n'existe encore.

0. Commit préalable de l'état actuel de l'étape 0 (fondations sans design system), pour isoler chaque lot.
1. Outillage : `vite` 8, `@vitejs/plugin-react-swc` 4, `vitest` 5 (mis à jour même sans tests), `globals` 17, `@types/node` 24 (Node 24). `vite-tsconfig-paths` retiré : `resolve.tsconfigPaths` natif de Vite 8.
2. `typescript` 6.0 : retirer `baseUrl` (`paths` relatifs au tsconfig) et régler les autres dépréciations (ce qui cassera en 7).
3. ESLint 10 : `eslint` / `@eslint/js` 10, `eslint-plugin-react` remplacé par `@eslint-react/eslint-plugin` 5, `eslint-plugin-react-hooks` 7 (config `recommended-latest` à adapter dans `eslint.config.mts`). Mini-spike : comparer la sortie du lint avant / après et recenser les règles perdues / gagnées. `react/function-component-definition` abandonnée sans remplacement. Résultat : les `react/*` perdues sont couvertes par TS (`jsx-no-undef`, `no-unknown-property`, `jsx-no-duplicate-props`, `no-deprecated`), ont un équivalent `@eslint-react` (`jsx-key` → `no-missing-key`…) ou visent les classes ; gagnées : `@eslint-react` (fuites de rendu conditionnel, `use()`, `<Context>` provider, `web-api-no-leaked-*`…) et les règles React Compiler de react-hooks 7. Nouvelles erreurs corrigées dans le code.
4. `react-router-dom` 6 → `react-router` 7 puis 8, mode **data** (`createBrowserRouter`), sans `loader`.
5. `i18next` 26 + `react-i18next` 17 + `i18next-http-backend` 4 ensemble ; `@hookform/resolvers` 5 puis 6 (le cast du resolver yup dans `FormContainer` a disparu).
- ✅ `@mui/material` 9.5 (2026-10-24). MUI X retiré ; à réinstaller en version 9 au besoin (DataGrid pour les listes, DatePickers pour les champs date).
- Constaté le 2026-10-25 (étape 0.6) : pnpm 11 revérifie le lockfile contre `minimumReleaseAge` à chaque `pnpm <script>` ; `@hookform/resolvers@6.0.0` (publié le 2026-10-19 05:35 UTC) fait donc échouer `pnpm check` / `lint` / `build` jusqu'au 2026-10-26 ~05:35 UTC. L'entrée du journal 0.5 (« figée dans le lockfile ») était inexacte : l'exception est remise dans `pnpm-workspace.yaml`, son retrait est la dernière étape du plan (13).
- Bloqué : `typescript` 7 — `typescript-eslint` (même en canary) exige `<6.1.0` : ses règles typées dépendent de l'API JS du compilateur, absente de TS 7 (Go).

## Journal des décisions

| Date | Décision | Raison |
|---|---|---|
| 2026-10-25 | Mises à jour avant la fin de l'étape 0 ; un commit par lot, précédé d'un commit de l'état actuel | Écrire les gardes une seule fois en react-router 7 ; pouvoir isoler / défaire un lot |
| 2026-10-25 | react-router 7 en mode data, sans `loader` ; pas de mode framework | `errorElement` sous la coquille (erreur sur place, reset auto), `useBlocker` ; TanStack Query reste le seul cache ; le mode framework ramène routes par fichiers et SSR |
| 2026-10-25 | `eslint-plugin-react` remplacé par `@eslint-react/eslint-plugin` pour passer à ESLint 10 ; règle des composants en fonction fléchée abandonnée | Seul bloqueur d'ESLint 10, plugin figé ; la convention n'a pas besoin d'être imposée |
| 2026-10-25 | TypeScript 6.0, pas 7 | Les règles typées de typescript-eslint dépendent de l'API JS du compilateur, absente de TS 7 ; deux compilateurs = bricolage ; TS 6 règle les dépréciations qui casseront en 7 |
| 2026-10-25 | react-hooks 7 en `configs.flat.recommended` (pas `recommended-latest`, devenu le jeu expérimental) ; les règles de hooks dupliquées par `@eslint-react` 5 désactivées côté `@eslint-react` | react-hooks (React Compiler) reste la référence officielle ; éviter les doublons de signalement |
| 2026-10-25 | Sections de nav identifiées par un `id` (clé React) | `no-array-index-key` ; le titre traduit change avec la langue |
| 2026-10-25 | react-router 8 (8.4, `minimumReleaseAge` de pnpm : 7 jours) ; `@hookform/resolvers` 6 (installé via une exception ponctuelle à `minimumReleaseAge`, retirée aussitôt : la version est figée dans le lockfile) ; restés en retrait : `@types/node` 24 (Node 24), TS 6 | Périmètre décidé au brainstorm ; à réévaluer dans un prochain lot |
