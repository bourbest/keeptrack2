# Étape 9 — Impression du dossier client

[← plan](../../plan.md)

(brainstorm le 2026-10-25). Impression du dossier client complet (synthèse, notes d'évolution, documents) par une page dédiée et le CSS d'impression du navigateur. Couche API déjà complète (étape 2) ; vue en lecture des documents par `TemplateView` (étape 3) ; cartes de la fiche et des notes reprises de l'étape 5. Un commit par sous-étape ; `pnpm check`, `pnpm lint`, `pnpm build`, vitest ; test manuel contre le mock (`admin` ; `intervenant` sur un dossier bloqué ; un compte sans `clientFiles.readContent` pour la garde), aperçu d'impression vérifié à l'œil (clair et sombre).

## Périmètre (ancienne app, à reproduire)

Référence : `containers/clients/{PrintClientPage,ViewClientPage}.jsx`, `containers/clients/components/{PrintableDocument,ClientView,EvolutionNoteTile}.jsx`, `modules/clients/selectors.js` (`getClientDocumentsGroupedByFormId`, `getClientNotesOrderByDate`), `scss/_custom.scss` (`avoid-break-inside`, `page-break-before`).

- **Accès** : bouton « Imprimer » de la fiche, visible avec `canSeeClientFileContent` (`clientFiles.readContent`) ; route `/clients/:id/print` sans garde (le serveur filtre les documents d'un compte sans le droit).
- **Contenu** :
  - nom du client en `h1` ;
  - synthèse : âge, genre, pronom, courriel, téléphones (avec option de message), provenance et adresse ; liens (nom de l'autre dossier) ; notes HTML ;
  - « Notes d'évolution » : toutes, plus récente d'abord, **dépliées**, date, auteur (libellé de son rôle dans l'organisme), minutes, pastille Brouillon, sans actions ; message si aucune ;
  - saut de page, puis « Documents » (titre seulement s'il y en a) : notes exclues, **groupés par modèle**, groupes dans l'ordre de leur document le plus récent, documents du plus récent au plus ancien ; par document : « Modèle – date » puis les valeurs sur la grille du modèle ; brouillons compris, sans marque ;
  - modèles chargés archivés compris (document d'un modèle archivé).
- **Mise en page** : pas de saut de page à l'intérieur d'une note ou d'un document ; grilles toujours en colonnes ; impression lancée par le navigateur (aucun `window.print()`).
- **Non imprimé** : fichiers ; champs ajoutés au modèle client (absents de l'ancienne synthèse).

Bogues et défauts de l'ancienne app corrigés : route sans garde ; barre de navigation imprimée ; « Oui / Non » en dur, valeurs injectées en HTML (XSS), id de choix inconnu qui fait planter la liste de cases (déjà corrigés par `TemplateView`, étape 3) ; brouillons des documents non signalés.

## Sous-étapes

1. **Impression globale** (profite à toute page, dont la page du document en lecture seule) :
   - coquille : `AppBar`, `Drawer` et l'espaceur `Toolbar` du `main` masqués à l'impression (`displayPrint: 'none'`) ;
   - `PageContainer` : actions masquées, marges réduites à l'impression ;
   - schéma clair forcé à l'impression quel que soit le thème (variables CSS du schéma clair réappliquées sous `@media print` ; piste à valider, sinon autre moyen sans toucher au mode choisi) ;
   - `TemplateGrids` : colonnes conservées à l'impression (`'@media print'` : largeur `100 / columnCount` %), la page Letter (≈ 720 px) étant sous `md`.
2. **Fonctions pures** (`containers/Clients/client-print.ts`, vitest) : `getPrintSections(documents)` → notes triées (`byDocumentDateDesc`) et autres documents groupés par `formId`, groupes dans l'ordre de leur document le plus récent, documents triés dans le groupe ; modèle introuvable géré (titre de repli, pas de plantage).
3. **Page `ClientPrintPage`** (`/clients/:clientId/print`, `clientPaths.print`, `lazy`, sœur de `:clientId` sous `RequirePermission permission="clientFiles.readContent"`) :
   - données : `useGetClient`, modèle client (`CLIENT_FORM_ID`), liens, `useGetClientDocuments`, `useGetFormTemplates({ includeArchived: true })` ; squelette tant que tout n'est pas chargé, erreur par `ErrorAlert` (403 / 404 comme la fiche) ;
   - actions (masquées à l'impression) : Retour (`useBackPath`, défaut : la fiche) ; Imprimer (`window.print()`), actif une fois tout chargé ;
   - en-tête : `h1` nom, pastilles type / pronom / Archivé ;
   - synthèse : `ClientContactCard`, liens en lecture seule (`ClientLinksCard` sans ajout ni retrait, noms en texte), notes du client, « Autres informations » (champs ajoutés, comme la fiche) ; grille en colonnes à l'impression ;
   - « Notes d'évolution » (`h2`) : `NoteCard` en mode impression (dépliée, sans actions ni « Afficher plus ») ; message si aucune ;
   - « Documents » (`h2`, saut de page avant, seulement s'il y en a) : par groupe, puis par document une carte : `h3` « Modèle — jour », pastille Brouillon, auteur et rôle, `TemplateView` ;
   - chaque note et chaque document : `breakInside: 'avoid'`.
4. **Bouton de la fiche** : « Imprimer » (icône `Printer`) dans les actions de `ClientPage`, avec `clientFiles.readContent`, lien vers `clientPaths.print` avec `from`.
5. **Doc et i18n** : clés fr / en (`clients.print.*`) ; `mui-components.md` : règles d'impression (`displayPrint`, `breakInside`, grilles du moteur, schéma clair) ; poids du chunk noté ici.

Réalisé (2026-10-25, branche de worktree, un commit par sous-étape) :

- 1. `TemplateGlobal` : `AppBar`, `Drawer` et espaceur `Toolbar` en `displayPrint: 'none'` ; `PageContainer` : actions masquées, sans marge ni largeur maximale à l'impression ; `src/theme/print-color-scheme.ts` (`GlobalStyles` de `ThemeProvider`, vitest) : variables du schéma clair, tirées de `theme.generateStyleSheets()`, réappliquées à `:root.dark` sous `@media print` (piste validée : le mode choisi ne change pas) ; `TemplateGrids` : largeur `calc((100% - espacement) / colonnes)` sous `@media print`.
- 2. `client-print.ts` : `getPrintSections(documents, templates)` → `{ notes, groups }`, groupe `{ formId, template | undefined, documents }` ; vitest (tri, ordre des groupes, modèle introuvable).
- 3. `ClientPrintPage` + `-hooks` (`useClientPrintData` : 6 requêtes, `isReady`, première erreur et son `retry`), `PrintDocumentCard` ; synthèse extraite de `ClientPage` dans `ClientSummary` (pastilles, contacts, liens, notes, autres renseignements ; trois cartes en colonnes à l'impression), partagée par la fiche et l'impression ; `ClientLinksCard` `readOnly` ; `NoteCard` `print` (props en union discriminée : sans `canEdit` / `onDelete` / `notifications`).
- 4. Bouton « Imprimer » (contour, icône `Printer`) de la fiche avec `clientFiles.readContent`, `state={fromHere}` ; actions de `PageContainer` qui passent à la ligne (4 boutons sur la fiche en mobile).
- 5. i18n `clients.print.{action, unknownTemplate, templateNotFound}` (titres de section : `clients.tabs.*`, message vide : `clients.notes.empty`) ; `mui-components.md` : section « Print » ; index des conventions.
- Poids (build) : chunk `ClientPrintPage` 3,4 kB (1,6 kB gzip) ; `ClientSummary` (13 kB, 5 kB gzip) devient un chunk partagé avec la fiche ; moteur et DOMPurify dans les chunks déjà partagés.

Écarts et reports :

- Aperçu d'impression (clair et sombre), sauts de page et colonnes non vérifiés à l'œil par l'agent de codage (consigne : un agent de test s'en charge).
- Un document plus haut qu'une page se coupe malgré `breakInside: 'avoid'` (le navigateur n'a pas le choix) ; une note très longue aussi.
- `<html>` sans `lang` (report de l'étape 7) : sans effet sur l'impression, non traité.

## Journal des décisions

| Date | Décision | Raison |
|---|---|---|
| 2026-10-25 | CSS d'impression sur une page dédiée ; génération PDF écartée sans spike (🔬 du plan retiré) | Un PDF côté client réécrirait `TemplateView` et le texte riche dans un autre moteur de rendu ; côté serveur, c'est du backend ; le navigateur produit déjà un PDF |
| 2026-10-25 | Dossier complet seulement, comme l'ancienne app ; pas d'impression d'un document seul ni de filtre par période | Choix de l'utilisateur : parité, sans ajout |
| 2026-10-25 | Route `/clients/:clientId/print` sous `clientFiles.access` et `clientFiles.readContent`, sœur de la fiche (pas fille) | L'ancienne route sans garde affichait une page tronquée ; la fiche est une route mère avec synthèse et onglets, l'impression n'en veut aucun |
| 2026-10-25 | Contenu et ordre de l'ancienne app (synthèse, notes dépliées, saut de page, documents groupés par modèle) ; champs ajoutés au modèle client et pastille Brouillon des documents en plus | L'impression suit la fiche actuelle (qui montre les champs ajoutés) ; un brouillon imprimé sans marque passe pour définitif |
| 2026-10-25 | Auteur et rôle imprimés sur chaque document | Même information que l'onglet Documents ; une page imprimée n'a pas d'autre contexte |
| 2026-10-25 | Bouton Imprimer (`window.print()`) actif une fois tout chargé ; pas d'impression automatique | Une impression lancée avant la fin du chargement sort incomplète ; l'aperçu à l'écran reste consultable |
| 2026-10-25 | Coquille masquée et colonnes conservées par le CSS d'impression global, pas par une mise en page propre à la page | Profite aussi à la page du document en lecture seule ; `md` (900 px) n'est jamais atteint sur une page Letter |
| 2026-10-25 | Schéma clair forcé à l'impression, sans changer le mode choisi | Texte clair sur fond blanc (fonds non imprimés) illisible en thème sombre |
| 2026-10-25 | Composants de la fiche réutilisés (contacts, liens en lecture seule, `NoteCard` en mode impression) | Une seule présentation à maintenir ; l'ancienne app réutilisait aussi `ClientView` et `EvolutionNoteTile` |
| 2026-10-25 | Implémentation : synthèse de la fiche (pastilles, trois cartes, autres renseignements) extraite dans `ClientSummary`, partagée par la fiche et l'impression | Le code inline de `ClientPage` aurait été copié tel quel ; la fiche imprimée par le menu du navigateur garde aussi ses colonnes |
| 2026-10-25 | Implémentation : schéma clair forcé en réappliquant à `:root.dark`, sous `@media print`, la feuille du schéma clair que MUI génère (`theme.generateStyleSheets()`) | Aucune variable recopiée à la main ; `:root.dark` l'emporte sur `.dark` quel que soit l'ordre des feuilles ; la barre (classe `dark` propre) est de toute façon masquée |
| 2026-10-25 | Implémentation : largeur des colonnes à l'impression calculée avec l'espacement du thème, pas avec les variables internes de `Grid` (`--Grid-parent-*`) | Même résultat, sans dépendre d'un détail d'implémentation de MUI |
| 2026-10-25 | Implémentation : notes et documents dans des `Box` blocs (marge), pas un `Stack` | `break-inside` / `break-before` ne s'appliquent pas entre éléments flex |
| 2026-10-25 | Implémentation : « prêt » = client, modèle client, liens, documents, modèles et rôles d'organisme chargés | Sans les rôles, l'auteur s'imprime avec le code du rôle ; sans les liens, la carte s'imprime en squelette |
| 2026-10-25 | Implémentation : pas de titre par groupe de modèles ; chaque document porte « Modèle — jour » | Ancienne app ; le titre de chaque carte suffit, un titre de groupe répéterait le nom |
| 2026-10-25 | Implémentation : modèle introuvable → titre « Modèle introuvable — jour », auteur, message à la place des valeurs | Le document existe ; le cacher ferait croire à un dossier complet ; ses valeurs ne se rendent pas sans grille |
| 2026-10-25 | Implémentation : liens en lecture seule sans pastille de notification ni lien vers l'autre dossier ; notes imprimées sans pastille de notification | Rien à cliquer sur papier ; une pastille « Nouveau » imprimée n'a pas de sens |
| 2026-10-25 | Correctif du test : `headingOffset` sur `TemplateView` (→ `TemplateFieldView` → `TemplateTitle`) décale l'élément des titres du modèle (`component`), pas leur variante ; 2 sous l'`h3` d'une carte (impression, aperçu de l'éditeur, banc d'essai) | Un titre de section de niveau 1 sortait en `h2` sous l'`h3` « Modèle — jour » (plan du document inversé) ; rendu visuel inchangé ; page du document en lecture seule non touchée (titres directement sous le `h1`) |
| 2026-10-25 | Implémentation : actions de `PageContainer` qui passent à la ligne (`flexWrap`, `useFlexGap`) | La fiche a désormais 4 boutons (Retour, Suivre, Imprimer, Modifier), trop larges pour un téléphone |

## Backend

Points relevés à cette étape : voir [`backend.md`](backend.md) (repère `[9]`).
