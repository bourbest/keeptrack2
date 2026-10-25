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

## Bogues

- [2] `restrictToOwnerWhenUserDoesNotHavePermission` appelle `ObjectId` sans l'importer : 500 sur `GET /client-documents` pour un compte sans `canInteractWithClient`.
- [2] `insertMany` insère `entities` au lieu de `data` (`prepareForDatabase` ignoré).
- [2] `makeFindById` appelle `next()` deux fois.
- [2] Suppression d'un client (cascade, purge) : erreurs avalées (`catch` qui renvoie l'exception), pas de transaction.
- [2] Log `console.log` de chaque appel d'API.
