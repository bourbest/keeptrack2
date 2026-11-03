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
- ~~[2] Cookie d'auth sans `SameSite` → `SameSite=Lax`, en plus du CSRF.~~ — traité le 2026-11-03 (12.4 : cookie `SameSite=Strict`, `httpOnly`).
- ~~[2] CSRF : jeton à renvoyer par le front (`x-csrf-token`) ; à réévaluer avec le mode d'authentification (cookie httpOnly + CSRF vs `Authorization: Bearer`).~~ — traité le 2026-11-03 (12.4 : CSRF retiré : `SameSite=Strict` + même origine).
- [2] Erreurs 500 renvoyées avec `stack` au client.
- ~~[2] JWT de 24 h, sans renouvellement, contenant tout l'utilisateur (droits, blocages) : un changement de droits ne prend effet qu'à la reconnexion.~~ — traité le 2026-11-03 (12.4 : compte relu après `RECHECK_MINUTES`, cookie réémis avec droits et blocages à jour).
- ~~[2] Login : le compte désactivé est vérifié **avant** le mot de passe (« Le compte a été désactivé » sans connaître le mot de passe) → vérifier le mot de passe d'abord.~~ — traité le 2026-11-03 (12.4 : mot de passe vérifié d’abord).
- [2] `POST /client-feed-subscriptions` prend `userId` du body : abonner un autre utilisateur → forcer l'utilisateur connecté.
- [2] PUT d'un document = `replaceOne` du body : auteur (`ownerId`, `authorName`, `authorRole`) et `createdOn` modifiables par le client → les figer côté serveur.
- [2] `PUT /uploaded-files/:id` = `replaceOne` du body : `uri`, `clientId` et auteur modifiables (un `uri` pointé ailleurs sert un autre fichier) → n'accepter que `name` et `documentDate`.
- [2] Modèles : `isSystem` modifiable par PUT, archivage d'un modèle système permis → les interdire.
- [3] HTML des textes riches et des paragraphes de modèle stocké sans assainissement (XSS stocké ; l'ancienne impression injectait aussi toutes les valeurs en HTML) → assainir à l'écriture (le nouveau front assainit à l'affichage).
- [5] `GET /client-documents/:id` (`makeFindById`) sans contrôle : un compte sans `canInteractWithClient` lit n'importe quel document par son id (la liste, elle, est restreinte aux siens) → même règle que la liste, dossiers bloqués compris.
- [5] Envoi de fichiers sans limite de taille ni contrôle de type (`multiparty` sans `maxFilesSize`) : disque saturable par tout compte `canInteractWithClient` → limite serveur, 413 explicite (le front l'affiche sur la ligne du fichier), constante reprise ensuite dans le front.
- [5] `POST /uploaded-files` ne vérifie pas que `clientId` existe ni qu'il n'est pas bloqué → 400 / 403.
- [6] `POST /client-documents` ne vérifie pas que le client n'est pas bloqué pour l'auteur (la recherche les exclut, pas l'écriture) → 403.
- [6] Recherche de dossiers (`contains`) : doit rester ouverte à tout compte (saisie rapide d'un modèle lié à un client par un compte sans droit) alors que la liste complète passe sous `canCreateClientFiles` → séparer les deux : recherche légère (voir le mode léger `[5]`) pour tous, `contains` non vide, actifs seulement, bloqués exclus ; liste et fiche sous le droit. Le mock applique déjà cette règle (`contains` vide → 403 sans le droit).
- [8] PUT d'un modèle système sans garde-fou : champs système supprimables, verrous (`lock*`) et attributs verrouillés modifiables, lien client / brouillon / date du document modifiables (note d'évolution sans client, modèle client « obligatoire ») → comparer au modèle stocké : champs système présents et inchangés sur leurs attributs verrouillés, propriétés figées.
- [7] `/client-documents/my-incomplete/list` ignore les dossiers bloqués : un brouillon d'un dossier bloqué depuis reste listé, avec le dossier joint (et s'ouvre, voir `[5]`) → appliquer les blocages.
- [10] Un gestionnaire peut archiver son propre compte ou se retirer `usersManager` (seul gestionnaire = réparation en base) → refuser (400) ; le front l'empêche déjà.
- ~~[10] Archiver un compte n'invalide pas son JWT : la personne garde l'accès jusqu'à 24 h (voir le JWT `[2]`) → relire l'état du compte à chaque requête.~~ — traité le 2026-11-03 (12.4 : 401 à la revérification suivante (`RECHECK_MINUTES`)).
- [10] `POST /accounts/:userId/blocked-files` insère le `userId` du body et ignore celui de l'URL, sans vérifier que le compte existe → prendre `userId` de l'URL, 404 si le compte n'existe pas.
- [10] Le PUT d'un compte ignore le code utilisateur sans le dire (le front le fige à l'édition) → refuser un code différent (400) ou le documenter.
- [10] Mot de passe sans règle de force ni longueur minimale → règle serveur (et code d'erreur que le front traduira).
- [10] Purge : le POST recalcule les candidats au lieu de supprimer ceux affichés (un dossier devenu purgeable entre l'aperçu et la confirmation part sans avoir été vu) et ignore les dossiers bloqués pour l'utilisateur (listés et purgés) → recevoir les ids confirmés, revérifier chacun (toujours candidat, non bloqué).
- ~~[11] Changer son mot de passe n'invalide ni les autres sessions ni le JWT en cours (voir le JWT `[2]`) : une session volée survit au changement → invalider les autres sessions.~~ — traité le 2026-11-03 (12.4 : `passwordChangedOn` : les autres sessions tombent à leur revérification).

## Contrat et comportement

- [2] Recherche « commence par » sur `prénom nom` : chercher par nom de famille ne trouve rien → préfixe sur prénom **ou** nom.
- [2] Rapport : `documentDate <= toDate` à minuit UTC exclut le dernier jour (le front envoie `T23:59:59.999Z` en attendant) → borne de fin exclusive au lendemain.
- [2] `documentDate` = jour **UTC** (date du jour fixée par le front, `new Date()` avant : lendemain après 19 h–20 h) ; dates stockées en minuit UTC ou midi local selon le chemin de saisie → stocker un jour sans heure de façon uniforme **(schéma ?)**.
- [2] Upload en 2 temps (métadonnées puis contenu) : fichier fantôme si le contenu échoue (le front nettoie) → une requête multipart.
- [2] Notification lue = supprimée ; types `CLIENT_DOCUMENT_ARCHIVED` et `CLIENT_ARCHIVED` déclarés mais jamais émis.
- [2] PUT = `replaceOne` : tout attribut non renvoyé est effacé (le front conserve les inconnus) → mise à jour partielle (`$set`).
- [2] Textes en fr codés en dur : messages d'erreur (« Code utilisateur ou mot de passe invalide »…), libellé `clientType` ajouté aux clients, en-têtes des rapports Excel, `name` des `list-options` → codes d'erreur et paramètre de langue.
- [2] Validation des modèles incomplète : `rich-text`, `address`, `table` absents de `VALIDATIONS_BY_CONTROL_TYPE` ; `columnCount`, `minHeight` parfois stockés en chaîne (`'2'`, `'600'`).
- [2] Restes morts : contrôle `file`, `preventReport`, `email` du compte, rôles `AppRole` des `list-options`, `isArchived` des raccourcis (toujours `false` : ni route d'archivage, ni filtre, ni écran ; le front le conserve tel quel).
- ~~[2] Pas de route pour relire la session (`GET /authenticate`, appelée par l'ancien front, n'existe pas) : le front garde l'utilisateur du login en localStorage et n'apprend l'expiration que par un 401 → `GET /me` (profil, droits, blocages à jour).~~ — traité le 2026-11-03 (12.4 : `GET /me`, appelé au démarrage par le front).
- ~~[2] Login : les deux refus ne se distinguent que par leur message français → codes d'erreur (`invalidCredentials`, `accountDisabled`).~~ — traité le 2026-11-03 (12.4 : codes `invalidCredentials`, `accountDisabled` (le front traduit encore par message)).
- [2] `DELETE /client-documents` archive (`makeHandleArchive`) : aucun document n'est jamais supprimé, et rien ne permet de les revoir → nommer la route en conséquence ou supprimer vraiment.
- [2] Unicités assurées par des index Mongo (`username`, abonnement `userId` + `clientId`) : un doublon répond 500 → 400 avec code.
- [2] Raccourcis : le PUT ne vérifie pas que le modèle existe et n'est pas archivé ; `GET /form-shortcuts` renvoie aussi les archivés (pas de `parseFilters`).
- [2] `POST /client-files/:clientId/client-links` ne vérifie pas que `:clientId` est un des deux bouts.
- [6] Raccourcis : un seul raccourci par modèle et `preventShortcut` ne sont contrôlés que par le front → les vérifier au POST / PUT (400).
- [6] Création d'un document sur un modèle archivé ou `preventShortcut` possible (URL `/fill-form/:formId` saisie à la main) : seule l'existence du modèle est vérifiée → refuser un modèle archivé à la création si l'on veut fermer ce chemin (la modification des documents existants reste permise).
- [10] `GET /client-files` ne sait pas renvoyer actifs **et** archivés (`parseFilters` pose `isArchived=false` sans paramètre) : la recherche du dossier à bloquer fait deux requêtes et fusionne → `isArchived` absent = les deux (ou `includeArchived`).
- [10] `GET /accounts/:userId/blocked-files` joint `client: null` pour un dossier supprimé (le front l'affiche, retirable) ; la suppression d'un dossier efface déjà ses blocages, il ne reste que les orphelins d'avant → nettoyage ponctuel.
- [8] Ids des nœuds d'un modèle : unicité non vérifiée ; l'ancien front réattribuait l'id d'un champ supprimé (`c<max + 1>`), les valeurs des anciens documents s'attachant au nouveau champ → refuser les ids en double ; empêcher la réutilisation demande l'historique des ids supprimés **(schéma)**. Le nouveau front tire des ids aléatoires ; des documents de production portent peut-être déjà des valeurs héritées d'un champ supprimé (à mesurer).
- [8] Tri de la liste des modèles : `ACCEPTED_SORT_PARAMS = ['fullName']`, champ absent des modèles → accepter `name` (le front trie côté client en attendant).
- [8] Largeur de colonne de tableau (`width`) et `maxLength` stockés en chaîne par l'ancien éditeur (champs texte), sans validation → nombres entiers, validés (s'ajoute à `columnCount` / `minHeight` `[2]`).
- [8] Enregistrement d'un modèle sans contrôle de concurrence (`replaceOne`, dernier qui écrit gagne) : deux gestionnaires s'écrasent sans le savoir → refuser un PUT dont `modifiedOn` diffère du stocké (409).
- [8] Libellés requis : l'ancien serveur les exige sur `title` et `paragraph` mais pas `rich-text` ; le mock (`validation.ts`) l'inverse → une seule règle, libellés fr / en requis sur tout type sauf `address` et `table` (ce que valide le front). Libellé d'un paragraphe = HTML : « requis » doit ignorer les balises vides (`<p></p>`).
- [8] Erreurs de validation d'un modèle renvoyées par id de nœud (`fields.<id>`) avec un code par nœud seulement (le premier problème) → chemin complet (`fields.<id>.choices.2.labels.fr`) pour que le front place l'erreur ; aujourd'hui le front valide les mêmes règles avant l'envoi et n'affiche le 400 qu'en bloc.
- [7] Notifications orphelines : archiver un document, supprimer un fichier ou un lien laisse leurs notifications ; aucune pastille ne permet de les lire (le front les marque lues quand une liste rechargée ne contient pas leur cible) → supprimer les notifications de la cible avec elle.
- [7] Désabonnement et archivage d'un client : les notifications non lues du dossier restent (pastilles de la fiche) → les supprimer avec l'abonnement.
- [7] Une notification par enregistrement, brouillons compris : un brouillon enregistré dix fois notifie dix fois (le front compte par cible) → à revoir (notifier à la complétion, ou ne pas dupliquer une notification non lue de la même cible).
- [7] `fromDate` de l'abonnement requis dans le body mais jamais utilisé → le fixer côté serveur ou l'abandonner.
- [7] Lire, c'est supprimer par ids (`DELETE /notifications`) : le front doit détenir la liste pour marquer une cible lue, et un `DELETE` qui échoue laisse le cache et le serveur divergents → `DELETE /notifications?targetId=` côté serveur (ou marquage à la lecture du document par `GET /client-documents/:id`).
- [7] Une notification de lien porte le même `targetId` (l'id du lien) pour ses deux bouts : un abonné aux deux dossiers lit les deux d'un clic → acceptable ; à garder en tête si la lecture passe par `targetId`.
- [7] `/my-clients` et `/client-documents/my-incomplete/list` joignent le dossier complet alors que le tableau de bord n'affiche que nom et type → ne joindre que `id`, prénom, nom, `clientTypeId`.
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
- [10] `PUT /accounts/:id` ignore le code utilisateur sans le dire → 400 s'il diffère, ou le rendre modifiable avec contrôle d'unicité.
- [10] Rôle dans l'organisme : n'importe quelle chaîne acceptée → valider contre la liste `OrganismRole`.
- [10] Mot de passe : aucune règle (longueur minimale…) → règle serveur, reprise ensuite dans le front.
- [10] `GET /accounts/:userId/blocked-files` joint le dossier complet → ne joindre que `id`, prénom, nom, `clientTypeId`, adresse, `isArchived`.
- [10] Aperçu de la purge : `isArchived` absent de la projection (`findUpdatedBefore`) ; la date des liens n'entre pas dans la dernière modification → ajouter `isArchived` ; décider si un lien récent retient un dossier.
- [9] Impression d'un dossier : le front charge **tous** les modèles, archivés compris et arbres complets, pour rendre les documents de quelques-uns (6 requêtes en tout : client, modèle client, liens, documents, modèles, rôles d'organisme) → `GET /form-templates?ids=…` ou une route agrégée du dossier à imprimer.
- ~~[11] Changement de mot de passe : l'ancien mot de passe refusé ne se distingue que par son message français (« Mot de passe invalide ») → code d'erreur (`invalidPassword`).~~ — traité le 2026-11-03 (12.4 : code `invalidPassword` (le front traduit encore par message)).
- [11] Rapport : ni date du document, ni statut, ni auteur dans les colonnes (le mock ajoute la date) ; brouillons comptés par défaut → ajouter au moins `documentDate` et le statut.
- [11] Rapport : erreurs en anglais sans code (400 « Invalid filters parameters » de `parseFilters`, 404 « form template not found ») ; le front traduit tout 400 en « paramètres invalides » → codes d'erreur (`toDate` avant `fromDate`, modèle introuvable).
- [11] Rapport : le modèle client (`CLIENT_FORM_ID`) est accepté et donne toujours un fichier vide (le front ne le propose plus) → 400 ; en-têtes et libellés de choix toujours en français (`'fr'` figé) → langue de l'utilisateur.

## Bogues

- [2] `restrictToOwnerWhenUserDoesNotHavePermission` appelle `ObjectId` sans l'importer : 500 sur `GET /client-documents` pour un compte sans `canInteractWithClient`.
- [2] `insertMany` insère `entities` au lieu de `data` (`prepareForDatabase` ignoré).
- [2] `makeFindById` appelle `next()` deux fois.
- [2] Suppression d'un client (cascade, purge) : erreurs avalées (`catch` qui renvoie l'exception), pas de transaction.
- [2] Log `console.log` de chaque appel d'API.
- [2] Comparaisons `===` entre `ObjectId` (le schéma `objectId` transforme les ids côté serveur ; lecture du code, non exécuté) : unicité des liens (`ensureLinkIsUnique`) et des dossiers bloqués (`ensureBlockedFileIsUniqueForUser`) jamais vérifiée, doublons acceptés ; lien vers soi refusé seulement par hasard (« At least one end of the link does not exist »).
- [2] Écriture du contenu d'un fichier : chemin découpé sur `\` (`saveFile`), correct sous Windows seulement.
- [7] `createClientNotifications` : promesse sans `catch` ; un échec de `findAll` ou d'`insertMany` laisse la requête pendante alors que le document, le fichier ou le lien est déjà enregistré.
- [5] Suppression de fichiers : `deleteLocalFiles` attend tous les `unlink` avant de supprimer les métadonnées ; un contenu absent (fichier fantôme d'un ancien envoi échoué) fait échouer tout le lot et les métadonnées restent → ignorer `ENOENT`.
- [11] Rapport : `controlType` des colonnes ajoutées (« Id participant », date de modification de `acceptPublipostage`) rangé dans `labels` ; erreur du curseur seulement loguée : le fichier envoyé est tronqué sans le dire.
