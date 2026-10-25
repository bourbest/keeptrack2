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

0. 🟦 **Fondations** : layout, routing, auth mock, i18n, `http`, garde par droit, toasts, page d'erreur. Fait : coquille, login mock, `http`, toasts (un seul à la fois), `ErrorPage`, boundary. Reste (brainstorm fait le 2026-10-24 ; à reprendre après l'étape 0.5) :
   1. Droits : type `Permission` (`clientFiles.access`, `clientFiles.readContent`, `clientFiles.purge`, `formTemplates.manage`, `reports.generate`, `accounts.manage`), `User.permissions`, hook `usePermissions()` / `hasPermission`. Prédicats nommés pour les règles contextuelles (contenu des dossiers, propriété d'un document) au fil des étapes concernées.
   2. Mock d'auth : profils par nom d'utilisateur — `admin` (tout), `intervenant` (`clientFiles.access` + `clientFiles.readContent`), `saisie` (aucun droit), `desactive` (erreur « compte désactivé »), tout autre nom = tous les droits. Moyen de faire expirer la session (401) pour tester la reconnexion.
   3. Garde : `<RequirePermission permission>` en layout route ; refus = `ErrorPage` (403) rendue sur place dans la coquille, URL conservée.
   4. Erreurs de page : 403/404 d'une requête de page → `throwOnError` + `errorElement` de route → `ErrorPage` sur place ; route inconnue → même page (404). 5xx / réseau → `ErrorAlert` dans la page avec « Réessayer ». Erreurs de formulaire inchangées (inline). Pas de route `/error/:code`.
   5. Session expirée : un 401 sur n'importe quel appel ouvre une modale de reconnexion verrouillée sur l'utilisateur courant (lien « Ce n'est pas moi / se déconnecter ») ; appels concurrents en attente de la même modale ; l'appel échoué est rejoué après reconnexion ; Annuler = déconnexion → `/login`.
   6. Toasts : `SnackbarProvider` maison conservé (pas de lib), message seul ; appelable hors React pour le `MutationCache` : `meta.success` (message de succès) et toast d'erreur automatique pour les mutations hors formulaire.
   7. Navigation : section sans titre (Tableau de bord, Clients, Rapports), « Saisie rapide » (raccourcis, alimentée à l'étape 6), « Administration » (Modèles, Raccourcis, Comptes, Purge) ; liens filtrés par droit, section vide masquée. L'accueil devient le tableau de bord ; mot de passe dans le menu profil.
   8. Clés i18n fr/en (droits, erreurs, reconnexion, nav).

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
   - Bloqué : `typescript` 7 — `typescript-eslint` (même en canary) exige `<6.1.0` : ses règles typées dépendent de l'API JS du compilateur, absente de TS 7 (Go).
1. ⬜ **Découpage et conventions** : organisation des dossiers (par domaine / feature vs `containers`/`components` actuel), frontières entre modules, mise à jour de `CLAUDE.md`.
2. ⬜ **Modèle de domaine et API mock** : types (Client, FormTemplate, Document, UploadedFile, ClientLink, Notification, Subscription, User, FormShortcut, BlockedFile), contrats d'API, jeu de données mock, conventions TanStack Query (clés, invalidation).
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
- **État des listes dans l'URL** (recherche, page, archivés) et navigation retour sans `?backTo=`.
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
