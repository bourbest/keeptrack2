# Déploiement

Mise en production du serveur réécrit (étape 12) à la place de l'ancien (`../KeepTrack/client`, Express, Node 14), sur la même base MongoDB et les mêmes fichiers. Décisions : [`plan/step-12.md`](plan/step-12.md) ; conventions du serveur : [`conventions/server.md`](conventions/server.md).

## Prérequis

- **Node 24 LTS** (x64) sur la machine de prod : **Windows Server 2019**. Node 24 est maintenu jusqu'à fin avril 2028 : passer à Node 26 avant (vérifié compatible le 2026-11-28 : `check`, `test`, `build`, E2E dans les deux modes ; changer `target` dans `server/tsdown.config.ts`, `@types/node`, cette page).
- [WinSW](https://github.com/winsw/winsw/releases) 2.12 (`WinSW-x64.exe`) pour le service.
- **MongoDB 4.0.x** standalone (prod : 4.0.4). Le driver est figé à `mongodb` 6.16.0, la dernière version qui supporte 4.0 : ne pas le monter avant la base. Montée de MongoDB recommandée après la mise en prod, à part, par paliers 4.2 → 4.4 → 5.0 → 6.0 → 7.0 (puis driver ≥ 6.17).
- Outils MongoDB 4.0 (`mongo`, `mongodump`, `mongorestore`) pour la sauvegarde et le comptage.
- Sur le poste de build : le dépôt, `pnpm install`.

## Artefacts

```sh
pnpm release
```

Produit `release/` (ignoré par git) :

| Dossier          | Contenu                                                                                                                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `release/server` | `dist/main.js` (le serveur), `dist/initdb.js`, `node_modules/` de production (JS pur, à plat, sans lien symbolique : copiable d'un OS à l'autre), `.env.example`, `scripts/prod-counts.js` |
| `release/web`    | le front (`vite build`), servi par le serveur (`STATIC_DIR`)                                                                                                                               |

Le front et le serveur d'un même `release/` vont ensemble (même commit) : ne pas mélanger deux builds. Copier `release/` tel quel sur la machine de prod, par exemple dans `<app>/` (`<app>/server`, `<app>/web`). Rien à installer d'autre que Node.

## Configuration

`<app>/server/.env`, à partir de `.env.example` (chaque variable y est décrite) ; le serveur refuse de démarrer si une valeur est invalide (sortie 1, une ligne par variable). Chemins relatifs résolus depuis le dossier courant (`<app>/server`).

| Variable                    | Prod                                                                                                                                                                                                                  |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PORT`                      | Celui des utilisateurs : l'ancien écoutait sur **80** (`config.prod.json`)                                                                                                                                            |
| `MONGO_URL`, `MONGO_DB`     | Ceux de l'ancien `config.json` (`db.server`, `db.dbName`)                                                                                                                                                             |
| `JWT_SECRET`                | **Nouveau**, ≥ 32 caractères aléatoires : `node -e "console.log(crypto.randomBytes(32).toString('hex'))"`. Jamais l'ancien `secret`. Le changer déconnecte tout le monde                                              |
| `SESSION_HOURS`             | 24 (comme avant)                                                                                                                                                                                                      |
| `RECHECK_MINUTES`           | 5 : délai maximal avant qu'un compte archivé, un mot de passe changé, des droits ou des blocages modifiés prennent effet                                                                                              |
| `HTTPS_ONLY`, `TRUST_PROXY` | Réseau privé en HTTP : `false` et `0`. Derrière un proxy TLS (Azure) : `HTTPS_ONLY=true`, `TRUST_PROXY=` le nombre exact de proxys (Azure App Service : 1) ; le serveur ne doit alors être joignable que par le proxy |
| `SIGN_IN_RATE_LIMIT`        | 10 (par minute et par IP). Jamais 0 en prod                                                                                                                                                                           |
| `UPLOAD_ROOT`               | Le dossier `public` de l'ancien serveur (voir Fichiers)                                                                                                                                                               |
| `STATIC_DIR`                | `../web`                                                                                                                                                                                                              |
| `MAX_UPLOAD_MB`             | 25                                                                                                                                                                                                                    |
| `LOG_LEVEL`                 | `info` (une ligne JSON par requête, sur la sortie standard ; les 500 en `"level":50` avec leur pile)                                                                                                                  |

`.env` contient le secret : lisible par le compte du service seulement, hors du dépôt.

### Fichiers (`UPLOAD_ROOT`)

L'ancien serveur tournait depuis son dossier de déploiement (`appPath` = `./`) et écrivait chaque contenu à `path.join(appPath, uri)`, `uri` = `/public/uploaded-files/<a>/<b>/<id>.<ext>` : les fichiers sont dans `<ancien>/public/uploaded-files/`. Le nouveau serveur remplace le préfixe `/public` de l'`uri` par `UPLOAD_ROOT` et ne lit ni n'écrit rien hors de `UPLOAD_ROOT/uploaded-files`. Rien à convertir en base.

- **Recommandé** : `UPLOAD_ROOT=<ancien>/public`, le dossier lui-même (pas une copie). Les fichiers envoyés après la bascule restent visibles de l'ancien serveur en cas de retour arrière.
- Autre option : déplacer `uploaded-files/` dans un nouveau dossier `X` (`X/uploaded-files/…`) et poser `UPLOAD_ROOT=X`. Un retour arrière demande alors de recopier `X/uploaded-files` dans `<ancien>/public`.

Le compte du service doit pouvoir lire, écrire et créer des dossiers dans `UPLOAD_ROOT/uploaded-files`.

## Avant la bascule

1. **Comptage** (lecture seule, voir [Comptage](#comptage)) : `mongo "<MONGO_URL>/<MONGO_DB>" scripts/prod-counts.js > comptage-avant.txt` (depuis `<app>/server`). À lire **avant** de basculer : certains résultats demandent une correction du front d'abord.
2. Annoncer la coupure : les sessions de l'ancien serveur ne valent rien pour le nouveau (secret différent), tout le monde se reconnecte.
3. **Arrêter l'ancien serveur** (plus aucune écriture), puis **sauvegarder** :

   ```sh
   mongodump --uri "<MONGO_URL>" --db <MONGO_DB> --out sauvegarde-<date>
   ```

   et copier `<ancien>/public/uploaded-files` (et `<ancien>/config.json`) à côté. Garder le dossier de l'ancien serveur intact : c'est le retour arrière.

## Bascule

```sh
cd <app>/server
node --env-file=.env dist/initdb.js     # idempotent : la prod (révision 11) reçoit les révisions 12 et 13
node --env-file=.env dist/main.js       # ou `npm start`
```

- `initdb` lit `DbRevision` (révision courante = le plus grand `_id`), applique chaque révision supérieure dans l'ordre et la consigne ; en prod, il affiche `current revision: 11` puis applique la révision 12 (libellé « Type de participant » du formulaire de fiche, sans effet si la prod n'a pas le champ `clientTypeId`) et la révision 13 (formes héritées normalisées : `headerLevel` en chaîne numérique → nombre dans tous les modèles, archivés et formulaire de fiche compris ; dans les documents et les dossiers, une valeur `false` d'un radio-list → `null`, une valeur combobox en tableau d'une seule chaîne → cette chaîne ; le type du nœud vient du modèle du document, le dernier nœud d'un id en double ; rien d'autre, `modifiedOn` inchangé ; par lots de 500 ; elle affiche des comptes seulement : modèles, documents, dossiers modifiés) ; relancé, `database up to date`. Code de sortie 1 en cas d'échec : ne pas lancer le serveur.
- Le serveur écoute sur `0.0.0.0:PORT` ; `SIGINT` / `SIGTERM` : arrêt propre (requêtes en cours terminées, connexion Mongo fermée, sortie 0).

### Service

Service Windows par WinSW, avec un compte dédié non administrateur. Dans `<app>/server`, copier `WinSW-x64.exe` sous le nom `keeptrack-service.exe` et, à côté, `keeptrack-service.xml` :

```xml
<service>
  <id>keeptrack</id>
  <name>KeepTrack</name>
  <description>KeepTrack (serveur Node)</description>
  <executable>C:\Program Files\nodejs\node.exe</executable>
  <arguments>--env-file=.env dist/main.js</arguments>
  <workingdirectory>%BASE%</workingdirectory>
  <startmode>Automatic</startmode>
  <onfailure action="restart" delay="10 sec" />
  <stoptimeout>15 sec</stoptimeout>
  <log mode="roll-by-size">
    <sizeThreshold>10240</sizeThreshold>
    <keepFiles>8</keepFiles>
  </log>
</service>
```

```bat
keeptrack-service.exe install
sc config keeptrack obj= ".\keeptrack" password= "<mot de passe>"
keeptrack-service.exe start
```

- `%BASE%` = le dossier de l'exécutable : `.env` et `dist/` sont lus depuis `<app>/server`.
- Arrêt : WinSW envoie Ctrl+C (arrêt propre du serveur), puis tue le processus après `stoptimeout`.
- Journal : `keeptrack-service.out.log` / `.err.log` à côté de l'exécutable, 10 Mo × 8 fichiers.
- Le compte du service : « Ouvrir une session en tant que service » (accordé par `sc config` / `services.msc`), lecture de `<app>`, écriture dans `UPLOAD_ROOT/uploaded-files`.
- Commandes : `keeptrack-service.exe stop | start | restart | status | uninstall`.

## Vérifications

1. `GET /` → 200 (le front) ; `GET /api/me` sans session → 401 `{"message":"Not authenticated"}`.
2. Connexion avec un vrai compte (les mots de passe existants restent valides, même de moins de 10 caractères : la longueur minimale ne vaut que pour un nouveau mot de passe ; la première connexion de chaque compte remonte son hash au coût 11, quelques centaines de ms de plus, une seule fois) ; tableau de bord, liste des dossiers.
3. Un dossier : ses documents, un **fichier existant** ouvert (vérifie `UPLOAD_ROOT` : un 404 sur tous les anciens fichiers = mauvais dossier), un fichier envoyé puis supprimé, un rapport Excel.
4. Journal : aucune ligne `"level":50`.
5. Comptage : `comptage-apres.txt` ; les totaux par collection doivent être ceux d'avant (les révisions 12 et 13 ajoutent seulement deux lignes à `DbRevision` ; la 13 modifie des valeurs sans ajouter ni supprimer de document), au trafic près.

## Retour arrière

Arrêter le nouveau serveur, relancer l'ancien comme avant (même dossier, même `config.json`). Pas de restauration de la base nécessaire : le nouveau serveur ne change aucun type ni aucun champ existant.

Ce que l'ancien serveur relit (vérifié contre `server/src/db/codecs.ts` et l'ancien code) :

- **Types stockés** : identiques (ObjectId, Date, ids numériques de `ListOption`, `ClientDocument.clientId` en ObjectId pour un modèle `MANDATORY` et tel que reçu sinon, champs `date` des valeurs en Date, nœuds de modèle tels quels).
- **Champs ajoutés**, ignorés par l'ancien code : `UserAccount.passwordChangedOn` (Date ; l'ancien le renvoie avec le compte, son `PUT` le garde, son changement de mot de passe ne le met pas à jour : sans effet), `UploadedFile.mimeType`.
- **initdb** : la révision 12 ne change qu'un libellé du formulaire de fiche (`labels` du nœud `clientTypeId`), relu tel quel par l'ancien serveur. La révision 13 n'écrit que des formes que l'ancienne app écrit et relit elle-même : un `headerLevel` nombre (le défaut de son éditeur, `1`), `null` sur un radio-list (sa valeur d'un radio non répondu, déjà dans les données), une chaîne sur un combobox (ce qu'écrit son menu). Seul effet visible : un radio requis passé de `false` à `null` est refusé « requis » au ré-enregistrement par l'ancien formulaire, là où `false` l'était comme type invalide. Rien à défaire : après un retour arrière, l'ancien éditeur peut réécrire ces formes, que la nouvelle app lit toujours (tolérance de l'étape 15) ; la révision 13 ne repasse pas. Une révision suivante devra rester lisible par l'ancien serveur, ou ce paragraphe changer.
- **Mots de passe** changés ou comptes créés par le nouveau serveur : hash `$2b$11$`, accepté par l'ancien `bcryptjs` 2.4.3 (le coût est lu dans le hash). À la connexion, le nouveau serveur remplace un hash de coût 8 (l'ancien) par un hash de coût 11 du même mot de passe : l'ancien serveur l'accepte aussi, rien à défaire.
- **Fichiers** envoyés après la bascule : même arborescence ; visibles de l'ancien serveur seulement si `UPLOAD_ROOT` est son `public` (sinon, les recopier).
- **Modèles** enregistrés par le nouvel éditeur : un id de nœud en double (un modèle en prod) garde ses nœuds, le masqué avant celui qui porte la valeur ; l'ancienne app lit le même (le dernier nœud de l'id). Un `headerLevel` devient un nombre, les `order` sont renumérotés : relus tels quels.
- **Valeurs d'un champ retiré** (clé sans nœud dans le modèle) : gardées telles que stockées au ré-enregistrement (une `Date` reste une `Date`).
- **Notifications** supprimées avec leur cible par le nouveau serveur : moins d'orphelines, rien à reprendre.

Limites :

- Tout le monde se reconnecte (cookies incompatibles), dans les deux sens.
- Contenu écrit par le **nouveau front** : les textes riches (Tiptap : listes `<li><p>`, pas de `ql-indent-N`) s'affichent dans Quill avec une mise en forme approchée ; un modèle dont tous les nœuds ont été créés par le nouvel éditeur (ids aléatoires `c` + 8 caractères) donne des ids `cNaN` en double si on lui ajoute un champ dans l'ancien éditeur (`getNextNodeId`) : ne pas modifier dans l'ancien éditeur un modèle créé par le nouveau.
- Ce que le nouveau serveur a corrigé redevient possible (gardes, dossiers bloqués, fichiers sans authentification sous `/public/uploaded-files`).

Retour arrière avec perte (restauration complète, dernier recours) : `mongorestore --uri "<MONGO_URL>" --drop --db <MONGO_DB> sauvegarde-<date>/<MONGO_DB>` et la copie des fichiers.

## Comptage

`server/scripts/prod-counts.js`, livré dans `release/server/scripts/` (à copier sur une autre machine qui joint la base si la prod n'a pas le shell), pour le shell `mongo` 4.x (ES5) :

```sh
mongo "mongodb://<hôte>:27017/<MONGO_DB>" scripts/prod-counts.js > comptage.txt
# avec authentification : mongo --username <u> --authenticationDatabase admin "mongodb://…/<MONGO_DB>" …
```

Lecture seule (`count`, `aggregate` sans `$out`), quelques secondes. Il n'affiche que des nombres et des identifiants techniques (révisions de `DbRevision`, noms de collections, valeurs de `clientLink`) : jamais un nom, une valeur de champ ni l'id d'un dossier, d'un document ou d'un compte ; la sortie peut être partagée. Couvert par un test (`prod-counts.test.ts`, base fictive, sans le shell `mongo` : un `db` synchrone simulé par le driver).

Lecture des résultats (`[12.x]` : puces « À réviser » de `step-12.md`) :

| Ligne                                                                                                                                                                                                                                                                          | Attendu                  | Sinon                                                                                                                                                                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DbRevision._id`                                                                                                                                                                                                                                                               | `1, 2, …, 11`            | `1, 10, 11` (révisions 2 à 9 jamais passées, `[12.3]`) : la prod n'a ni `clientTypeId`, ni rôles 205–207, ni index 3 / 4 / 9, et initdb ne les rejoue pas ; à corriger par une révision 12 si utile. Maximum < 11 : initdb appliquera les révisions manquantes à la bascule (comme l'ancien)     |
| `count <collection>`                                                                                                                                                                                                                                                           | après = avant            | écart à expliquer avant de laisser tourner                                                                                                                                                                                                                                                       |
| `ClientDocument.clientId` `other`, `string not 24 hex`                                                                                                                                                                                                                         | 0                        | documents rattachés à aucun dossier (lus, jamais filtrés par dossier) : à examiner à la main en base                                                                                                                                                                                             |
| `ClientDocument.clientId 24 hex with uppercase`                                                                                                                                                                                                                                | 0                        | la suppression et la purge d'un dossier les manquent (`[12.6]`) : corriger la cascade (comparaison insensible à la casse) avant de supprimer ou purger des dossiers                                                                                                                              |
| `… string by template clientLink`                                                                                                                                                                                                                                              | `NO_LINK` seulement      | `MANDATORY` : anomalie de l'ancien serveur, gérée (filtres sur les deux formes) ; `(no template)` : documents d'un modèle supprimé                                                                                                                                                               |
| `… string of an existing client file`                                                                                                                                                                                                                                          | —                        | volume de documents dont les abonnés du dossier sont maintenant notifiés (`[12.7]`)                                                                                                                                                                                                              |
| `ClientDocument.formId` `other`                                                                                                                                                                                                                                                | 0                        | documents sans modèle joignable (rapports, enregistrement) : à examiner                                                                                                                                                                                                                          |
| `<collection>.<date>` `missing`, `null`, `string`, `other` : les dates que le front convertit sans repli (`createdOn` partout ; `modifiedOn` des dossiers, comptes, raccourcis, documents et fichiers ; `documentDate` des documents et fichiers ; `fromDate` des abonnements) | 0                        | **avant la bascule** : rendre tolérante la conversion du front concernée (`toDate` → `toNullableDate` et affichage d'une date absente, `src/api/<domaine>-api.ts` ; `documentDate` : `dateOnlyFromIso`), `[12.5]`. Une chaîne ISO passe, le reste donne une date invalide, voire un `RangeError` |
| `UserAccount without passwordChangedOn`                                                                                                                                                                                                                                        | avant : tous les comptes | normal : le champ n'apparaît qu'au premier changement de mot de passe                                                                                                                                                                                                                            |
| `UploadedFile.uri not a string`, `outside /public/uploaded-files/`, `with ..`                                                                                                                                                                                                  | 0                        | contenus inaccessibles au nouveau serveur (404, `[12.6]`, `[12.8]`) : examiner ces fichiers à la main sur la prod                                                                                                                                                                                |
| `UploadedFile without mimeType`                                                                                                                                                                                                                                                | avant : tous             | normal : type déduit de l'extension                                                                                                                                                                                                                                                              |
| `FormTemplate with duplicate node ids`, `… values of a node not in its template`                                                                                                                                                                                               | —                        | mesure de `backend.md` [8] (ids en double, valeurs héritées d'un champ supprimé) : aucune action à la bascule                                                                                                                                                                                    |
| `BlockedFile of a missing client file`                                                                                                                                                                                                                                         | —                        | blocages orphelins (`backend.md` [10]), affichés « dossier supprimé » et retirables                                                                                                                                                                                                              |

## Mises à jour suivantes

`pnpm release`, puis sur la prod : `keeptrack-service.exe stop`, remplacer `<app>/server/dist`, `<app>/server/node_modules`, `<app>/server/package.json` et `<app>/web` (garder `.env` et `keeptrack-service.*`), `node --env-file=.env dist/initdb.js`, `keeptrack-service.exe start`. Sauvegarde avant toute version qui ajoute une révision initdb.
