# Étape 5 — Dossier client

[← plan](../../plan.md)

(brainstorm le 2026-10-25). Onglets de la fiche (notes d'évolution, documents, fichiers), page du document (création depuis la fiche, modification par id), gestion des liens entre dossiers. Pastilles et compteurs de notifications, marquage « lu » et abonnement à l'étape 7 ; impression à l'étape 9 ; saisie rapide (`fill-form`, raccourcis) à l'étape 6, qui réutilisera la page du document. Couche API déjà complète (étape 2) : UI seulement. Un commit par sous-étape ; `pnpm check`, `pnpm lint`, `pnpm build`, vitest ; test manuel contre le mock (`admin`, `intervenant` avec dossiers bloqués, `saisie` sans droit qui rouvre ses documents).

## Périmètre (ancienne app, à reproduire)

Référence : `containers/clients/{ViewClientPage,EditClientDocumentPage,EditFileInfoPage,ManageClientLinksPage}.jsx`, `containers/clients/components/{EvolutionNoteTile,DocumentList,FileList,EditFileInfoForm,ClientLinkForm,ClientView}.jsx`, `containers/components/behavioral/SelectClient.jsx`, `modules/{clients,client-documents,uploaded-files,client-links}/`, `api/controllers/{ClientDocumentsController,UploadedFileController,ClientLinksController}.js`.

- **Droits** :
  - onglets (notes, documents, fichiers) : `clientFiles.readContent` ; sans lui, synthèse seule (liens compris) ;
  - documents : le serveur ne renvoie que les siens à un compte sans `readContent` ; modification et suppression : note d'évolution COMPLETE → auteur seulement, autre document → `clientFiles.access` ou auteur ;
  - fichiers : `clientFiles.readContent` ; liens : `clientFiles.access` ;
  - page d'un document par id sans garde côté front (le compte `saisie` rouvre ses documents incomplets).
- **Notes d'évolution** (documents de `EVOLUTIVE_NOTE_FORM_ID`, modèle MANDATORY, brouillon, date saisie, champs `minutes` et `note`) : plus récente d'abord ; carte = HTML replié à 300 px avec Déplier / Replier, date, auteur et libellé de son rôle dans l'organisme, minutes, pastille Brouillon, Modifier / Supprimer (confirmé) ; message si aucune. Création : par le sélecteur de modèles de l'onglet Documents (la note y figure) ou par un raccourci de formulaire de la barre du haut (étape 6).
- **Documents** : sélecteur des modèles non archivés `clientLink = MANDATORY` triés par nom + Créer ; tableau plus récent d'abord : date (lien), nom du modèle (lien), auteur, pastille Brouillon ; sélection multiple, suppression confirmée (le serveur archive) ; message si vide.
- **Page du document** : titre modèle + jour + client ; Statut (Brouillon / Complété, requis) si le modèle utilise le brouillon, nouveau document en Brouillon ; date du document avec son libellé fr / en si saisie par l'utilisateur, aujourd'hui par défaut ; valeurs par le moteur ; erreur serveur dans la page ; après enregistrement : `backTo`, sinon tableau de bord, toast.
- **Fichiers** : tableau plus récent d'abord : date et nom (ouvrent l'`uri` dans un nouvel onglet), importé par ; sélection multiple : Modifier (nom et date requis, page de revue), Supprimer (confirmé, contenu effacé du disque) ; Importer : sélection multiple, nom = nom du fichier, date = `lastModified`, envoi immédiat (métadonnées puis contenu), page de revue avec progression par fichier ; aucune limite de taille ni de type.
- **Liens** : bloc de la fiche (nom, type, lien vers l'autre fiche) ; page « Gérer les liens » : tableau prénom / nom / type / adresse, sélection multiple, suppression confirmée ; recherche asynchrone de dossiers **actifs** (préfixe `prénom nom`, 10 résultats, tri `fullName`), options avec nom, type, téléphones, adresse, courriel ; fiche du dossier choisi + Créer, ou « lien déjà existant » (soi-même ou déjà lié) ; toasts.

Bogues et défauts de l'ancienne app corrigés : document non modifiable ouvert en formulaire (403 à l'enregistrement, saisie perdue) ; suppression de documents sans contrôle de droit côté front ; fichiers envoyés avant la revue (abandon = fichiers sous leur nom d'origine) ; fichier ouvert par une URL publique non authentifiée ; Déplier affiché même pour une note courte ; deuxième téléphone des options de recherche = le principal ; `?backTo=` ; retour au tableau de bord après un document créé depuis la fiche ; note créée depuis l'onglet Documents puis rangée dans l'onglet Notes.

## Sous-étapes

1. **Routes et onglets** :
   - `clientPaths` : `notes`, `documents`, `files` (`/clients/:clientId/<onglet>`), `newDocument(clientId, formId)` (`/clients/:clientId/documents/new/:formId`) ; `documentPaths.detail(documentId)` (`/documents/:documentId`, nouveau domaine `containers/Documents/`, hors garde `clientFiles.access`, `lazy`) ;
   - `ClientPage` devient route mère : en-tête, synthèse, `Tabs` MUI dont les onglets sont des liens, `<Outlet />` ; filles `notes` / `documents` / `files` en `lazy` sous `<RequirePermission permission="clientFiles.readContent" />` ; index : avec `readContent`, `Navigate replace` vers `notes` en reportant `location.state` (`from`), sans lui ni onglets ni redirection ;
   - onglets prêts à recevoir un `badge` (étape 7), sans plus.
2. **Fonctions pures** (`containers/Clients/` ou `components/Document/` selon le partage, vitest) : `canEditDocument(document, user)` ; modèles proposés à la création (MANDATORY non archivés, note exclue, tri par nom dans la langue courante) ; tri `documentDate` décroissant puis `createdOn` décroissant ; aperçu ou téléchargement selon l'extension ; défauts d'un fichier à envoyer (nom, jour local de `lastModified`) ; options désactivées du dialogue de lien.
3. **Page du document** (`DocumentPage`, création et modification autour d'un formulaire commun, réutilisé à l'étape 6) :
   - `TemplateForm` avec les champs du consommateur : statut en `ToggleButtonGroup` Brouillon / Complété si `usesDraft` (nouveau : Brouillon) ; date du document avec son libellé si `documentDate = 'entered'` (nouveau : aujourd'hui) ; un seul Enregistrer, toujours actif ;
   - en-tête : `h1` nom du modèle, sous-titre client (lien vers sa fiche) et jour ; Retour ;
   - non modifiable (`canEditDocument`) : lecture seule (`TemplateView`, statut et date en en-tête), ni Enregistrer ni Supprimer ;
   - après enregistrement : toast, `replace` vers `from`, sinon l'onglet de la fiche (Notes pour une note, Documents sinon), sinon le tableau de bord (document sans client) ; Retour / Annuler suivent la même règle ; `confirmLeave` ;
   - 403 / 404 en page par `throwOnError` de `useGetDocument` ; modèle archivé : toujours ouvrable en modification (choix archivés déjà gérés par le moteur).
4. **Onglet Notes** : « Nouvelle note » (vers `newDocument(clientId, EVOLUTIVE_NOTE_FORM_ID)`, avec `from`) ; une `Card` par note : date (`useFormatDay`), auteur + rôle (`useOrganismRoleLabel`, repli sur le code), minutes si saisies, pastille Brouillon, Modifier / Supprimer (confirmé) selon `canEditDocument` ; corps `HtmlContent` (conversion Quill) replié à ~300 px avec fondu, « Afficher plus / moins » seulement si le contenu dépasse (`ResizeObserver`), état local ; pas de pagination ; état vide avec le bouton.
5. **Onglet Documents** : « Nouveau document » → dialogue avec `Autocomplete` (focus, ouvert d'emblée, filtre, clavier) des modèles proposés, choix = navigation vers `newDocument` avec `from` ; bouton masqué sans modèle ; `Table` : date, nom du modèle (liens vers `documentPaths.detail` avec `from`), auteur, pastille Brouillon ; sélection multiple limitée aux documents supprimables (case désactivée + infobulle, « tout cocher » ne coche qu'eux) ; barre contextuelle Supprimer (confirmation avec le nombre, sans promesse de récupération), toast compté ; état vide.
6. **Onglet Fichiers** :
   - ajout : « Ajouter des fichiers » (sélecteur natif multiple) et zone de dépôt ; dialogue avant envoi : par ligne nom (défaut : nom du fichier) et date (défaut : jour local de `lastModified`), retrait de ligne ; « Envoyer » : envois parallèles (`useUploadFile`), progression par ligne, dialogue non fermable pendant l'envoi, erreur sur sa ligne (413 → « fichier trop volumineux »), relance des seuls échecs, fermeture + toast compté quand tout a réussi ;
   - modification : même dialogue sans progression ni retrait, nom et date requis, PUT des seuls fichiers modifiés (`useUpdateFile`), depuis la barre de sélection ou l'action « Modifier » d'une ligne ;
   - `Table` : date, nom, importé par ; clic sur le nom : `window.open('about:blank')` synchrone, blob par `http` (401 → reconnexion), onglet pointé sur l'URL `blob:` révoquée après une minute pour PDF / images / texte, téléchargement sous son nom sinon ; action Télécharger (`useDownloadFile`) ; sélection multiple : Modifier, Supprimer (confirmé, toast compté) ; état vide ;
   - aucune limite de taille ni de type.
7. **Liens** (`ClientLinksCard`) : par lien nom (lien avec `from`), type, pastille « Archivé », retrait confirmé (« les deux dossiers sont conservés ») ; « Ajouter un lien » → dialogue : `Autocomplete` asynchrone sur `useGetClients` (actifs, recherche différée 300 ms, 10 résultats), options nom / type / téléphone principal / adresse ou courriel, le dossier lui-même et les déjà liés désactivés (« déjà lié ») ; Créer → toast, fermeture.
8. **Doc et i18n** : clés fr / en (`clients.notes.*`, `clients.documents.*`, `clients.files.*`, `clients.links.*`, `documents.*`) ; `routing.md` (route mère à onglets, redirection de l'index qui reporte `from`) ; poids des chunks des onglets mesuré au build et noté ici.

## Backend

Points relevés à cette étape : voir [`backend.md`](backend.md) (repère `[5]`).

## Journal des décisions

| Date | Décision | Raison |
|---|---|---|
| 2026-10-25 | Onglets en routes imbriquées (`/clients/:id/notes \| documents \| files`), pas `?tab=` | L'onglet est une sous-ressource, pas un filtre ; le `from` garde l'onglet sans code ; liens profonds directs pour l'étape 7 |
| 2026-10-25 | Page du document : création `/clients/:clientId/documents/new/:formId` (garde `clientFiles.access`), modification `/documents/:documentId` hors de cette garde | Le compte `saisie` rouvre ses brouillons ; un document sans lien client n'a pas de `clientId` ; le serveur tranche (403 / 404 en page) |
| 2026-10-25 | Document non modifiable : lecture seule par `canEditDocument` (règle du serveur) ; masque aussi Modifier / Supprimer des notes et désactive la case des documents | L'ancienne app ouvrait un formulaire qui échouait en 403 à l'enregistrement ; le front est plus strict que l'ancien `DELETE` (sans contrôle), comme le mock |
| 2026-10-25 | « Nouvelle note » dans l'onglet Notes ; note retirée du menu de l'onglet Documents | Chaque onglet crée ce qu'il liste ; le raccourci de la barre du haut (étape 6) reste le chemin hors fiche |
| 2026-10-25 | Choix du modèle : bouton « Nouveau document » → dialogue avec `Autocomplete` | Plus de vingt modèles avec client en production : un menu simple est trop long ; navigation sur sélection dans la barre jugée surprenante |
| 2026-10-25 | Documents : sélection multiple gardée, limitée aux documents supprimables ; notes : Supprimer par carte | Aucune perte (suppression en lot) ; pas de case vouée au 403 |
| 2026-10-25 | Statut : bascule Brouillon / Complété (si `usesDraft`), nouveau en Brouillon, un seul Enregistrer | Deux boutons n'ont de sens que si un brouillon peut être incomplet, ce que l'ancien serveur refuse (`backend.md` `[3]`) ; à revoir à l'étape 12 |
| 2026-10-25 | Après enregistrement : `replace` vers `from`, sinon l'onglet de la fiche, sinon le tableau de bord ; titre `h1` = modèle, sous-titre client + jour | Retour au contexte d'origine ; l'ancien retour au tableau de bord sortait de la fiche |
| 2026-10-25 | Ajout de fichiers : dialogue avant envoi (nom, date), progression par ligne, relance des échecs | Pas de fichier envoyé puis abandonné, un PUT de moins par fichier ; progression non visible à travers MSW, à vérifier contre le vrai serveur |
| 2026-10-25 | Modification de fichiers : même dialogue sur la sélection ou sur une ligne | Garde l'édition en lot de l'ancienne app ; le cas courant (un fichier) sans cocher |
| 2026-10-25 | Ouverture d'un fichier : blob authentifié dans un onglet ouvert au clic (aperçu PDF / images / texte), téléchargement sinon ; action Télécharger | Cohérent avec les exports (étape 2) ; fonctionne contre le mock ; expiration de session gérée. Lien direct écarté : JSON brut sur 401, contenu mock inaccessible |
| 2026-10-25 | Aucune limite de taille ni de type côté front ; 413 affiché sur la ligne | Aucune limite connue en production ; une valeur front seule serait inventée ; limite à fixer côté serveur |
| 2026-10-25 | Liens gérés dans le bloc de la fiche (dialogue d'ajout, retrait par ligne) ; page dédiée, retrait en lot et colonne adresse abandonnés | Peu de liens par dossier ; adresse à un clic sur l'autre fiche et à ne plus joindre (`backend.md` `[4]`) ; options enrichies pour les homonymes |
| 2026-10-25 | Tests vitest sur les fonctions pures (droits, modèles proposés, tris, aperçu, défauts de fichier, options de lien) ; reste en manuel dans Chrome | Testing Library reporté à l'étape 8 ; règles serveur déjà testées dans le mock |
| 2026-10-25 | Fiche = route mère (synthèse + onglets + `Outlet`), filles sous `clientFiles.readContent`, index redirigé vers `notes` en reportant `from` ; sans le droit, synthèse seule | Une URL par onglet ; comportement de l'ancienne app sans le droit |
| 2026-10-25 | Notes : `Card`, repli ~300 px avec fondu, « Afficher plus » seulement si le contenu dépasse, pas de pagination | Le lien toujours affiché de l'ancienne app était du bruit ; quelques dizaines de notes par dossier |
