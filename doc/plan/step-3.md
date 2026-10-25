# Étape 3 — Moteur de formulaires dynamiques

[← plan](../../plan.md)

(brainstorm le 2026-10-25). Le moteur (`src/form-engine/`) reçoit un `FormTemplate` et génère tout : formulaire, schéma yup, défauts, contrôles, vue en lecture. Aucun appel d'API (étape 1). Consommateurs à venir : saisie rapide (6), document et note d'évolution (5), fiche client (4), impression (9), aperçu de l'éditeur (8). Un commit par sous-étape ; `pnpm check`, `pnpm lint`, `pnpm build`, vitest ; test manuel sur le banc d'essai.

## Périmètre (ancienne app, à reproduire)

Référence : `containers/components/GenericForm/DynamicField.jsx`, `containers/clients/components/{DocumentDynamicForm,PrintableDocument}.jsx`, `modules/client-documents/client-document-utils.js`.

- **Valeurs** : `values[field.id]` ; id pointé = valeur imbriquée ; adresse `values[id].{civicNumber,streetName,app,city,postalCode}` ; tableau `values[id][lineId][colId]`.
- **Mise en page** : grilles découpées en rangées de `columnCount` (1–4), colonnes égales.
- **Contrôles** :
  - `input` : texte, `maxLength` (natif + validation).
  - `textarea` : `maxLength`, `minHeight` (défaut 100).
  - `rich-text` : barre gras, italique, souligné, barré, listes ordonnée / à puces, retrait, lien, effacer ; `minHeight` (défaut 300) ; HTML.
  - `checkbox` : sans `required`.
  - `checkbox-list` : tableau d'ids.
  - `radio-list` : ordre du modèle.
  - `combobox` : option vide en tête, **options triées par libellé** dans la langue courante.
  - `date` : `minValue` / `maxValue`, `useCurrentDateAsDefaultValue`.
  - `address` : 5 sous-champs, tous requis sauf `app` si le champ l'est, code postal ≤ 7.
  - `table` : la colonne 0 = en-tête des libellés de ligne ; cellules en textarea ; largeur de colonne en px ; sans `required`.
  - `title` : `h{headerLevel}` (défaut 1).
  - `paragraph` : libellé HTML.
- **Choix archivés** : masqués, sauf la valeur courante, affichée désactivée ; restent valides (`oneOf`). **Lignes et colonnes de tableau archivées** : toujours masquées, données comprises.
- **Validation** (identique au serveur) : `required`, `maxLength`, `oneOf` (archivés compris), bornes de date. **Un brouillon est validé comme un document complété.**
- **Champs du document hors modèle** : statut (si le modèle utilise les brouillons ; défaut brouillon, sinon complété), date du document (si « saisie par l'utilisateur », libellé du modèle), client (saisie rapide, si lien MANDATORY). Ils appartiennent aux consommateurs.
- **Lecture / impression** : libellé + valeur ; libellé du choix (archivé compris) ; liste de cases = libellés séparés par « , » ; adresse en deux lignes ; tableau ; texte riche rendu.
- **Droits** : aucun effet sur le rendu ; ce qui est modifiable est décidé par le consommateur (étapes 4, 5).
- Hors moteur : vue de la fiche client (âge, « N/D », téléphones ; étape 4), tuile de note d'évolution (étape 5).

Bogues de l'ancienne app corrigés (décision de l'étape) : checkbox-list requise vide acceptée ; texte riche vide (`<p><br></p>`) accepté comme rempli ; libellé de l'adresse absent en saisie ; impression : « Oui / Non » en dur, titre sans niveau, paragraphe échappé, **toute valeur injectée en HTML (XSS)**, id de choix inconnu qui fait planter la liste de cases ; défauts des champs ajoutés au modèle absents des documents existants ; type inconnu (`file`) qui fait planter le rendu ; défaut de date en `Date.toString()` ; choix archivé non désactivé dans la combobox ; colonne 0 archivée qui décale le tableau.

## Sous-étapes

0. 🔬 **Spike texte riche : Tiptap contre Quill 2** (`react-quill-new`), prototype jetable. Critères :
   - aller-retour de vrais contenus Quill 1 (`ql-indent-N`, listes imbriquées, liens) sans perte ;
   - poids du chunk paresseux ;
   - habillage en champ MUI (libellé, erreur, `minHeight`, focus / blur pour `onTouched`) ;
   - détection du contenu vide.
   Lexical écarté (pensé pour JSON, import / export HTML faible). Stockage HTML imposé (base figée). Affichage assaini par DOMPurify quel que soit le choix. Décision au journal.
   **Fait (2026-10-25) : Tiptap retenu** (voir journal). Conséquences pour la sous-étape 2 :
   - conversion à l'entrée des listes plates Quill 1 (`li.ql-indent-N`) en listes imbriquées, et extension de retrait des paragraphes gardant la classe `ql-indent-N` (prototype et contenus de test : [`step-3-spike-rich-text.md`](step-3-spike-rich-text.md)) ; tests vitest d'aller-retour sur les contenus du spike ;
   - vide = `getText().trim() === ''` (`isEmpty` voit `<p><br></p>` comme rempli) ;
   - StarterKit sans titre, citation, code ni ligne horizontale ; lien sans ouverture au clic, protocoles `http`, `https`, `mailto` ; barre en boutons MUI ; chunk `lazy` (~130 kB gzip) ;
   - **à vérifier en production** avant de figer les extensions : contenus collés hors barre (`<h1-6>`, `<blockquote>`, `style=`, `ql-size`, `ql-align`, `ql-font`, `<pre>`), sinon perdus à la première modification ; s'il y en a, ajouter les extensions correspondantes.
1. **Schéma et défauts** (TS pur, `form-engine/`) :
   - `getTemplateSchema(template)` : yup par champ (requis, `max(maxLength)`, `oneOf` archivés compris, bornes `DateOnly`, objet adresse, checkbox-list requise `min(1)`, texte riche vide = vide) ; types sans valeur (`title`, `paragraph`) et inconnus ignorés ; valeurs sous `values`.
   - `getDefaultValues(template, values?)` : défauts par type fusionnés **sous** les valeurs existantes ; date du jour = jour local (`DateOnly`) ; tableau complet `{lineId: {colId: ''}}`.
   - vitest sur les modèles du seed : chaque règle, fusion des défauts, type inconnu, chemin pointé, et ce que fait react-hook-form d'un segment numérique (`values.c5.1` lu comme index de tableau) pour fixer le risque.
2. **Contrôles** :
   - `Controlled*` manquants dans `components/Form/` (génériques) : `ControlledRadioGroup`, `ControlledCheckboxList`, `ControlledDateField` (`<TextField type="date">` natif, `min` / `max`), `ControlledRichText` (lib du spike, chargée en `lazy`). Options désactivables (choix archivé courant).
   - Dans `form-engine/` : rendu par type, adresse (libellé affiché), tableau (archivés masqués, colonne 0 toujours rendue, en-tête vide si archivée), titre, paragraphe (HTML assaini), filtrage / tri des choix (combobox : `localeCompare` dans la langue courante, option vide en tête), grilles.
3. **`<TemplateForm>`** : `FormContainer` + schéma généré + défauts + contrôles. Le consommateur fournit le modèle, les valeurs, `onSubmit`, et ses champs propres par un emplacement prévu avec leur bout de schéma (`concat`). Valeurs du modèle toujours sous `values` ; le client fait la correspondance à l'entrée et à la sortie.
4. **`<TemplateView>`** : lecture seule, même grille. Une seule vue pour la consultation (document non modifiable) et l'impression ; la mise en page d'impression relève du 🔬 de l'étape 9. Texte simple affiché comme texte (retours à la ligne conservés), HTML assaini (DOMPurify), Oui / Non traduits, titres à leur niveau, choix archivé affiché, id inconnu vide, date formatée.
5. **Banc d'essai** `/dev/form-engine`, servi en dev seulement (garde `import.meta.env.DEV` en ligne, absent du build vérifié) : sélecteur de modèle du seed (dont « Suivi de rencontre » et le modèle client), saisie, lecture des valeurs soumises, JSON, sélecteur brouillon / complété pour exercer un champ propre au consommateur. Aucune écriture d'API. Base de l'aperçu de l'éditeur (étape 8).
6. **Doc et i18n** : `structure.md` (contenu de `form-engine/`), `forms.md` (moteur, nouveaux `Controlled*`), `CLAUDE.md` si besoin ; clés fr / en (sous-libellés d'adresse, Oui / Non, banc d'essai, `validation.*` manquants).

Réalisé (2026-10-25, sur `master`, un commit par sous-étape) :

- 1. `form-engine/template-fields.ts` (champs à valeur, chemin `values.<id>`, `getPath` / `setPath` qui ne crée jamais de tableau), `template-defaults.ts` (`getFieldDefault`, `getDefaultValues` : valeurs existantes par-dessus les défauts, adresse et tableau partiels complétés, `null` gardé pour une date, remplacé sinon ; entrée non modifiée), `template-schema.ts` (`getTemplateSchema`, ids pointés en objets imbriqués, `TemplateFormValues`), `rich-text-html.ts` (`isRichTextEmpty`). vitest sur les modèles du seed : défauts, fusion, ids pointés, chaque règle (requis = non blanc, `maxLength`, `oneOf` archivés compris, bornes et type de date, adresse sans `app`, liste de cases requise, texte riche vide), et `set` de react-hook-form sur un segment numérique (crée un tableau si le conteneur manque, écrit dans l'objet sinon).
- 2. `components/Form/` : `ControlledRadioGroup`, `ControlledCheckboxList`, `ControlledDateField`, `ControlledRichText` (cadre MUI + `lazy` de `RichTextEditor`), `RichTextToolbar` (+ dialogue de lien), `rich-text-extensions.ts` (StarterKit réduit, retrait `ql-indent-N`, `shiftIndent`), `quill-html.ts` (`fromQuillHtml`, sans Tiptap, aussi utilisé par la vue), `rich-text-styles.ts` ; `SelectOption.disabled`. Tests d'aller-retour des contenus du spike sous jsdom. `form-engine/` : `TemplateGrids`, `TemplateFieldInput`, `AddressInput`, `TemplateTable` (saisie et lecture), `TemplateTitle`, `TemplateParagraph`, `HtmlContent` (seule injection de HTML, DOMPurify), `choice-options.ts`, `useLabel`.
- 3. `TemplateForm` : `extraSchema` (concaténé), `extraValues`, `renderExtra` (au-dessus des champs du modèle), `onSubmit({ values, ...extra })`, props de `FormContainer` reprises.
- 4. `TemplateView` / `TemplateFieldView` ; `hooks/useFormatDay` (date-fns, `fr-CA` / `en-CA`, format `PP`).
- 5. `containers/DevFormEngine/` : route `lazy` ajoutée par `Router.tsx` derrière `import.meta.env.DEV` en ligne ; modèles lus par l'API (le mock en dev), choix par `?template=`, statut en champ du consommateur, vue et JSON des valeurs soumises.
- 6. `structure.md`, `forms.md` (champs disponibles, section « Template forms »), `i18n.md` (`useFormatDay`), `CLAUDE.md` (moteur, banc, `pnpm test`) ; clés `richText.*`, `formEngine.*`, `devFormEngine.*`, `enum.documentStatus`, `validation.url`.
- Vérifications : `pnpm check`, `pnpm lint` (sans avertissement), `pnpm build` (aucune trace du banc ; Tiptap et DOMPurify absents faute de consommateur en production, chunk principal inchangé à 810 kB), vitest 67 tests OK. Banc dans Chrome contre le mock : « Suivi de rencontre » (erreurs requises au bon endroit, combobox triée avec option vide et « Téléphone » archivé masqué, date du jour et bornes, colonne et ligne archivées masquées, gras, liste, retrait imbriqué, lien par le dialogue sans soumettre le formulaire, soumission, vue et JSON) ; modèle client (adresse requise sauf l'appartement, ids pointés). Aucune erreur en console.

Écarts :

- Lint : les tests de `form-engine/` peuvent importer `api/` (zone ciblée sur `!(*.test)`) pour convertir le seed ; le code du moteur reste fermé à `api/`.
- Les nouveaux `Controlled*` prennent `FieldPath<T>`, pas `FieldPathByValue` : sur les valeurs récursives du moteur, `FieldPathByValue` donne `never`. Le moteur type ses chemins par une conversion unique (`pathOf`).
- Titres : `headerLevel` 1 rendu en `h2` (et ainsi de suite) : la page porte le `h1`.
- Libellé du tableau affiché (l'ancienne app ne l'affichait ni en saisie ni à l'impression), comme celui de l'adresse.
- Grilles : colonnes empilées sous `md` (l'ancienne app gardait les colonnes à toute largeur).
- Code postal ≤ 7 : attribut natif seulement, pas de règle de schéma (le serveur n'en a pas ; une ancienne valeur plus longue bloquerait l'enregistrement).
- Lien du texte riche : dialogue de formulaire (adresse `http(s)` ou `mailto`, vide = retirer) au lieu de `window.prompt`.
- Lecture : le texte riche passe par `fromQuillHtml` avant l'assainissement (listes Quill imbriquées, numérotation correcte).
- `jsdom` ajouté en dépendance de dev (environnement par fichier, `// @vitest-environment jsdom`), pour les tests du texte riche.

Reports :

- Poids du chunk Tiptap (~130 kB gzip au spike) : à mesurer au premier consommateur en production (étape 4 : notes du client).
- `autoFocus` d'un champ dans `useFormDialog` sans effet : le piège de focus du `Dialog` garde le focus sur le papier (vu sur le dialogue de lien) ; à corriger dans `useFormDialog` à l'étape 4 (dialogue de reconnexion probablement touché aussi).
- Contenus collés hors barre en production (spike) : toujours à vérifier avant de figer les extensions.
- Messages de bornes de date sans la borne (« Date trop ancienne ») : les sélecteurs natifs bloquent déjà la saisie hors bornes ; à enrichir si besoin.
- Adresse vide en lecture : deux lignes vides ; la fiche client (étape 4) décidera de « N/D ».

## Backend

Points relevés à cette étape : voir [`backend.md`](backend.md) (repère `[3]`).

## Journal des décisions

| Date | Décision | Raison |
|---|---|---|
| 2026-10-25 | Le moteur prend en charge le formulaire entier (`<TemplateForm>` : `FormContainer`, schéma, défauts, contrôles) ; le consommateur n'apporte que ses champs hors modèle (statut, date, client) et leur bout de schéma | 5 consommateurs : sans ça, chacun refait le même montage ; le sélecteur de client (API) reste hors du moteur, frontières de l'étape 1 intactes |
| 2026-10-25 | Valeurs du modèle toujours sous `values` dans le formulaire ; le client fait la correspondance | Pas de paramètre de préfixe ; le client et le document passent par le même chemin |
| 2026-10-25 | Validation : yup généré depuis le modèle, sans spike (🔬 retiré) | `FormContainer` repose sur yup ; les `rules` de react-hook-form donneraient deux systèmes et un schéma non testable en TS pur |
| 2026-10-25 | Brouillons validés comme les documents complétés | Le serveur (et le mock) exigent `required` quel que soit le statut : relâcher côté front donnerait des 400 ; correction consignée dans `backend.md` |
| 2026-10-25 | Texte riche : stockage HTML ; spike Tiptap contre Quill 2, Lexical écarté ; DOMPurify à l'affichage | Base figée contenant du HTML Quill ; Quill 2 garantit la compatibilité, Tiptap s'intègre mieux ; Lexical est pensé pour JSON |
| 2026-10-25 | Date : `<TextField type="date">` natif, pas MUI X | Valeur déjà en `YYYY-MM-DD` (`DateOnly`), `min` / `max` natifs, aucune dépendance ; format affiché selon la langue du navigateur, accepté |
| 2026-10-25 | Bogues de l'ancien moteur corrigés (liste du périmètre) ; choix archivés : comportement conservé, désactivés aussi dans la combobox | Aucun ne touche le contrat serveur ; la checkbox-list requise est plus stricte côté front seulement |
| 2026-10-25 | Combobox : tri alphabétique conservé | Choix utilisateur : identique à l'ancienne app |
| 2026-10-25 | Lignes et colonnes de tableau archivées : masquées comme avant, données comprises ; seul le décalage de la colonne 0 est corrigé | Choix utilisateur : identique à l'ancienne app ; les valeurs repartent intactes |
| 2026-10-25 | Un seul `<TemplateView>` pour la consultation et l'impression | Une saisie désactivée est peu lisible et l'impression demanderait de toute façon un rendu à part ; la mise en page d'impression relève de l'étape 9 |
| 2026-10-25 | Banc d'essai `/dev/form-engine`, dev seulement | Aucun consommateur avant l'étape 4 ; base de l'aperçu de l'éditeur (étape 8) |
| 2026-10-25 | Tests : vitest sur la partie TS pure ; pas de Testing Library | Le rendu est vérifié sur le banc d'essai ; à revoir quand l'éditeur (étape 8) apportera de la logique d'interaction |
| 2026-10-25 | Texte riche : **Tiptap** (spike contre Quill 2) ; HTML standard en sortie, conversion des listes Quill 1 à l'entrée | Les deux relisent tout le HTML Quill 1 de la barre ; Quill 2 écrit soit un format propre (`<ol><li data-list="bullet">`, CSS Quill requis), soit, par `getSemanticHTML`, un HTML où chaque espace devient `&nbsp;` (plus de retour à la ligne), sans correctif à attendre : aucune version de `quill` depuis janvier 2025. Coût de Tiptap : ~30 lignes de conversion testables, +65 kB gzip dans un chunk paresseux |
| 2026-10-25 | Tests de `form-engine/` autorisés à importer `api/` (zone de lint ciblée hors `*.test`) | Tester sur les vrais modèles du seed, convertis par le module d'API, plutôt que sur une copie à la main ; le code du moteur reste fermé |
| 2026-10-25 | `Controlled*` génériques typés `FieldPath<T>` | `FieldPathByValue` vaut `never` sur les valeurs récursives du moteur ; cohérent avec les champs existants |
| 2026-10-25 | Requis = non blanc (test `trim`), sans transformer la valeur | Règle du serveur (`isEmpty`) ; un `.trim()` yup modifierait le texte enregistré |
| 2026-10-25 | Défauts : valeur absente → défaut ; `null` gardé pour une date, remplacé ailleurs ; adresse et tableau partiels complétés | Une date vide enregistrée ne doit pas devenir « aujourd'hui » à l'édition ; les anciens documents ont des valeurs partielles |
| 2026-10-25 | Éditeur : émet seulement sur une saisie, `''` quand il n'y a pas de texte ; valeur changée de l'extérieur rechargée | Un contenu Quill non modifié reste tel quel (formulaire non sale) ; la saisie rapide (6) réinitialise le formulaire |
| 2026-10-25 | `headerLevel` n rendu en `h(n+1)` ; libellés du tableau et de l'adresse affichés ; colonnes empilées sous `md` | Hiérarchie de la page (un seul `h1`) ; lisibilité ; écrans étroits |
| 2026-10-25 | Code postal ≤ 7 : attribut natif seulement | Aucune règle serveur ; une règle de schéma bloquerait les anciennes valeurs plus longues |
| 2026-10-25 | `TemplateForm` : `extraSchema` / `extraValues` / `renderExtra`, données `{ values, ...extra }` | Emplacement prévu au brainstorm, typé par le schéma du consommateur |
| 2026-10-25 | Banc : modèles lus par l'API (mock en dev), `?template=` | Aucun import du mock dans `containers/` ; un rechargement garde le modèle |
