# KeepTrack — feuille de route de la réécriture frontend

Document vivant, mis à jour à chaque session. Chaque étape fait l'objet d'un brainstorm avant d'être implémentée ; les décisions prises sont consignées dans le [journal](#journal-des-décisions).

## Intentions

- Refaire la coquille frontend de KeepTrack (ancienne version : `../KeepTrack/client`).
- Reproduire les **fonctionnalités**, pas le code. L'ancien code sert de référence fonctionnelle uniquement.
- Revoir le **découpage** (organisation des modules / dossiers) et les **librairies** : l'ancienne stack (React 16, Redux + redux-saga + redux-form, react-router 3, webpack 3, SSR maison) est dépassée.
- **Aucune perte de fonctionnalité** par rapport à l'ancienne application (éditeur visuel par glisser-déposer inclus). Les simplifications ne portent que sur l'implémentation.
- Les choix techno se font par **spikes** : prototype jetable comparant les candidats, puis décision consignée au journal.
- Avancer par sessions de travail : brainstorm d'une étape → spikes si besoin → décisions → implémentation.
- Focus frontend ; le backend reste mocké (`src/api/mock/`) tant qu'on n'a pas décidé autrement.

## Contexte de départ

### Ancienne application (référence)

- Express + MongoDB + SSR, front React 16 / Redux / sagas. Code : `../KeepTrack/client/{containers,modules,api}`.
- Domaine : suivi de dossiers clients par un organisme (intervenants, notes d'évolution, documents basés sur des formulaires configurables).
- Pièce maîtresse : **formulaires dynamiques**. Un modèle de formulaire (arbre de contrôles : grilles 1–4 colonnes, input, textarea, texte riche, checkbox, liste de cases, radio, liste déroulante, date, titre, paragraphe, adresse, tableau lignes×colonnes) est rendu, validé et imprimé génériquement.
  - La fiche client elle-même est un modèle **système** (`CLIENT_FORM_ID`), tout comme la note d'évolution (`EVOLUTIVE_NOTE_FORM_ID`). Les modèles système ont des champs verrouillés (`lockLabels`, `lockRequired`, `lockChoiceValues`…).
  - Propriétés d'un modèle : lien client (aucun / obligatoire), brouillon (oui / non), date du document (création / saisie, avec libellé fr/en).
- Droits (appelés « rôles » dans l'ancien code ; renommés, voir étape 0) : `canInteractWithClient`, `canCreateClientFiles`, `formsManager`, `statsProducer`, `usersManager` + permission dérivée `canSeeClientFileContent`. Exclusion par utilisateur : « dossiers bloqués ».
- Connus comme bogués dans l'ancienne app (`todo.txt`) : marquage « lu » des notifications de documents. Ne pas reproduire la logique telle quelle.
- À ne pas reproduire : textes FR codés en dur, « Access denied » brut, SSR, CSRF, `?backTo=` partout, dragula.

### Nouvelle application (état actuel)

- Vite + React 19 + TypeScript, TanStack Query, MUI 9 (sans MUI X pour l'instant), react-hook-form + yup, react-router 8, i18next fr/en. Pas de design system : MUI brut + thème « Fresh » (`src/theme/`) + blocs maison (formulaires, dialogs, erreurs, coquille ; voir `CLAUDE.md`).
- Déjà en place : coquille (AppBar, drawer, navigation, menu profil, langue/thème), login mock (`AuthProvider`, session en localStorage), `ProtectedRoute`, client `http` (fetch), toasts, page d'erreur / 404, accueil vide.

## Inventaire fonctionnel (par domaine)

| Domaine | Fonctionnalités |
|---|---|
| Shell | Navigation filtrée par rôle, liens dynamiques vers les raccourcis de formulaire, menu utilisateur (déconnexion, mot de passe), toasts, page d'erreur, fr/en |
| Auth / accès | Login, garde de route par rôle, permission « voir le contenu des dossiers », dossiers bloqués par utilisateur |
| Clients | Liste (recherche, pagination, actifs/archivés, archiver/restaurer/supprimer, export Excel), création/édition, fiche (coordonnées, âge, liens, notes HTML), suivi (abonnement) |
| Dossier client | Notes d'évolution (repliables, brouillon, auteur/rôle/minutes, droits d'édition), documents (créer depuis un modèle, liste, suppression), fichiers (upload multiple avec progression, renommer/dater, suppression), liens entre dossiers, impression complète |
| Documents | Saisie d'un document depuis un modèle (statut, date, valeurs), saisie rapide hors fiche via raccourci (choix du client si requis, reset après enregistrement), documents incomplets |
| Notifications | Polling, compteurs par client (tableau de bord) et par onglet/élément (fiche), marquage lu |
| Modèles | Liste (système non supprimables), éditeur visuel (palette, glisser-déposer, zones, attributs par champ, choix/colonnes/lignes archivables, propriétés du modèle) |
| Admin | Comptes (rôles applicatifs, rôle dans l'organisme, mot de passe), dossiers bloqués, raccourcis de formulaire, purge des dossiers > 7 ans |
| Rapports | Génération Excel par modèle + période |
| Mon compte | Changement de mot de passe |

## Étapes

Statut : ⬜ à faire · 🟨 brainstorm fait · 🟦 en cours · ✅ terminé

0. ✅ **Fondations** : layout, routing, auth mock, i18n, `http`, garde par droit, toasts, page d'erreur. Brainstorm le 2026-10-24, réalisation le 2026-10-25 (après 0.5 et 0.6). Avant : coquille, login mock, `http`, toasts (un seul à la fois), `ErrorPage`, boundary. Sous-étapes :
   1. Droits : type `Permission` (`clientFiles.access`, `clientFiles.readContent`, `clientFiles.purge`, `formTemplates.manage`, `reports.generate`, `accounts.manage`), `User.permissions`, hook `usePermissions()` / `hasPermission`. Prédicats nommés pour les règles contextuelles (contenu des dossiers, propriété d'un document) au fil des étapes concernées.
   2. Mock d'auth : profils par nom d'utilisateur — `admin` (tout), `intervenant` (`clientFiles.access` + `clientFiles.readContent`), `saisie` (aucun droit), `desactive` (erreur « compte désactivé »), tout autre nom = tous les droits. Moyen de faire expirer la session (401) pour tester la reconnexion.
   3. Garde : `<RequirePermission permission>` en layout route ; refus = `ErrorPage` (403) rendue sur place dans la coquille, URL conservée.
   4. Erreurs de page : 403/404 d'une requête de page → `throwOnError` + `errorElement` de route → `ErrorPage` sur place ; route inconnue → même page (404). 5xx / réseau → `ErrorAlert` dans la page avec « Réessayer ». Erreurs de formulaire inchangées (inline). Pas de route `/error/:code`.
   5. Session expirée : un 401 sur n'importe quel appel ouvre une modale de reconnexion verrouillée sur l'utilisateur courant (lien « Ce n'est pas moi / se déconnecter ») ; appels concurrents en attente de la même modale ; l'appel échoué est rejoué après reconnexion ; Annuler = déconnexion → `/login`.
   6. Toasts : `SnackbarProvider` maison conservé (pas de lib), message seul ; appelable hors React pour le `MutationCache` : `meta.success` (message de succès) et toast d'erreur automatique pour les mutations hors formulaire.
   7. Navigation : section sans titre (Tableau de bord, Clients, Rapports), « Saisie rapide » (raccourcis, alimentée à l'étape 6), « Administration » (Modèles, Raccourcis, Comptes, Purge) ; liens filtrés par droit, section vide masquée. L'accueil devient le tableau de bord ; mot de passe dans le menu profil.
   8. Clés i18n fr/en (droits, erreurs, reconnexion, nav).

   Réalisé (2026-10-25) :
   - Revue de l'existant selon 0.5 / 0.6 : chemins en dur (`/`, `/login`) remplacés par des constructeurs ; `RouteObject[]` par feature ; effets inline d'`I18nProvider` et `HideBootSplash` extraits dans des hooks (`*-hooks.ts`) ; `login` lève une `TranslatedError` au lieu de renvoyer `false`.
   - Une feature par dossier de `containers/` avec `<feature>-routes.tsx` (routes + chemins) ; pages des étapes suivantes en attente (« Page à venir »), pour tester gardes et nav. `Home` → `Dashboard` ; mot de passe : `/profile/password`.
   - 401 : `withSession` (`src/api/session.ts`) enveloppe `http` et les mocks authentifiés (`mockAuthenticatedResponse`) ; `ReauthenticationHandler` enregistre la modale (non fermable au clic extérieur : option `dismissible` d'`openDialog`). Test : menu profil → « Simuler l'expiration de la session » (deux appels concurrents, toast « Session valide »).
   - Toasts : store module + `useSyncExternalStore` (`src/providers/snackbar.ts`, `showSnackbar`) rendu par `SnackbarHost` ; plus de contexte. `MutationCache` dans `src/api/query-client.ts` : `meta.success` (clé i18n), toast d'erreur sauf `meta.inlineError` et 401.
   - Erreurs de page : `isPageError` (`throwOnError`), `RouteErrorPage` (`errorElement` sous la coquille, réinitialise l'error boundary de TanStack) ; `ErrorAlert` `onRetry` ; « Recharger » masqué pour 403 / 404.
   - Conventions : `errors.md`, `permissions.md`, `feedback.md`.
   - Non vérifié : test manuel dans le navigateur (profils, garde, 404, reconnexion).
   - Reporté à l'étape 12 : l'appel de login réel ne doit pas passer par `withSession` (un 401 = mauvais mot de passe ; sinon la modale attendrait sa propre reconnexion).

   Droits par route (référence pour les étapes suivantes) :
   | Route | Droit |
   |---|---|
   | tableau de bord, mot de passe, saisie rapide, document (`client-documents/:id`) | aucun (API : propres documents seulement sans `clientFiles.readContent`) |
   | clients (liste, fiche, édition, nouveau document, liens), **impression** | `clientFiles.access` ; notes/documents visibles avec `clientFiles.readContent` |
   | purge | `clientFiles.purge` |
   | revue des fichiers téléversés | `clientFiles.readContent` |
   | modèles, **raccourcis** | `formTemplates.manage` |
   | comptes, dossiers bloqués | `accounts.manage` |
   | rapports | `reports.generate` |
0.5. ✅ **Mise à jour des packages** (brainstorm et réalisation le 2026-10-25, branche `step-0.5-packages`). À faire **avant le reste de l'étape 0** (gardes et `errorElement` écrits directement en react-router 8). Un commit par lot ; chaque lot se termine par `pnpm check`, `pnpm lint`, `pnpm build` et un test manuel (login + accueil). Aucun test automatisé n'existe encore.
   0. Commit préalable de l'état actuel de l'étape 0 (fondations sans design system), pour isoler chaque lot.
   1. Outillage : `vite` 8, `@vitejs/plugin-react-swc` 4, `vitest` 5 (mis à jour même sans tests), `globals` 17, `@types/node` 24 (Node 24). `vite-tsconfig-paths` retiré : `resolve.tsconfigPaths` natif de Vite 8.
   2. `typescript` 6.0 : retirer `baseUrl` (`paths` relatifs au tsconfig) et régler les autres dépréciations (ce qui cassera en 7).
   3. ESLint 10 : `eslint` / `@eslint/js` 10, `eslint-plugin-react` remplacé par `@eslint-react/eslint-plugin` 5, `eslint-plugin-react-hooks` 7 (config `recommended-latest` à adapter dans `eslint.config.mts`). Mini-spike : comparer la sortie du lint avant / après et recenser les règles perdues / gagnées. `react/function-component-definition` abandonnée sans remplacement. Résultat : les `react/*` perdues sont couvertes par TS (`jsx-no-undef`, `no-unknown-property`, `jsx-no-duplicate-props`, `no-deprecated`), ont un équivalent `@eslint-react` (`jsx-key` → `no-missing-key`…) ou visent les classes ; gagnées : `@eslint-react` (fuites de rendu conditionnel, `use()`, `<Context>` provider, `web-api-no-leaked-*`…) et les règles React Compiler de react-hooks 7. Nouvelles erreurs corrigées dans le code.
   4. `react-router-dom` 6 → `react-router` 7 puis 8, mode **data** (`createBrowserRouter`), sans `loader`.
   5. `i18next` 26 + `react-i18next` 17 + `i18next-http-backend` 4 ensemble ; `@hookform/resolvers` 5 puis 6 (le cast du resolver yup dans `FormContainer` a disparu).
   - ✅ `@mui/material` 9.5 (2026-10-24). MUI X retiré ; à réinstaller en version 9 au besoin (DataGrid pour les listes, DatePickers pour les champs date).
   - Constaté le 2026-10-25 (étape 0.6) : pnpm 11 revérifie le lockfile contre `minimumReleaseAge` à chaque `pnpm <script>` ; `@hookform/resolvers@6.0.0` (publié le 2026-10-19 05:35 UTC) fait donc échouer `pnpm check` / `lint` / `build` jusqu'au 2026-10-26 ~05:35 UTC. L'entrée du journal 0.5 (« figée dans le lockfile ») était inexacte : l'exception est remise dans `pnpm-workspace.yaml`, son retrait est la dernière étape du plan (13).
   - Bloqué : `typescript` 7 — `typescript-eslint` (même en canary) exige `<6.1.0` : ses règles typées dépendent de l'API JS du compilateur, absente de TS 7 (Go).
0.6. ✅ **Conventions d'équipe** (brainstorm et réalisation le 2026-10-25, branche `step-0.6-conventions`) (catalogue `list-conventions` du plugin continuousai). À faire **avant le reste de l'étape 0** (gardes, `http`, i18n écrits directement selon les conventions retenues). Seules les conventions frontend (`techStack: react`) sont considérées :
   `react-custom-hook-extraction`, `react-env-variables`, `react-feature-switches`, `react-i18next`, `react-msal-auth`, `react-mui-button-wrappers`, `react-mui-controls`, `react-routing`, `react-schema-validation`, `react-tanstack-query`, `react-url-navigation`.
   - Déroulement : **une convention à la fois** — résumé de la convention, exemple de code KeepTrack qui la respecte, puis décision : retenue telle quelle / adaptée / rejetée (avec la raison, consignée au journal).
   - Les conventions qui dépendent des librairies `@if/*`, de MSAL, des gabarits ARM ou de ConfigApi sont jugées sur leur principe, adapté à la stack du projet (pas de dépendance `@if/*`).
   - Résultat : conventions retenues documentées dans `doc/conventions/` (voir sous-étape 1) ; écarts avec le code existant listés et corrigés dans un commit dédié.
   - Hors périmètre : `playwright-*` (à reprendre avec la décision ouverte sur les tests), conventions `dotnet-*` (étape 12).

   Verdicts (détail au journal) : adaptées — `tanstack-query`, `custom-hook-extraction`, `schema-validation`, `mui-controls`, `routing`, `url-navigation`, `mui-button-wrappers`, `i18next`, `env-variables` ; rejetées — `feature-switches`, `msal-auth`. Bad-habits du catalogue : pas de suffixe `Async`/`Sync`.

   Sous-étapes (un commit pour la doc des conventions, un commit pour les écarts ; chacun : `pnpm check`, `pnpm lint`, `pnpm build`, test manuel login + nav + page d'erreur) :
   1. Doc des conventions, en anglais : `doc/conventions.md` (index : un lien + « quand le lire » par fichier) et `doc/conventions/*.md`, un fichier par sujet KeepTrack (pas par clé du catalogue). Chaque fichier : *When to read* (une ligne, reprise dans l'index), *Rules* (puces courtes), *Example* (code KeepTrack), *Avoid* (anti-patterns probables), *Source* (conventions du catalogue d'origine + renvoi au journal pour les écarts).
      `CLAUDE.md` garde les règles courtes transversales (formatage, MUI 9 `slotProps`, clés `en`/`fr`, pas de `fetch` dans les composants, couleurs, typographie, nommage) et un pointeur « lire `doc/conventions.md` puis les conventions concernées avant de coder » ; ses règles détaillées (formulaires…) migrent vers les fichiers. `.claude/commands/implement-step.md` : même consigne de lecture avant de coder. Pas de hook pour l'instant. Fichiers et contenu :
      - `data-fetching.md` (`react-tanstack-query`, + `http`) : hooks `use[Action][Resource]` dans `api/*-api.ts`, jamais `useQuery`/`useMutation` dans un composant ; résultat brut renvoyé, déstructuré en renommant à l'appel (`const { data: client, isPending: isClientPending } = useGetClient(id)`) ; factory de clés `xQueryKeys` par domaine en `as const`, filtres typés dans la clé ; `setQueryData` si le serveur renvoie la ressource, sinon `invalidateQueries` ; transformation DTO → modèle dans `api/` ; effets secondaires non critiques de `onSuccess` en `try/catch` ; `useQueryClient()` dans le hook.
      - `hooks.md` (`react-custom-hook-extraction`) : composant = quelques hooks puis JSX ; logique descriptible en une phrase, `useEffect` à cleanup/async ou > ~50 lignes avant le `return` → hook ; hooks propres à un composant dans `Composant-hooks.ts`, hooks génériques réutilisés dans `useX.ts` ; contexte exposé par un hook qui lève hors provider ; callbacks retournés en `useCallback` ; pas de `useMemo` trivial.
      - `forms.md` (`react-schema-validation` + `react-mui-controls`, + `FormContainer`, `useFormDialog`, `mode: 'onTouched'`, `defaultValues ?? schema.getDefault()`) — schémas : `*-schema.ts` co-localisé, constante (factory si paramètres, mémoïsée par l'appelant), type `InferType` exporté, `.default()` sur chaque champ ; `.when()` / `.test()` + `ref('$x')` avec contexte typé ; aucune logique d'affichage/désactivation dans le schéma ; messages = références i18n (`yup-locale.ts`) ; extensions (`emptyToNull`…) par `addMethod` au besoin.
        champs : `Controlled*` uniquement ; `Grid` + `size` ; `FormProvider` + `useFormContext` pour les lignes de tableau ; `setValue(…, { shouldValidate: true })` sur les champs dépendants ; wrappers métier génériques (`FieldPathByValue`) ; options d'énumération via `useEnumOptions` (au premier besoin).
      - `routing.md` (`react-routing` + `react-url-navigation`) — routes : chaque feature exporte un `RouteObject[]` assemblé par `Router.tsx` (pas de `<Routes>` descendants) ; constructeurs de chemins par feature (`clientPaths.detail(id)`) pour toute navigation, jamais de chemin en dur ; `useRouteParam('id')` (lève si absent) ; `useBlocker` sur tout formulaire d'édition modifié ; `lazy` pour les pages lourdes.
        URL : filtres et pagination dans l'URL seulement (`useSearchParams`, copie de `URLSearchParams`, clés nulles supprimées, `replace: true`), forme décrite par un schéma yup ; pas d'`encodeURIComponent` avant `set` ; pas de `window.location` (sauf « Recharger » d'`AppErrorBoundary`).
      - `mui-components.md` (`react-mui-button-wrappers`) : `href` sur les composants MUI (routé par `LinkComponent`), pas de `component={Link}` ; wrapper de bouton : `TypeMap` + `Pick` + cast `ExtendButtonBase` + `displayName` + `<span>` si désactivé, `ref` en prop (pas de `forwardRef`) ; pas de barrel `index.ts`.
      - `i18n.md` (`react-i18next`) : pluriels `_zero/_one/_other`, 3–4 niveaux max, énumérations dans la section `enum` de `translation.json` (`enum.<Enum>.<valeur>`) ; hors React : instance de `@src/i18n`.
      - `env.md` (`react-env-variables`) : variables `VITE_` dans `.env.development` **et** `.env.production` (commités, noms + valeurs non secrètes, valeurs de prod fixées à la main avant le build), déclarées dans `vite-env.d.ts`, lues par le service qui les utilise ; pas de `.env.local`.
      - `CLAUDE.md` (règle courte) : pas de suffixe `Async` / `Sync`.
   2. TanStack Query : `src/@types/react-query.d.ts` enregistrant `defaultError: HttpError`.
   3. Hooks : `useNavSections.ts` → `TemplateGlobal-hooks.ts`.
   4. Formulaires : `FormContainer` — resolver mémoïsé sur `schema`, `mode: 'onTouched'` par défaut (prop pour surcharger), prop `context`, `defaultValues ?? schema.getDefault()` ; `login-schema.ts` avec `.default('')` et type `LoginSchemaType` exporté ; `LoginForm` sans `defaultValues`.
   5. Routes : hook `useRouteParam` (emplacement provisoire `src/components/Layout/`, à revoir à l'étape 1). `RouteObject[]` par feature et constructeurs de chemins : dès la première feature (étape 0 reste : gardes ; étape 4 : clients).
   6. Boutons : `src/theme/LinkComponent.tsx` (adaptateur `href` → `to`, `href` externe / `mailto:` laissé en `<a>`), enregistré dans `components.ts` (`MuiButtonBase`, `MuiButton`, `MuiIconButton`, `MuiListItemButton`, `MuiTab`, `MuiLink`) ; `TemplateGlobal` : `component={NavLink}` / `component={RouterLink}` → `href` (+ `aria-current="page"`, que fournissait `NavLink`) ; `ErrorPage` : `href="/"` ne recharge plus la page. Réalisé : `LinkComponent` rend aussi un `<a>` hors du routeur (`useInRouterContext`), car `AppErrorBoundary` rend `ErrorPage` au-dessus du `RouterProvider` ; un `Link` du routeur y planterait.
   7. i18n : vérification à la compilation que `en/translation.json` a la structure de `fr`. Réalisé dans `src/i18n/index.ts`, pas dans `i18next.d.ts` : `skipLibCheck` ignore aussi nos propres `.d.ts` (vérifié : une clé en trop en `en` passait). Testé : clé ajoutée en `en` seulement → `tsc` échoue (TS2344).
   8. Env : `VITE_ENV` retiré ; `.env.production` créé (`VITE_API_URL=`) ; `VITE_API_URL` déclaré obligatoire, repli `?? ''` retiré de `http.ts`.

   Reporté aux étapes concernées : `errors.md`, `permissions.md`, toasts / dialogs dans `doc/conventions/` (reste de l'étape 0) ; `useEnumOptions` et locale date-fns (étape 3) ; `TooltipIconButton` + 🔬 mini-spike typage `ExtendButtonBase` sans `forwardRef` sous MUI 9, `PageHeader` / fil d'Ariane / retour sans `?backTo=`, hook de filtres de liste, premier `useBlocker` (étape 4) ; `lazy` sur l'éditeur (étape 8) ; expiration du jeton en cache et profils de login simulé réservés à `import.meta.env.DEV` (étape 12).
1. ⬜ **Découpage et conventions** : organisation des dossiers (par domaine / feature vs `containers`/`components` actuel), frontières entre modules, mise à jour de `CLAUDE.md`.
2. ⬜ **Modèle de domaine et API mock** : types (Client, FormTemplate, Document, UploadedFile, ClientLink, Notification, Subscription, User, FormShortcut, BlockedFile), contrats d'API, jeu de données mock, factories de clés par domaine et invalidation (forme fixée en 0.6).
3. ⬜ **Moteur de formulaires dynamiques** : rendu d'un modèle, génération du schéma de validation, mode lecture seule / impression. Bloquant pour 4, 5, 6, 9.
4. ⬜ **Clients** : liste, création/édition, fiche, archivage/restauration/suppression, export.
5. ⬜ **Dossier client** : notes d'évolution, documents, fichiers (upload), liens entre dossiers.
6. ⬜ **Saisie rapide et raccourcis** : page fill-form, CRUD des raccourcis, liens dans la navigation.
7. ⬜ **Tableau de bord, suivi et notifications** : mes clients, documents incomplets, abonnements, compteurs, marquage lu.
8. ⬜ **Éditeur de modèles de formulaire** : palette, arbre, glisser-déposer, attributs, propriétés, champs verrouillés.
9. ⬜ **Impression** du dossier client complet.
10. ⬜ **Administration** : comptes et rôles, dossiers bloqués, purge.
11. ⬜ **Rapports et mon compte** : génération de rapport, changement de mot de passe.
12. ⬜ **Backend** (hors périmètre pour l'instant) : garder l'ancien Express/Mongo, le réécrire, ou autre.
13. ⬜ **Retirer l'exception `minimumReleaseAge`** de `@hookform/resolvers@6.0.0` dans `pnpm-workspace.yaml` (possible dès le 2026-10-26 ~05:35 UTC), puis vérifier que `pnpm check` passe sans elle.

## Décisions ouvertes (à brainstormer)

🔬 = à trancher par spike.

- **Découpage** : par domaine (`features/clients`, `features/forms`…) ou conserver la structure `Loan/frontend` ?
- **Format du modèle de formulaire** : arbre imbriqué vs nœuds à plat + `parentId` (ancien), versionnage des modèles vs archivage de choix/colonnes.
- 🔬 **Validation dynamique** : yup généré depuis le modèle (cohérent avec `FormContainer`) vs autre.
- 🔬 **Texte riche** : remplaçant de Quill (Tiptap, Lexical…) et stockage (HTML vs JSON).
- 🔬 **Glisser-déposer** de l'éditeur : `@dnd-kit`, `pragmatic-drag-and-drop`… (le DnD est conservé).
- 🔬 **Notifications** : polling (`refetchInterval`) vs SSE/WebSocket ; modèle de données « lu / non lu ».
- **Rôles par organisme** (horizon lointain, ne pas bloquer) : rôles = regroupements de droits configurés par organisme ; écran de gestion (étape 10) et multi-organisme (login, données, modèles) à cadrer le moment venu.
- **Durée et renouvellement de session** côté backend (étape 12) ; l'ancienne app : JWT 24 h.
- **Fichiers** : stockage, aperçu, limite de taille, progression d'upload sans axios.
- 🔬 **Impression** : CSS print sur une page dédiée vs génération PDF.
- **Navigation retour sans `?backTo=`** (étape 4) : fil d'Ariane / `PageHeader`, retour vers la liste avec ses filtres (désormais dans l'URL, décidé en 0.6), cas du lien direct.
- 🔬 **oxlint + tsgolint** à la place d'ESLint : seule voie propre vers TS 7 (règles typées via TS 7) ; couverture d'import-x et du plugin TanStack Query à vérifier. Pas avant que le besoin (vitesse, pérennité) se fasse sentir.
- **Tests** : niveau visé (vitest unitaires sur le moteur de formulaires au minimum ?).

## Journal des décisions

| Date | Étape | Décision | Raison |
|---|---|---|---|
| 2026-10-24 | — | Aucune perte de fonctionnalité ; choix techno par spikes | Intention de départ |
| 2026-10-24 | 0 | Fiche client statique existante renommée `Examples` (exemple de patterns, pas un module métier) | La fiche client sera dynamique comme l'ancienne |
| 2026-10-24 | 0 | Design system copié d'Iceberg.Common retiré (avec `Examples`) ; MUI 9 brut + thème « Fresh » écrit de zéro (cyan `#0284c7`/`#06b6d4`, teal `#0d9488`/`#14b8a6`, Inter, typo compacte) ; formulaires, dialogs, pipeline d'erreurs et coquille réécrits en version minimale | ~300 fichiers non maîtrisés, conçus pour un autre domaine, bloquants pour la migration MUI 9 ; seuls ces 4 blocs avaient de la valeur |
| 2026-10-24 | 0 | Primary/secondary clairs en teinte 600 plutôt que les 500 de la charte | Texte blanc sur `#0ea5e9` / `#14b8a6` : 2.8:1 / 2.5:1 (échec AA) |
| 2026-10-24 | 0 | AppBar claire (surface + bordure) ; couleurs du logo (`palette.legacy`) réservées au wordmark et au splash | Look « Linear » ; le logo navy/vert reste l'identité de marque |
| 2026-10-24 | 0 | Le front ne teste que des **droits** (`User.permissions`), jamais des rôles ; les comptes reçoivent leurs droits directement pour l'instant | Les rôles deviendront des regroupements de droits configurables par organisme (horizon lointain) ; le front n'a pas à savoir d'où viennent les droits |
| 2026-10-24 | 0 | Droits renommés côté front (`clientFiles.access`, `clientFiles.readContent`, `formTemplates.manage`, `reports.generate`, `accounts.manage`) ; traduction vers les anciennes valeurs dans l'API d'auth si l'ancien backend est conservé | Les anciens identifiants décrivent mal leur portée (`canCreateClientFiles` ouvre toute la section clients) ou sont des noms de rôles |
| 2026-10-24 | 0 | Nouveau droit `clientFiles.purge` | La purge (suppression de masse irréversible) dépendait de `canCreateClientFiles`, détenu par quasi tous les intervenants |
| 2026-10-24 | 0 | Raccourcis de formulaire sous `formTemplates.manage` | Ancienne incohérence : écran `usersManager`, écriture API `formsManager` |
| 2026-10-24 | 0 | Impression du dossier : même garde que la fiche | Sans garde avant : quiconque avait l'URL pouvait imprimer un dossier non consultable à l'écran |
| 2026-10-24 | 0 | Accès refusé / 403 / 404 / route inconnue : `ErrorPage` sur place, URL conservée ; plus de `/error/:code` | Retour navigateur fonctionnel ; un seul rendu d'erreur |
| 2026-10-24 | 0 | 401 → modale de reconnexion verrouillée sur l'utilisateur courant, appel rejoué | Perte de saisie réelle (longues notes) ; traçabilité : pas de saisie sous l'identité d'un autre |
| 2026-10-24 | 0 | Toasts : un seul à la fois, message sans titre, `SnackbarProvider` maison (pas de notistack / sonner) | L'empilement servait aux erreurs en cascade, désormais inline ou en page ; une lib n'apporte rien pour un toast unique |
| 2026-10-24 | 0 | Dossiers bloqués appliqués par le backend seulement (mock à l'étape 2) | Le front n'affiche que ce que l'API renvoie ; refus = 403/404 → page d'erreur |
| 2026-10-24 | 0 | Mock d'auth : profils préréglés par nom d'utilisateur | Tester gardes et nav sans UI jetable |
| 2026-10-24 | 0 | Nav en sections (général / Saisie rapide / Administration), filtrée par droit, sections vides masquées | Remplace la barre + menu Admin de l'ancienne app |
| 2026-10-25 | 0.5 | Mises à jour avant la fin de l'étape 0 ; un commit par lot, précédé d'un commit de l'état actuel | Écrire les gardes une seule fois en react-router 7 ; pouvoir isoler / défaire un lot |
| 2026-10-25 | 0.5 | react-router 7 en mode data, sans `loader` ; pas de mode framework | `errorElement` sous la coquille (erreur sur place, reset auto), `useBlocker` ; TanStack Query reste le seul cache ; le mode framework ramène routes par fichiers et SSR |
| 2026-10-25 | 0.5 | `eslint-plugin-react` remplacé par `@eslint-react/eslint-plugin` pour passer à ESLint 10 ; règle des composants en fonction fléchée abandonnée | Seul bloqueur d'ESLint 10, plugin figé ; la convention n'a pas besoin d'être imposée |
| 2026-10-25 | 0.5 | TypeScript 6.0, pas 7 | Les règles typées de typescript-eslint dépendent de l'API JS du compilateur, absente de TS 7 ; deux compilateurs = bricolage ; TS 6 règle les dépréciations qui casseront en 7 |
| 2026-10-25 | 0.5 | react-hooks 7 en `configs.flat.recommended` (pas `recommended-latest`, devenu le jeu expérimental) ; les règles de hooks dupliquées par `@eslint-react` 5 désactivées côté `@eslint-react` | react-hooks (React Compiler) reste la référence officielle ; éviter les doublons de signalement |
| 2026-10-25 | 0.5 | Sections de nav identifiées par un `id` (clé React) | `no-array-index-key` ; le titre traduit change avec la langue |
| 2026-10-25 | 0.5 | react-router 8 (8.4, `minimumReleaseAge` de pnpm : 7 jours) ; `@hookform/resolvers` 6 (installé via une exception ponctuelle à `minimumReleaseAge`, retirée aussitôt : la version est figée dans le lockfile) ; restés en retrait : `@types/node` 24 (Node 24), TS 6 | Périmètre décidé au brainstorm ; à réévaluer dans un prochain lot |
| 2026-10-25 | 0.6 | `react-tanstack-query` adoptée sauf le retour en tuple : les hooks renvoient le résultat brut, déstructuré en renommant à l'appel | Le tuple perd le rétrécissement de type (`data` reste `T \| undefined` après `isPending`) et `isFetching` / `refetch` ; les conventions elles-mêmes varient (3, 4 ou 2 éléments) ; le renommage garde des noms identifiables |
| 2026-10-25 | 0.6 | `defaultError: HttpError` enregistré globalement | Pas d'axios : `HttpError` est le type d'échec de `http` |
| 2026-10-25 | 0.6 | Hooks propres à un composant dans `Composant-hooks.ts` ; hooks génériques réutilisés dans leur propre `useX.ts` | Convention suivie pour le local ; un hook générique est le module lui-même |
| 2026-10-25 | 0.6 | Schémas : constante sans paramètre, factory sinon ; resolver mémoïsé dans `FormContainer` ; messages restent des références i18n ; erreur de soumission par `throw` (pas `errors.root`) ; pas de défauts asynchrones via `queueMicrotask` | Factory sans argument = cérémonie ; message traduit à l'affichage suit le changement de langue ; conventions du projet déjà établies |
| 2026-10-25 | 0.6 | Validation en `mode: 'onTouched'` par défaut (surchargeable) | Reproduit l'ancienne app (erreur sur champ `touched` avec redux-form) ; `onChange` affiche une erreur dès la première frappe |
| 2026-10-25 | 0.6 | Valeurs par défaut : `defaultValues ?? schema.getDefault()` ; `.default()` sur chaque champ ; édition = `defaultValues` depuis les données | Une seule source ; le moteur de formulaires dynamiques générera les défauts avec le schéma |
| 2026-10-25 | 0.6 | Routes : `RouteObject[]` par feature assemblés par la racine, pas de `<Routes>` descendants ; pas de route fourre-tout qui redirige ; `useRouteParam` qui lève au lieu de `if (!id) return null` | Les routes descendantes perdent `errorElement` et `lazy` du mode data ; 404 sur place (étape 0) ; un `return null` masque un bogue de routage |
| 2026-10-25 | 0.6 | Navigation par constructeurs de chemins par feature (`clientPaths.detail(id)`), ni relatif (`..`) ni absolu en dur | Les deux conventions se contredisent ; un constructeur rend un renommage sûr et vérifié par TS, reste lisible, et sert les pages atteignables par plusieurs chemins |
| 2026-10-25 | 0.6 | Filtres et pagination des listes dans l'URL, `replace: true` ; filtres typés dans la clé de requête (pas `params.toString()`) ; pas d'`encodeURIComponent` avant `URLSearchParams.set` | URL seule source de vérité ; `set` encode déjà (double encodage) |
| 2026-10-25 | 0.6 | `LinkComponent` enregistré dans le thème ; wrappers de bouton avec `ref` en prop (pas `forwardRef`) ; pas de barrel `index.ts` | `href` routé partout sans `component={Link}` (corrige le rechargement d'`ErrorPage`) ; `forwardRef` en voie d'abandon sous React 19 ; barrels nuisibles au HMR et sources de cycles |
| 2026-10-25 | 0.6 | Énumérations i18n dans une section `enum` de `translation.json`, pas un namespace séparé ; vérification à la compilation que `en` a la structure de `fr` | Le namespace `enum` vient de `@if/core`, absent ici ; un seul fichier typé par langue ; aujourd'hui une clé manquante en `en` passe inaperçue |
| 2026-10-25 | 0.6 | Env : `.env.development` + `.env.production` commités (noms + valeurs non secrètes, prod fixée à la main avant le build) ; pas de jetons ARM ni `getEnvRuntimeVariable` ; `VITE_ENV` retiré ; `VITE_API_URL` obligatoire | Pas de CI/CD ni de pipeline pour ce projet ; valeurs connues au build, donc l'évaluation statique de Vite est correcte |
| 2026-10-25 | 0.6 | `react-feature-switches` rejetée | Un seul développeur, pas de pipeline ni de backend de configuration ; une fonctionnalité inachevée reste sur sa branche |
| 2026-10-25 | 0.6 | Conventions dans `doc/conventions/` (un fichier par sujet KeepTrack, en anglais) + index `doc/conventions.md` ; `CLAUDE.md` ne garde que les règles courtes transversales et un pointeur ; lecture imposée par `/implement-step` ; pas de hook | `CLAUDE.md` est chargé à chaque session : des règles détaillées hors sujet diluent le contexte ; un fichier par sujet évite deux fichiers qui se recoupent (`schema-validation`/`mui-controls`, `routing`/`url-navigation`) ; un hook ne ferait que rappeler, à chaque modification — à ajouter seulement si les conventions sont ignorées |
| 2026-10-25 | 0.6 | `react-msal-auth` rejetée ; droits gardés en `User.permissions: Permission[]` (pas de table de booléens) | Pas d'Azure AD ; 401 déjà couvert par la modale de reconnexion ; l'union `Permission` donne déjà la sûreté de type |
| 2026-10-25 | 0.6 | `LinkComponent` retombe sur un `<a>` hors du routeur et pour les URL externes | `ErrorPage` est aussi le rendu de dernier recours d'`AppErrorBoundary`, au-dessus du routeur |
| 2026-10-25 | 0.6 | Exception `minimumReleaseAge` de `@hookform/resolvers@6.0.0` remise ; retrait = étape 13 | pnpm 11 revérifie le lockfile à chaque script : sans l'exception, `pnpm check` / `lint` / `build` / `dev` échouent jusqu'au 2026-10-26 |
| 2026-10-25 | 0.6 | Contrôle de structure `en` ↔ `fr` dans un `.ts` (`src/i18n/index.ts`) | `skipLibCheck: true` ne vérifie pas nos `.d.ts` : le contrôle placé dans `i18next.d.ts` ne détectait rien |
| 2026-10-25 | 0 | Toasts : store module (`useSyncExternalStore`) + `showSnackbar`, sans contexte | Le `MutationCache` est hors React ; un contexte plus un pont vers l'extérieur ferait deux chemins pour la même chose |
| 2026-10-25 | 0 | 401 : rejeu par `withSession` dans `http` (et les mocks authentifiés), modale enregistrée par le composant `ReauthenticationHandler` | Un seul point d'interception pour requêtes et mutations ; une promesse partagée fait attendre les appels concurrents sur la même modale |
| 2026-10-25 | 0 | Modale de reconnexion non fermable par le fond ni Échap | Un clic à côté déconnecterait et ferait perdre la saisie que la modale doit sauver |
| 2026-10-25 | 0 | Mutations : `meta.success` (clé i18n) et `meta.inlineError` (formulaires) ; pas de toast d'erreur pour un 401 | Clé traduite à l'affichage (langue courante) ; une erreur de formulaire est déjà affichée dans le formulaire ; un 401 arrivé jusque-là = déconnexion volontaire |
| 2026-10-25 | 0 | Pages des étapes suivantes créées vides (« Page à venir ») avec leurs routes, gardes et chemins | Tester gardes et nav par profil maintenant ; chaque page sera remplie à son étape |
| 2026-10-25 | 0 | `RouteErrorPage` réinitialise l'error boundary de TanStack | Sinon une requête en erreur (`gcTime: Infinity`, `retryOnMount` coupé par `throwOnError`) relève la même erreur à chaque réouverture de la page |
