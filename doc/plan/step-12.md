# Étape 12 — Backend

[← plan](../../plan.md)

(brainstorm le 2026-11-03). Réécriture complète du serveur de l'ancienne app (`../KeepTrack/client/{server,api,tools}`) : redesign et librairies à jour. Le front réécrit (étapes 0 à 11) et sa suite E2E servent de référence ; le mock MSW (`src/api/mock/`) est la spécification exécutable du contrat et des règles cibles.

## Contraintes

- **Contrat inchangé** : chemins, méthodes HTTP et DTO de l'ancien Express, tels que le front et le mock les utilisent. Deux exceptions décidées : l'auth (voir plus bas) et les **ajouts** (nouvelle route, nouveau champ de réponse, nouveau paramètre optionnel), permis tant qu'ils ne cassent rien d'existant.
- **MongoDB reste la base**, schéma de production figé : mêmes collections, mêmes champs, mêmes types (ObjectId, Date, ids numériques de `ListOption`). Ajouts de champs ou de collections permis.
- **Prod** : MongoDB **4.0.4**, supposé standalone (pas de replica set, donc pas de transactions). Serveur modeste, réseau privé, peu d'utilisateurs, **HTTP seulement** pour l'instant. Node 14 aujourd'hui. **OS à confirmer** : Node 24 exige Windows 10 / Server 2016+ ou glibc 2.28+ (comme toute version de Node encore supportée) ; si la machine ne suit pas, c'est l'OS ou la machine qui change, pas le runtime. Bloque la mise en prod, pas le développement.
- MongoDB 4.0 n'est plus supporté depuis avril 2022 et les derniers drivers ne le testent plus : une mise à niveau du serveur (par paliers 4.2 → 4.4 → 5.0 → 6.0 → 7.0) est recommandée, à part, après cette étape.
- **Scripts d'init** : même mécanisme et même résultat qu'avant (voir initdb).
- Un déploiement de test dans Azure (HTTPS) est envisagé plus tard : tout ce qui dépend du transport est configurable.
- **Retour arrière possible** vers l'ancien serveur après la mise en prod : tout ce que le nouveau serveur écrit reste lisible par l'ancien. Aucun champ existant ne change de type (une valeur stockée en chaîne, comme `columnCount: '2'`, est acceptée telle quelle et n'est pas convertie) ; les ajouts (champs, index) sont ignorés par l'ancien code. Les cookies des deux serveurs sont incompatibles (secret différent) : un basculement, dans un sens ou dans l'autre, renvoie au login.

## Non-objectifs

- Changer le schéma Mongo, migrer les données existantes (sauf ce que la chaîne initdb fait déjà).
- Les points de `backend.md` qui exigent de **modifier** une signature existante : upload en une requête, `DELETE /notifications?targetId=`, renommer `DELETE /client-documents` (qui archive), dates sans heure **(schéma)**. Ils restent consignés, non traités.
- HTTPS sur le serveur de prod, mise à jour du serveur MongoDB (recommandée, à faire à part).
- SSR : le front est une SPA servie en statique.

## Décisions

### Runtime et outillage

- **Node 24 LTS** (même version en dev, E2E et prod) ; Node 14 est retiré avec la refonte. TypeScript strict, ESM, mêmes conventions de formatage et de lint que le front (oxlint, prettier).
- Bundle du serveur par **`tsdown`** (`server/dist/main.js`, dépendances externes) ; dev en watch.
- Config par **variables d'environnement**, chargées par `node --env-file` et validées par zod au démarrage (échec immédiat si invalide). Plus aucun secret dans le repo (l'ancien secret JWT committé est abandonné ; les sessions existantes tombent au déploiement, le front se reconnecte).

| Variable | Défaut | Rôle |
|---|---|---|
| `PORT` | 5050 | |
| `MONGO_URL`, `MONGO_DB` | — | |
| `JWT_SECRET` | — (requis) | |
| `SESSION_HOURS` | 24 | durée de session, fixe depuis le login |
| `RECHECK_MINUTES` | 5 | âge du jeton au-delà duquel le compte est relu |
| `HTTPS_ONLY` | false | cookie `Secure`, HSTS, redirection HTTP → HTTPS |
| `TRUST_PROXY` | false | lire `X-Forwarded-*` (Azure : TLS terminé en amont) |
| `UPLOAD_ROOT` | — (requis) | dossier qui remplace le préfixe `/public` des `uri` de fichiers (en prod : l'ancien `<appPath>/public`) |
| `STATIC_DIR` | — | build Vite à servir ; absent = API seule (dev) |
| `MAX_UPLOAD_MB` | 25 | |
| `LOG_LEVEL` | info | |

### Organisation : workspace pnpm

- Le front reste à la racine. Nouveaux paquets : **`server/`** (l'API, initdb, ses tests) et **`shared/`** (code pur partagé par le mock et le serveur).
- `shared/` reçoit ce qui doit rester identique des deux côtés : la validation des valeurs d'un document contre son modèle (aujourd'hui `src/api/mock/validation.ts`, qui reproduit `getValidationsForField` de l'ancien serveur), la dérivation droits ↔ rôles (`src/api/roles.ts`) et les constantes de domaine (`CLIENT_FORM_ID`, `EVOLUTIVE_NOTE_FORM_ID`, rôles). Le mock et le front importent depuis `shared/` ; les frontières d'import (`doc/conventions/structure.md`, lint) sont mises à jour.
- Les DTO restent dans le front ; le serveur décrit le contrat avec ses propres schémas zod (c'est sa spec), et la compatibilité est prouvée par les tests (voir Tests).

### HTTP : Fastify 5

- Handlers `async`, erreurs lancées ; un gestionnaire d'erreurs unique. Fin de la chaîne `res.result` / `next()` et des requêtes pendantes.
- Plugins officiels : `@fastify/cookie`, `@fastify/multipart`, `@fastify/static`, `@fastify/rate-limit` (sur `POST /authenticate`), `@fastify/helmet` (sans CSP pour l'instant : à régler avec les styles d'Emotion, plus tard). Logs `pino` intégrés (un log par requête, plus de `console.log`).
- Plus de CORS (`corser`) : front et API sur la même origine.
- Un module par domaine (comptes, auth, clients, liens, documents, fichiers, modèles, raccourcis, abonnements, notifications, dossiers bloqués, rapports, list-options) : routes + accès Mongo + règles. Chaque route déclare son droit (matrice de `step-2.md`, « Matrice des droits appliquée par le mock »).
- Le serveur sert aussi le front (`STATIC_DIR`, fallback SPA vers `index.html` pour toute route non-API).

### Validation : zod 4

- `fastify-type-provider-zod` : le schéma d'une route valide body / query / params et type le handler.
- Les valeurs d'un document : validées par le module de `shared/` contre le modèle (règles de l'ancien serveur, plus les corrections déjà appliquées par le mock).
- **Tolérance envers les données de prod** : à l'écriture, pas de règle plus stricte que celles du mock (pas de format de téléphone, courriel ou code postal, pas de contrôle des clés d'un `table`, chaînes numériques acceptées là où l'ancien serveur les acceptait) : un ancien dossier doit rester enregistrable. À la lecture, aucune validation des documents Mongo : conversion des types seulement, champs inconnus conservés.
- HTML des textes riches et des paragraphes de modèle **assaini à l'écriture** (`sanitize-html`, liste blanche alignée sur l'assainissement du front `src/form-engine/sanitize-html.ts`).

### Mongo

- Driver officiel **`mongodb` 6.x**, figé à la dernière 6.x dont la table de compatibilité inclut MongoDB 4.0 (6.14 au moins ; à vérifier sur la doc du driver au moment de l'installer) ; 7.x écarté tant que la prod est en 4.0. Aucune fonction qui exige 4.2+ (mises à jour en pipeline, `$merge`…). Collections typées, **sans ODM** (le schéma est imposé par la prod).
- Conversion `_id` ↔ `id` et chaînes ↔ `ObjectId` aux frontières, champ par champ, fidèle aux types stockés par l'ancien serveur (référence : les schémas `objectId` / `date` de `../KeepTrack/client/modules/*/schema.js`).
- Écritures en `$set` des seuls champs permis (fin du `replaceOne` du body : auteur, `createdOn`, `uri`, `isSystem`… figés côté serveur).
- Même collation (`fr`, force 2) pour les recherches et tris de noms.
- Pas de transactions (standalone) : la suppression en cascade d'un dossier (fichiers disque, documents, notifications, liens, blocages, abonnements, puis le dossier) est **ordonnée et idempotente** : le dossier est supprimé en dernier, `ENOENT` ignoré ; une suppression interrompue se termine en la relançant. Erreurs remontées, plus avalées.

### Auth et session

- **JWT** (`jose`) dans le cookie `KT-Auth`, `httpOnly`, `SameSite=Strict` (`Secure` si `HTTPS_ONLY`). **Plus de CSRF** : `SameSite=Strict` + même origine. C'est la seule modification du contrat existant : `csrfToken` disparaît de la réponse de `POST /authenticate`, le front retire `src/api/csrf.ts` et l'en-tête `x-csrf-token` (y compris l'upload XHR).
- Contenu du jeton : id, code, prénom, nom, rôle d'organisme, rôles, dossiers bloqués, heure du login. L'ancien jeton portait déjà tout le compte et les dossiers bloqués dans le même cookie depuis des années : la taille tient (limite de ~4 Ko du cookie) ; un jeton émis au-delà de 3,5 Ko est logué en avertissement. Expiration : `SESSION_HOURS` après le login (24 h fixes, comme avant).
- **Pas de lecture de la base à chaque requête** (choix de l'utilisateur). Revérification : quand le jeton a plus de `RECHECK_MINUTES`, la requête relit le compte ; compte archivé ou mot de passe changé depuis le login → 401 ; sinon le cookie est réémis avec droits et blocages à jour (même expiration de session). Nouveau champ `passwordChangedOn` sur `UserAccount` (ajout).
- **`GET /me`** (ajout) : relit le compte, réémet le cookie, renvoie l'utilisateur comme le login. Le front l'appelle au démarrage pour rafraîchir la copie en localStorage.
- Login : mot de passe vérifié **avant** l'état du compte ; `bcryptjs` 3, même coût (8), hashes existants valides.
- Limite acceptée : un jeton volé reste valable jusqu'à la fin de sa session, sauf changement de mot de passe.

### Fichiers

- Stockage disque inchangé : `uri` en base (`/public/uploaded-files/<a>/<b>/<id>.<ext>`) résolue sous `UPLOAD_ROOT`.
- Même URL, mais **route authentifiée** : droit `clientFiles.readContent`, dossier bloqué → 403 ; `Content-Type` et `Content-Disposition` (`filename*=UTF-8''…`).
- Upload en deux temps (contrat) : `@fastify/multipart` écrit en streaming sur disque, limite `MAX_UPLOAD_MB` → 413. Type MIME enregistré à l'envoi (champ ajouté) ; à défaut (anciens fichiers), déduit de l'extension.
- Chemins construits avec `path` (fin du découpage sur `\`).

### Erreurs

- Corps : `{ message, code?, errors? }` ; `code` ajouté pour les refus que le front doit traduire (`invalidCredentials`, `accountDisabled`, `invalidPassword`, doublons d'index unique → 400, etc.). Jamais de `stack` dans la réponse.

### initdb

- Porté en TypeScript dans `server/` (commande `pnpm --filter server initdb`, même config que le serveur au lieu de `config.json`).
- Même mécanisme : collection `DbRevision`, une révision s'applique si `revision < N`, chaque révision consignée. Mêmes données (options de liste, admin `admin` / `admin`, formulaires système aux mêmes ids, index ; `ensureIndex` → `createIndex`).
- **Correction décidée** : toute la chaîne s'exécute (`createdb`, puis 2 à 11). Avant, 2 à 9 étaient commentées : une base neuve n'avait ni `clientTypeId` dans le formulaire client, ni les rôles d'organisme de la révision 8, ni les index des révisions 3, 4 et 9. En prod (révision ≥ 11), le script ne fait rien, comme avant.
- Les nouveautés de schéma de cette étape (champs ajoutés) n'exigent pas de migration ; un index nouveau passe par une révision 12.

### Rapports

- `exceljs` 4 en streaming (curseur Mongo). Erreur du curseur : la réponse est interrompue (plus de fichier tronqué en silence). Langue : paramètre optionnel `lang` (ajout, défaut `fr`). Corrections de `backend.md` `[3]` / `[11]` applicables sans changer la signature.

### `backend.md`

**Le mock fait foi** : le serveur reproduit son comportement (la suite E2E tourne dans les deux modes, ils doivent se comporter pareil). Là où le mock garde l'ancien comportement, le serveur aussi.

Traités dans cette étape, en plus de la parité avec le mock : les points de `backend.md` invisibles pour le front (sécurité, contrôles d'accès, bogues, fichiers authentifiés, assainissement HTML, cascade, erreurs avalées, `stack`, codes d'erreur ajoutés aux réponses, `Content-Disposition`…) et ceux que le mock applique déjà.

Reportés (ils demandent aussi un changement du front et du mock, ou un choix de comportement) : recherche sur prénom **ou** nom, purge par ids confirmés, règle de mot de passe, 409 de concurrence sur les modèles, brouillon incomplet, formats téléphone / courriel / code postal, export filtré par `contains`, déduplication des notifications, `fromDate` d'abonnement, ids traités dans les réponses de lot, modèle archivé refusé à la création, lien récent et purge, colonnes et brouillons du rapport, réduction des dossiers joints (mode léger). Ils restent dans `backend.md` pour une étape suivante ; à chaque option ouverte, l'ancien comportement est conservé d'ici là. Chaque point traité est rayé avec la date.

Mesure avant la mise en prod (valeurs invalides, ids de nœuds en double, valeurs héritées) : un script de comptage exécuté sur la prod qui ne sort **que des nombres**, jamais de fiches (données de personnes suivies). Seuls les modèles (`FormTemplate`, `ListOption`, sans données personnelles) peuvent être exportés pour les tests.

## Tests

- **Unitaires** (vitest, `server/`) : règles pures (validation, droits, conversions, revérification du jeton).
- **Intégration** (vitest + `app.inject()` de Fastify) contre un vrai `mongod` lancé par `mongodb-memory-server` (pas de Docker sur le poste), **en 4.0** (dernier correctif 4.0 disponible ; la prod est en 4.0.4) : chaque route, droits et dossiers bloqués compris.
- **initdb** : sur une base vide, l'état obtenu (révisions, options, formulaires système, index) est vérifié ; un second passage ne change rien ; une base déjà en révision 11 n'est pas touchée.
- **E2E** : la suite Playwright existante tourne aussi contre le vrai serveur (nouveau mode, en plus du mode mock). Isolation : une instance du serveur et une base par worker Playwright (ports et noms de base distincts, un seul `mongod`), base réinitialisée avant chaque test à partir du seed du mock (`src/api/mock/seed`, converti aux types Mongo) par une route de réinitialisation qui n'existe qu'en mode test. Le front y est construit avec `VITE_API_MOCK=false`. Les tests qui supposent un comportement propre au mock (contenu de fichier de remplacement…) sont adaptés.

## Dev et déploiement

- Dev : `pnpm dev` reste sur le mock ; un mode « vrai backend » lance le serveur en watch et le proxy Vite (`/api`, `/public/uploaded-files`) ; base locale : `mongod` de `mongodb-memory-server` avec un `dbPath` persistant (pas d'installation de Mongo requise).
- Prod : `pnpm build` produit le front (`dist/`) et le serveur (`server/dist/`) ; lancement `node --env-file=.env server/dist/main.js` ; `initdb` avant le premier démarrage. Pointer `UPLOAD_ROOT` sur l'ancien dossier des fichiers. Le service qui garde le processus en vie (pm2, service Windows, systemd…) dépend de la machine : laissé à l'implémentation.

## Sous-étapes

Exécutées en séquence par des sous-agents (une branche de worktree chacune, fusion en fast-forward sur `master`), orchestrées sans intervention de l'utilisateur. Chaque sous-étape laisse `master` vert : `pnpm check`, `pnpm lint`, `pnpm test`, `pnpm build` à la racine (front, `shared/` et `server/` compris dès 12.1), et la suite E2E en mode mock pour les sous-étapes qui touchent le front ou le mock. Référence de comportement pour chaque route : le handler du mock (`src/api/mock/handlers/`), puis l'ancien contrôleur (`../KeepTrack/client/api/controllers/`), puis la matrice de `step-2.md`.

1. **Workspace et `shared/`** : workspace pnpm (racine = front, `server/`, `shared/`) ; scripts racine qui couvrent les trois paquets ; `shared/` reçoit la validation des valeurs (`src/api/mock/validation.ts`), la dérivation rôles ↔ droits (`src/api/roles.ts`) et les constantes de domaine (ids des formulaires système, rôles) ; le front et le mock importent depuis `shared/` ; frontières d'import (lint, `structure.md`) à jour. Aucun changement de comportement.
2. **Socle du serveur** : `buildApp(config)` Fastify (testable par `inject`), config zod (tableau des variables), connexion Mongo, conversions `_id` / `ObjectId` / dates par collection, format d'erreur, logs, helmet, service du front (`STATIC_DIR`, fallback SPA) ; build `tsdown` ; infra de test (vitest + `mongodb-memory-server` en 4.0) ; mode dev « vrai backend » (serveur en watch, `mongod` local persistant, proxy Vite) ; `.env.example`.
3. **initdb** : chaîne complète `createdb`, 2 à 11 en TypeScript, `DbRevision` ; commande `pnpm --filter server initdb` ; tests : base vide → état complet, second passage sans effet, base en révision 11 intacte.
4. **Auth et droits** : `POST` / `DELETE /authenticate`, `GET /me`, `POST /my-account/change-password`, JWT en cookie avec revérification, `passwordChangedOn`, rate-limit du login, garde de droit par route et aide « dossier bloqué » pour les modules suivants. Front et mock : CSRF retiré (`csrf.ts`, en-tête, upload XHR), `csrfToken` retiré de la réponse du login, `GET /me` appelé au démarrage (le mock y répond).
5. **Référentiels et administration** : `list-options`, `accounts` (archive, restore), `accounts/:userId/blocked-files`, `form-templates` (archive, restore, garde-fous des modèles système, assainissement HTML), `form-shortcuts`.
6. **Clients** : `client-files` (liste, recherche, fiche, création, modification, archive, restore, suppression en cascade idempotente), `my-clients`, `purge-client-files`, `client-files/:clientId/client-links`, `client-feed-subscriptions`, création des notifications (liens).
7. **Documents et notifications** : `client-documents` (liste, par id, création, modification, archivage par `DELETE`), `my-incomplete/list`, validation des valeurs par `shared/`, notifications (création, `GET`, `DELETE`, nettoyage des orphelines comme le mock).
8. **Fichiers** : `uploaded-files` (métadonnées, liste, modification limitée à `name` / `documentDate`, suppression), `:id/content` (multipart en streaming, 25 Mo, type MIME), contenu servi par route authentifiée sous `/public/uploaded-files/…`.
9. **Rapports** : `reports/generate` et `reports/client-list` (xlsx en streaming, `lang` optionnel, erreurs de curseur propagées).
10. **E2E contre le serveur** : un serveur et une base par worker Playwright, route de réinitialisation en mode test seulement, seed du mock converti aux types Mongo, front construit avec `VITE_API_MOCK=false` ; tests propres au mock adaptés ; suite verte dans les deux modes.
11. **Mise en prod et documentation** : scripts de build et de lancement, procédure de déploiement (README : `.env`, `UPLOAD_ROOT`, initdb, retour arrière), script de comptage pour la prod (nombres seulement ; compter les `ClientDocument.clientId` stockés en chaîne), convention `doc/conventions/server.md`, `CLAUDE.md` à jour, points de `backend.md` traités rayés.

Réalisé (branche de worktree, un commit par sous-étape) :

- 12.1 (2026-11-03). `pnpm-workspace.yaml` : `packages` `shared`, `server` ; `catalog` pour `typescript`, `vitest`, `@types/node` (mêmes versions partout). `@keeptrack/shared` : source TS consommée telle quelle (`exports` `./*` → `./src/*.ts`, pas de build), `tsconfig` sans DOM ni Node (`lib: ESNext`, `types: []` ; `structuredClone` déclaré dans `globals.d.ts`) ; `document-validation.ts` (ex-`src/api/mock/validation.ts`, plus `StoredNode` venu de `mock/schema.ts` et `ValidationError` au lieu du `badRequest` du mock : le mock la répond en 400 `{ message, errors }`, corps inchangé), `roles.ts` (ex-`src/api/roles.ts`, plus `ROLES` venu de `mock/kit.ts`, `PERMISSIONS` / `Permission` venus de `types/user.ts`), `system-forms.ts` (`CLIENT_FORM_ID`, `EVOLUTIVE_NOTE_FORM_ID`, ex-`types/form-template.ts`). Tests de validation déplacés dans `shared/` sur un modèle en ligne (le seed du mock n'y est pas accessible) ; le test « le seed respecte ses modèles » reste dans le mock. `@keeptrack/server` : squelette (`src/main.ts` vide, un test qui importe `shared/`). Scripts racine : `check` = `tsc && pnpm -r run check`, `test` = `vitest run && pnpm -r run test`, `build` = `vite build && pnpm -r --if-present run build` (aucun paquet n'a encore de `build`), `lint` inchangé (oxlint parcourt les trois paquets, type-aware compris, chaque `tsconfig` et `package.json` le plus proche). Frontières (`oxlint.config.ts`, `structure.md`) : `shared/` n'importe ni `src/` ni `server/`, `src/` et `server/` ne s'importent pas. `CLAUDE.md`, `conventions.md`, `permissions.md` à jour.

- 12.2 (2026-11-03). `server/` : Fastify 5, zod 4 + `fastify-type-provider-zod` 7, `@fastify/cookie`, `@fastify/helmet` (sans CSP ; HSTS seulement si `HTTPS_ONLY`), `@fastify/static`, `mongodb` **6.16.0** figé (table officielle, `docs-node` branche `v6.17` : 4.0 coché de 6.10 à 6.16, plus à partir de 6.17 ; la table actuelle n'a plus de colonne 4.0 ; et 6.17 relève `MIN_SUPPORTED_SERVER_VERSION` à 4.2 : 6.16 est un plafond dur tant que la prod est en 4.0). `buildApp(config)` (`app.ts`, testable par `inject`), `main.ts` (arrêt propre sur `SIGINT` / `SIGTERM`), `config.ts` (tableau des variables, zod, variable vide = absente, toutes les erreurs listées, sortie 1), `server/.env.example`. Mongo : client créé par `buildApp`, connecté à `ready()`, fermé à `close()` ; `app.collections` typées (`db/collections.ts` : les 12 collections, types BSON de l'ancien serveur, champs hérités optionnels, `appliedOn` de `DbRevision` en chaîne ISO comme l'ancien initdb) ; `db/codecs.ts` : écriture déclarée par collection et par champ (ObjectId, Date, `fullName` recalculé, champs inconnus stockés tels quels), lecture générique (tout ObjectId / Date en chaîne, à toute profondeur, comme l'ancien `res.json` ; `passwordHash` et `fullName` jamais envoyés) ; `valuesToDb` pour les champs `date` d'un modèle (l'ancien serveur, via la transformation sapin, les stockait en `Date` dans `ClientDocument.values` et à la racine de `ClientFile`) ; `FR_COLLATION`. Erreurs : `{ message, code?, errors? }`, `HttpError` / `badRequest` / `forbidden` / `notFound`, `ValidationError` → 400, zod → 400 (erreurs par chemin, messages du mock par contexte), doublon d'index → 400 `duplicateKey`, reste → 500 sans détail ; 404 JSON hors fallback SPA ; un log pino par requête (`LogController`). `STATIC_DIR` : assets hachés `immutable`, le reste `no-cache`, fallback `index.html` pour tout GET / HEAD hors `/api` et `/public/uploaded-files`. Build `tsdown` → `server/dist/main.js` (`@keeptrack/shared` embarqué, le reste externe), couvert par `pnpm build` ; démarrage du bundle vérifié (`node --env-file=… server/dist/main.js` contre un `mongod` 4.0.28). Tests : vitest, un `mongod` **4.0.28** (dernier correctif 4.0, binaire Windows disponible) par lancement (`globalSetup`, `mongodb-memory-server-core`, moteur `wiredTiger` forcé, binaire dans le cache global `~/.cache/mongodb-binaries`), une base par fichier supprimée à la fin (`setupTestApp`, `setupTestDb`). Dev : `pnpm dev:server` (`server/scripts/dev.ts` : `mongod` 4.0 sur le port 27018, données dans `server/.dev-data/`, serveur `tsx watch`, logs `pino-pretty`, `JWT_SECRET` aléatoire par lancement) et `pnpm dev:backend` (`vite --mode backend`, `.env.backend` avec `VITE_API_MOCK=false`, proxy `/api` et `/public/uploaded-files` vers `127.0.0.1:5050`). `doc/conventions/server.md`, `conventions.md`, `structure.md`, `env.md`, `CLAUDE.md` à jour.

- 12.3 (2026-11-03). `server/src/initdb/` : `runInitDb(db, log)` (révision courante = max `DbRevision._id` lue une fois, chaque révision supérieure appliquée puis consignée, `appliedOn` en chaîne ISO), `revisions/` (`createdb`, 2 à 11, une par fichier, descriptions d'origine telles quelles, y compris celle de 10 copiée de 9), `data/` (formulaires système de l'ancien `tools/*-data.js`, bizarreries comprises : `columnCount: '2'`, `minHeight: '600'`, note évolutive avec `createdOn` / `modifiedOn` en chaînes et un champ `id` parasite ; `FormTemplateDoc.createdOn` élargi à `Date | string`), `main.ts` (CLI, sortie 1 en cas d'erreur, l'ancien sortait 0). Driver 6 : `update` → `updateMany` / `updateOne` / `replaceOne` selon l'effet, `insert` → `insertOne`, `ensureIndex` → `createIndex` (mêmes clés et options). Admin : `bcryptjs` 3, coût 8, hash `$2b$` (l'ancien `bcryptjs` 2.4.3 produisait `$2a$` mais accepte `$2b$` : retour arrière sûr). Sur base neuve, la chaîne entière produit le modèle client du seed du mock (libellés d'adresse en minuscules de la révision 2, `clientTypeId`, `pronoun`, notes en `rich-text`, sexe déverrouillé par la révision 7). `config.ts` : `loadMongoConfig` (seulement `MONGO_URL`, `MONGO_DB`). Commandes : `pnpm initdb` (racine) = `pnpm --filter @keeptrack/server initdb` (`tsx`, `server/.env` si présent) ; bundle `server/dist/initdb.js` (entrée `tsdown` en plus de `main`) ; `pnpm dev:server` passe initdb avant de lancer le serveur. Tests : base vide → état complet (formulaires système entiers en instantanés fichier `server/src/initdb/__snapshots__/`, relus champ par champ contre l'ancien code ; `__snapshots__` ignoré par prettier) ; second passage identique (instantané documents + index de toutes les collections) ; base en révision 11 intacte ; base en révision 9 → 10 et 11 seulement ; révisions 6 et 7 sur des modèles fictifs aux ids de prod. `server.md`, `CLAUDE.md`, `.env.example` à jour.

- 12.4 (2026-11-03). `server/src/auth/` : `session.ts` (`createSessions(config)` : JWT HS256 `jose` dans le cookie `KT-Auth` `httpOnly`, `SameSite=Strict`, `Path=/`, `Secure` si `HTTPS_ONLY`, sans `Expires` comme l'ancien ; contenu `sub`, `username`, prénom, nom, `organismRole`, `roles`, `blockedFiles`, `authAt` (heure du login en ms), `iat`, `exp` = login + `SESSION_HOURS` ; claims revalidés par zod ; hook `requireSession` : 401 `Not authenticated` + cookie effacé sans jeton valide, relecture du compte et des blocages si le jeton a plus de `RECHECK_MINUTES` (archivé, absent ou `passwordChangedOn > authAt` → 401 ; sinon cookie réémis, même `authAt` et même `exp`) ; jeton > 3,5 Ko → warning), `guards.ts` (`currentUser`, `hasPermission` / `assertPermission`, `requirePermission(permission | { read, write })` en `preHandler` de route ou de module, `isBlocked` / `assertNotBlocked` (403 `access forbidden`), `withoutBlocked` (lots), `notBlocked(user, field)` (filtre `$nin` sur les deux formes d'id)), `routes.ts` : `POST /authenticate` (zod, mot de passe comparé avant l'état du compte, hash factice pour un code inconnu, 401 `invalidCredentials` / `accountDisabled` avec les messages du mock, corps `{ success: true, user }` = compte sans `passwordHash` ni `fullName` + `blockedFiles`, sans `csrfToken` ; `@fastify/rate-limit` `global: false`, 10 par minute et par IP → 429), `DELETE /authenticate` (anonyme, cookie effacé, `{}`), `GET /me` (ajout : relit le compte, réémet le cookie, même corps que le login), `POST /my-account/change-password` (400 `isEqualToField` comme le mock, 400 `Mot de passe invalide` + `invalidPassword`, bcryptjs coût 8, `$set` de `passwordHash` et `passwordChangedOn` seulement, `modifiedOn` intact comme l'ancien ; la session courante est réémise avec `authAt` = `passwordChangedOn`, même `exp`). `src/api.ts` : `apiRoutes(sessions)`, la portée `/api` (hook de session, modules enregistrés dedans ; `config: { anonymous: true }` pour le login et le logout) ; `request.user` décoré par `buildApp`. Tests d'intégration (`auth.test.ts`, horloge simulée par `vi.useFakeTimers({ toFake: ['Date'] })`, routes sondes derrière le même hook) : login (succès, mauvais mot de passe, code inconnu, archivé + mauvais → `invalidCredentials`, archivé + bon → `accountDisabled`, corps invalide → 400), contenu et expiration du jeton, attributs du cookie (avec et sans `HTTPS_ONLY`), 401 sans session, jeton falsifié, fin de session, pas de relecture avant `RECHECK_MINUTES`, relecture après (droits et blocages à jour, même fin), compte archivé, `/me`, logout, change-password (refus, hash, session courante gardée, autre session refusée à sa revérification), rate-limit, gardes (route, lecture / écriture, dossier bloqué), filtres de blocage sur Mongo. Front : `src/api/csrf.ts` supprimé, plus d'en-tête `x-csrf-token` (`fetch` et upload XHR), `csrfToken` retiré du DTO de login ; `getCurrentUser()` (`GET /me`) appelé une fois au démarrage quand une session est en localStorage (`useCurrentUserRefresh`, `AuthProvider-hooks.ts`), qui remplace l'utilisateur stocké s'il est toujours le même (401 → dialogue de reconnexion existant, autre échec ignoré). Mock : plus de CSRF ni de `csrfToken` (session `{ userId }`), `GET /me`, `code` dans les corps d'erreur (`MockError(status, message, { errors, code })`) pour les refus du login et du changement de mot de passe. E2E : droits rafraîchis au démarrage, session du mock expirée au démarrage → reconnexion. Pas de test vitest côté front : aucune logique pure ajoutée (la conversion `toUser` est celle du login). `server.md`, `data-fetching.md`, `permissions.md`, `playwright.md`, `CLAUDE.md`, `backend.md` (points d'auth rayés) à jour.

## À réviser

Décisions prises sans certitude pendant l'implémentation, à relire par l'utilisateur. Une puce par décision : `[12.<k>]` contexte, choix fait, alternative écartée, impact si c'est le mauvais choix.

- `[12.1]` Consommation de `shared/` : paquet de workspace exposant sa source TS (`exports` `./*` → `./src/*.ts`, sans build) ; écarté : un build de `shared/` (`dist` + `.d.ts`) ou un alias `paths`. Impact : en 12.2, `tsdown` doit **embarquer** `@keeptrack/shared` (`noExternal`), sinon Node chargerait du `.ts` depuis `node_modules` (refusé par le type stripping) ; sinon, ajouter un build à `shared/`.
- `[12.1]` Erreur de validation de `shared/` : classe `ValidationError` (message + erreurs par chemin) lancée par `validateValues` / `validateTemplate`, traduite en 400 par le mock (et plus tard par le gestionnaire d'erreurs Fastify) ; écarté : renvoyer un résultat `{ errors }` à tester par l'appelant. Impact : faible, un `instanceof` de plus dans chaque gestionnaire d'erreurs.
- `[12.1]` Scripts racine en `pnpm -r run …` après la commande du front (pas de `projects` vitest ni de références de projets `tsc -b`) ; `build` en `--if-present` tant qu'aucun paquet n'a de build. Impact : trois lancements de vitest au lieu d'un (quelques centaines de ms).
- `[12.2]` `ClientDocument.clientId` (décision de l'orchestrateur, revue 12.2) : reproduit l'ancien serveur à l'identique, ObjectId seulement pour un modèle `clientLink: MANDATORY` (`buildSchemaForDocument` ne déclarait `clientId` que dans ce cas, sapin gardait tel quel un champ non déclaré), sinon valeur stockée telle que reçue (chaîne, null ou absente) ; `codecs.clientDocuments.toDb(entity, { clientLink })`, type `ObjectId | string | null` optionnel. Écarté : toujours ObjectId. Impact : tout filtre par `clientId` sur les documents doit viser les deux formes (ex. cascade de 12.6 : `$in: [ObjectId, chaîne]`) ; la prod est mesurée en 12.11.
- `[12.2]` `HTTPS_ONLY=true` exige `TRUST_PROXY=true` (la config refuse de démarrer sinon) : le serveur ne parle que HTTP, sans proxy qui donne le protocole d'origine toute requête serait redirigée en boucle ; écarté : laisser passer. Impact : un futur TLS terminé par Node lui-même demanderait d'assouplir la règle.
- `[12.2]` `UPLOAD_ROOT` et `STATIC_DIR` doivent être des dossiers existants au démarrage (échec immédiat) ; écarté : les créer ou ne vérifier qu'à l'usage. Impact : le déploiement doit pointer sur un dossier existant (en prod, l'ancien `public`) ; une coquille ne passe plus inaperçue.
- `[12.2]` Erreurs de validation zod : `errors` par chemin (sans préfixe `body.`) → code d'issue zod (`invalid_type`, `invalid_format`…), message repris du mock selon le contexte (`Given entity does not respect Schema`, `Invalid filters parameters`) ; écarté : reproduire les clés d'erreur sapin de l'ancien serveur. Impact : faible, le front n'affiche que le message ; à revoir si un écran doit traduire une erreur de champ venue du serveur.
- `[12.2]` Le serveur écoute sur `0.0.0.0` (IPv4, toutes interfaces) ; écarté : `::` (double pile, échoue si IPv6 est désactivé) ou `localhost` (inaccessible du réseau privé). Impact : un client IPv6 seul ne joint pas le serveur.
- `[12.2]` Lecture des documents : conversion générique (tout ObjectId / Date devient une chaîne, à toute profondeur, `_id` → `id` au premier niveau), écriture déclarée par champ ; écarté : une conversion de lecture déclarée par champ. Impact : identique à l'ancien `res.json` ; un type BSON inattendu (Decimal128, Long) passerait tel quel.
- `[12.3]` Révisions 6 et 7 sur une base neuve : elles retouchent des modèles de la prod par id (`5ced9e5b…`, `5ceea3b1…`, etc.) et l'ancien script plantait (`form.name` sur `null`) quand le modèle manquait, d'où leur mise en commentaire. Correction minimale : un modèle absent est sauté (log `form <id> not found, skipped`), le reste de la révision s'applique (la 7 déverrouille le sexe du formulaire client). Écarté : retirer 6 et 7 de la chaîne (le formulaire client neuf garderait le sexe verrouillé, contrairement à la prod et au mock). Impact : aucun en prod (déjà en 11).
- `[12.3]` Index de la révision 4 sur `ClientFileLink` (`clientId1`, `clientId2`), reproduits tels quels : les liens sont stockés dans `ClientLink`, qui n'a donc aucun index ; une base neuve reçoit en plus une collection `ClientFileLink` vide. Écarté : corriger le nom dans la révision 4 (la prod resterait sans index, base neuve et prod divergeraient). Impact : recherches de liens sans index (volume faible) ; à corriger, si utile, par une révision 12 pour toutes les bases.
- `[12.3]` Une base créée par l'ancien script depuis la mise en commentaire de 2 à 9 est consignée en 1, 10, 11 : révision courante 11, rien n'est rejoué (même règle que l'ancien script : le maximum, pas les trous). Écarté : appliquer les révisions manquantes (trous). Impact : une telle base reste sans `clientTypeId`, rôles 205–207, index 3/4/9 ; si la prod en faisait partie, le seed du mock ne la reflète pas. À vérifier en 12.11 (le script de comptage peut lister les `_id` de `DbRevision`).
- `[12.3]` Code de sortie d'initdb : 1 en cas d'échec (config invalide, Mongo injoignable, révision en erreur), après le log de l'erreur ; l'ancien script attrapait l'erreur, la loguait (`error encountered`) et sortait 0. Écarté : garder 0 (un échec passerait pour un succès). Impact : un script de déploiement qui enchaînait initdb sans tester son code continue d'ignorer l'échec, mais un script qui teste le code (`&&`, `set -e`) s'arrête maintenant avant de lancer le serveur.
- `[12.3]` `pnpm dev:server` passe initdb sur la base de dev à chaque lancement (base toujours à jour, `admin` / `admin` dès le premier lancement) ; écarté : laisser `pnpm initdb` manuel avec les variables du `mongod` de dev. Impact : une révision en échec bloque le démarrage du backend de dev.
- `[12.4]` Corps de `GET /me` : le même que le login (`{ success: true, user }`), une seule forme pour le mock, le serveur et le front ; écarté : l'utilisateur seul. Impact : faible, à changer des trois côtés si l'on préfère l'objet nu.
- `[12.4]` Cookie de session sans `Expires` / `Max-Age` (cookie de navigateur, comme l'ancien serveur ; le jeton porte sa propre fin) ; écarté : `Expires` à la fin de session. Impact : fermer le navigateur efface le cookie ; au retour, `GET /me` répond 401 et le dialogue de reconnexion s'ouvre (comme avant au premier appel).
- `[12.4]` Session courante après un changement de mot de passe : son `authAt` (heure du login) passe à `passwordChangedOn`, sa fin (`exp`) ne bouge pas ; écarté : une nouvelle session de `SESSION_HOURS`. Impact : aucun visible ; `authAt` signifie « dernière preuve du mot de passe ».
- `[12.4]` Rate-limit du login : 10 essais par minute et par IP, en mémoire du processus, constantes (`SIGN_IN_RATE_LIMIT`) et non variables d'environnement ; écarté : clé par code utilisateur, ou réglable. Impact : derrière un proxy sans `TRUST_PROXY`, tous les postes partagent une IP (10 par minute pour tous) ; l'E2E contre le serveur (12.10) se connecte une fois par lancement plus quelques tests de connexion, sous la limite.
- `[12.4]` Corps de login mal formé (`username` ou `password` absent ou non chaîne) : 400 du schéma zod ; le mock répond 401 `invalidCredentials`. Écarté : imiter le mock. Impact : aucun pour le front (il envoie toujours deux chaînes).
- `[12.4]` Route inconnue sous `/api` sans session : 404 JSON (le hook de session porte sur les routes de la portée `/api`, pas sur le 404) ; l'ancien serveur répondait 401 d'abord. Écarté : un hook global sur le préfixe. Impact : on peut sonder l'existence d'une route sans session (les chemins sont publics dans le bundle du front de toute façon).
- `[12.4]` Le mock renvoie maintenant `code` dans ses corps d'erreur (login, changement de mot de passe), comme le serveur ; le front n'en tient pas encore compte (traduction par message). Écarté : ne changer que le serveur. Impact : aucun ; le passage du front aux codes reste à faire.

## Laissé à l'implémentation

Découpage interne des modules, noms de fichiers, choix des codes d'erreur au-delà de ceux cités, ordre de portage des domaines, conventions de `server/` (à documenter dans `doc/conventions/` comme pour le front).

## Journal des décisions

- 2026-11-03 — Node 24 LTS (prod en Node 14, mise à jour acceptée).
- 2026-11-03 — Fastify 5 plutôt qu'Express 5 (modèle de middlewares chaîné, peu typé) ou Hono (multipart en mémoire).
- 2026-11-03 — zod 4 + type provider ; validation des valeurs de document reprise du mock dans `shared/`.
- 2026-11-03 — Driver `mongodb` 6.x, sans ODM ; pas de transactions (standalone supposé), cascade idempotente.
- 2026-11-03 — Cookie `httpOnly` + `SameSite=Strict`, CSRF retiré (localStorage écarté : jeton lisible par une XSS).
- 2026-11-03 — JWT conservé (pas de lecture de la base à chaque appel), revérification du compte toutes les 5 min, `GET /me`.
- 2026-11-03 — HTTP en prod, `HTTPS_ONLY` / `TRUST_PROXY` pour un futur déploiement Azure.
- 2026-11-03 — Fichiers : 25 Mo max, route authentifiée sur la même URL.
- 2026-11-03 — initdb : toute la chaîne de révisions s'exécute (correction d'une base neuve incomplète).
- 2026-11-03 — Le mock fait foi ; les points de `backend.md` qui touchent le front sont reportés, ancien comportement d'ici là.
- 2026-11-03 — Retour arrière vers l'ancien serveur possible : aucun type existant converti, ajouts seulement ; validation tolérante envers les données de prod.
- 2026-11-03 — Pas d'export de données de prod contenant des fiches : comptages seulement ; modèles exportables.
- 2026-11-03 — Prod en MongoDB 4.0.4 : driver 6.x figé sur une version qui supporte 4.0, tests sur `mongod` 4.0 ; OS de prod à confirmer avant la mise en prod.
