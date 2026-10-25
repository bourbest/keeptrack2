# Étape 1 — Découpage et conventions

[← plan](../../plan.md)

(brainstorm et réalisation le 2026-10-25, sur `master`). Structure `Loan/frontend` conservée (`containers/` + `api/` + `components/`), plus le module `src/form-engine/` ; frontières imposées par le lint. Inventaire : chaque morceau partagé de l'ancienne app a un emplacement — moteur (`GenericForm`, `DynamicField`, contrôles) → `form-engine/` ; `DocumentList`, `DocumentDynamicForm`, `SelectClient`, `ClientFullName`, `AddressTile`, `ClientLinkForm`, compteurs de notifications → `components/<Domaine>/` (dès leur 2ᵉ consommateur) ; `SmartTable` / `Pagination` / barres d'outils / `ConfirmButton` / `BackButton` → blocs techniques de `components/` (étape 4) ; `Authorization` → `RequirePermission` (fait) ; `string-utils` / `url-utils` → remplacés au besoin. Un commit ; `pnpm check`, `pnpm lint`, `pnpm build`, test manuel login + nav + page d'erreur. Sous-étapes :

1. Chemins : extraire `<feature>-paths.ts` (fichier pur, sans import) des 9 `*-routes.tsx` ; `*-routes.tsx` les importe ; corriger les imports de `TemplateGlobal-hooks`, `ProfileMenu`, `ErrorPage`, `LoginForm`, `LoginPage`, `ProtectedRoute` (aujourd'hui `components/` → `containers/*-routes.tsx` : dépendance inverse et cycle `TemplateGlobal` → `client-routes` → page → `components/`).
2. Rangements : `components/Layout/useRouteParam.ts` → `src/hooks/useRouteParam.ts` ; `containers/ProtectedRoute.tsx` → `components/Auth/ProtectedRoute.tsx` (seuls `Router.tsx` et les dossiers de feature restent à la racine de `containers/`) ; `contexts/` et `providers/` inchangés.
3. Lint : `import-x/no-restricted-paths` + `import-x/no-cycle` dans `eslint.config.mts`. Zones (« interdit d'importer ») :
   | Depuis | Interdit |
   |---|---|
   | `containers/X` | `containers/Y`, sauf `*-paths.ts` ; `Router.tsx` assemble les `*-routes.tsx` |
   | `components/`, `hooks/`, `providers/`, `contexts/`, `theme/`, `i18n/` | `containers/`, sauf `*-paths.ts` |
   | `form-engine/` | `containers/`, `api/`, `components/<Domaine>/` (`components/Form`, `Dialog`, `Error` permis) |
   | `components/Form`, `Dialog`, `Error`, `Layout`, `Auth` | `form-engine/`, `components/<Domaine>/` |
   | `api/` | `containers/`, `components/`, `form-engine/` |
   | `types/` | tout sauf `types/` |
   Mini-vérification : `except` de `no-restricted-paths` accepte-t-il un glob `**/*-paths.ts` ? Sinon, une zone par feature. Vérifier qu'un import interdit et un cycle volontaires sont bien signalés, puis les retirer.
4. Doc : `doc/conventions/structure.md` (rôle de chaque dossier de `src/`, tableau des zones, règle du 2ᵉ consommateur, moteur / éditeur, `types/` vs DTO) + ligne d'index (« creating a file, moving code, importing from another folder ») ; `routing.md` (`<feature>-paths.ts`, exemple) ; `data-fetching.md` (DTO jamais exportés, `_id` → `id` et dates transformés dans `api/`, mocks produisant des DTO) ; `hooks.md` (hooks génériques dans `src/hooks/`) ; `CLAUDE.md` « Source layout » (`form-engine/`, `hooks/`, `ProtectedRoute`, `*-paths.ts`) + renvoi à `structure.md`.

Réalisé :
- 1. `<feature>-paths.ts` extraits des 9 `*-routes.tsx` ; importeurs corrigés. Écart : les `*-routes.tsx` n'importent pas les `*-paths.ts` (segment relatif `'clients'` vs chemin absolu `'/clients'` : rien à partager aujourd'hui, l'import serait inutilisé).
- 2. `useRouteParam` → `src/hooks/` (pas encore de consommateur) ; `ProtectedRoute` → `components/Auth/`.
- 3. Zones dans `eslint.config.mts` (`boundaryZones`). Mini-vérification : `except: ['**/*-paths.ts']` accepté, à condition que `from` soit lui aussi un glob. Zones de conteneur générées par `readdirSync(src/containers)`. Vérifié : page d'un autre conteneur, `*-routes.tsx` depuis `components/`, `api/` depuis `types/` et cycle `Wordmark` ↔ `PageContainer` signalés ; `*-paths.ts` d'un autre conteneur accepté ; sondes retirées. Écart : le lint a révélé `api/` → `components/Error` (`auth-api` → `TranslatedError`, `query-client` → `describeError`) ; exception `**/components/Error/*.ts`, voir journal.
- 4. `structure.md` + ligne d'index, `routing.md`, `data-fetching.md` (exemple `ClientDto` privé, `_id` → `id`), `hooks.md`, `CLAUDE.md`.
- `pnpm check`, `pnpm lint`, `pnpm build`, Prettier : OK. Test manuel login + nav + page d'erreur : **non fait** par l'agent (déplacements et imports seulement).

Reporté : sortir `TranslatedError` / `describeError` de `components/Error/` (vers un `src/errors/` par exemple) pour supprimer l'exception `api/`, si elle gêne.

## Journal des décisions

| Date | Décision | Raison |
|---|---|---|
| 2026-10-25 | Structure `containers/` + `api/` + `components/` conservée, pas de `features/<domaine>/` | Cœur transversal (moteur, documents, client : 4 à 6 consommateurs chacun) : des dossiers par feature donneraient des imports croisés ou un `shared/` équivalent à `components/` ; conventions 0.6 déjà écrites sur ces chemins |
| 2026-10-25 | Moteur de formulaires dans `src/form-engine/` (module de premier niveau), ni `components/`, ni `lib/`, ni `service/` | Sous-système (types internes, parcours d'arbre, schéma, défauts, rendus saisie / lecture / impression), majoritairement TS pur et testable ; frontière nette ; `service/` = entrées-sorties, `lib/` = générique hors métier, et le moteur n'est ni l'un ni l'autre |
| 2026-10-25 | Le moteur ne fait aucun appel d'API : modèle, valeurs et `onSubmit` reçus par props | 5 consommateurs aux chargements différents (dont l'aperçu d'un modèle non enregistré) ; testable sans mock ; aucun contrôle dynamique de l'ancienne app ne chargeait de données |
| 2026-10-25 | Éditeur de modèles dans `containers/FormTemplates/`, pas dans `form-engine/` ; parcours d'arbre dans le moteur, modification d'arbre dans l'éditeur | Un seul consommateur ; dépendance à sens unique (aperçu = rendu du moteur) ; éditeur en `lazy`, sa lib de DnD hors du bundle principal |
| 2026-10-25 | Composant utilisé par plus d'un conteneur → `components/<Domaine>/` (singulier : `Client`, `Document`) au 2ᵉ consommateur ; un conteneur n'importe jamais un autre conteneur | Graphe orienté, vérifiable par lint sans barrels ; l'ancienne app avait `accounts` → `clients/components/ClientLinkForm` |
| 2026-10-25 | Constructeurs de chemins dans `containers/<Feature>/<feature>-paths.ts`, seule exception aux frontières | Feature propriétaire de ses URL, segment de route et constructeur côte à côte ; importer `*-routes.tsx` tirait les pages et créait des cycles (`components/` → `containers/` déjà présent) |
| 2026-10-25 | Frontières imposées par `import-x/no-restricted-paths` + `import-x/no-cycle`, pas par la seule convention ni par dependency-cruiser | Code écrit en bonne partie par un agent : le lint est fiable, la convention s'oublie ; plugin déjà installé |
| 2026-10-25 | Types de domaine (dont `FormTemplate` et l'arbre de contrôles) dans `src/types/<domaine>.ts` ; `form-engine/` ne garde que ses types internes | L'arbre est une donnée persistée partagée (API, éditeur, moteur, rapports, impression), pas une prop ; `types/` reste une feuille sans exception |
| 2026-10-25 | DTO privés à `api/<domaine>-api.ts` ; `_id` dans le DTO seulement, `id` dans le modèle ; mocks produisant des DTO | Backend découplé : le stockage ne fuit pas dans les composants ; `id` = défaut de l'écosystème (`getRowId`, `key`) ; transformation exercée dès les mocks |
| 2026-10-25 | Hooks génériques dans `src/hooks/` ; `ProtectedRoute` dans `components/Auth/` ; `contexts/` et `providers/` restent séparés | `useRouteParam` était provisoire dans `Layout/` ; une garde n'est pas une page ; fusionner ne rapporte rien |
| 2026-10-25 | `api/` peut importer les modules `.ts` de `components/Error/` (`TranslatedError`, `describeError`), pas ses composants | Les mocks lèvent des `TranslatedError` et `queryClient` affiche les erreurs de mutation ; modules purs : exception étroite plutôt qu'un déplacement hors périmètre |
| 2026-10-25 | Zones de conteneur générées par feature (`readdirSync`), pas listées à la main | Une nouvelle feature est couverte sans toucher la config ; un oubli dans une liste ouvrirait une brèche silencieuse |
