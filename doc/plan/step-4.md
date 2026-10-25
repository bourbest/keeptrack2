# Étape 4 — Clients

[← plan](../../plan.md)

(brainstorm le 2026-10-25). Liste, création / édition et fiche (synthèse) des dossiers clients ; archivage, restauration, suppression, export. Les onglets de la fiche (notes, documents, fichiers) et la gestion des liens sont à l'étape 5, le suivi et les badges de notification à l'étape 7, l'impression à l'étape 9, la purge à l'étape 10. Couche API déjà complète (étape 2) : UI seulement. Un commit par sous-étape ; `pnpm check`, `pnpm lint`, `pnpm build`, vitest ; test manuel contre le mock (`admin`, `intervenant` avec dossiers bloqués, `saisie` sans droit).

## Périmètre (ancienne app, à reproduire)

Référence : `containers/clients/{ListClientsPage,EditClientPage,ViewClientPage}.jsx`, `containers/clients/components/{ClientView,ClientFullName}.jsx`, `containers/components/behavioral/StandardListToolbar.jsx`, `modules/clients/`, `api/controllers/ClientsController.js`, `generateClientList` (`api/controllers/ReportController.js`).

- **Droits** : liste, création, fiche, édition, archivage, restauration, suppression : `clientFiles.access`. Export : `clientFiles.readContent` (règle du serveur). Dossier bloqué : absent de la liste, 403 sur la fiche et l'édition, ignoré en silence par archiver / restaurer / supprimer.
- **Liste** :
  - colonnes prénom, nom, type (libellé du choix `clientTypeId` du modèle client, langue courante) ; prénom et nom sont des liens vers la fiche ;
  - recherche « commence par » sur `prénom nom` (sémantique serveur) ; vue actifs / archivés ; pagination de 25, masquée s'il n'y a qu'une page ; tri `fullName` ;
  - sélection multiple ; vue actifs : archiver (confirmé ; supprime les abonnements côté serveur) ; vue archivés : restaurer (sans confirmation), supprimer définitivement (confirmé ; cascade : fichiers, documents, notifications, liens des deux bouts, blocages, abonnements) ; toasts avec le nombre ;
  - export `participants.xlsx`, vue actifs : **tous** les clients actifs, filtre ignoré.
- **Création / édition** : formulaire = modèle système `CLIENT_FORM_ID` rendu par le moteur, champs ajoutés par l'organisme compris ; notes en texte riche (premier consommateur Tiptap en production) ; erreur serveur affichée dans la page ; toast « enregistré ». Le serveur tient `acceptPublipostageModifiedOn` à jour.
- **Fiche** :
  - titre « Prénom Nom », type et pronom ;
  - coordonnées : âge et date de naissance, genre, pronom, courriel, téléphones principal et secondaire avec leur option de message, origine, adresse ;
  - liens : nom et type de l'autre dossier, lien vers sa fiche ;
  - notes (texte riche).
- **Ajouts** (décisions de l'étape) : champs ajoutés au modèle client et publipostage (avec sa date) visibles sur la fiche ; pastille « Archivé ».

Bogues de l'ancienne app corrigés : âge par `diff / 365.25` avec `Math.abs` (naissance future = âge positif) ; notes injectées en HTML sans assainissement (XSS) ; libellés fr codés en dur (« Âge et coordonnées », « Notes », « N/D ») ; bouton d'export affiché sans le droit (403) ; `?backTo=` ; retour à la liste après une création ; champs ajoutés au modèle et publipostage invisibles hors édition ; fiche archivée sans indicateur.

## Sous-étapes

0. **Corrections héritées de l'étape 3** : `autoFocus` sans effet dans `useFormDialog` (piège de focus du `Dialog` ; vérifier aussi le dialogue de reconnexion).
1. **Routes et chemins** : `clientPaths` (`list`, `create` → `/clients/new`, `detail`, `edit`), routes sous `<RequirePermission permission="clientFiles.access" />`, édition chargée en `lazy` (Tiptap hors du chunk de la liste). Retour : `location.state.from` (chemin + recherche de la page appelante) posé par chaque lien vers la fiche ; bouton retour de la fiche = `from`, sinon `clientPaths.list()`. Petit utilitaire partagé (lecture typée de `from`).
2. **Liste** (`ClientListPage`) :
   - filtres dans l'URL (`client-filters-schema.ts` : `search`, `archived`, `page`, défauts retirés de l'URL), recherche différée de 300 ms, page 1 à chaque changement de filtre ;
   - `Table` MUI : prénom, nom (liens avec `from`), type (masqué sous `sm`) ; cases à cocher + tout cocher de la page ; sélection vidée au changement de page, de vue ou de recherche ; `TablePagination` fixe à 25, masquée sur une seule page ;
   - actifs / archivés en `ToggleButtonGroup` ; barre d'actions contextuelle : archiver (confirmation avec le nombre) / restaurer / supprimer définitivement (`useConfirmDialog`, texte nommant la cascade et l'irréversibilité, bouton `color="error"`) ;
   - « Créer » ; « Exporter les clients actifs » si `clientFiles.readContent` et vue actifs, chargement sur le bouton, toast d'erreur ;
   - états vides distincts : aucun client / aucun résultat.
3. **Création / édition** (`EditClientPage`) : `TemplateForm` sur le modèle client, valeurs = `client.values` ; `useBlocker` si sale ; Enregistrer toujours actif (validation à la soumission) ; après succès, `replace` vers la fiche en repassant le `from` reçu. Erreur de page (404 / 403 bloqué) par `throwOnError` de `useGetClient`.
4. **Fiche** (`ClientPage`) :
   - en-tête : `h1` « Prénom Nom », pastilles type, pronom (masquée si vide), « Archivé » ; retour ; « Modifier » seulement (liens, impression, suivi : à leur étape) ;
   - synthèse : coordonnées (âge calendaire sur `DateOnly`, rien si absente ou future ; genre / pronom / adresse vides → `common.notAvailable` ; courriel ; téléphones + libellé de l'option de message ; publipostage Oui / Non + « depuis le … » si `acceptPublipostageModifiedOn` ; origine ; adresse), liens en lecture seule (`useGetClientLinks`, lien avec `from`), notes (`HtmlContent`, DOMPurify) ;
   - « Autres renseignements » : `TemplateView` sur une copie du modèle client réduite aux champs à valeur non système (racine de l'id hors des clés de `ClientSystemValues`, liste dans le code, pas `isSystem`), sans titres, paragraphes ni grilles vides ; section masquée si vide ;
   - fonctions pures testées (vitest) : âge, champs non système / modèle réduit.
5. **Doc et i18n** : clés fr / en (`clients.*`, `common.notAvailable`) ; `routing.md` (retour par `location.state.from`) ; poids du chunk Tiptap mesuré au build et noté ici.

Réalisé (2026-10-25, sur `master`, un commit par sous-étape) :

- 0. Rien à corriger dans l'app : l'`autoFocus` perdu dans un dialogue n'arrive qu'en dev, sous `StrictMode` (voir journal). Vérifié dans Chrome : sans `StrictMode`, le champ du dialogue de lien reçoit le focus.
- 1. `clientPaths` (`list`, `create`, `detail`, `edit`), routes sous `RequirePermission clientFiles.access`. `hooks/useBackPath.ts` : `useFromHere()` (état à poser sur un lien) et `useBackPath(fallback)` (`backPath`, `fromState` à relayer). `state` déclaré sur `ButtonBase` et `Link` de MUI (augmentation dans `LinkComponent.tsx`), retiré pour une URL externe.
- 2. `ClientListPage` : `client-filters-schema.ts` lu et écrit par `hooks/useUrlFilters` (générique) ; recherche par `hooks/useDebouncedInput` (300 ms) ; `Table` MUI, liens prénom / nom avec `from`, type masqué sous `sm` ; `useClientSelection` (portée = vue, recherche, page) ; barre contextuelle `ClientSelectionBar` ; confirmations d'archivage et de suppression (cascade nommée, bouton `error`), restauration directe ; export si `clientFiles.readContent` en vue actifs ; retour à la dernière page quand la page courante se vide ; trois états vides. Toasts comptés : le `MutationCache` passe `count` quand les variables sont un tableau (`clients.archived_one/_other`…). `useClientChoiceLabel` : libellé d'un choix du modèle client dans la langue courante.
- 3. `CreateClientPage` et `EditClientPage` autour de `components/ClientForm` (`TemplateForm` sur `CLIENT_FORM_ID`, valeurs = `client.values`, Annuler, `replace` vers la fiche avec le `from` reçu). Confirmation de sortie : `confirmLeave` sur `FormContainer` / `TemplateForm` (`components/Form/useLeaveConfirmation`, `useBlocker` + `useConfirmDialog`, pas de blocage pendant la soumission). 403 / 404 par `throwOnError` de `useGetClient`.
- 4. `ClientPage` : en-tête (nom, pastilles type / pronom / « Archivé », Retour, Modifier avec le `from` relayé) ; `ClientContactCard` (âge calendaire et date de naissance, genre, pronom, courriel en `mailto:`, publipostage Oui / Non + « Depuis le … », téléphones et option de message, origine, adresse) ; `ClientLinksCard` (lecture seule, lien vers l'autre fiche avec `from`) ; notes par `HtmlContent` ; « Autres renseignements » = `TemplateView` sur `getAddedFieldsTemplate`. `client-view.ts` (`getAge`, `isSystemValueField`, `getAddedFieldsTemplate`) testé (vitest). Seed du mock : le modèle client gagne deux champs ajoutés par l'organisme (`c19` langue parlée, `c20` référé par), remplis pour ~60 % des clients ; base mock passée en `v2`.
- 5. `routing.md` (retour par `from`, `useUrlFilters`, recherche différée, `confirmLeave`), `forms.md`, `feedback.md` (toast compté), `mui-components.md` (`state` sur un lien), `CLAUDE.md` (`src/hooks/`) ; clés `clients.list.*`, `clients.edit.*`, `clients.view.*`, `common.{back,edit,yes,no,notAvailable}`, `dialog.discard`.
- Vérifications : `pnpm check`, `pnpm lint`, `pnpm build`, vitest 73 tests OK. Poids : Tiptap seul dans `RichTextEditor` (404 kB, 128 kB gzip), chargé à l'ouverture d'un formulaire client ; JS chargé au démarrage 875 kB (810 kB à l'étape 3 ; le reste de la hausse vient de la liste : `Table`, pagination, cases, bascule). Chrome contre le mock (`admin`) : liste, recherche, pagination (`?page=2`), tout cocher, sélection vidée au changement de page, archivage confirmé et toast compté, restauration, suppression définitive confirmée, export sans erreur, création (erreurs requises, Annuler avec confirmation d'abandon puis retour à `?page=2`), édition et enregistrement (pas de blocage, toast, `replace` vers la fiche), parcours liste `?page=2` → fiche → Modifier → Enregistrer → Retour = `?page=2`, fiche complète avec « Autres renseignements » ; `intervenant` : 403 en place sur un dossier bloqué.

Écarts :

- Création et édition en deux pages (`CreateClientPage`, `EditClientPage`) autour d'un `ClientForm` commun : la route `new` n'a pas de `:clientId` et `useRouteParam` lève une erreur sans lui.
- La fiche est aussi chargée en `lazy` (prévu : l'édition seulement) : elle tire la vue du moteur et DOMPurify, −81 kB au démarrage.
- « N/D » pour toute valeur vide de la synthèse (prévu : genre, pronom, adresse), par cohérence ; libellés des champs système de la synthèse en clés i18n, pas ceux du modèle.
- `useBlocker` n'est pas appelé par la page mais par `FormContainer` (`confirmLeave`) : la page ne voit pas l'état du formulaire.
- Recherche : le champ garde sa saisie et l'écrit dans l'URL après 300 ms (prévu : URL immédiate, requête différée) ; un champ lié à l'URL perdait des caractères.
- Mock : modèle client et clients du seed enrichis (champs ajoutés), version de la base mock montée.

Reports :

- Fermeture de l'onglet avec des modifications : non couverte (`beforeunload`), comme dans l'ancienne app.
- Rendu visuel des pages non vérifié par capture (l'outil n'a pas pu capturer l'onglet) : contenu et parcours vérifiés par script ; à regarder à l'œil (thème clair / sombre, mobile).
- Création complète (tous les champs requis remplis, enregistrement, ouverture de la fiche) non exercée de bout en bout ; même chemin d'enregistrement que l'édition, vérifiée.
- Mini-spike du typage d'un wrapper de bouton sans `forwardRef` (`mui-components.md`) : aucun wrapper n'a été nécessaire ; au premier besoin.
- Contenus collés hors barre (étape 3) : toujours à vérifier en production.

## Backend

Points relevés à cette étape : voir [`backend.md`](backend.md) (repère `[4]`).

## Journal des décisions

| Date | Décision | Raison |
|---|---|---|
| 2026-10-25 | Retour sans `?backTo=` : `location.state.from` posé par la page appelante, repli sur la liste | URL propre, filtres conservés, générique (tableau de bord, liens entre dossiers) ; lien direct ou nouvel onglet → liste. `navigate(-1)` imprévisible, `sessionStorage` = état caché |
| 2026-10-25 | Après enregistrement (création ou édition) : `replace` vers la fiche, avec son `from` d'origine | Après une création, la suite est le dossier ; déterministe, l'historique ne garde pas le formulaire |
| 2026-10-25 | Édition en page (`/clients/new`, `/clients/:clientId/edit`), `useBlocker`, route `lazy` | Modèle complet + texte riche : trop long pour un dialogue ; lien direct ; Tiptap hors du chunk de la liste |
| 2026-10-25 | Enregistrer toujours actif, validation à la soumission | Un bouton désactivé cache pourquoi on ne peut pas enregistrer ; conforme à `forms.md` |
| 2026-10-25 | Liste : `Table` MUI (pas MUI X), prénom / nom / type, liens sur prénom et nom seulement, sélection multiple vidée au changement de page / filtre, `ToggleButtonGroup`, recherche 300 ms, pagination fixe 25 | Une seule liste paginée serveur ne justifie pas MUI X ; colonnes dans l'ordre du tri `fullName` ; choix utilisateur : pas de ligne entière cliquable (conflit avec la case) |
| 2026-10-25 | Export visible avec `clientFiles.readContent`, vue actifs, intitulé « Exporter les clients actifs » | Règle du serveur ; l'export ignore la recherche |
| 2026-10-25 | Fiche : synthèse sur mesure des champs système + « Autres renseignements » (`TemplateView` réduit aux champs non système) ; publipostage avec sa date de consentement | Les champs ajoutés n'étaient visibles qu'en édition (perte d'information) ; une fiche entièrement générique perd l'âge, les téléphones groupés et la lisibilité ; date de consentement = traçabilité |
| 2026-10-25 | Champ système = racine d'id dans `ClientSystemValues`, pas le drapeau `isSystem` | Le drapeau n'est pas fiable sur les nœuds (seed de production) |
| 2026-10-25 | Fiche archivée : pastille « Archivé », édition permise, pas d'archivage / restauration depuis la fiche | Le serveur permet l'édition ; une action de plus sur la fiche serait une fonctionnalité nouvelle non demandée |
| 2026-10-25 | En-tête : « Modifier » seulement ; liens, impression, suivi à leur étape ; bloc Liens en lecture seule dès l'étape 4 ; onglets à l'étape 5 | Pas de bouton mort ; le hook des liens existe déjà ; le mécanisme des onglets dépend des liens profonds (étape 7) |
| 2026-10-25 | Suppression : confirmation nommant la cascade, bouton `error`, sans nom à retaper ; archivage confirmé ; restauration sans confirmation | Les dossiers à supprimer sont déjà archivés (double étape) ; comportement de l'ancienne app |
| 2026-10-25 | Âge calendaire sur `DateOnly`, rien si naissance absente ou future ; « N/D » traduit (genre, pronom, adresse vide) | Corrige l'ancien calcul ; report de l'étape 3 (adresse vide) |
| 2026-10-25 | `autoFocus` dans un dialogue : aucun correctif | Dev seulement : sous `StrictMode`, le cleanup de l'effet de `FocusTrap` (MUI) rend le focus au déclencheur et le second montage focalise le papier. Sans `StrictMode` (comme en production), le champ reçoit le focus ; un contournement dans l'app masquerait un artefact de dev |
| 2026-10-25 | `state` sur les liens MUI par augmentation de `ButtonBaseOwnProps` / `LinkOwnProps` dans `LinkComponent.tsx` | MUI passe les props inconnues à son `LinkComponent` ; garde `href` sur le composant MUI (pas de `component={RouterLink}`) |
| 2026-10-25 | Toast de succès compté par le `MutationCache` quand les variables sont un tableau | Une seule règle pour toutes les actions par lot ; `meta.success` reste une clé i18n |
| 2026-10-25 | `useUrlFilters(schema)` générique et `useDebouncedInput` pour la recherche | Les listes de l'étape 10 (comptes) reprennent le même code ; `setSearchParams` successifs ne s'enchaînent pas : un champ lié à l'URL perd des caractères |
| 2026-10-25 | Confirmation de sortie dans `FormContainer` (`confirmLeave`), lue au rendu, levée pendant la soumission | La page ne voit pas l'état du formulaire ; react-hook-form ne calcule `isDirty` que s'il est lu au rendu ; un enregistrement qui navigue ne doit pas être bloqué |
| 2026-10-25 | Fiche, création et édition en `lazy` ; liste dans le chunk principal | La fiche tire le moteur et DOMPurify ; la liste est la page d'entrée du domaine |
| 2026-10-25 | Seed du mock : deux champs ajoutés au modèle client, base mock `v2` | Exercer « Autres renseignements » ; la convention de `db.ts` impose de monter la version au changement de seed |
