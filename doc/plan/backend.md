# Backend — choses à revisiter

[← plan](../../plan.md)

Liste alimentée par chaque étape du plan : tout ce que le front contourne, subit ou ne peut pas corriger dans l'ancien backend Express (`../KeepTrack/client/api`). Traitée quand le front aura été testé contre le mock (étape 12). Contrainte : le **schéma Mongo est en production** ; un point qui exige de le changer est marqué **(schéma)**.

Format : une puce par point, l'étape d'origine entre crochets, le comportement actuel puis la correction visée. Rayer (`~~…~~`) plutôt que supprimer une fois traité, avec la date.

## Sécurité

- [2] `/purge-client-files` sans garde : tout compte connecté peut purger → garde `canCreateClientFiles` (droit front `clientFiles.purge`, dérivé).
- [2] `/accounts/:userId/blocked-files` sans garde → `usersManager`.
- [2] `DELETE /client-documents` sans contrôle → même règle que le PUT (note COMPLETE : auteur ; sinon `canCreateClientFiles` ou auteur).
- [2] Lectures ouvertes à tout compte (`requiresRole` ne garde que les écritures par défaut) : `GET /client-files`, `/uploaded-files`, `/reports/client-list` → gardes de la matrice de `step-2.md`.
- [2] Aucun contrôle de propriété par id : `DELETE /notifications` et `/client-feed-subscriptions` suppriment ceux d'un autre utilisateur ; `DELETE /accounts/:userId/blocked-files` ignore `userId` ; `DELETE /client-files/:clientId/client-links` ignore `clientId`.
- [2] Dossiers bloqués non appliqués aux fichiers, liens, document par id, notifications, rapports, export ; liste figée dans le JWT jusqu'à la reconnexion → relire à chaque requête.
- [2] `/public/uploaded-files` servi en statique avant `loadUser` : fichiers téléchargeables sans authentification → route authentifiée + contrôle d'accès au client.
- [2] Cookie d'auth sans `SameSite` → `SameSite=Lax`, en plus du CSRF.
- [2] CSRF : jeton à renvoyer par le front (`x-csrf-token`) ; à réévaluer avec le mode d'authentification (cookie httpOnly + CSRF vs `Authorization: Bearer`).
- [2] Erreurs 500 renvoyées avec `stack` au client.
- [2] JWT de 24 h, sans renouvellement, contenant tout l'utilisateur (droits, blocages) : un changement de droits ne prend effet qu'à la reconnexion.
- [2] Login : le compte désactivé est vérifié **avant** le mot de passe (« Le compte a été désactivé » sans connaître le mot de passe) → vérifier le mot de passe d'abord.
- [2] `POST /client-feed-subscriptions` prend `userId` du body : abonner un autre utilisateur → forcer l'utilisateur connecté.
- [2] PUT d'un document = `replaceOne` du body : auteur (`ownerId`, `authorName`, `authorRole`) et `createdOn` modifiables par le client → les figer côté serveur.
- [2] `PUT /uploaded-files/:id` = `replaceOne` du body : `uri`, `clientId` et auteur modifiables (un `uri` pointé ailleurs sert un autre fichier) → n'accepter que `name` et `documentDate`.
- [2] Modèles : `isSystem` modifiable par PUT, archivage d'un modèle système permis → les interdire.
- [3] HTML des textes riches et des paragraphes de modèle stocké sans assainissement (XSS stocké ; l'ancienne impression injectait aussi toutes les valeurs en HTML) → assainir à l'écriture (le nouveau front assainit à l'affichage).
- [5] `GET /client-documents/:id` (`makeFindById`) sans contrôle : un compte sans `canInteractWithClient` lit n'importe quel document par son id (la liste, elle, est restreinte aux siens) → même règle que la liste, dossiers bloqués compris.
- [5] Envoi de fichiers sans limite de taille ni contrôle de type (`multiparty` sans `maxFilesSize`) : disque saturable par tout compte `canInteractWithClient` → limite serveur, 413 explicite (le front l'affiche sur la ligne du fichier), constante reprise ensuite dans le front.
- [5] `POST /uploaded-files` ne vérifie pas que `clientId` existe ni qu'il n'est pas bloqué → 400 / 403.

## Contrat et comportement

- [2] Recherche « commence par » sur `prénom nom` : chercher par nom de famille ne trouve rien → préfixe sur prénom **ou** nom.
- [2] Rapport : `documentDate <= toDate` à minuit UTC exclut le dernier jour (le front envoie `T23:59:59.999Z` en attendant) → borne de fin exclusive au lendemain.
- [2] `documentDate` = jour **UTC** (date du jour fixée par le front, `new Date()` avant : lendemain après 19 h–20 h) ; dates stockées en minuit UTC ou midi local selon le chemin de saisie → stocker un jour sans heure de façon uniforme **(schéma ?)**.
- [2] Upload en 2 temps (métadonnées puis contenu) : fichier fantôme si le contenu échoue (le front nettoie) → une requête multipart.
- [2] Notification lue = supprimée ; types `CLIENT_DOCUMENT_ARCHIVED` et `CLIENT_ARCHIVED` déclarés mais jamais émis.
- [2] PUT = `replaceOne` : tout attribut non renvoyé est effacé (le front conserve les inconnus) → mise à jour partielle (`$set`).
- [2] Textes en fr codés en dur : messages d'erreur (« Code utilisateur ou mot de passe invalide »…), libellé `clientType` ajouté aux clients, en-têtes des rapports Excel, `name` des `list-options` → codes d'erreur et paramètre de langue.
- [2] Validation des modèles incomplète : `rich-text`, `address`, `table` absents de `VALIDATIONS_BY_CONTROL_TYPE` ; `columnCount`, `minHeight` parfois stockés en chaîne (`'2'`, `'600'`).
- [2] Restes morts : contrôle `file`, `preventReport`, `email` du compte, rôles `AppRole` des `list-options`.
- [2] Pas de route pour relire la session (`GET /authenticate`, appelée par l'ancien front, n'existe pas) : le front garde l'utilisateur du login en localStorage et n'apprend l'expiration que par un 401 → `GET /me` (profil, droits, blocages à jour).
- [2] Login : les deux refus ne se distinguent que par leur message français → codes d'erreur (`invalidCredentials`, `accountDisabled`).
- [2] `DELETE /client-documents` archive (`makeHandleArchive`) : aucun document n'est jamais supprimé, et rien ne permet de les revoir → nommer la route en conséquence ou supprimer vraiment.
- [2] Unicités assurées par des index Mongo (`username`, abonnement `userId` + `clientId`) : un doublon répond 500 → 400 avec code.
- [2] Raccourcis : le PUT ne vérifie pas que le modèle existe et n'est pas archivé ; `GET /form-shortcuts` renvoie aussi les archivés (pas de `parseFilters`).
- [2] `POST /client-files/:clientId/client-links` ne vérifie pas que `:clientId` est un des deux bouts.
- [3] Un brouillon est validé comme un document complété (`required` appliqué quel que soit le statut) : impossible d'enregistrer un brouillon incomplet → ignorer `required` pour un brouillon ; le front (et le mock) suivront.
- [3] `checkbox-list` requise : `arrayOf(string(required))` valide chaque élément, une liste vide passe → `min(1)` (le front l'exige déjà).
- [3] `rich-text` requis : un contenu vide (`<p><br></p>`) passe → traiter le HTML sans texte comme vide (le front l'exige déjà).
- [3] Rapport Excel : un `rich-text` est écrit tel quel, balises comprises (`{ richText: [{ text: html }] }`) ; le HTML change de forme à la première modification par le nouvel éditeur (listes imbriquées `<li><p>`, au lieu des `ql-indent-N` de Quill) → convertir le HTML en texte à l'export.
- [3] Rapport Excel : les colonnes d'une `checkbox-list` omettent les choix archivés : un document qui les a cochés perd l'information → garder une colonne pour un choix archivé présent dans les documents de la période.
- [3] Adresse : seule la présence des parties est vérifiée ; le code postal n'a pas de longueur maximale côté serveur (l'ancien front limitait la saisie à 7 caractères) → règle serveur si la limite doit tenir.
- [3] Valeurs de champs : aucune vérification des clés d'un `table` (lignes, colonnes) ni du type des cellules → valider contre `lines` / `columns` (archivées comprises).
- [4] Export de la liste des clients (`/reports/client-list`) : aucun filtre (la recherche est ignorée), clients bloqués compris (voir Sécurité) → accepter `contains` si l'export doit suivre la liste (amélioration, pas une perte).
- [4] Archiver / restaurer / supprimer des clients : les ids bloqués sont retirés en silence (`removeBlockedFilesFromIds`) et la réponse ne dit pas combien ont été traités → renvoyer les ids traités, ou 403.
- [4] Liste des clients : sans `sortBy`, ordre naturel Mongo ; seul `fullName` (`prénom nom`) est accepté → ajouter un tri par nom de famille si l'on veut trier par nom.
- [4] `GET /client-files/:clientId/client-links` joint le dossier complet de l'autre bout (coordonnées, notes, champs ajoutés) alors que la fiche n'affiche que son nom et son type → ne joindre que `id`, `firstName`, `lastName`, `clientTypeId`, `isArchived` (moins de données exposées, surtout tant que les dossiers bloqués ne s'appliquent pas aux liens).
- [4] Aucun format vérifié sur le courriel, les téléphones ni le code postal (`isPhone` existe dans `modules/common/validate.js` mais rien ne l'appelle) : des valeurs invalides existent sans doute en production et bloqueront l'édition d'un dossier jusqu'à leur correction dans le nouveau front → mêmes règles côté serveur, et mesurer les valeurs invalides avant la mise en production.
- [2] `Content-Disposition` du rapport : `filename="<nom du modèle>.xlsx"` sans encodage (accents, guillemets) → `filename*=UTF-8''…`.
- [5] Contenu d'un fichier servi en statique sous son id (`/public/uploaded-files/…/<id>.<ext>`) : le front le lit en blob et le renomme au téléchargement → la route authentifiée (voir Sécurité) renvoie `Content-Type` et `Content-Disposition` avec le nom (`filename*=UTF-8''…`).
- [5] `GET /client-documents/:id` ne joint pas le client (contrairement à `/my-incomplete/list`) : un compte sans `canCreateClientFiles`, à qui la fiche est refusée, ne voit pas pour qui est le document qu'il a écrit → joindre `id`, prénom, nom du client.
- [5] Le contenu d'un fichier n'a pas de type connu du front (servi en statique selon l'extension, rien dans les métadonnées) : le front retype le blob d'après l'extension du nom, que l'utilisateur peut changer → renvoyer le `Content-Type` d'origine (enregistré à l'envoi) avec le contenu.
- [5] Recherche de dossiers (`contains`, choix de l'autre bout d'un lien) : renvoie les dossiers complets → un mode léger (`id`, nom, type, téléphone principal, adresse, courriel) suffit.

## Bogues

- [2] `restrictToOwnerWhenUserDoesNotHavePermission` appelle `ObjectId` sans l'importer : 500 sur `GET /client-documents` pour un compte sans `canInteractWithClient`.
- [2] `insertMany` insère `entities` au lieu de `data` (`prepareForDatabase` ignoré).
- [2] `makeFindById` appelle `next()` deux fois.
- [2] Suppression d'un client (cascade, purge) : erreurs avalées (`catch` qui renvoie l'exception), pas de transaction.
- [2] Log `console.log` de chaque appel d'API.
- [2] Comparaisons `===` entre `ObjectId` (le schéma `objectId` transforme les ids côté serveur ; lecture du code, non exécuté) : unicité des liens (`ensureLinkIsUnique`) et des dossiers bloqués (`ensureBlockedFileIsUniqueForUser`) jamais vérifiée, doublons acceptés ; lien vers soi refusé seulement par hasard (« At least one end of the link does not exist »).
- [2] Écriture du contenu d'un fichier : chemin découpé sur `\` (`saveFile`), correct sous Windows seulement.
- [5] Suppression de fichiers : `deleteLocalFiles` attend tous les `unlink` avant de supprimer les métadonnées ; un contenu absent (fichier fantôme d'un ancien envoi échoué) fait échouer tout le lot et les métadonnées restent → ignorer `ENOENT`.
