# KeepTrack — feuille de route de la réécriture frontend

Document vivant, mis à jour à chaque session. Chaque étape fait l'objet d'un brainstorm avant d'être implémentée. Ce fichier est l'index : le détail d'une étape (sous-étapes, réalisé, reports) et son journal de décisions sont dans `doc/plan/step-<n>.md`, créé au brainstorm de l'étape.

## Intentions

- Refaire la coquille frontend de KeepTrack (ancienne version : `../KeepTrack/client`).
- Reproduire les **fonctionnalités**, pas le code. L'ancien code sert de référence fonctionnelle uniquement.
- Revoir le **découpage** (organisation des modules / dossiers) et les **librairies** : l'ancienne stack (React 16, Redux + redux-saga + redux-form, react-router 3, webpack 3, SSR maison) est dépassée.
- **Aucune perte de fonctionnalité** par rapport à l'ancienne application (éditeur visuel par glisser-déposer inclus). Les simplifications ne portent que sur l'implémentation.
- Les choix techno se font par **spikes** : prototype jetable comparant les candidats, puis décision consignée au journal.
- Avancer par sessions de travail : brainstorm d'une étape → spikes si besoin → décisions → implémentation.
- Tout ce qu'une étape révèle sur l'ancien backend (trou, bogue, contrat à revoir) va dans [`doc/plan/backend.md`](doc/plan/backend.md), traité à l'étape 12.
- Focus frontend ; le backend reste mocké (`src/api/mock/`) tant qu'on n'a pas décidé autrement. *(Révolu : serveur réécrit à l'étape 12, mock retiré à l'étape 14.)*

## Contexte de départ

### Ancienne application (référence)

- Express + MongoDB + SSR, front React 16 / Redux / sagas. Code : `../KeepTrack/client/{containers,modules,api}`.
- Domaine : suivi de dossiers clients par un organisme (intervenants, notes d'évolution, documents basés sur des formulaires configurables).
- Pièce maîtresse : **formulaires dynamiques**. Un modèle de formulaire (arbre de contrôles : grilles 1–4 colonnes, input, textarea, texte riche, checkbox, liste de cases, radio, liste déroulante, date, titre, paragraphe, adresse, tableau lignes×colonnes) est rendu, validé et imprimé génériquement.
  - La fiche client elle-même est un modèle **système** (`CLIENT_FORM_ID`), tout comme la note d'évolution (`EVOLUTIVE_NOTE_FORM_ID`). Les modèles système ont des champs verrouillés (`lockLabels`, `lockRequired`, `lockChoiceValues`…).
  - Propriétés d'un modèle : lien client (aucun / obligatoire), brouillon (oui / non), date du document (création / saisie, avec libellé fr/en).
- Droits (appelés « rôles » dans l'ancien code ; renommés, voir étape 0) : `canInteractWithClient`, `canCreateClientFiles`, `formsManager`, `statsProducer`, `usersManager` + permission dérivée `canSeeClientFileContent`. Exclusion par utilisateur : « dossiers bloqués ».
- Connus comme bogués dans l'ancienne app (`todo.txt`) : marquage « lu » des notifications de documents. Ne pas reproduire la logique telle quelle.
- À ne pas reproduire : textes FR codés en dur, « Access denied » brut, SSR, `?backTo=` partout, dragula. (Le CSRF reste : imposé par le backend, voir étape 2.)
- Base Mongo en production : **schéma figé**. Le front parle l'ancienne API telle quelle (étape 2) ; ce qui est à revoir côté serveur est listé dans [`doc/plan/backend.md`](doc/plan/backend.md).

### Nouvelle application (état actuel)

- Vite + React 19 + TypeScript, TanStack Query, MUI 9 (sans MUI X pour l'instant), react-hook-form + yup, react-router 8, i18next fr/en. Pas de design system : MUI brut + thème « Fresh » (`src/theme/`) + blocs maison (formulaires, dialogs, erreurs, coquille ; voir `CLAUDE.md`).
- Déjà en place : coquille (AppBar, drawer, navigation, menu profil, langue/thème), login (`AuthProvider`, session en localStorage), `ProtectedRoute`, client `http` (fetch, CSRF, upload XHR, téléchargements), toasts, page d'erreur / 404, accueil vide ; couche API complète des 11 domaines sur l'ancien contrat, mock MSW (étape 2).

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

0. ✅ [**Fondations**](doc/plan/step-0.md) : droits et garde, mock d'auth, erreurs de page, reconnexion sur 401, toasts, navigation.
0.5. ✅ [**Mise à jour des packages**](doc/plan/step-0.5.md) : Vite 8, TS 6, ESLint 10, react-router 8, i18next 26, `@hookform/resolvers` 6, MUI 9.
0.6. ✅ [**Conventions d'équipe**](doc/plan/step-0.6.md) : catalogue continuousai trié, conventions dans `doc/conventions/`.
1. ✅ [**Découpage et conventions**](doc/plan/step-1.md) : `form-engine/`, `*-paths.ts`, frontières par lint, `structure.md`.
2. ✅ [**Modèle de domaine et API mock**](doc/plan/step-2.md) : ancien contrat Express en DTO, domaine propre, couche API complète, mock MSW, `DateOnly`, CSRF / upload XHR / blob dans `http`.
3. ✅ [**Moteur de formulaires dynamiques**](doc/plan/step-3.md) : `TemplateForm` (schéma yup généré, défauts, contrôles), `TemplateView` (lecture / impression), banc d'essai ; spike texte riche. Bloquant pour 4, 5, 6, 9.
4. ✅ [**Clients**](doc/plan/step-4.md) : liste, création/édition, fiche (synthèse, champs ajoutés au modèle), archivage/restauration/suppression, export ; retour par `location.state.from`.
4.5. ✅ [**Lint : oxlint + tsgolint**](doc/plan/step-4.5.md) : ESLint remplacé (parité + `correctness`, config en TS, JS plugins, ≈ 5 s au lieu de 97) ; `typescript` 7 reporté.
5. ✅ [**Dossier client**](doc/plan/step-5.md) : onglets en routes filles (notes, documents, fichiers), page du document (lecture seule si non modifiable), envoi de fichiers par dialogue, liens gérés dans la fiche ; retour chaîné (`backState`).
6. ✅ [**Saisie rapide et raccourcis**](doc/plan/step-6.md) : `/fill-form/:formId` en série (reprend `DocumentForm`), recherche de client ouverte à tout compte dès la première lettre, CRUD des raccourcis, liens dans la navigation.
7. ✅ [**Tableau de bord, suivi et notifications**](doc/plan/step-7.md) : dossiers suivis (notifications par catégorie, liées à l'onglet), documents à compléter, bouton Suivre, pastilles, marquage « lu » comme l'ancienne app, orphelines nettoyées.
8. ✅ [**Éditeur de modèles de formulaire**](doc/plan/step-8.md) : liste, palette, sections, glisser-déposer (pragmatic), attributs, propriétés, aperçu ; champs système figés, ids uniques.
9. ✅ [**Impression**](doc/plan/step-9.md) : page dédiée et CSS d'impression (PDF écarté), dossier complet comme l'ancienne app, coquille masquée et colonnes conservées à l'impression, schéma clair forcé ; synthèse partagée avec la fiche (`ClientSummary`).
10. ✅ [**Administration**](doc/plan/step-10.md) : comptes (droits décrits, code figé à l'édition, garde-fou sur soi), dossiers bloqués (archivés compris, dossier supprimé retirable), purge confirmée avec le nombre (toast compté sur la réponse).
11. ✅ [**Rapports et mon compte**](doc/plan/step-11.md) : rapport téléchargé dans l'app (erreur en page), « Participant » retiré de la liste, case « Exclure les brouillons », mot de passe en page avec refus sur le champ.
12. ✅ [**Backend**](doc/plan/step-12.md) : réécriture du serveur (Node 24, Fastify 5, zod, driver `mongodb` 6.16), contrat et schéma Mongo inchangés, cookie JWT sans CSRF, initdb porté, E2E dans les deux modes (mock et serveur), procédure de déploiement et script de comptage ; le mock fait foi, points de [`backend.md`](doc/plan/backend.md) invisibles pour le front traités. Prod : Windows Server 2019, Node 24, service WinSW ; comptage à lancer sur la prod avant la bascule (`doc/deploiement.md`).
13. ✅ **Exception `minimumReleaseAge` retirée** pour `@hookform/resolvers@6.0.0` dans `pnpm-workspace.yaml` (2026-11-28 ; lockfile inchangé, `pnpm check` vert).
14. ✅ [**Retrait du mock MSW**](doc/plan/step-14.md) : le serveur devient le seul backend en dev (`pnpm dev` : API + Vite, seed fictif chargé sur une base neuve, `pnpm dev:reset`) et en E2E (une suite, `pnpm test:e2e`), seed déplacé dans `server/src/testing/seed/`.

15. ✅ [**Données réelles : cas hérités**](doc/plan/step-15.md) : formes du dump de l'ancienne app absentes du seed (documents, dates avec heure, fiche, modèles, texte, comptes, notifications), ajoutées au seed et traitées comme l'ancienne app ; révision initdb 13 pour les formes simples.

## Décisions ouvertes (à brainstormer)

🔬 = à trancher par spike.

- **Rôles par organisme** (horizon lointain, ne pas bloquer) : rôles = regroupements de droits configurés par organisme ; écran de gestion (hors étape 10) et multi-organisme (login, données, modèles) à cadrer le moment venu.
- **Durée et renouvellement de session** côté backend (étape 12) ; l'ancienne app : JWT 24 h.
- **Fichiers** (étape 12) : limite de taille à fixer côté serveur puis à reprendre dans le front ; progression d'upload non émise à travers MSW, à vérifier contre le vrai backend.
- **Brouillon à deux boutons** (« Enregistrer le brouillon » / « Terminer ») : seulement si le serveur accepte un brouillon incomplet (`backend.md` `[3]`, étape 12).
- **`typescript` 7** (sans échéance) : quand les JS plugins d'oxlint (`import-x`, `@eslint-react`) se chargent sans l'API JS de `typescript` et que l'IDE suit (`typescript.tsdk`) ; inférence des génériques sans source différente de TS 6 (`TemplateForm`, voir l'étape 4.5).
- **Restauration du défilement** (sans échéance) : revenir d'une page à une liste ou à un onglet ramène en haut ; `ScrollRestoration` de react-router à évaluer (étape 5).
- **Tests** : niveau visé au-delà du minimum (vitest en place depuis l'étape 2 : conversions DTO, `DateOnly`, règles du mock ; moteur de formulaires à l'étape 3 et éditeur de modèles à l'étape 8 : vitest sur la logique pure, pas de Testing Library).
