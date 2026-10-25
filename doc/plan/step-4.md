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
