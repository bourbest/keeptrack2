# Étape 2 — Modèle de domaine et API mock

[← plan](../../plan.md)

(brainstorm le 2026-10-25). Contrainte : la structure Mongo est en production et ne change pas ; on retravaille le frontend seul. Le **format d'échange est l'ancienne API Express** (`../KeepTrack/client/api`) à l'identique ; le **modèle de domaine** est propre, traduit dans `api/<domaine>-api.ts` (DTO privés, étape 1). Un mock **MSW** imite l'ancien serveur ; brancher le vrai = couper MSW et pointer `VITE_API_URL`. Couche API **complète** (types, DTO, conversions, fonctions, hooks, clés, invalidations) pour les 11 domaines : les étapes 4–11 ne font que de l'UI. Un commit par sous-étape ; `pnpm check`, `pnpm lint`, `pnpm build`, vitest ; test manuel : login par profil, expiration de session, réinitialisation des données.

## Sous-étapes

0. 🔬 **Mini-spike MSW** : MSW 2 + Vite 8, worker démarré en dev seulement (import dynamique, variable d'env selon `env.md`), absent du build de prod ; **progression d'upload XHR** à travers MSW (`upload.onprogress`). Si non émise : progression testable seulement contre le vrai backend, consigné.
1. **`http`** : `credentials: 'include'` (cookie JWT httpOnly) ; **jeton CSRF** reçu au login, gardé avec la session, envoyé en `x-csrf-token` sur toute écriture (relu à chaque envoi : le rejeu après reconnexion prend le nouveau) ; `http.getBlob` + `downloadBlob` (nom depuis `Content-Disposition`, object URL) ; `http.upload(path, file, { onProgress, signal })` en **XHR** (seule exception à `fetch`), via `withSession`, CSRF, `HttpError`.
2. **Types de domaine** (`src/types/`, feuille) :
   - `DateOnly` (`'YYYY-MM-DD'`, type marqué) + helpers purs (aujourd'hui local, conversion depuis/vers DTO) ; horodatages (`createdOn`, `modifiedOn`, `acceptPublipostageModifiedOn`) en `Date`.
   - `FormTemplate` à **deux niveaux** : `grids: FormGrid[]` (`columnCount: 1|2|3|4`), `fields: FormField[]` en union discriminée par `controlType` (input, textarea, rich-text, checkbox, checkbox-list, radio-list, combobox, date, title, paragraph, address, table) ; choix / colonnes / lignes avec `isArchived` ; verrous (`lockLabels`, `lockRequired`, `lockChoiceValues`, `lockMaxLength`, `lockMinValue`, `lockMaxValue`) ; `isSystem` ; propriétés normalisées (`clientLink`, brouillon, date du document + libellés, `preventShortcut`). Archivage, pas de versionnage.
   - `Client { id, isArchived, createdOn, modifiedOn, acceptPublipostageModifiedOn, values }`, `values` = partie système typée (prénom, nom, sexe, pronom, naissance, origine, type, notes, courriel, publipostage, téléphones `{value, messageOption}`, adresse) & `Record<string, FieldValue>`.
   - `ClientDocument` (`formId`, `clientId?`, statut, `documentDate: DateOnly`, `values`, auteur figé `ownerId` / `authorName` / `authorRole`), `UploadedFile`, `ClientLink` (autre bout joint), `Subscription`, `Notification { id, type, clientId, targetId, subject: 'note'|'document'|'file'|'link', createdOn }`, `Account` (`username`, prénom, nom, `organismRole`, `permissions`, `isArchived`), `BlockedFile` (client joint), `FormShortcut`, `OrganismRole`.
   - `FieldValue` : chaîne, booléen, `DateOnly`, id de choix, liste d'ids, adresse `{civicNumber, streetName, app, city, postalCode}`, tableau `{[lineId]: {[colId]: string}}`, texte riche = HTML (`string`, en attendant le 🔬 de l'étape 3).
3. **DTO et conversions** (`api/`), **sans perte** : le PUT de l'ancien serveur fait un `replaceOne`, donc tout attribut inconnu (nœud de modèle, client, compte, document) est gardé dans un sac opaque et renvoyé tel quel.
   - Modèle : nœuds à plat (`parentId`, `order`, racine `c0`) ↔ grilles / champs, `order` régénéré ; valeurs normalisées à l'entrée (`'600'` → 600, `'2'` → 2, `MANDATORY` → `'mandatory'`). Ids pointés (`mainPhoneNumber.value`) = valeurs imbriquées.
   - Client : DTO à plat ↔ `meta + values` ; `clientType` (libellé fr ajouté par le serveur) ignoré, libellé résolu depuis le modèle client dans la langue courante.
   - Dates : lecture `DateOnly` = 10 premiers caractères de l'ISO (règle de l'ancienne app : jour = partie date UTC) ; écriture `YYYY-MM-DDT00:00:00.000Z`. Corrections : `documentDate` d'un modèle « date de création » = **jour local** à la création (affichage : `createdOn`) ; `toDate` du rapport envoyé en `T23:59:59.999Z`.
   - Droits ↔ rôles Mongo : `clientFiles.access` ↔ `canCreateClientFiles`, `clientFiles.readContent` ↔ `canInteractWithClient`, `formTemplates.manage` ↔ `formsManager`, `reports.generate` ↔ `statsProducer`, `accounts.manage` ↔ `usersManager`, `clientFiles.purge` **dérivé** de `canCreateClientFiles` ; rôles inconnus conservés au PUT.
   - Notification : `subject` dérivé de `type` + `formId === EVOLUTIVE_NOTE_FORM_ID` ; `isRead` absent du domaine.
   - vitest : aller-retour DTO → domaine → DTO sur les modèles et clients du seed ; conversions de dates ; compteurs de notifications.
4. **Modules API** (fonctions + hooks `use[Action][Resource]` + `<domaine>QueryKeys` + invalidations, voir carte) : auth (`POST/DELETE /authenticate`, profil, `/my-account/change-password`), clients (liste paginée, `/my-clients`, archive / restore / delete en lot, purge aperçu + exécution, export `/reports/client-list`), modèles, documents (par client, par id, `/my-incomplete/list`), fichiers (métadonnées puis contenu ; **si le contenu échoue, `DELETE` des métadonnées** ; téléchargement par `uri`), liens, abonnements, notifications (`GET ?isRead=false` complet, `refetchInterval` 5 min + rafraîchissement au retour sur l'onglet ; lu = `DELETE` par ids, mise à jour optimiste ; compteurs = fonction pure), comptes + dossiers bloqués, raccourcis, rapports (`getBlob`), rôles d'organisme (`/list-options` filtré `OrganismRole` ; libellé `enum.organismRole.<code>`, sinon `name` en base, sinon le code). `auth-api.ts` passe de `mockResponse` à `http` ; `mock-latency.ts` disparaît.
5. **Mock MSW** (`src/api/mock/`) :
   - Base en mémoire persistée en `localStorage` (clé versionnée), action « Réinitialiser les données mock » à côté de « Simuler l'expiration » (menu profil, dev) ; contenus de fichiers uploadés en mémoire (fichier factice après rechargement) ; latence via `delay()`.
   - Seed : `@faker-js/faker` fr_CA, **graine fixe**, données fictives. Modèles système copiés de l'ancien seed + révisions (`clientTypeId`, `pronoun`, `notes` en texte riche, ids `CLIENT_FORM_ID` / `EVOLUTIVE_NOTE_FORM_ID`) ; 2–3 modèles couvrant tous les contrôles et cas limites (choix / colonnes / lignes archivés, grilles 1–4, dates min/max, MANDATORY ou non, brouillon ou non) ; un modèle archivé ; ~150 clients (dont archivés et « purgeables » > 7 ans) ; documents, notes (brouillons inclus), fichiers, liens, abonnements et notifications non lues pour `admin`, dossiers bloqués pour `intervenant` ; profils de l'étape 0 ; rôles d'organisme.
   - Fidèle à l'ancien Express : URL, `{totalCount, entities}`, `page` / `limit` (≤ 1000) / `sortby` / `sortdirection`, archivés exclus par défaut (`includeArchived` pour les modèles), recherche « commence par » sur `prénom nom` insensible casse et accents, lots d'ids dans le body, erreurs `{message, errors}` en 400 / 403 / 404, 204 sans contenu, login refusé / compte désactivé en 401, CSRF vérifié (403 sans jeton), session expirée en 401.
   - Effets serveur : validation du document contre son modèle, `clientId` requis si MANDATORY ; `acceptPublipostageModifiedOn` tenu à jour ; auteur figé ; cascade de suppression d'un client (fichiers, documents, notifications, liens des deux bouts, blocages, abonnements) ; archivage d'un client → suppression de ses abonnements ; purge = dernière modification (client, documents, fichiers) > 7 ans ; notifications aux abonnés sauf l'auteur (document créé / modifié, fichier créé, lien créé des deux côtés) ; unicités (lien, blocage, abonnement), pas de lien vers soi ; raccourci vers un modèle existant non archivé ; changement de mot de passe (ancien vérifié) ; exports en **CSV**.
   - Règles de droits **cibles** (trous corrigés, voir matrice).
6. **Doc et i18n** : `data-fetching.md` (DTO = ancien contrat, conversion sans perte, `DateOnly`, `http.upload` / `getBlob`, mock MSW), `env.md` si nouvelle variable, `CLAUDE.md` (« Currently mocked (MSW) »), clés fr/en (`enum.organismRole`, actions mock).

Réalisé (2026-10-25, sur `master`, un commit par sous-étape) :

- 0. MSW **3.0.3** (pas 2) + `@faker-js/faker` 10. Plugin `msw/vite` : worker servi par Vite en dev, émis seulement si `virtual:msw` survit à la garde ; rien dans `public/`. Spike (page jetable, upload XHR de 20 Mo) : à travers le worker, `upload.loadstart` puis la réponse, **ni `upload.progress` ni `upload.load`** → progression testable seulement contre le vrai backend ; `http.upload` se fie à `xhr.onload`.
- 1. `http` : `credentials: 'include'`, `x-csrf-token` relu à chaque écriture (`api/csrf.ts`, localStorage), `getBlob` (`{ blob, filename }`, `filename*=` RFC 5987 compris), `upload` (XHR PUT multipart, partie `file`, via `withSession`), `delete(path, body)` (lots d'ids), `fromServerRoot` (l'`uri` d'un fichier est hors `/api`), `withoutSession` (voir journal) ; `downloadBlob` dans `api/download-blob.ts`.
- 2. `src/types/` : `date-only.ts` (+ tests), `common.ts` (`Labels`, `Passthrough`, `Page`, `PageRequest`, `Unsaved`), `field-value.ts`, `form-template.ts`, `client.ts` (+ `PurgeCandidate`), `client-document.ts`, `uploaded-file.ts`, `client-link.ts`, `subscription.ts`, `notification.ts` (+ `NotificationCounts`), `account.ts` (+ `BlockedFile`), `form-shortcut.ts`, `organism-role.ts`, `report.ts`. `User` : `email` retiré (absent de l'ancien serveur), `username` et `organismRole` ajoutés ; le menu profil montre le nom d'utilisateur.
- 3. Conversions dans chaque `api/<domaine>-api.ts`, helpers dans `api/dto.ts`, rôles ↔ droits dans `api/roles.ts`. Seed des modèles (`mock/seed/form-templates.ts` : système avec révisions de production, « Suivi de rencontre » couvrant tous les contrôles et cas limites dont un nœud `file` mort, « Inscription » sans lien ni brouillon, un modèle archivé) et des comptes. vitest : aller-retour des 5 modèles et des 150 clients du seed, normalisations, nœuds non modélisés, document, compte (rôle inconnu, `email`), notifications (sujet, compteurs), `DateOnly`.
- 4. 12 modules : auth, client (liste paginée, fiche, mes clients, archive / restore / delete, purge, export), form-template, document (« supprimer » = archiver, comme l'ancien serveur), uploaded-file (2 temps + nettoyage, renommer, supprimer, télécharger), client-link, subscription, notification (polling 5 min + focus, `select` pour les compteurs, lecture optimiste avec retour arrière), account (+ archive / restore, dossiers bloqués), form-shortcut, report, organism-role. `useOrganismRoleLabel` dans `components/Account/`. Clés et invalidations selon la carte.
- 5. Mock : `mock/kit.ts` (latence `delay()`, CSRF puis session comme l'ancien ordre des middlewares, erreurs `{ message, errors }`, pagination, droits), `db.ts` (localStorage `keeptrack.mock-db.v1`, contenus en mémoire), `validation.ts` (valeurs contre le modèle, structure du modèle), `effects.ts` (notifications aux abonnés, cascade, purge, `clientType`), handlers par domaine, `seed/seed.ts` (faker fr_CA, graine fixe, dates relatives à `now`). Démarré dans `main.tsx` avant le rendu. Menu profil (mock seulement) : « Simuler l'expiration », « Réinitialiser les données mock ».
- 6. `data-fetching.md` réécrit (ancien contrat, DTO sans perte, `DateOnly`, `getBlob` / `upload`, mock), `env.md` (`VITE_API_MOCK`, garde `DEV` en ligne), `permissions.md` (comptes mock), `structure.md`, `CLAUDE.md`. Tests des règles du mock (validation, purge, cascade).
- Vérifications : `pnpm check`, `pnpm lint`, `pnpm build` (aucune trace de MSW, faker ni du worker dans `dist/`), vitest 27 tests OK. Test dans Chrome contre le mock : login admin par l'UI ; par script (statuts seulement) : pagination, recherche, archivés, CSRF absent → 403, tri invalide → 400, document invalide → 400 par champ, `clientId` requis si MANDATORY, auteur posé, lien vers soi / en double → 400, exports CSV ; login refusé / désactivé → 401 distincts ; droits de `saisie` (403 partout sauf modèles, ses propres documents) et d'`intervenant` (dossiers bloqués absents de la liste, 403 sur fiche, documents, liens ; comptes 403) ; upload 2 temps + téléchargement ; suppression en cascade (fiche 404, liens et fichier disparus) ; session expirée → 401 même sur une écriture ; reconnexion par la modale (bon et mauvais mot de passe) ; réinitialisation des données.

Écarts :

- MSW 3 et son plugin Vite au lieu de MSW 2 + `msw init` (version courante, worker hors du dépôt et hors du build de prod).
- Clés de requête dans `api/query-keys.ts` (une fabrique par domaine), pas dans chaque module : voir journal.
- Pas de requête « profil » : l'ancien serveur n'a pas de `GET /authenticate` (le `resume()` de l'ancien front appelait une route absente) ; l'utilisateur reste celui reçu au login, gardé en localStorage.
- Valeurs de champ converties sans le modèle (voir journal).
- Actions mock par des routes `/__mock/*` passant par `http`, pas par un import du code mock depuis `components/`.
- Comptes mock : « tout autre nom = tous les droits » retiré (un vrai serveur ne connaît pas les comptes inexistants) ; `coordo` ajouté (gestion des modèles, rapports, comptes, rôle inconnu `legacyRole`, `email` hérité).
- Bogues de l'étape 0 révélés par le vrai cycle HTTP : la modale de reconnexion se connectait avec `user.id` (le mock de l'étape 0 confondait id et nom d'utilisateur) et un refus y bloquait tout (le 401 du login attendait la modale elle-même) → `username` et `withoutSession`.
- Le build de production embarquait le mock : `isMockApi` importé n'est pas replié par rolldown → `import.meta.env.DEV &&` en ligne dans `main.tsx`.
- Clés `enum.organismRole.*` : `ADJ.ADM` lu `ADJ_ADM` (i18next coupe les clés sur `.`).
- Ajouts hors liste : archive / restore des comptes et des modèles (routes existantes), `useUpdateFile`, `useDownloadFile`.

Reports :

- Progression d'upload : à vérifier contre le vrai backend (étape 5 ou 12).
- Test manuel des profils autres qu'admin par l'UI : fait par appels directs à l'API mock, pas par l'interface (pages encore vides).
- Avertissement de taille de chunk (> 500 kB) au build : préexistant (810 kB avant l'étape), à traiter avec le `lazy` des pages lourdes.
- Seed : les dossiers « purgeables » sont tous archivés ; un purgeable actif serait un meilleur cas limite (ajout trivial si l'étape 10 le demande).

## Matrice des droits appliquée par le mock (spec du backend)

| Ressource | Lecture | Écriture |
|---|---|---|
| Clients (liste, fiche, archive, restore, delete) | `clientFiles.access` ; recherche (`contains` non vide) : tout compte (saisie rapide, étape 6) | `clientFiles.access` |
| Purge | `clientFiles.purge` | `clientFiles.purge` |
| Documents | `clientFiles.readContent`, sinon les miens seulement | Création : tout compte (saisie rapide). Modification et suppression : note d'évolution COMPLETE → auteur seulement ; autre document → `clientFiles.access` ou auteur |
| Mes documents incomplets, mes notifications | à soi | à soi |
| Fichiers, abonnements | `clientFiles.readContent` | `clientFiles.readContent` |
| Liens | `clientFiles.access` | `clientFiles.access` |
| Modèles, raccourcis, rôles d'organisme | tout compte | `formTemplates.manage` (rôles d'organisme : lecture seule) |
| Comptes, dossiers bloqués | `accounts.manage` | `accounts.manage` |
| Rapport par modèle | `reports.generate` | — |
| Export de la liste des clients | `clientFiles.readContent` | — |

Dossier bloqué pour l'utilisateur : absent des listes, 403 sur toute ressource rattachée (fiche, documents, fichiers, liens, notifications, export), ids ignorés dans les lots (comme avant).

## Carte des clés et invalidations

Factories : `client` (lists, item, mine, purgeCandidates), `formTemplate` (lists, item), `document` (byClient, item, myIncomplete), `uploadedFile` (byClient), `clientLink` (byClient), `subscription` (byClient), `notification` (unread), `account` (lists, item, blockedFiles), `formShortcut` (list, item), `organismRole` (all).

| Mutation | Effet sur le cache |
|---|---|
| Client enregistré | `setQueryData(item)` ; `client.lists`, `client.mine`, `clientLink` (tout) |
| Archivage / restauration | `client.lists`, `client.item(ids)`, `client.mine`, `subscription` (tout) |
| Suppression / purge | `removeQueries` des clients supprimés ; `client` (tout), `subscription`, `clientLink`, `notification.unread`, `document.myIncomplete`, `account.blockedFiles` (tout) |
| Document enregistré / supprimé | `setQueryData(item)` ; `document.byClient`, `document.myIncomplete`, `client.purgeCandidates` |
| Fichier ajouté / renommé / supprimé | `uploadedFile.byClient`, `client.purgeCandidates` |
| Lien créé / supprimé | `clientLink.byClient` des deux bouts |
| Abonnement | `subscription.byClient`, `client.mine` |
| Notifications lues | mise à jour optimiste de `notification.unread` |
| Modèle enregistré / archivé / restauré | `setQueryData(item)` ; `formTemplate.lists`, `formShortcut.list` |
| Raccourci | `formShortcut.list` |
| Compte | `setQueryData(item)` ; `account.lists` |
| Dossier bloqué | `account.blockedFiles(userId)` (effectif pour l'utilisateur visé à la revérification de sa session, `RECHECK_MINUTES` au plus, depuis 12.4) |

Déconnexion / changement d'utilisateur : `queryClient.clear()` (déjà fait par `AuthProvider`).

## Backend

Trous et défauts de l'ancien serveur relevés à cette étape (sécurité, contrat, bogues) : voir [`backend.md`](backend.md). Le mock applique déjà les règles cibles.

## Journal des décisions

| Date | Décision | Raison |
|---|---|---|
| 2026-10-25 | Format d'échange = ancienne API Express à l'identique ; modèle de domaine propre, traduit dans `api/` ; trous de sécurité consignés dans `backend.md` | Mongo en production, schéma figé ; retravailler le front seul, sans chantier front + back simultané ; le mock applique les règles cibles, et le front marche contre l'un ou l'autre puisqu'il masque déjà selon les droits |
| 2026-10-25 | CSRF : `http` envoie le jeton reçu au login (`x-csrf-token`), `credentials: 'include'` ; retire « ne pas reproduire CSRF » du plan | Le JWT est dans un cookie httpOnly, envoyé automatiquement : la protection reste nécessaire et le backend l'exige ; `SameSite=Lax` ajouté aux correctifs, en complément |
| 2026-10-25 | Mock = MSW (handlers sur les URL de l'ancien Express), pas des fonctions mock appelées par `api/` | `http`, CSRF, 401 et conversions DTO exercés réellement ; passage au vrai backend sans toucher `api/` |
| 2026-10-25 | Données mock : faker fr_CA à graine fixe + modèles écrits à la main ; persistance `localStorage` + réinitialisation ; contenus de fichiers en mémoire | Reproductible ; les saisies (éditeur de modèles) survivent au rechargement et au HMR ; IndexedDB ne vaut pas sa complexité |
| 2026-10-25 | Modèle de formulaire : deux niveaux typés (`grids[].fields[]`, union discriminée), valeurs normalisées ; archivage, pas de versionnage | Profondeur fixe dans l'ancienne app (racine → grilles → champs) : un arbre générique permettrait des états invalides ; le versionnage demanderait un changement de schéma |
| 2026-10-25 | Conversion DTO ↔ domaine sans perte (attributs inconnus conservés et renvoyés), test d'aller-retour vitest | Le PUT de l'ancien serveur fait un `replaceOne` : un attribut oublié serait effacé en production |
| 2026-10-25 | Client = `meta + values`, comme un document ; libellé du type résolu depuis le modèle client | Client et document sont des instances de modèle, rendues par le même moteur ; le libellé serveur est en fr seulement |
| 2026-10-25 | `DateOnly` (chaîne `YYYY-MM-DD` typée) pour les jours (naissance, date de document et de fichier, filtres De/À, min/max) ; horodatages en `Date` ; lecture = partie date UTC, écriture = minuit UTC ; Temporal écarté | Règle implicite de l'ancienne app ; `===` et sérialisation natifs (react-hook-form, cache, mock) ; Temporal : support Safari, pas d'adaptateur MUI X, `.equals()` |
| 2026-10-25 | Corrections côté front : `documentDate` « date de création » = jour local ; `toDate` du rapport en fin de journée | Documents saisis le soir datés du lendemain ; le dernier jour de la période était exclu. Un rapport peut compter plus de lignes qu'avec l'ancienne app pour les mêmes paramètres |
| 2026-10-25 | Recherche et pagination : sémantique serveur reproduite par le mock (« commence par » sur `prénom nom`) ; pagination serveur pour clients et comptes, listes complètes ailleurs | Le mock ne promet rien que le vrai backend ne tient pas ; correctif de recherche consigné |
| 2026-10-25 | `clientFiles.purge` dérivé de `canCreateClientFiles` (révise l'étape 0) ; droit distinct conservé côté front | Choix utilisateur : pas de nouveau rôle à attribuer ; le droit distinct permet de séparer plus tard sans toucher l'UI |
| 2026-10-25 | Notifications : polling (liste complète des non lues, 5 min + retour sur l'onglet), lu = `DELETE` par ids, `subject` dérivé, compteurs côté front ; moment du marquage à l'étape 7 | SSE / WebSocket demanderaient du backend ; volume faible, le cache remplace la fusion incrémentale de l'ancienne app |
| 2026-10-25 | Fichiers : `http.upload` en XHR ; 2 temps imposés, métadonnées supprimées si le contenu échoue ; téléchargement par `uri` | `fetch` n'a pas de progression d'upload ; l'ancienne app laissait des fichiers fantômes |
| 2026-10-25 | Exports : `http.getBlob` + `downloadBlob` ; le mock renvoie un CSV | Erreurs et 401 gérés (un lien direct afficherait du JSON) ; la mise en forme Excel est de la logique serveur |
| 2026-10-25 | Rôles d'organisme : liste depuis `/list-options`, libellé i18n avec repli sur le nom en base puis le code | La base reste la source des valeurs ; anglais ; anciens `authorRole` toujours affichables |
| 2026-10-25 | Couche API complète à l'étape 2 (hooks et invalidations inclus) pour les 11 domaines | Contrat figé par l'ancien serveur, faible risque ; la carte d'invalidation n'existe vraiment que dans les hooks ; les étapes 4–11 ne font que de l'UI |
| 2026-10-25 | Valeurs de champ converties sans le modèle : lecture, un horodatage ISO complet devient un `DateOnly` ; écriture, le `DateOnly` part tel quel (`'YYYY-MM-DD'`) | Le serveur valide les valeurs contre le modèle et fait `new Date(value)` sur les champs date (sapin), soit minuit UTC : même stockage que l'écriture explicite ; évite de charger le modèle dans chaque conversion (listes de clients, documents de plusieurs modèles). Risque accepté : un texte saisi au format horodatage ISO complet serait lu comme une date |
| 2026-10-25 | Clés de requête dans `api/query-keys.ts`, une fabrique par domaine | Les invalidations traversent les domaines (suppression d'un client → liens, notifications, blocages…) et les modules s'importent déjà pour `toClient` : des clés dans les modules formeraient des cycles (`import-x/no-cycle`) |
| 2026-10-25 | Sac `passthrough` par ressource ; clés réservées préfixées `#` pour ce qu'un convertisseur met de côté (nœuds non modélisés, rôles inconnus), retirées avant l'envoi | Un seul mécanisme sans perte pour tout ; les nœuds de type inconnu (`file`) ou hors grille et les rôles inconnus repartent tels quels |
| 2026-10-25 | MSW 3 avec le plugin `msw/vite` ; démarrage dans `main.tsx` sous `import.meta.env.DEV && isMockApi` (garde `DEV` en ligne), variable `VITE_API_MOCK` | Worker hors du dépôt et absent du build ; brancher le vrai backend = `VITE_API_MOCK=false` + `VITE_API_URL`. La garde importée n'était pas repliée par rolldown : le mock partait en production |
| 2026-10-25 | Actions de dev (expiration de session, réinitialisation) par des routes `/__mock/*` passant par `http` | Le menu profil n'importe pas de code mock ; l'expiration teste le vrai cycle 401 → modale → rejeu, CSRF compris |
| 2026-10-25 | La connexion passe par `http` sans `withSession` (`withoutSession`) | Un 401 au login = identifiants refusés, pas session expirée ; sinon la modale de reconnexion s'attend elle-même |
| 2026-10-25 | Session mock = « cookie » d'utilisateur et jeton CSRF séparés en localStorage ; CSRF vérifié avant la session | Ordre des middlewares de l'ancien serveur : une session expirée répond 401 (rejouable), pas 403 |
