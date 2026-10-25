# Étape 10 — Administration

[← plan](../../plan.md)

(brainstorm le 2026-10-25). Comptes (liste, création / édition, archivage), dossiers bloqués par compte, purge des dossiers de plus de 7 ans. Couche API déjà complète (étape 2 : `useGetAccounts`, `useGetAccount`, `useSaveAccount`, `useArchiveAccounts` / `useRestoreAccounts`, `useGetBlockedFiles`, `useBlockFile`, `useUnblockFiles`, `useGetPurgeCandidates`, `usePurgeClients`, `useGetOrganismRoles`) ; routes `/accounts` et `/purge` en attente, entrées de navigation en place. Règle de l'étape : comme l'ancienne app sauf bris majeur ou contradiction avec une décision antérieure. Un commit par sous-étape ; `pnpm check`, `pnpm lint`, `pnpm build`, vitest ; test manuel contre le mock (`admin`, `coordo` avec rôle inconnu, `intervenant` avec dossiers bloqués, `saisie` sans droit).

## Périmètre (ancienne app, à reproduire)

Référence : `containers/accounts/{ListAccountsPage,EditAccountPage,ManageBlockedFilesPage}.jsx`, `containers/accounts/components/AccountForm.jsx`, `containers/admin/PurgeClientFilesPage.jsx`, `containers/components/behavioral/StandardListToolbar.jsx`, `modules/{accounts,blocked-files}/`, `api/controllers/{AccountsController,BlockedFilesController,ClientsController}.js` (`purgeClientFiles`, `getClientsToPurge`, `deleteClient`), `api/repository/{UserAccountRepository,BlockedFileRepository,ClientRepository}.js` (`findUpdatedBefore`).

- **Droits** : comptes et dossiers bloqués `accounts.manage` (`usersManager`) ; purge `clientFiles.purge` (dérivé de `canCreateClientFiles`, étape 2).
- **Liste des comptes** : recherche « commence par » sur `prénom nom`, vue actifs / archivés, pagination ; colonnes code utilisateur (lien vers l'édition), nom, prénom, lien « dossiers bloqués » ; sélection multiple ; Créer ; Archiver (confirmé) en vue actifs, Restaurer en vue archivés ; toasts comptés. Compte archivé = connexion refusée (« compte désactivé »).
- **Édition d'un compte** (`/accounts/create`, `/accounts/:id`) : code utilisateur, nom, prénom requis ; rôle dans l'organisme requis (liste `OrganismRole`) ; mot de passe + confirmation (requis à la création ; à l'édition, seulement pour le changer, confirmation alors requise et égale) ; rôles en cases à cocher. Après enregistrement : liste + toast. Serveur : le PUT ne reprend que prénom, nom, rôles, rôle d'organisme et mot de passe (le **code utilisateur est ignoré**) ; code en double : 500 (index unique).
- **Dossiers bloqués** (`/accounts/:userId/manage-blocked-files`) : titre « Prénom Nom – dossiers bloqués », retour aux comptes ; tableau prénom, nom, type, adresse ; message si vide ; sélection multiple, Supprimer (confirmé) ; recherche de dossier puis Ajouter (désactivé sans choix ou si déjà bloqué), sélection vidée après l'ajout ; toasts. Effet sur le compte visé à sa reconnexion seulement (liste dans le JWT).
- **Purge** (`/purge-client-files`) : candidats = dossiers (actifs **et** archivés) dont la dernière modification (fiche, documents, fichiers) date de plus de 7 ans ; message « aucun dossier » ou nombre de dossiers ; colonnes nom, prénom (liens vers la fiche), dernière modification ; « Supprimer définitivement » confirmé ; suppression en cascade (fichiers sur disque, documents, notifications, liens des deux bouts, blocages, abonnements). Le POST **recalcule** les candidats et ignore les dossiers bloqués pour l'utilisateur (ils sont listés et purgés).

Bogues et défauts de l'ancienne app corrigés : libellés codés en dur (« dossiers bloqués », colonne « test », textes de la purge) ; code utilisateur modifiable à l'édition alors que le serveur l'ignore ; page des dossiers bloqués qui plantait sur un dossier supprimé (`client: null`) ; bouton de purge actif sur une liste vide ; rôles (`AppRole`) présentés comme des rôles alors que ce sont des droits ; possibilité de s'archiver soi-même ou de se retirer `accounts.manage` (seul gestionnaire = réparation en base).

## Sous-étapes

1. **Mock et seed** :
   - seed : un dossier purgeable **actif** (cas limite noté à l'étape 2) ;
   - garde-fou sur soi : `POST /accounts/archive` contenant son propre id et `PUT /accounts/:id` qui retire son propre `usersManager` → 400 ;
   - vérifier la clé de tri `fullName` des comptes dans `paginate` (le mock déclare `fullname`).
2. **Fonctions pures** (vitest) : schéma yup du compte (mot de passe requis à la création, facultatif à l'édition, confirmation requise si mot de passe et égale) ; ids sélectionnables pour l'archivage (soi exclu) ; droits verrouillés dans le formulaire (son propre `accounts.manage`) ; options désactivées de la recherche de dossier à bloquer (déjà bloqués).
3. **Liste des comptes** (`containers/Accounts/AccountListPage`) :
   - `accountPaths` : `list`, `create` (`/accounts/new`), `edit(id)` (`/accounts/:id`), `blockedFiles(id)` (`/accounts/:id/blocked-files`) ;
   - calquée sur la liste des clients (étape 4) : `useUrlFilters`, recherche 300 ms, `ToggleButtonGroup` actifs / archivés, pagination 25 masquée sur une page, tri `fullName` ;
   - `Table` : code utilisateur (lien vers l'édition avec `from`), nom, prénom, rôle dans l'organisme (`useOrganismRoleLabel`), action icône « Dossiers bloqués » ;
   - `useSelection` + `SelectionToolbar` : Archiver (confirmé avec le nombre : « ne pourront plus se connecter ») / Restaurer ; sa propre ligne non sélectionnable (case désactivée + infobulle) ; « Nouveau compte » ; état vide.
4. **Édition d'un compte** (`AccountEditPage`, création et édition, `lazy`) :
   - `FormContainer` + yup, `confirmLeave`, barre d'actions collante, erreur serveur dans la page (`inlineError`), compte introuvable : 404 en page ;
   - champs : code utilisateur (lecture seule à l'édition), prénom, nom, rôle dans l'organisme (select, requis ; valeur inconnue de la liste affichée par son code), mot de passe + confirmation (aide à l'édition : « laisser vide pour ne pas changer ») ;
   - droits : 5 cases (`clientFiles.access`, `clientFiles.readContent`, `formTemplates.manage`, `reports.generate`, `accounts.manage`), chacune avec sa description (purge dans celle de `clientFiles.access`) ; sa propre case `accounts.manage` désactivée + infobulle ; rôles inconnus conservés (déjà dans l'API) ;
   - édition : lien « Dossiers bloqués » dans l'en-tête ; pastille « Archivé » si archivé ;
   - après enregistrement : liste + toast ; Annuler : retour (`from`).
5. **Dossiers bloqués** (`AccountBlockedFilesPage`) :
   - en-tête `h1` « Dossiers bloqués », sous-titre prénom nom du compte ; retour (`from`, sinon liste des comptes) ; note « effectif à la prochaine connexion de ce compte » ;
   - `Table` prénom, nom, type, adresse, pastille « Archivé » ; dossier supprimé : ligne « Dossier supprimé », retirable ; sélection multiple, Débloquer (confirmé avec le nombre), toast compté ; état vide ;
   - « Bloquer un dossier » → `useFormDialog` + `ControlledClientSearch` (archivés compris avec pastille, déjà bloqués désactivés « déjà bloqué ») ; toast, fermeture.
6. **Purge** (`PurgePage`) :
   - texte d'explication (7 ans, fiche / documents / fichiers, irréversible, cascade) ; nombre de dossiers ou état vide ;
   - `Table` nom, prénom (liens vers la fiche avec `from`), type, dernière modification (`useFormatDay`) ;
   - « Supprimer définitivement » désactivé si vide ; `useConfirmDialog` `color="error"` avec le nombre ; toast compté sur la réponse du serveur ; erreur dans la page.
7. **Doc et i18n** : clés fr / en (`accounts.*`, `blockedFiles.*`, `purge.*`, `permissions.*` libellés et descriptions) ; `permissions.md` (garde-fou sur soi) ; poids des chunks notés ici.

## Backend

Points relevés à cette étape : voir [`backend.md`](backend.md) (repère `[10]`).

## Journal des décisions

| Date | Décision | Raison |
|---|---|---|
| 2026-10-25 | Règle de l'étape : comme l'ancienne app chaque fois que c'est possible, sauf bris majeur ou contradiction avec une décision antérieure | Règle des étapes 6 à 8 |
| 2026-10-25 | Liste des comptes calquée sur celle des clients (étape 4), lien « dossiers bloqués » en icône d'action par ligne | Mêmes fonctions (recherche, actifs / archivés, pagination, sélection) ; un seul motif de liste |
| 2026-10-25 | Édition en page (`/accounts/new`, `/accounts/:id`) ; code utilisateur en lecture seule à l'édition | Ancien découpage ; le PUT ignore le code, le laisser modifiable mentait |
| 2026-10-25 | 5 cases de **droits** décrits, pas de « rôles » ; `clientFiles.purge` non proposé à part (décrit sous `clientFiles.access`) | Le front ne parle que de droits (étape 0) ; la purge est dérivée de `canCreateClientFiles` (étape 2) |
| 2026-10-25 | Mot de passe + confirmation, sans règle de force | Ancien comportement ; une règle relève du serveur (`backend.md`) |
| 2026-10-25 | Garde-fou sur soi : sa propre ligne non archivable, sa propre case `accounts.manage` désactivée ; mock 400 ; règle serveur dans `backend.md` | Choix utilisateur : écart volontaire, un seul gestionnaire pouvait se verrouiller dehors ; un autre gestionnaire garde la main |
| 2026-10-25 | Session non rafraîchie après modification de son propre compte | Le JWT de l'ancien serveur garde les droits jusqu'à la reconnexion ; afficher d'autres droits que ceux du serveur serait faux (`GET /me`, `backend.md` `[2]`) |
| 2026-10-25 | Dossiers bloqués en page fille `/accounts/:id/blocked-files`, ajout par dialogue `ControlledClientSearch` | Ancienne page séparée ; même motif que les liens (étape 5) |
| 2026-10-25 | Recherche du dossier à bloquer : archivés compris (pastille) | Bloquer un dossier archivé obligeait à le restaurer puis le réarchiver ; aucune perte, même option que la saisie rapide (étape 6) |
| 2026-10-25 | Dossier supprimé dans les blocages : ligne « Dossier supprimé », retirable | Le serveur joint `null` ; l'ancien front plantait |
| 2026-10-25 | Purge : bouton désactivé si vide, confirmation avec le nombre, toast sur la réponse du serveur ; colonne type ajoutée | Le POST recalcule les candidats : le nombre renvoyé fait foi ; type déjà disponible dans l'aperçu |
| 2026-10-25 | Rôles par organisme (écran de gestion) hors périmètre | Horizon lointain (décision ouverte du plan) |
| 2026-10-25 | Tests vitest sur les fonctions pures ; reste en manuel dans Chrome | Même niveau que les étapes 5 à 8 |
