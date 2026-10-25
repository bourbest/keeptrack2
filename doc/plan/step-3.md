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
