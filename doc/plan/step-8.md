# Étape 8 — Éditeur de modèles de formulaire

[← plan](../../plan.md)

(brainstorm le 2026-10-25). Liste des modèles et éditeur visuel : palette, sections en grille de 1 à 4 colonnes, glisser-déposer, attributs par champ, propriétés du modèle, champs verrouillés des modèles système. Couche API déjà complète (étape 2 : `useGetFormTemplates`, `useGetFormTemplate`, `useSaveFormTemplate`, archivage / restauration) ; moteur de rendu à l'étape 3 ; glisser-déposer tranché par [spike](step-8-spike-dnd.md). Un commit par sous-étape ; `pnpm check`, `pnpm lint`, `pnpm build`, vitest ; test manuel contre le mock (`admin`, `coordo` ; un compte sans `formTemplates.manage` pour la garde).

## Périmètre (ancienne app, à reproduire)

Référence : `containers/form-templates/{ListFormTemplatesPage,EditFormTemplatePage}.jsx`, `containers/form-templates/components/{FieldSelector,DynamicForm,FieldAttributesEditor,ChoiceListEditor,ColumnsEditor,LinesEditor,TemplatePropertiesForm}.jsx`, `modules/form-templates/{config,selectors,reducer,validate,saga}.js`, `api/controllers/FormTemplateController.js`, `tools/{client-form-data,evolutive-note-data}.js`.

- **Droits** : liste et éditeur sous `formTemplates.manage` (`formsManager`) ; modèles système modifiables par ce droit (le modèle client et la note d'évolution compris), jamais archivables.
- **Liste** : colonne nom (lien vers l'éditeur) ; recherche « commence par » sur le nom ; vue actifs / archivés ; sélection multiple, modèles système non sélectionnables ; Archiver (confirmé) en vue actifs, Restaurer en vue archivés, toasts comptés ; Créer ; pagination.
- **Éditeur, page** : titre = nom du modèle, modifiable (clic, Entrée / perte de focus valide, Échap annule) ; Retour vers la liste ; bascule « Champs » / « Propriétés » ; Enregistrer (bloqué tant qu'un champ est en erreur) ; erreur serveur dans la page ; après enregistrement : liste + toast.
- **Nouveau modèle** : « Nouveau formulaire », lien client obligatoire, sans brouillon, date saisie, libellés de date « Date de création » / « Create date », une section d'une colonne.
- **Palette** (12 contrôles, dans cet ordre) : texte court, case à cocher, zone de texte, texte riche, boutons radio, cases à cocher, liste déroulante, date, titre, paragraphe, adresse, tableau. Glisser vers une section = copie insérée à l'endroit du dépôt ; le nouveau champ est sélectionné.
- **Canevas** : sections empilées, chaque champ à `12 / columnCount` de large, rendu comme dans un document ; clic = sélection (champ ou section), surbrillance de la sélection et des champs en erreur.
  - section : en-tête « Section », supprimer (sans confirmation, contenu compris ; impossible si elle contient un champ système), monter / descendre (absents en tête / en fin) ; « Ajouter une section » (une colonne, en fin) ;
  - champ : supprimer (sans confirmation) ; déplacer dans sa section ou vers une autre, vide comprise ;
  - champ système : ni déplaçable ni supprimable.
- **Attributs du champ sélectionné** (appliqués au canevas à chaque frappe, validés à chaque frappe) :
  - libellés fr / en (lecture seule si `lockLabels`) ; paragraphe : libellés en texte riche ;
  - requis (désactivé si `lockRequired`), sauf case à cocher, titre, paragraphe, tableau ;
  - `maxLength` (texte court, zone de texte ; lecture seule si `lockMaxLength`) ; `minHeight` (zone de texte, texte riche) ;
  - date : date du jour par défaut, min, max (lecture seule si `lockMinValue` / `lockMaxValue`) ;
  - titre : niveau 1–4 ; section : nombre de colonnes 1–4 ;
  - choix (radio, cases, liste) : libellés fr / en par choix, case « archivé », « Ajouter une option » ; `lockChoiceValues` masque l'archivage et l'ajout (libellés modifiables) ; « Afficher / Masquer les options archivées » si au moins une l'est ; aucune suppression ni réordonnancement de choix ;
  - tableau : colonnes (libellé, largeur en px, archivée), lignes (libellé, archivée), ajout, afficher / masquer les archivées ; pas de suppression ;
  - ids : choix `max + 1` (numérique), colonnes `c<n>`, lignes `L<n>`.
- **Défauts d'un nouveau champ** : libellés « Nouveau champ » / « New field » (sauf tableau : aucun libellé) ; choix Pommes / Bananes / Oranges (ids 1–3) ; `maxLength` vide ; `minHeight` 200 ; niveau 1 ; non requis ; date sans bornes ni défaut ; tableau : 2 colonnes « titre colonne 1 / 2 » de 100 px, 2 lignes « ligne 1 / 2 ».
- **Propriétés du modèle** : lien client (aucun / obligatoire), brouillon (oui / non), date du document (création / saisie), libellés de la date fr / en (requis). `preventShortcut` et `isArchived` non modifiables ici.
- **Validation** (identique au serveur) : libellés fr / en requis (texte court, case, zone de texte, radio, cases, liste, date, titre, paragraphe ; pas texte riche, adresse, tableau) ; `maxLength` entier 1–4096 ; `minHeight` entier 100–1024 ; au moins 2 choix (archivés compris), libellés fr, libellés en et ids uniques (après `trim`) ; date max ≥ min ; colonnes 1–4 ; nom requis.
- Supprimer un champ laisse ses valeurs dans les documents existants (plus affichées ni exportées) ; rendre un champ requis bloque la modification des anciens documents qui ne l'ont pas rempli. Comportements conservés, sans avertissement.

Bogues et défauts de l'ancienne app corrigés :

- **Réutilisation d'id** : le prochain id de champ (`c<max + 1>`) est calculé sur les champs présents ; supprimer le dernier champ puis en ajouter un redonne son id, et les valeurs des anciens documents s'attachent au nouveau champ (type différent, `oneOf` en échec à la modification). Nouveaux champs et sections : id unique aléatoire.
- Propriétés des modèles système modifiables : passer la note d'évolution en « aucun lien » ou le modèle client en « obligatoire » casse les notes ou la fiche. Lien client, brouillon et date du document verrouillés pour un modèle système.
- Enregistrer bloqué sans dire où est l'erreur (le champ fautif peut être hors écran) ; erreurs des propriétés jamais vérifiées avant l'envoi (400 du serveur).
- Aucune alerte en quittant avec des changements non enregistrés.
- En-tête « Section » et libellés de la palette codés en français ; « Étidion » ; en-tête de colonne « fr » sur un libellé unique.
- Largeur de colonne saisie en texte (stockée en chaîne).
- Aucune alternative au glisser-déposer.

## Sous-étapes

1. **Opérations pures** (`containers/FormTemplates/template-editor.ts`, vitest) :
   - `newTemplate()`, `newField(type)` (défauts de l'ancienne app), `newGrid()` ; `newNodeId()` (`c` + 8 caractères base36 aléatoires, unique dans le modèle) ; `nextChoiceId`, `nextColumnId`, `nextLineId` (schéma de l'ancienne app) ;
   - `insertField(grids, field, gridId, index)`, `moveField(grids, fieldId, gridId, index)` (index calculé après retrait), `removeField`, `addGrid`, `removeGrid` (refusé si un champ système), `moveGrid(grids, gridId, index)` ; `canMoveField` / `canRemoveField` / `canRemoveGrid` (champ système) ;
   - `findNode(grids, id)` → chemin RHF (`grids.<i>` / `grids.<i>.fields.<j>`).
2. **Schéma** (`template-editor-schema.ts`, vitest) : yup du modèle entier, règles du périmètre par type ; propriétés ; largeur de colonne entier > 0 ou vide ; erreurs → ids des nœuds en erreur (`nodeIdsInError(errors, grids)`). Tests sur les modèles du seed (valides tels quels) et sur chaque règle.
3. **Liste** (`FormTemplateListPage`) : `useGetFormTemplates({ includeArchived: true })` filtré côté client (quelques dizaines de modèles) ; recherche et vue actifs / archivés dans l'URL (`useUrlFilters`, recherche différée) ; tri par nom (`localeCompare`) ; `Table` : nom (lien avec `from`), pastille « Système » ; sélection par `useSelection` limitée aux non-système (case désactivée + infobulle) ; `SelectionToolbar` : Archiver (confirmation comptée) / Restaurer ; « Nouveau modèle » ; pagination client ; état vide.
4. **Page de l'éditeur** : routes `form-templates/new` et `form-templates/:formTemplateId` (`formTemplatePaths.create / detail`, `lazy`, sous la garde) ; un seul `FormContainer` (react-hook-form) sur tout le modèle, `confirmLeave` ; en-tête : nom en `ControlledTextField` (requis), Retour, Enregistrer ; onglets locaux « Champs » / « Propriétés » / « Aperçu » ; Enregistrer toujours actif : en cas d'erreur, onglet et nœud en erreur sélectionnés, canevas défilé dessus ; erreur serveur dans la page ; après enregistrement : toast, retour par `useBackPath` (sinon la liste) ; 403 / 404 en page.
5. **Canevas et palette** :
   - trois volets ≥ `md` (palette | canevas défilant | attributs), empilés en dessous ;
   - palette : tuiles icône MUI + libellé traduit, `draggable` (copie) ; clic = ajout en fin de la section sélectionnée (ou de la dernière) ;
   - section : en-tête « Section n · k colonnes », poignée de glisser, monter / descendre, supprimer (désactivé + infobulle si champ système) ; corps = cible de dépôt (fin) ;
   - champ : rendu inerte par les contrôles du moteur (`TemplateFieldInput` dans un formulaire factice, `inert`), cadre de sélection / d'erreur, poignée, menu « Monter / Descendre / Déplacer vers la section… / Supprimer » (masqué pour un champ système) ;
   - pragmatic-drag-and-drop : `draggable` / `dropTargetForElements` / un seul `monitorForElements`, bords `top` / `bottom` en 1 colonne, `left` / `right` sinon, indicateur `Box` 3 px ; `-auto-scroll` sur le canevas ; un champ système n'est pas `draggable`.
6. **Attributs** (`FieldAttributes`, champs liés au chemin du nœud sélectionné) : par type selon le périmètre ; verrous en lecture seule / désactivés ; paragraphe en `ControlledRichText` ; choix, colonnes, lignes en `useFieldArray` (ajout, archivé, afficher / masquer les archivés) ; aide « la première colonne porte les libellés des lignes » ; libellés optionnels du tableau (affichés par le moteur depuis l'étape 3) ; section : nombre de colonnes.
7. **Propriétés et aperçu** : propriétés en `ControlledSelect` / `ControlledRadioGroup`, lien client / brouillon / date désactivés pour un modèle système ; aperçu = `TemplateForm` sur l'état courant (valeurs du formulaire), soumission qui valide sans enregistrer (affiche les valeurs comme le banc d'essai).
8. **Doc et i18n** : clés fr / en `formTemplates.*` (liste, éditeur, palette `enum.controlType`, attributs, propriétés, erreurs de validation propres) ; `structure.md` si besoin ; poids du chunk de l'éditeur (pragmatic + auto-scroll) mesuré au build et noté ici.

Réalisé (2026-10-25, branche de worktree, un commit par sous-étape) :

- 1. `template-editor.ts` : ids (`newNodeId`, `nextChoiceId` / `nextColumnId` / `nextLineId` sur le nombre final de l'id, un id sans nombre compte pour 0), défauts (`newTemplate`, `newField`, `newGrid`, `newChoice` / `newColumn` / `newLine`), opérations (`insertField`, `moveField`, `removeField`, `addGrid`, `removeGrid`, `moveGrid`), gardes, `findNode`, `getDropIndex`, `selectionAfterRemoval`, et `applyDrop(grids, source, target, edge)` (ajouté en 8.5 : toute la résolution d'un dépôt, testée sans navigateur).
- 2. `template-editor-schema.ts` : `templateEditorSchema` (`lazy` par type de champ), messages propres `formTemplates.errors.*` (doublon placé sur la ligne fautive), `nodeIdsInError`, `hasPropertyErrors`, `editorPath`. Tous les modèles du seed passent tels quels.
- 3. `FormTemplateListPage` + `-hooks` + `form-template-list.ts` (filtre « commence par » sans accents ni casse, tri `localeCompare`), filtres dans l'URL, pagination client (25), case désactivée + infobulle sur un modèle système, toasts comptés (`archived_one/other`, `restored_one/other`).
- 4. `CreateFormTemplatePage` / `EditFormTemplatePage` (`lazy`), `FormTemplateEditor` (un `FormContainer`, `confirmLeave`, `hideActions`), `EditorHeader` (Retour, nom, Enregistrer, onglets marqués en erreur). `FormContainer` reçoit `onInvalid(errors, form)` : l'éditeur y sélectionne le premier nœud en erreur, passe à son onglet et fait défiler le canevas.
- 5. `EditorFieldsTab` (trois volets ≥ `md`), `EditorPalette`, `EditorCanvas`, `CanvasSection`, `CanvasField` (`memo`, comparaison du champ sérialisé : une frappe ne re-rend que le champ modifié), `DropIndicator`, `canvas-dnd.ts` (hooks pragmatic), `useCanvasActions`. Validation de tout `grids` à chaque changement (`useGridsValidation`).
- 6. `NodeAttributes`, `FieldAttributes`, `ChoicesEditor`, `TableRowsEditor`, `useArrayError` ; `ControlledNumberField` (nouveau contrôle partagé : `number | null`).
- 7. `TemplateProperties` (lien client et date en `ControlledRadioGroup`, brouillons en `ControlledCheckbox`, verrouillés pour un modèle système), `TemplatePreview` (`TemplateForm`, vue en lecture et JSON après soumission).
- 8. i18n (`formTemplates.list / editor / palette / canvas / attributes / properties / preview / errors`, `enum.controlType / clientLink / documentDate`), `forms.md` (`ControlledNumberField`, `onInvalid`). Auto-scroll : le canevas seulement quand il défile (≥ `md`), la fenêtre sinon (la bibliothèque avertit en console sur un élément qui ne défile pas).
- Poids (build) : chunk `FormTemplateEditor` 67,4 kB (20,3 kB gzip), éditeur + pragmatic + hitbox + auto-scroll ; moteur et Tiptap dans les chunks déjà partagés. Pages `Create` / `Edit` < 1 kB.

Écarts et reports :

- Glisser-déposer non vérifié dans un navigateur par l'agent de codage (consigne : un agent de test s'en charge) ; résolution des dépôts testée par vitest (`applyDrop`), rendu et interactions sans glisser vérifiés par un test jsdom jetable (sélection, ajout par la palette, attributs, erreurs, onglets, menus, sections ; aucune erreur console), non conservé (pas de Testing Library).
- La page de l'éditeur n'a pas de `h1` : le titre est le champ « Nom du modèle » (décision du brainstorm). À revoir si l'audit d'accessibilité l'exige.
- Non vérifié au test : indicateurs de dépôt et auto-scroll pendant le glisser (Chrome rend ~1 image/s dans l'environnement de test ; les dépôts eux-mêmes marchent) ; verrous `lockChoiceValues` / `lockMaxLength` / `lockMinValue` / `lockMaxValue` non couverts par le seed ; erreur « moins de 2 options » inatteignable par l'UI (aucune suppression d'option ; reste pour un modèle stocké ainsi).
- Pas d'avertissement en supprimant un champ dont des documents ont des valeurs, ni en rendant un champ requis (comportement conservé, périmètre).

Points relevés à cette étape : voir [`backend.md`](backend.md) (repère `[8]`).

## Backend

Points relevés à cette étape : voir [`backend.md`](backend.md) (repère `[8]`).

## Journal des décisions

| Date | Décision | Raison |
|---|---|---|
| 2026-10-25 | Glisser-déposer : `@atlaskit/pragmatic-drag-and-drop` (+ `-hitbox`), indicateur d'insertion en MUI, actions clavier en alternative ([spike](step-8-spike-dnd.md)) | 6/6 scénarios de l'éditeur (grilles 1–4 colonnes, palette, sections) contre 4/6 pour `@dnd-kit/react` 0.5 ; 6 kB contre 42 kB ; API stable, sans réorganisation du DOM pendant le drag |
| 2026-10-25 | Par défaut, comportement de l'ancienne app (liste, palette, défauts, attributs, validation, archivage seul des choix / colonnes / lignes, champs système figés, suppressions sans confirmation) | Aucune perte ; rien n'est perdu avant Enregistrer, `confirmLeave` couvre l'abandon |
| 2026-10-25 | Nouveaux champs et sections : id `c` + 8 caractères base36 aléatoires ; choix, colonnes, lignes : schéma de l'ancienne app | `c<max + 1>` réattribue l'id d'un champ supprimé, et les anciennes valeurs s'attachent au nouveau champ ; choix, colonnes et lignes ne se suppriment pas, donc pas de réutilisation. Ids sans point (chemins RHF) |
| 2026-10-25 | Modèle système : lien client, brouillon et date du document verrouillés ; nom, libellés de date et champs non système modifiables | L'ancienne app permettait de casser la fiche client ou les notes ; protection à doubler côté serveur (`backend.md`) |
| 2026-10-25 | Canevas inerte (contrôles du moteur, `inert`) + onglet « Aperçu » (`TemplateForm` qui valide sans enregistrer) au lieu de champs saisissables dans le canevas | Saisie dans un élément `draggable` et clic de sélection se gênent ; l'ancien « formulaire de test » ne validait jamais. L'aperçu fait ce qu'il promettait ; banc de l'étape 3 réutilisé |
| 2026-10-25 | Un seul react-hook-form sur tout le modèle ; opérations de structure en fonctions pures appliquées par `setValue('grids', …)` ; attributs liés au chemin du nœud sélectionné | Convention des formulaires (`FormContainer`, yup, `confirmLeave`, erreur serveur) ; pas de second état à synchroniser ; structure testable sans rendu |
| 2026-10-25 | Enregistrer toujours actif ; échec de validation → onglet et premier nœud en erreur sélectionnés, défilement dessus ; tuiles en erreur marquées | Convention (étape 5) ; l'ancien bouton grisé ne disait pas où était l'erreur |
| 2026-10-25 | Titre de page = champ nom (au lieu du titre éditable au clic) ; Champs / Propriétés / Aperçu en onglets locaux | Même fonction, plus visible ; les onglets reprennent la bascule de l'ancienne app sans URL (état d'édition non partageable) |
| 2026-10-25 | Alternatives au glisser : clic sur la palette (ajout dans la section sélectionnée), menu par champ (monter, descendre, déplacer vers la section), flèches des sections conservées | Accessibilité (spike) ; flèches = ancienne app |
| 2026-10-25 | Liste : chargement complet filtré, trié par nom et paginé côté client, filtres dans l'URL | Quelques dizaines de modèles ; le serveur n'accepte pas de tri par nom (`backend.md`) ; mêmes fonctions que l'ancienne liste |
| 2026-10-25 | Tableau : libellés fr / en optionnels ajoutés aux attributs ; largeur de colonne numérique | Le moteur les affiche depuis l'étape 3 ; l'ancien champ texte stockait des chaînes |
| 2026-10-25 | Tests : vitest sur les opérations, les ids et le schéma ; pas de Testing Library ; glisser-déposer vérifié dans Chrome par événements synthétiques | La logique d'interaction est extraite en fonctions pures ; les `DragEvent` synthétiques suffisent (spike) |
| 2026-10-25 | Implémentation : libellés requis sur l'union des règles de l'ancien serveur (titre, paragraphe) et du mock (texte riche) ; pas adresse ni tableau | Le mock refusait un texte riche sans libellé (400) que l'ancien serveur acceptait ; l'union évite un 400 inattendu dans un sens comme dans l'autre (`backend.md`) |
| 2026-10-25 | Implémentation : validation de tout `grids` à chaque changement de structure ou d'attribut (`watch` → `trigger('grids')`), le nom et les propriétés gardent `onTouched` | « Validés à chaque frappe » du périmètre ; une erreur de doublon portée par un autre choix que celui modifié, ou une erreur restée sur un chemin décalé par un déplacement, serait sinon périmée |
| 2026-10-25 | Implémentation : choix, colonnes et lignes par `useWatch` + `setValue` du tableau, pas `useFieldArray` | `useFieldArray` génère sa propre clé `id`, qui masque l'`id` des choix dans `fields` ; ni suppression ni réordonnancement à gérer |
| 2026-10-25 | Implémentation : `FormContainer` reçoit `onInvalid(errors, form)` | Un champ en erreur hors de l'onglet ou du nœud affiché n'est pas monté : le focus de react-hook-form ne peut l'atteindre |
| 2026-10-25 | Implémentation : l'aperçu est rendu hors du `<form>` de l'éditeur (onglets tenus par `FormTemplateEditor`) | Un `<form>` dans un `<form>` est invalide et sa soumission remonte au formulaire parent (React propage `submit`) : « Valider » aurait enregistré le modèle |
| 2026-10-25 | Implémentation : brouillons en case à cocher (`ControlledCheckbox`) plutôt qu'en boutons radio | Booléen ; `ControlledRadioGroup` rendrait la chaîne `'true'` |
| 2026-10-25 | Implémentation : nouvelle option « nouveau choix N » / « new choice N » (N = son id) ; colonne « nouvelle », ligne « Nouveau » | Libellés de l'ancienne app ; numérotés pour que deux ajouts ne soient pas d'emblée des doublons |
| 2026-10-25 | Implémentation : section non supprimable si elle-même est `isSystem`, en plus d'un champ système | Garde de plus ; cas réel : la section 1 du modèle client (`c7`, système) ne contient que le titre « Identification », non système. Infobulle propre à chaque raison (section système / contient un champ système) |
| 2026-10-25 | Implémentation : icônes de la palette en lucide-react (pas d'icônes MUI) | Seule bibliothèque d'icônes du projet |
| 2026-10-25 | Implémentation : champ glissé par toute sa surface ; section par sa poignée ; « Monter / Descendre » du menu dans la section seulement | Un champ inerte n'a rien d'autre à faire au glisser ; la section contient des champs eux-mêmes glissables ; « Déplacer vers la section » couvre le reste |
| 2026-10-25 | Implémentation : défilement automatique du canevas seulement s'il défile (≥ `md`), de la fenêtre sinon | La bibliothèque avertit en console quand l'élément ne défile pas (volets empilés) |
