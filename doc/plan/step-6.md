# Étape 6 — Saisie rapide et raccourcis

[← plan](../../plan.md)

(brainstorm et implémentation le 2026-10-25). Page de saisie rapide (`/fill-form/:formId`) autour du `DocumentForm` de l'étape 5, CRUD des raccourcis, raccourcis dans la navigation. Règle de l'étape : faire comme l'ancienne app chaque fois que c'est possible, sauf bris majeur ou contradiction avec une décision antérieure. Couche API déjà complète (étape 2) : UI, plus un ajustement du mock. Un commit par sous-étape ; `pnpm check`, `pnpm lint`, `pnpm build`, vitest ; test manuel contre le mock (`admin`, `saisie` sans droit, `intervenant` avec dossiers bloqués).

## Périmètre (ancienne app, à reproduire)

Référence : `containers/fill-form/FillFormPage.jsx`, `containers/admin/{ListFormShortcutPage,EditFormShortcutPage}.jsx`, `containers/admin/components/FormShortcutForm.jsx`, `containers/components/{NavBar,behavioral/SelectClient}.jsx`, `containers/Layout.jsx`, `modules/form-shortcut/`, `modules/client-documents/saga.js` (`RESET_FORM`), `api/controllers/{FormShortcutController,ClientDocumentsController,ClientsController}.js`.

- **Droits** :
  - saisie rapide : aucune garde front, tout compte (`saisie` compris) ; création d'un document par tout compte (matrice de l'étape 2) ;
  - recherche de client : `GET /client-files?contains=` ouvert à tout compte dans l'ancien serveur (`requiresRole` ne garde que les écritures), dossiers bloqués exclus ;
  - raccourcis : lecture par tout compte (navigation), écriture `formTemplates.manage` (étape 0 ; l'ancien écran était sous `usersManager`, l'API sous `formsManager`).
- **Saisie rapide** (`/fill-form/:formId`) :
  - n'importe quel `formId` s'ouvre, modèle archivé ou `preventShortcut` compris (le serveur ne le vérifie pas) ; changer de `formId` recharge le modèle ;
  - modèle `clientLink = MANDATORY` : client requis, recherche asynchrone (préfixe `prénom nom`, 10 résultats, tri `fullName`, 200 ms, rien avant la première lettre), actifs seulement (`parseFilters` pose `isArchived=false` par défaut), options nom (type), téléphones, adresse ou courriel ; client choisi : nom et adresse affichés ;
  - modèle sans lien client : document sans `clientId` ;
  - statut si le modèle utilise le brouillon, date du document avec son libellé si saisie, valeurs par le moteur ; erreur serveur dans la page ;
  - Réinitialiser (sans confirmation) et Enregistrer, en haut et en bas ;
  - après enregistrement : toast, formulaire **et client** remis à zéro, retour en haut de page, on reste sur la page (saisie en série).
- **Raccourcis** :
  - liste : libellé fr, libellé en (liens vers l'édition), sélection multiple, Supprimer en lot, Créer ; ni recherche ni pagination ;
  - édition (page) : modèle (liste triée par nom, sans les modèles déjà pris par un autre raccourci ni ceux marqués `preventShortcut`), libellés fr / en requis ; nouveau : « Nouveau raccourci » / « New shortcut » ; après enregistrement : liste + toast ;
  - serveur : POST refuse un modèle inexistant ou archivé ; PUT sans contrôle ; DELETE en lot par ids.
- **Navigation** : tous les raccourcis, à tout compte, libellé dans la langue courante, lien vers `/fill-form/:formTemplateId`, ordre du serveur ; liste chargée au démarrage de la coquille.

Bogues et défauts de l'ancienne app corrigés : changer de client imposait de tout réinitialiser (champ masqué après le choix) ; deuxième téléphone des options = le principal (déjà corrigé à l'étape 5) ; libellés fr codés en dur (« Nouveau raccourci » devient une clé i18n par langue, valeurs initiales seulement) ; modèle courant d'un raccourci absent de la liste s'il a été archivé depuis (sélection vide à l'ouverture).

## Sous-étapes

1. **Déplacements** (aucun changement de comportement) :
   - `ControlledClientSearch` et `useClientChoiceLabel` vers `components/Client/` (partagés par les liens et la saisie rapide) ;
   - `useSelection` et `SelectionToolbar` vers `components/` (`Table/` ou équivalent selon `structure.md`), réutilisés par la liste des raccourcis.
2. **Mock** :
   - ~~`GET /client-files` : sans `isArchived`, actifs **et** archivés~~ (erreur du brainstorm : l'ancien serveur filtre les actifs par défaut, le mock aussi) ;
   - recherche (`contains`) ouverte à tout compte, dossiers bloqués exclus ; liste sans `contains` toujours sous `clientFiles.access` ; matrice de `step-2.md` mise à jour.
3. **Fonctions pures** (vitest) : modèles proposés pour un raccourci (non archivés, sans `preventShortcut`, sans ceux d'un autre raccourci, modèle courant toujours inclus, tri par nom dans la langue courante) ; libellé d'un raccourci dans la langue courante.
4. **Saisie rapide** (`FillFormPage`, `containers/Documents/`) :
   - route `fill-form/:formId` (`documentPaths.fill(formId)`), `lazy`, sans garde ; modèle introuvable : 404 en page (`throwOnError`) ;
   - en-tête : `h1` nom du modèle, sous-titre « Saisie rapide » ;
   - `ControlledClientSearch` si MANDATORY, requis ; le client choisi reste dans le champ (modifiable, effaçable) avec nom et adresse en dessous ;
   - `DocumentForm` étendu : champ client optionnel dans le schéma, mode « en série » (après enregistrement : toast `common.saved`, `reset` aux défauts, client vidé, `window.scrollTo(0, 0)`, pas de navigation) ;
   - actions : Réinitialiser (confirmé si le formulaire est modifié) + Enregistrer (toujours actif) dans la barre d'actions collante ; `confirmLeave`.
5. **Raccourcis** (`containers/FormShortcuts/`) :
   - `formShortcutPaths` : `list`, `create` (`/form-shortcuts/new`), `edit(id)` (`/form-shortcuts/:id`), sous `formTemplates.manage` ;
   - liste : `Table` libellé fr / libellé en (liens), sélection multiple, Supprimer (confirmé avec le nombre, toast compté), « Nouveau raccourci », état vide ;
   - édition : `FormContainer` + yup : modèle (`ControlledAutocomplete` ou select des modèles proposés), libellés fr / en requis ; nouveau : libellés par défaut traduits ; après enregistrement : liste + toast ; Annuler : liste ; erreur serveur dans la page (`inlineError`) ; raccourci introuvable : 404 en page.
6. **Navigation** : section « Saisie rapide » alimentée par `useGetFormShortcuts` (libellé dans la langue courante, ordre du serveur, icône commune), visible de tout compte ; section masquée si vide ; erreur de chargement silencieuse (section absente).
7. **Doc et i18n** : clés fr / en (`fillForm.*`, `formShortcuts.*`) ; `routing.md` si la saisie en série introduit un motif (formulaire qui reste sur place après enregistrement) ; poids du chunk noté ici.

Réalisé (2026-10-25, sur `master`, un commit par sous-étape) :

- 1. `ControlledClientSearch`, `useClientChoiceLabel` → `components/Client/` ; `useSelection`, `SelectionToolbar` → `components/Table/` (dossier ajouté à `oxlint.config.ts`) ; `common.selected` remplace `clients.list.selected` dans la barre.
- 2. Mock : `GET /client-files` avec `contains` non vide ouvert à tout compte, liste sous `clientFiles.access`. `useSearchClients(search)` (actifs, 10, désactivé sans recherche) utilisé par `ControlledClientSearch` (« Tapez le début du prénom », chargement pendant le délai de frappe) ; clés `clientSearch.*`.
- 3. `form-shortcut-content.ts` (`getShortcutTemplates`) + 3 tests.
- 4. `FillFormPage` (`/fill-form/:formId`, `documentPaths.fill`, `lazy`, sans garde) + `useQuickEntry` (clé d'entrée, retour en haut, réinitialisation confirmée si modifié) ; `DocumentForm` : `choosesClient` (client dans le schéma, `ControlledClientSearch` + `SelectedClientAddress`), `onSaved` / `onCancel` / `cancelLabel` ; `getDocumentSchema(template, requiresClient)` ; `FormContainer` / `TemplateForm` : `cancelLabel`, `onCancel(form)`.
- 5. Raccourcis : liste (`Table`, sélection, suppression confirmée, toast compté), `/form-shortcuts/new` et `/form-shortcuts/:formShortcutId` autour de `FormShortcutForm` (`ControlledSelect` des modèles proposés, libellés fr / en, `confirmLeave`) ; pluriel `formShortcuts.deleted`.
- 6. Navigation : section « Saisie rapide » alimentée par `useGetFormShortcuts` (icône `FilePen`, clé `id` du raccourci).
- 7. `forms.md` (`onCancel(form)`, `cancelLabel`, formulaire en série par clé), `structure.md` et `CLAUDE.md` (`components/Table/`), matrice de `step-2.md` (recherche ouverte).
- Vérifications : `pnpm check`, `pnpm lint`, `pnpm build`, vitest 111 tests OK. Poids (gzip) : `FillFormPage` 0,7 kB, `DocumentPage` 1,2 kB, `CreateDocumentPage` 0,6 kB ; raccourcis dans le chunk principal (`index` 121 kB). Chrome contre le mock : `admin` : raccourcis dans la navigation ; « Registration » (sans client) : Réinitialiser confirmé, enregistrement → toast, formulaire vide ; « Meeting » (client requis) : « Tapez le début du prénom », recherche, adresse sous le client, requis signalés, enregistrement → toast, client vidé, haut de page, document rattaché au client (brouillon, date du jour) ; modèle inexistant → 404 en page. `saisie` : raccourcis visibles, recherche de client (10 résultats) alors que la liste répond 403, `/form-shortcuts` → 403. `coordo` : liste, création (défauts, modèles déjà pris et fiche client absents de la liste), lien ajouté à la navigation, édition (modèle courant), Annuler, suppression confirmée (« 1 shortcut deleted »).

Écarts :

- Recherche de la saisie rapide limitée aux dossiers actifs (le brainstorm disait archivés compris, à tort) ; option `includeArchived` et pastille non faites, ajustement `isArchived` du mock retiré.
- Pas de pure fonction pour le libellé d'un raccourci : `labels[language]` en une ligne dans la navigation.
- Libellés par défaut d'un raccourci dans le schéma plutôt qu'en clés i18n (voir journal).
- Dialogue des liens (étape 5) : la recherche ne liste plus rien avant la première lettre.
- Raccourcis non `lazy` (pages légères, sans moteur de formulaires).

Reports :

- `intervenant` (dossiers bloqués) non rejoué dans le navigateur : l'exclusion des bloqués dans la recherche est celle du mock de l'étape 2.
- Le mock MSW a cessé d'intercepter les écritures après des rechargements à chaud (POST en 404 de Vite, GET d'avant servis) ; un rechargement complet l'a rétabli. Cause non cherchée (`network.configure` rejoué par le HMR ?).
- `localStorage.clear()` pendant le test a remis la base mock au seed.
- Rendu visuel clair / sombre / mobile non revu en entier ; bouton des devtools TanStack superposé au bouton Enregistrer de la barre collante en dev.

## Backend

Points relevés à cette étape : voir [`backend.md`](backend.md) (repère `[6]`).

## Journal des décisions

| Date | Décision | Raison |
|---|---|---|
| 2026-10-25 | Règle de l'étape : comme l'ancienne app chaque fois que c'est possible, sauf bris majeur ou contradiction avec une décision antérieure | Demande explicite |
| 2026-10-25 | Recherche de client ouverte à tout compte (bloqués exclus), liste complète sous `clientFiles.access` ; mock et `backend.md` suivent | Ancien comportement : le compte de saisie remplit un raccourci lié à un client, cas d'usage principal ; la matrice de l'étape 2 le cassait |
| 2026-10-25 | ~~Recherche de la saisie rapide : archivés compris~~ → actifs seulement, comme les liens (corrigé à l'implémentation) | Lecture erronée au brainstorm : `parseFilters` de l'ancien serveur pose `isArchived=false` sans paramètre |
| 2026-10-25 | Route `/fill-form/:formId` dans `containers/Documents/`, sans garde ; tout `formId` accepté | Ancienne URL et ancien comportement ; même conteneur que les autres pages du document (étape 5) |
| 2026-10-25 | Après enregistrement : on reste, formulaire et client remis à zéro, toast, retour en haut | Saisie en série de l'ancienne app |
| 2026-10-25 | Client choisi gardé dans le champ (modifiable) avec nom et adresse dessous, au lieu de masquer le champ | Composant de l'étape 5 réutilisé ; l'ancien masquage forçait à tout réinitialiser pour changer de client |
| 2026-10-25 | Réinitialiser gardé, confirmé si le formulaire est modifié ; actions dans la barre collante plutôt qu'en haut et en bas | Ancien bouton ; confirmation alignée sur `confirmLeave` ; barre collante = convention des formulaires (étape 4) |
| 2026-10-25 | Titre `h1` = nom du modèle, sous-titre « Saisie rapide » | Même en-tête que la création depuis la fiche (étape 5) |
| 2026-10-25 | Raccourcis : liste + page d'édition (`/form-shortcuts/new`, `/form-shortcuts/:id`), libellés par défaut traduits | Ancien découpage ; les dialogues de l'étape 5 servaient des ajouts dans une fiche, pas un écran d'administration |
| 2026-10-25 | Modèles proposés : non archivés, sans `preventShortcut`, sans ceux d'un autre raccourci ; modèle courant toujours inclus | Ancienne règle ; inclure le courant évite une sélection vide si son modèle a été archivé depuis |
| 2026-10-25 | Navigation : tous les raccourcis, ordre du serveur, à tout compte | Ancien comportement ; `isArchived` des raccourcis jamais posé par aucun écran |
| 2026-10-25 | `useSelection`, `SelectionToolbar`, `ControlledClientSearch` déplacés hors de `containers/Clients/` | Un conteneur n'importe pas un autre (`structure.md`) |
| 2026-10-25 | Tests vitest sur les fonctions pures ; reste en manuel dans Chrome | Même niveau que l'étape 5 |
| 2026-10-25 | Recherche de client : rien avant la première lettre (`useSearchClients`, `enabled` sur la recherche) ; le mock exige un `contains` non vide sans `clientFiles.access` | Comme l'ancien `SelectClient` (`autoload: false`) ; une recherche vide serait la liste complète, refusée à ces comptes. Le dialogue des liens (étape 5) suit : plus de dix premiers dossiers à l'ouverture |
| 2026-10-25 | Saisie en série : le formulaire est remonté par une clé (`entry`) après l'enregistrement ou la réinitialisation | Repart des défauts (client vide, date du jour) sans `reset()` à la main, erreur serveur effacée comme le reste |
| 2026-10-25 | `FormContainer` : `onCancel` reçoit le formulaire, `cancelLabel` renomme le bouton | Réinitialiser confirme seulement si le formulaire est modifié ; aucune autre API ajoutée |
| 2026-10-25 | `DocumentForm` prend `onSaved` / `onCancel` au lieu de `backPath` / `backState` | Trois appelants dont un qui ne navigue pas ; les pages gardent leur règle de retour |
| 2026-10-25 | Libellés par défaut d'un nouveau raccourci : valeurs du schéma (« Nouveau raccourci » / « New shortcut »), pas des clés i18n | Ce sont des données par langue, pas du texte d'interface ; la traduction anglaise n'est pas chargée quand l'interface est en français |
| 2026-10-25 | Sélection et sa barre dans `components/Table/` (nouveau dossier technique, ajouté aux frontières du lint) ; compte générique `common.selected` | Deuxième conteneur consommateur ; l'ancien libellé disait « dossiers » pour des documents et des fichiers |
