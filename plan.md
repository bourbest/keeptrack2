# KeepTrack — feuille de route de la réécriture frontend

Document vivant, mis à jour à chaque session. Chaque étape fait l'objet d'un brainstorm avant d'être implémentée ; les décisions prises sont consignées dans le [journal](#journal-des-décisions).

## Intentions

- Refaire la coquille frontend de KeepTrack (ancienne version : `../KeepTrack/client`).
- Reproduire les **fonctionnalités**, pas le code. L'ancien code sert de référence fonctionnelle uniquement.
- Revoir le **découpage** (organisation des modules / dossiers) et les **librairies** : l'ancienne stack (React 16, Redux + redux-saga + redux-form, react-router 3, webpack 3, SSR maison) est dépassée.
- **Aucune perte de fonctionnalité** par rapport à l'ancienne application (éditeur visuel par glisser-déposer inclus). Les simplifications ne portent que sur l'implémentation.
- Les choix techno se font par **spikes** : prototype jetable comparant les candidats, puis décision consignée au journal.
- Avancer par sessions de travail : brainstorm d'une étape → spikes si besoin → décisions → implémentation.
- Focus frontend ; le backend reste mocké (`src/api/mock/`) tant qu'on n'a pas décidé autrement.

## Contexte de départ

### Ancienne application (référence)

- Express + MongoDB + SSR, front React 16 / Redux / sagas. Code : `../KeepTrack/client/{containers,modules,api}`.
- Domaine : suivi de dossiers clients par un organisme (intervenants, notes d'évolution, documents basés sur des formulaires configurables).
- Pièce maîtresse : **formulaires dynamiques**. Un modèle de formulaire (arbre de contrôles : grilles 1–4 colonnes, input, textarea, texte riche, checkbox, liste de cases, radio, liste déroulante, date, titre, paragraphe, adresse, tableau lignes×colonnes) est rendu, validé et imprimé génériquement.
  - La fiche client elle-même est un modèle **système** (`CLIENT_FORM_ID`), tout comme la note d'évolution (`EVOLUTIVE_NOTE_FORM_ID`). Les modèles système ont des champs verrouillés (`lockLabels`, `lockRequired`, `lockChoiceValues`…).
  - Propriétés d'un modèle : lien client (aucun / obligatoire), brouillon (oui / non), date du document (création / saisie, avec libellé fr/en).
- Rôles : `canInteractWithClient`, `canCreateClientFiles`, `formsManager`, `statsProducer`, `usersManager` + permission dérivée `canSeeClientFileContent`. Exclusion par utilisateur : « dossiers bloqués ».
- Connus comme bogués dans l'ancienne app (`todo.txt`) : marquage « lu » des notifications de documents. Ne pas reproduire la logique telle quelle.
- À ne pas reproduire : textes FR codés en dur, « Access denied » brut, SSR, CSRF, `?backTo=` partout, dragula.

### Nouvelle application (état actuel)

- Vite + React 19 + TypeScript, TanStack Query, MUI 7 (+ X DataGrid / DatePickers), react-hook-form + yup, react-router 6, i18next fr/en, design system `@if` copié dans `src/components/if/` (voir `CLAUDE.md`).
- Déjà en place : layout global + navigation, login mock (`AuthProvider`, session en localStorage), `ProtectedRoute`, client `http` (fetch).
- **Module `Examples`** (`/examples`, `containers/Examples`, `api/example-api.ts`, `types/example.ts`) : liste + fiche statique avec mock. Sert uniquement d'exemple de référence des patterns (`PageContainer`, `DataGridPage`, `FormContainer`, query hooks) ; ce n'est **pas** la fiche client, qui reste à concevoir (dynamique, comme l'ancienne). À supprimer quand les vrais modules l'auront remplacé.

## Inventaire fonctionnel (par domaine)

| Domaine | Fonctionnalités |
|---|---|
| Shell | Navigation filtrée par rôle, liens dynamiques vers les raccourcis de formulaire, menu utilisateur (déconnexion, mot de passe), toasts, page d'erreur, fr/en |
| Auth / accès | Login, garde de route par rôle, permission « voir le contenu des dossiers », dossiers bloqués par utilisateur |
| Clients | Liste (recherche, pagination, actifs/archivés, archiver/restaurer/supprimer, export Excel), création/édition, fiche (coordonnées, âge, liens, notes HTML), suivi (abonnement) |
| Dossier client | Notes d'évolution (repliables, brouillon, auteur/rôle/minutes, droits d'édition), documents (créer depuis un modèle, liste, suppression), fichiers (upload multiple avec progression, renommer/dater, suppression), liens entre dossiers, impression complète |
| Documents | Saisie d'un document depuis un modèle (statut, date, valeurs), saisie rapide hors fiche via raccourci (choix du client si requis, reset après enregistrement), documents incomplets |
| Notifications | Polling, compteurs par client (tableau de bord) et par onglet/élément (fiche), marquage lu |
| Modèles | Liste (système non supprimables), éditeur visuel (palette, glisser-déposer, zones, attributs par champ, choix/colonnes/lignes archivables, propriétés du modèle) |
| Admin | Comptes (rôles applicatifs, rôle dans l'organisme, mot de passe), dossiers bloqués, raccourcis de formulaire, purge des dossiers > 7 ans |
| Rapports | Génération Excel par modèle + période |
| Mon compte | Changement de mot de passe |

## Étapes

Statut : ⬜ à faire · 🟨 brainstorm fait · 🟦 en cours · ✅ terminé

0. 🟦 **Fondations** : layout, routing, auth mock, i18n, `http`, garde par rôle, toasts, page d'erreur. Reste : modèle de rôles/permissions, notifications toast, page d'erreur / accès refusé.
0.5. ⬜ **Mise à jour des packages** (avant le développement, tant qu'il y a peu de code applicatif). Par lot ; chaque lot se termine par `pnpm check`, `pnpm lint`, `pnpm build` et un test manuel de `/examples`. Le code copié du design system est migré lui aussi (voir `CLAUDE.md`, « Local changes to the copied code »).
   - Bloqués (2026-10-24) : `eslint` / `@eslint/js` 10 (`eslint-plugin-react` 7.37 limité à ESLint `^9.7`), `typescript` 7 (`typescript-eslint` exige `<6.1.0`).
   1. Outillage : `vite` 8, `@vitejs/plugin-react-swc` 4, `vitest` 5, `vite-tsconfig-paths` 6 (ou retrait si Vite 8 gère les `paths` nativement), `globals` 17, `@types/node` aligné sur la version de Node utilisée, `eslint-plugin-react-hooks` 7 (règles React Compiler ; nom de config `recommended-latest` à adapter dans `core/eslint.ts`). Optionnel : TS 6.0 (déprécie `baseUrl`).
   2. `react-router-dom` 6 → `react-router` 7 (surtout les imports).
   3. `i18next` 26 + `react-i18next` 17 + backends (`chained`, `http`) ensemble ; `@hookform/resolvers` 5/6 (types du resolver yup dans `FormContainer`).
   4. `@mui/material` 9 + `@mui/x-data-grid` / `@mui/x-date-pickers` 9 : chantier à part. Iceberg.Common 5.2.276 est sur MUI 7 / X 8 ; migrer éloigne fortement la copie de l'amont (une resynchronisation ne sera plus un simple diff). Décision à prendre : accepter de se détacher d'Iceberg.Common. X 9 accepte encore MUI 7, donc les deux peuvent être séparés.
1. ⬜ **Découpage et conventions** : organisation des dossiers (par domaine / feature vs `containers`/`components` actuel), frontières entre modules, mise à jour de `CLAUDE.md`.
2. ⬜ **Modèle de domaine et API mock** : types (Client, FormTemplate, Document, UploadedFile, ClientLink, Notification, Subscription, User, FormShortcut, BlockedFile), contrats d'API, jeu de données mock, conventions TanStack Query (clés, invalidation).
3. ⬜ **Moteur de formulaires dynamiques** : rendu d'un modèle, génération du schéma de validation, mode lecture seule / impression. Bloquant pour 4, 5, 6, 9.
4. ⬜ **Clients** : liste, création/édition, fiche, archivage/restauration/suppression, export.
5. ⬜ **Dossier client** : notes d'évolution, documents, fichiers (upload), liens entre dossiers.
6. ⬜ **Saisie rapide et raccourcis** : page fill-form, CRUD des raccourcis, liens dans la navigation.
7. ⬜ **Tableau de bord, suivi et notifications** : mes clients, documents incomplets, abonnements, compteurs, marquage lu.
8. ⬜ **Éditeur de modèles de formulaire** : palette, arbre, glisser-déposer, attributs, propriétés, champs verrouillés.
9. ⬜ **Impression** du dossier client complet.
10. ⬜ **Administration** : comptes et rôles, dossiers bloqués, purge.
11. ⬜ **Rapports et mon compte** : génération de rapport, changement de mot de passe.
12. ⬜ **Backend** (hors périmètre pour l'instant) : garder l'ancien Express/Mongo, le réécrire, ou autre.

## Décisions ouvertes (à brainstormer)

🔬 = à trancher par spike.

- **Découpage** : par domaine (`features/clients`, `features/forms`…) ou conserver la structure `Loan/frontend` ?
- **Format du modèle de formulaire** : arbre imbriqué vs nœuds à plat + `parentId` (ancien), versionnage des modèles vs archivage de choix/colonnes.
- 🔬 **Validation dynamique** : yup généré depuis le modèle (cohérent avec `FormContainer`) vs autre.
- 🔬 **Texte riche** : remplaçant de Quill (Tiptap, Lexical…) et stockage (HTML vs JSON).
- 🔬 **Glisser-déposer** de l'éditeur : `@dnd-kit`, `pragmatic-drag-and-drop`… (le DnD est conservé).
- 🔬 **Notifications** : polling (`refetchInterval`) vs SSE/WebSocket ; modèle de données « lu / non lu ».
- **Contrôle d'accès** : rôles fixes vs permissions ; où vit la règle « dossiers bloqués » (front = affichage seulement).
- **Fichiers** : stockage, aperçu, limite de taille, progression d'upload sans axios.
- 🔬 **Impression** : CSS print sur une page dédiée vs génération PDF.
- **État des listes dans l'URL** (recherche, page, archivés) et navigation retour sans `?backTo=`.
- **Tests** : niveau visé (vitest unitaires sur le moteur de formulaires au minimum ?).

## Journal des décisions

| Date | Étape | Décision | Raison |
|---|---|---|---|
| 2026-10-24 | — | Aucune perte de fonctionnalité ; choix techno par spikes | Intention de départ |
| 2026-10-24 | 0 | Fiche client statique existante renommée `Examples` (exemple de patterns, pas un module métier) | La fiche client sera dynamique comme l'ancienne |
