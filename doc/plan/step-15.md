# Étape 15 — Données réelles : cas hérités

[← plan](../../plan.md)

(2026-12-12). Un dump de l'ancienne app, restauré par `pnpm dev:restore` (`mongod` de dev, `127.0.0.1:27018`, bases `keeptrack` et `keeptrack_old`), a été comparé au seed fictif : structure et comptes seulement. Le dump est petit et ancien : 136 dossiers et 1528 documents, de mars à août 2019, révisions 1 à 11 appliquées. Il n'a aucun fichier, aucun blocage, aucun dossier ni compte archivé : un cas absent du dump n'est pas absent de la prod.

Règle de l'étape : chaque cas réel entre dans le seed (`server/src/testing/seed/`), puis l'app le traite comme l'ancienne app, sauf bris majeur. Un test (vitest ou E2E) prouve chaque cas. On ajoute les cas au seed **après** les tirages faker existants, pour que les noms et contenus actuels du seed, et donc les specs, ne changent pas.

**Confidentialité :** le dump peut contenir des données personnelles réelles. Interroger la base restaurée pour la structure et les comptes seulement : chemins de champs, types BSON, comptes, codes techniques. Ne jamais afficher, copier ni écrire de valeur (nom, courriel, téléphone, adresse, texte libre, nom de fichier) : ni dans un test, ni dans le seed, ni dans un journal, ni dans un commit. Le seed reste fictif (faker).

## Sous-étapes

1. **Documents hérités : affichage et ré-enregistrement.**

   Valeurs stockées par l'ancienne app, inconnues du seed :
   - radio-list à `false` (73 documents, sur un radio requis aux choix 1/2/3) ;
   - combobox stocké en tableau d'un élément (1) ;
   - clés de valeurs absentes du modèle (31 clés, 5 modèles, 255 documents : booléen, Date, chaîne, tableau, null) ;
   - `''` stocké pour les nœuds titre (3348) et paragraphe (1520) ;
   - nœuds du modèle absents des valeurs (input 193, checkbox 116, combobox 66, textarea 28, radio-list 1 ; 2 requis) ;
   - optionnels vides : input `''` (6746), combobox `''` (1133), radio-list `null` (1231) ;
   - rich text vide (`''`, 49) ou fait de paragraphes vides seulement (4).

   À faire :
   - un « document hérité » dans le seed pour chaque forme ;
   - `TemplateView` (fiche, page du document, impression) et le rapport Excel affichent ces documents sans erreur ;
   - le ré-enregistrement d'un document hérité par `TemplateForm` puis `validateValues` (`shared/src/document-validation.ts`) réussit ou refuse sur le champ fautif. Vérifier d'abord ce que fait le code actuel, puis trancher comme l'ancienne app : clés orphelines gardées telles quelles ou retirées, `false` sur un radio lu comme vide.

   **Réalisé (2026-12-12).** Constat avant correction : l'affichage (`TemplateView`, impression, rapport) ne cassait sur aucune forme ; le formulaire refusait un radio à `false` comme « Valeur invalide » (yup le convertit en `'false'`) et un combobox en tableau (erreur de type), sans que l'utilisateur puisse comprendre ; le rapport laissait vide le combobox en tableau ; le reste (clés orphelines, titres `''`, nœuds absents, optionnels vides, rich text vide) se comportait déjà comme l'ancienne app.
   - Seed : `server/src/testing/seed/legacy-documents.ts`, cinq documents à ids fixes sur le dossier fictif de Lorrain Collet (actif, sans autre document ni lien), ajoutés après tous les tirages : quatre « Suivi de rencontre » (radio requis à `false`, à `null` ou absent ; combobox `['2']` / `['1']` ; titres et paragraphe à `''` ; clés orphelines booléen, `Date`, chaîne, tableau, null ; input, checkbox, textarea absents ; rich text `''` ou `<p><br></p><p></p>`) et une note évolutive complétée d'un autre auteur sans durée ni texte. `LEGACY_SERVER_ERRORS` : les erreurs que `validateValues` donne à chacun ; `seed.test.ts` exclut ces ids du test « valeurs acceptées » et vérifie à part qu'ils échouent exactement sur ces champs.
   - Front : `getDefaultValues` (`src/form-engine/template-defaults.ts`) lit un radio-list / combobox à `false` comme vide et un tableau d'un élément (chaîne) comme son élément ; toute autre valeur illisible reste, et le schéma la refuse sur le champ. Les clés sans champ restent dans les valeurs envoyées.
   - Rapport : `server/src/reports/columns.ts`, un combobox / radio-list en tableau d'un élément donne le libellé de son choix.
   - Serveur : `validateValues` inchangé (mêmes refus que l'ancien serveur : `false` ou tableau sur un choix → `isOfTypeString`, requis absent → `required`) ; le front ne lui envoie plus ces formes.
   - Tests : `template-schema.test.ts` (lecture et ré-enregistrement), `document-validation.test.ts` (formes héritées), `columns.test.ts`, `server/src/documents/legacy-documents.test.ts` (seed chargé : lecture, refus par champ, ré-enregistrement, rapport), E2E `tests/e2e/documents-herites.spec.ts` (impression, affichage, refus sur le champ fautif, ré-enregistrement, note en lecture seule ; `PageDossierClient.titresDocumentsImprimes`).
   - Reporté : une clé orpheline de type `Date` revient du front en `'AAAA-MM-JJ'` (chaîne) au ré-enregistrement (l'ancienne app la réécrivait en chaîne ISO) ; la garder en `Date` demanderait au serveur de reprendre les clés orphelines stockées. À trancher avec la note évolutive et son ancien champ date `c3` (sous-étape 4). Pas de radio-list optionnel sur un modèle de document du seed : `null` sur un radio optionnel est prouvé par les tests unitaires (`getDefaultValues`), et sur un dossier par la sous-étape 3 (`originId`).
2. **`documentDate` avec une heure.**
   - 664 documents sur 1528 (modèles en date saisie) ont une heure de 12 h à 21 h UTC ; 3 valeurs `date` sont à 04 h ou 05 h UTC.
   - Seed : des `documentDate` et des valeurs date à ces heures.
   - Vérifier le jour affiché (fiche, tableau de bord, impression), les bornes du rapport (`fromDate` / `toDate` inclusives), le tri, et l'aller-retour à l'édition (le jour ne glisse pas).

   **Réalisé (2026-12-12).** Données restaurées (heures UTC agrégées) : `documentDate` à 00 h (864) ou de 12 h à 20 h (664), aucune entre 21 h et 11 h ; `birthDate` à 00 h (119) ou 05 h (1) ; aucun fichier. Ancienne app : `documentDate` par défaut `new Date()` (heure de création), choix au calendrier à midi local, réécrit tel quel à l'enregistrement ; listes, notes, impression et rapport lisaient la partie date UTC (`formatDate` : `toISOString().substring(0, 10)`), seul le titre de la page d'édition et le calendrier prenaient le jour local ; rapport `documentDate <= toDate` à minuit UTC, donc le dernier jour exclu dès qu'il y avait une heure. Constat avant correction : le code actuel lisait déjà partout le jour UTC (`dateOnlyFromIso`, `fromDtoValues`, étape 2) et envoyait la fin du dernier jour au rapport ; aucun défaut trouvé, aucune source de production changée.
   - Seed : `server/src/testing/seed/timed-documents.ts`, cinq documents à ids fixes en 2019 (aucun autre document du seed n'est si ancien) sur le dossier fictif de Blanche Barre (actif, sans autre document, lien, suivi, blocage ni fichier), ajoutés après tous les tirages : deux « Suivi de rencontre » (14 juin 2019 à 20 h 45 UTC avec « Prochain suivi » à 04 h UTC, minuit d'été à Montréal ; 8 mars 2019 à 17 h UTC avec « Prochain suivi » à 05 h UTC, minuit d'hiver), deux notes (14 juin à 23 h 30 UTC, même jour partout ; 15 juin à 03 h 30 UTC, soit le 14 à 23 h 30 à Montréal) et un brouillon de note de Camille Tremblay (tableau de bord). Valides selon les règles actuelles.
   - Tests : `seed.test.ts` (stockés en `Date` avec leur heure), `src/api/conversions.test.ts` (jour UTC lu, réécrit à minuit UTC), `server/src/documents/timed-documents.test.ts` (envoi tel que stocké, bornes du rapport incluses aux deux bouts, cellule date, tri par l'horodatage cohérent avec les jours UTC, ré-enregistrement sans glissement), E2E `tests/e2e/documents-heures.spec.ts` sous `timezoneId: 'America/Montreal'` (onglets documents et notes : jours et ordre, page du document, ré-enregistrement tel quel, impression, rapport sur les deux bornes, brouillon au tableau de bord d'intervenant).
3. **Fiche participant : clés absentes et valeurs libres.**
   - `pronoun` absent sur les 136 dossiers alors que le nœud est requis ; `notes` absent (98) ou en texte brut avec `<span class>` ou `<br>` (12) ; `acceptPublipostageModifiedOn` absent (136).
   - Téléphone principal : `''` (11), `messageOption` `''` (16), valeur sans `messageOption` (5), formats libres (5). Téléphone secondaire avec préfixe texte (1). Courriel invalide (2) ou vide (28). Code postal en minuscules ou sans format (2). Numéro civique avec lettres ou trait d'union (6). `birthDate` à 05 h UTC (1). Noms avec trait d'union ou apostrophe (26).
   - Seed : des dossiers avec chacun de ces cas.
   - Vérifier : la fiche et l'impression s'affichent ; l'export Excel (`server/src/reports/columns.ts`) a des cellules vides et pas d'erreur ; le formulaire d'édition s'ouvre et ne refuse que ce que l'ancienne app refusait (valeur invalide signalée sur le champ, pas d'erreur globale) ; la recherche par nom trouve les noms composés.

   **Réalisé (2026-12-12).** Données restaurées (comptes et formes de caractères seulement) : en plus des cas listés, `-` saisi pour une partie d'adresse inconnue (code postal 32, numéro civique 31, rue 31, ville 24), un code postal de 4 lettres, apostrophe droite seulement (aucune typographique), `originId` jamais `null` (`''` : 9). Ancienne app : le formulaire et le serveur ne vérifiaient que les règles du modèle (requis, `maxLength`, `oneOf` qui ignore `''`) ; aucun format de courriel, de téléphone ni de code postal (`isPhone` n'était appelé nulle part) ; un dossier sans pronom était refusé sur ce champ. Constat avant correction : la fiche, l'impression, l'export, la lecture serveur et la recherche par nom traitaient déjà tous les cas ; le formulaire refusait sur leur champ un courriel, un téléphone ou un code postal hérités (dont les 32 codes postaux `-`), que l'ancienne app acceptait, donc tout dossier réel de ces formes restait bloqué même une fois le pronom choisi.
   - Seed : `server/src/testing/seed/legacy-clients.ts`, trois dossiers actifs à ids fixes, sans pronom ni `acceptPublipostageModifiedOn`, ajoutés après tous les tirages (créés 400 jours avant `now` : hors purge ; aucun document, lien, suivi ni blocage) : Marie-Ève Gagnon-Roy (téléphones et courriel vides, `-` à chaque partie requise de l'adresse, `originId` à `null`, naissance à 05 h UTC, pas de `notes`), Jean-François D'Amours (téléphone principal en format libre sans option de message, secondaire après un préfixe texte, courriel avec une espace, code postal en minuscules, numéro civique `12A`, notes en texte brut avec `<span class>` et `<br>`), Élise L'Heureux (téléphone sans `messageOption`, courriel sans point dans le domaine, code postal de lettres, numéro civique `10-12`, notes `''`). `LEGACY_CLIENT_SERVER_ERRORS` : `validateValues` refuse le pronom seulement ; `seed.test.ts` les exclut du test « valeurs acceptées » et le vérifie à part. La liste des clients passe de 132 à 135 dossiers actifs (`clients-liste.spec.ts`).
   - Front : `getTemplateSchema` reçoit les valeurs stockées (`TemplateForm` lui passe `values`) ; ses règles de format (code postal de toute adresse, `fieldSchemas` du dossier : courriel, téléphones) sautent une valeur égale à la valeur stockée (`lazy`), et vérifient toute valeur saisie ou modifiée. Le reste du formulaire (requis, choix, longueur) est inchangé.
   - Serveur, rapport, fiche, impression, recherche : aucune source changée.
   - Tests : `client-field-schemas.test.ts` (clés absentes et `null` lus vides, pronom seul refusé, valeur modifiée vérifiée ; `legacyClientFixtures`), `seed.test.ts`, `server/src/clients/legacy-clients.test.ts` (lecture telle que stockée, recherche des noms composés avec ou sans accents, refus serveur sur le pronom, enregistrement avec pronom sans toucher aux valeurs libres, export : cellules vides pour pronom, notes, lieu, option de message, date de consentement), E2E `tests/e2e/clients-herites.spec.ts` sous `America/Montreal` (fiche, naissance à son jour, impression, refus du pronom sur son champ seulement, enregistrement des trois dossiers une fois le pronom choisi, valeur modifiée vérifiée, recherche, export).
4. **Modèles réels dans le moteur et l'éditeur.**
   - `headerLevel` en chaîne `'2'`, `'3'` ou `'4'` (69 titres sur 72) ;
   - HTML dans les libellés de paragraphe (`<p>`, `<br>`, `<b>`, 40 sur 40) ;
   - **id de nœud en double** dans un modèle actif (une checkbox et un radio-list, 18 documents) ;
   - nœud sans `order` (1) ;
   - choix archivés sur des radio-list (87) ;
   - `choices[].value: ''` (combobox 248, checkbox-list 128, radio-list 3) ;
   - `isSystem: false` explicite ;
   - deux modèles de même nom, un archivé et un actif ;
   - modèles de 100 à 274 nœuds ;
   - documents sur un modèle archivé (2) ;
   - note évolutive réelle : un combobox `c2` ajouté par l'organisme, et un ancien champ date `c3` retiré du modèle, gardé dans 171 notes.

   Seed : un modèle hérité qui réunit ces formes et des documents dessus. Vérifier le rendu (saisie, lecture, impression), l'éditeur (ouvrir, enregistrer sans perdre de donnée), le rapport. Pour l'id en double : trancher l'affichage et l'enregistrement sans perte (l'éditeur refuse déjà les ids en double à la création) ; une correction en base passerait par une révision initdb (13), à n'écrire que si elle est sûre et lisible par l'ancien serveur (`doc/deploiement.md`, retour arrière). Corriger aussi le commentaire de `server/src/db/collections.ts` sur la note évolutive : `createdOn` et `modifiedOn` sont des Dates, sans `id`.
5. **Texte long et mis en forme.**
   - textareas sur plusieurs lignes (1391, jusqu'à 721 caractères) ; inputs de plus de 100 caractères (74, max 255) ;
   - texte riche jusqu'à 4813 caractères, avec `<br>`, `<strong>`, `<em>`, `<u>`.

   Seed : ces formes. Vérifier les sauts de ligne en lecture et à l'impression, `sanitize-html` (balises gardées), l'export Excel (cellule texte, sauts de ligne), et l'ouverture dans Tiptap sans perte de mise en forme.
6. **Comptes et auteurs.**
   - `email` null (4) ou `''` (1) ; `organismRole` null (1) ; `fullName` différent de prénom + nom (1) ;
   - hachage `$2a$08$` (8 comptes sur 9) ;
   - documents avec `authorRole` null (6) ; `authorName` différent du nom actuel du propriétaire (198, compte renommé).

   Seed : ces formes. Vérifier la connexion avec un hachage `$2a$`, la liste et le formulaire des comptes, et l'affichage de l'auteur d'un document (nom stocké ou nom actuel, comme l'ancienne app).
7. **Cas mineurs et volume.**
   - notification dont le lien cible n'existe plus (le seed n'a qu'un fichier disparu) ;
   - notifications en double (même compte, cible et type) ;
   - raccourci vers le modèle système de la note évolutive ;
   - abonnements dont `fromDate` précède `createdOn` (4 sur 4) ;
   - documents archivés à l'état `DRAFT` (1) ; `modifiedOn > createdOn` (197) ;
   - jusqu'à 58 documents sur un même dossier (le seed en a 6 au plus).

   Seed : ces formes, avec un dossier de 60 documents. Vérifier le tableau de bord, les pastilles, le marquage « lu », la saisie rapide par ce raccourci, la pagination ou le défilement des documents d'un dossier, et la cascade de suppression.

## Décisions

(à consigner par chaque sous-étape)

- [15.1] `false` sur un radio-list (et un combobox) est lu comme vide par le formulaire, comme le demandait le plan : un radio requis à `false` est refusé « Ce champ est requis » sur ce champ, un optionnel s'enregistre vide. L'ancienne app refusait (`isOfTypeString`) sans rien afficher de compréhensible. Le serveur garde le refus de l'ancien serveur.
- [15.1] Un combobox stocké en tableau d'un élément est lu comme son élément, par le formulaire (enregistré ensuite en chaîne) et par le rapport (libellé du choix). Écart à l'ancienne app (refus au ré-enregistrement, cellule vide au rapport) : la valeur était affichée à l'écran, la perdre ou la refuser était un bris.
- [15.1] Clés orphelines (champs retirés, titres et paragraphes à `''`) gardées telles quelles, comme l'ancienne app : le front les renvoie, le serveur les stocke sans les valider. Une `Date` orpheline revient en chaîne (voir « Reporté »).
- [15.1] Nœuds absents des valeurs : valeur par défaut au formulaire (case décochée, texte vide), « Non » / vide en lecture, cellule vide au rapport ; un requis absent est refusé sur son champ, comme l'ancienne app.
- [15.1] Rich text requis fait de paragraphes vides : refusé par le formulaire (règle existante, plus stricte que l'ancien serveur, qui l'accepte toujours).
- [15.2] Un jour stocké avec une heure (`documentDate`, valeur `date`) se lit comme sa partie date UTC, partout : fiche, notes, page du document et calendrier, tableau de bord, impression, rapport ; comme les listes, l'impression et le rapport de l'ancienne app. Écarté : le jour de Montréal (comme le calendrier de l'ancienne app), qui demanderait un fuseau au serveur pour les bornes du rapport et le tri, et lirait la veille les jours que la nouvelle app écrit à minuit UTC. Conséquence assumée : un document daté par défaut entre 20 h et minuit à Montréal (heure d'été ; 19 h en hiver) s'affiche au lendemain, comme dans les listes de l'ancienne app ; aucun dans les données restaurées.
- [15.2] Le tri suit le jour UTC (le serveur trie sur l'horodatage, donc dans le même ordre de jours ; le front trie par jour puis `createdOn`). Dans un même jour, l'ancienne app départageait par l'heure stockée, la nouvelle par la création : écart mineur gardé.
- [15.2] Ré-enregistré, un jour revient à minuit UTC du même jour (`documentDate` et valeurs `date`) : l'heure est perdue, le jour jamais. L'ancienne app renvoyait l'heure telle quelle ; la garder n'apporte rien à l'affichage ni au rapport.
- [15.2] Bornes du rapport : début à minuit UTC, fin à 23 h 59 min 59,999 s UTC du dernier jour (décision de l'étape 2) : un document du dernier jour avec une heure est compté, l'ancienne app l'excluait.
- [15.2] Tableau de bord : la colonne « Date de création » reste le jour local de `createdOn` (un horodatage), « Date du document » le jour UTC ; elles peuvent différer d'un jour pour un document créé le soir à Montréal.
- [15.3] Les règles de format que l'ancienne app n'avait pas (courriel, téléphones, code postal) ne s'appliquent pas à une valeur laissée telle que stockée : un dossier hérité s'enregistre sans qu'on corrige ses valeurs libres, une valeur saisie ou modifiée est vérifiée. Écartés : retirer ces règles (perte du contrôle à la saisie, décision des étapes 3 et 4) ; les garder partout (32 dossiers réels à code postal `-` et les courriels ou téléphones libres bloqués jusqu'à correction, alors que l'ancienne app les acceptait). Vaut pour l'adresse de tout modèle de document.
- [15.3] Pronom absent : refusé « Ce champ est requis » sur son champ au premier enregistrement, comme l'ancienne app (nœud requis) ; aucune valeur par défaut imposée.
- [15.3] Recherche par nom inchangée : début de « prénom nom », trait d'union et apostrophe droite tels quels, casse et accents ignorés sur un préfixe ; comme l'ancienne app, un nom de famille seul ne trouve rien.
- [15.3] `originId` à `null` (aucun dans les données, couvert pour le report de 15.1) : lu vide par la fiche et le formulaire, enregistré `''`.

## Journal

- 2026-12-12 : plan écrit à partir de la comparaison des données restaurées et du seed (structure seulement) ; orchestration en sous-agents séquentiels, un par sous-étape.
- 2026-12-12 : 15.1 réalisée (documents hérités au seed, lecture des choix hérités par le formulaire et le rapport, tests unitaires, serveur et E2E).
- 2026-12-12 : 15.2 réalisée (jours stockés avec une heure au seed ; comportement actuel conforme, prouvé par des tests unitaires, serveur et E2E sous le fuseau de Montréal).
- 2026-12-12 : 15.3 réalisée (dossiers hérités au seed ; règles de format du formulaire sautées pour une valeur stockée ; tests unitaires, serveur et E2E).
