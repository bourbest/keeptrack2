# Convention Playwright pour Claude

Cette convention s’applique chaque fois que tu crées, modifies ou débogues un test d’interface dans ce projet. Tu vérifies l’interface en écrivant et en lançant des tests Playwright, pas en inspectant le navigateur à la main.

## 1. Principes

1. **Le test est le livrable.** Tout parcours vérifié une fois devient un test rejouable dans le repo.
2. **Le texte avant l’image.** Lis la sortie du terminal, les messages d’erreur et l’arbre d’accessibilité avant toute capture d’écran. Une capture coûte plus de 1 000 tokens et reste dans le contexte.
3. **Un test, un comportement.** Chaque test vérifie une seule chose qu’un utilisateur ferait ou verrait.
4. **Déterministe ou rien.** Un test qui passe « parfois » est un bug à corriger, pas à relancer.

## 2. Organisation et nommage

- Les tests vivent dans `tests/e2e/`, un fichier par fonctionnalité : `connexion.spec.ts`, `panier.spec.ts`.
- Regroupe avec `test.describe('<fonctionnalité>')`.
- Le titre du test décrit le comportement attendu du point de vue de l’utilisateur : `'affiche une erreur si le courriel est invalide'`, jamais `'test 1'` ou `'vérifie le formulaire'`.
- Structure chaque test en trois blocs séparés par une ligne vide : préparation, action, vérification.
- L’exemple ci-dessous montre la structure d’un test isolé ; dès qu’une page est réutilisée, passe par un Page Object (section 3).
- Les parcours répétés (connexion, navigation vers une page) vont dans des Page Objects (section 3), pas copiés d’un test à l’autre.

```ts
test.describe('Connexion', () => {
  test('affiche une erreur si le mot de passe est vide', async ({ page }) => {
    await page.goto('/connexion')

    await page.getByLabel('Courriel').fill('test@exemple.com')
    await page.getByRole('button', { name: 'Se connecter' }).click()

    await expect(page.getByRole('alert')).toHaveText('Le mot de passe est requis')
  })
})
```

## 3. Page Objects

Toute page ou tout composant utilisé par deux tests ou plus a un Page Object. Quand l’interface change, seul le Page Object est modifié, pas les tests.

**Emplacement et nommage.** Un fichier par page ou composant majeur dans `tests/e2e/pages/`, nommé `Page<Nom>.ts` (`PageConnexion.ts`, `PagePanier.ts`). Un composant partagé entre plusieurs pages (menu, modale) a sa propre classe, réutilisée par composition.

**Ce qu’un Page Object contient :**

- Les locators de la page, déclarés comme propriétés `readonly`, en suivant l’ordre de priorité des sélecteurs (section 4). C’est le seul endroit où ces sélecteurs sont écrits.
- Des méthodes d’action nommées selon l’intention de l’utilisateur : `seConnecter()`, `ajouterAuPanier(produit)`, pas `cliquerBouton()` ni `remplirChamp1()`.
- Une méthode `ouvrir()` qui navigue vers la page.

**Ce qu’un Page Object ne contient pas :**

- Aucune assertion `expect()`. Les vérifications restent dans les tests, pour qu’on sache ce que chaque test prouve en le lisant.
- Aucune donnée de test en dur : les valeurs sont passées en paramètres.
- Aucune logique conditionnelle complexe ni attente fixe.

**Injection par fixture.** Les Page Objects sont fournis aux tests par une fixture Playwright, jamais instanciés avec `new` dans les tests. Les tests importent `test` et `expect` depuis `tests/e2e/fixtures.ts`, pas depuis `@playwright/test`.

```ts
// tests/e2e/pages/PageConnexion.ts
import type { Page } from '@playwright/test'

export class PageConnexion {
  readonly courriel
  readonly motDePasse
  readonly boutonConnexion
  readonly erreur

  constructor(private readonly page: Page) {
    this.courriel = page.getByLabel('Courriel')
    this.motDePasse = page.getByLabel('Mot de passe')
    this.boutonConnexion = page.getByRole('button', { name: 'Se connecter' })
    this.erreur = page.getByRole('alert')
  }

  async ouvrir() {
    await this.page.goto('/connexion')
  }

  async seConnecter(courriel: string, motDePasse: string) {
    await this.courriel.fill(courriel)
    await this.motDePasse.fill(motDePasse)
    await this.boutonConnexion.click()
  }
}
```

```ts
// tests/e2e/fixtures.ts
import { test as base } from '@playwright/test'
import { PageConnexion } from './pages/PageConnexion'

type Pages = { pageConnexion: PageConnexion }

export const test = base.extend<Pages>({
  pageConnexion: async ({ page }, use) => {
    await use(new PageConnexion(page))
  },
})

export { expect } from '@playwright/test'
```

```ts
// tests/e2e/connexion.spec.ts
import { test, expect } from './fixtures'

test('affiche une erreur si le mot de passe est vide', async ({ pageConnexion }) => {
  await pageConnexion.ouvrir()

  await pageConnexion.seConnecter('test@exemple.com', '')

  await expect(pageConnexion.erreur).toHaveText('Le mot de passe est requis')
})
```

**Quand l’interface change.** Commence par modifier le Page Object concerné et relance tous les tests qui l’utilisent. Ne modifie un test que si le comportement attendu a changé, pas seulement l’interface. Si une modification t’oblige à toucher plusieurs tests pour un simple changement d’interface, c’est le signe qu’un sélecteur ou un parcours manque dans un Page Object : ajoute-le.

**Pas d’abstraction prématurée.** Une page utilisée par un seul test peut rester sans Page Object. Crée-le dès qu’un deuxième test en a besoin, et migre le premier test au passage.

## 4. Sélecteurs

Les sélecteurs sont écrits dans les Page Objects quand ils existent, jamais répétés dans les tests. Utilise-les dans cet ordre de priorité :

1. `getByRole()` avec le nom accessible : `getByRole('button', { name: 'Enregistrer' })`.
2. `getByLabel()` pour les champs de formulaire.
3. `getByText()` pour du contenu non interactif.
4. `getByTestId()` quand aucun des précédents n’est stable ou unique.

Interdits : sélecteurs CSS basés sur des classes de style (`.btn-primary`), sélecteurs XPath, sélecteurs positionnels (`nth-child`, `.first()` sans raison). Si un élément n’a pas de rôle ou de libellé accessible, ajoute un `data-testid` dans le code source plutôt que de contourner avec un sélecteur fragile, et signale-le.

## 5. Assertions et attentes

- Utilise uniquement les assertions « web-first » qui attendent automatiquement : `await expect(locator).toBeVisible()`, `toHaveText()`, `toHaveURL()`, `toHaveValue()`, `toHaveCount()`.
- N’utilise jamais `page.waitForTimeout()`. Pour attendre une requête, utilise `page.waitForResponse()` ; pour attendre un état, une assertion.
- N’écris pas `expect(await locator.isVisible()).toBe(true)` : ça n’attend pas et rend le test instable.
- Chaque test contient au moins une assertion sur un résultat visible par l’utilisateur. Un test qui ne fait que cliquer ne prouve rien.
- Préfère des assertions précises (`toHaveText('3 articles')`) à des assertions vagues (`toBeVisible()` sur un conteneur).

## 6. Données, état et isolation

- Chaque test est indépendant : il ne dépend ni de l’ordre d’exécution, ni de l’état laissé par un autre test.
- Crée les données nécessaires dans le test ou dans une fixture, via l’API si possible plutôt que par l’interface.
- Pour l’authentification, utilise `storageState` généré dans un projet `setup`, au lieu de te reconnecter dans chaque test.
- Utilise uniquement des données fictives (`test@exemple.com`, « Client Test »). N’utilise jamais de données réelles de clients, d’employés, d’identifiants ou de secrets, ni dans les tests, ni dans les fixtures, ni dans les captures de référence.
- Les secrets nécessaires (comptes de test) viennent de variables d’environnement, jamais écrits en dur.
- Pour isoler l’interface d’un backend instable, simule les réponses avec `page.route()`.

## 7. Tests visuels

- Pour vérifier l’apparence, utilise `await expect(page).toHaveScreenshot('nom.png')` ou sur un locator précis. La comparaison se fait côté machine : tu n’as pas besoin de regarder l’image.
- Cible le plus petit élément pertinent plutôt que la page entière.
- Masque les zones variables (dates, avatars, animations) avec l’option `mask` et désactive les animations (`animations: 'disabled'`).
- Ne mets à jour les captures de référence (`--update-snapshots`) que si le changement visuel est voulu, et dis-le explicitement dans ton résumé.

## 8. Exécution et lecture des résultats

- Lance les tests ciblés, pas toute la suite : `npx playwright test tests/e2e/panier.spec.ts` ou `-g "<titre>"`.
- Utilise un reporter compact : `--reporter=line`. Ne lance pas le rapport HTML (`show-report`).
- Lance d’abord sur un seul navigateur (`--project=chromium`), puis sur tous seulement quand le test passe.
- Pour vérifier la stabilité d’un nouveau test : `--repeat-each=5`. Il doit passer 5 fois sur 5.
- Ne colle pas la sortie complète dans ton raisonnement : garde le nombre de tests passés, échoués, et les messages d’erreur.

## 9. Débogage quand un test échoue

Suis cet ordre, et ne passe à l’étape suivante que si la précédente n’a pas suffi :

1. Lis le message d’erreur et la ligne qui échoue dans la sortie du terminal.
2. Vérifie le code source du composant concerné (libellé, rôle, logique).
3. Ajoute temporairement `console.log(await locator.textContent())` ou inspecte l’arbre d’accessibilité avec `page.accessibility.snapshot()` sur l’élément ciblé.
4. Ouvre la trace (`--trace on`) et lis-en les étapes et les erreurs réseau.
5. En dernier recours seulement, regarde une capture d’écran, ciblée sur la zone en cause.

Quand tu trouves la cause, corrige le code ou le test, puis relance. Ne contourne jamais un échec en ajoutant une attente, un `test.skip()`, un `retry` ou en affaiblissant une assertion sans me le signaler.

## 10. Anti-patterns interdits

- `page.waitForTimeout()` et toute attente à durée fixe.
- Sélecteurs CSS de style, XPath ou positionnels.
- Tests qui dépendent d’un autre test ou de l’ordre d’exécution.
- `test.only` laissé dans le code.
- Assertions dans un Page Object, ou sélecteurs dupliqués dans les tests alors qu’un Page Object existe.
- Instancier un Page Object avec `new` dans un test au lieu de passer par la fixture.
- Assertions supprimées ou affaiblies pour faire passer un test.
- Captures d’écran prises pour « voir ce qui se passe » avant d’avoir lu l’erreur.
- Données réelles ou secrets écrits dans les tests.
- Code commenté ou `console.log` de débogage laissés après correction.

## 11. Checklist avant de considérer un test terminé

- [ ] Le titre décrit le comportement attendu.
- [ ] Les sélecteurs suivent l’ordre de priorité de la section 4.
- [ ] Les pages réutilisées passent par un Page Object injecté par fixture, sans assertion dedans.
- [ ] Il y a au moins une assertion précise sur un résultat visible.
- [ ] Aucun `waitForTimeout`, `test.only` ni log de débogage.
- [ ] Le test passe seul et avec `--repeat-each=5`.
- [ ] Les données sont fictives et les secrets viennent de l’environnement.
- [ ] Toute capture de référence mise à jour est signalée dans le résumé.

## 12. Fondation

**Lancer.** `pnpm test:e2e` (= `playwright test`), ou `pnpm exec playwright test tests/e2e/<fichier>.spec.ts --project=chromium --reporter=line`. Chromium seulement. Le `webServer` reconstruit l’application à chaque lancement, sans cache (`pnpm build:e2e` : mode `e2e`, `.env.e2e`, dans `dist-e2e/`, ~5 s), puis la sert par `vite preview` (`pnpm preview:e2e`, port 4180, `--strictPort`, jamais réutilisé). Ce build groupé est un build de développement (`NODE_ENV=development` dans `.env.e2e` : `import.meta.env.DEV` vrai) : l’API est le mock MSW (`VITE_API_MOCK=true`, son service worker est émis dans le build) et le banc d’essai du moteur de formulaires est présent ; `dist/` (production) n’est pas touché. Un contexte neuf y démarre bien plus vite que sur le serveur de développement (~250 modules non groupés). `vite preview` ne compresse pas (plugin `uncompressedPreview`, `vite.config.ts`) : le gzip à la volée, sur un seul fil, doublait le démarrage sous tous les workers. Itération rapide sur le serveur de développement : `E2E_DEV_SERVER=1 pnpm test:e2e …` (PowerShell : `$env:E2E_DEV_SERVER=1`) démarre `pnpm dev` (port 5173) ou réutilise celui qui tourne (hors CI) ; plus lent sous tous les workers, à réserver à quelques specs. Contre le vrai serveur : `pnpm test:e2e:server [fichiers] [options]` (voir « Mode serveur »). Navigateurs : `pnpm exec playwright install chromium`. Délais par défaut de Playwright (5 s par assertion, 30 s par test) : un test qui les dépasse a un vrai problème, ne pas les relever.

**Authentification.** Le projet `setup` (`tests/e2e/auth.setup.ts`) se connecte une fois par `PageConnexion` avec `E2E_USERNAME` / `E2E_PASSWORD`, à défaut le compte fictif du seed (`admin` / `ok`), et écrit `tests/e2e/.auth/admin.json` (ignoré par git, chemin dans `auth-file.ts`). Le projet `chromium` en dépend et part de cette session (admin : tous les droits). Test sans session : `test.use({ storageState: { cookies: [], origins: [] } })` dans son `describe` (exemple dans `navigation.spec.ts`).

**Français forcé.** `locale: 'fr-CA'` dans la config, et la fixture `context` pose `i18nextLng=fr` dans le localStorage s’il est absent (i18next le lit avant la langue du navigateur). Un test peut donc changer de langue.

**Isolation du mock.** La base du mock vit dans le localStorage (`keeptrack.mock-db.v*`) ; le `setup` la retire avant d’écrire le `storageState`, qui ne garde que les sessions (`keeptrack.session`, `keeptrack.mock-session`) et la langue. Au chargement, l’application relit l’utilisateur (`GET /me`) : un test peut altérer la session gardée par `page.addInitScript` (droits périmés, voir `connexion.spec.ts`). Chaque test (nouveau contexte) repart donc du seed : il peut créer, archiver, supprimer sans gêner les autres, en parallèle comme en `--repeat-each`. Ce seed est généré une fois par worker (fixture de worker `seedMock`, `createSeed()` sous Node) et écrit dans le localStorage de chaque contexte neuf (`DB_STORAGE_KEY`, `addInitScript`) : la page ne charge alors ni faker ni le seed (le mock ne l’importe, dynamiquement, que sans base stockée : `loadDb`, `src/api/mock/db.ts`).

Sous Playwright (`navigator.webdriver`), le mock répond sans sa latence simulée (`src/api/mock/kit.ts`), comme le serveur en local : sous tous les workers, les appels enchaînés d’une page dépassaient parfois les 5 s d’une assertion. Avant le premier test d’un worker, la fixture de worker automatique `echauffement` démarre son navigateur et charge une fois l’application (page de connexion, hors délai des tests) : les démarrages simultanés des navigateurs ralentissaient sinon les premiers tests du lancement.

**Deux modes.** La même suite tourne contre le mock (défaut : `pnpm test:e2e`, `playwright.config.ts`) et contre le vrai serveur (`pnpm test:e2e:server`, `playwright.server.config.ts`, mêmes arguments). Un test lit le mode par l’option de worker `modeApi` (`'mock'` | `'serveur'`) ; ce qui diffère volontairement entre les deux se règle dans un helper ou une fixture, jamais par un `test.skip` :

- Tableurs téléchargés (rapports, export des clients) : le mock répond un CSV, le serveur le xlsx de l’ancien serveur. `tests/e2e/telechargements.ts` : `extensionTableur(modeApi)` (`csv` | `xlsx`) pour le nom attendu, `lireTableur(telechargement)` (selon l’extension : découpage du CSV ou première feuille lue par `exceljs`) donne `entete` (cellules de la ligne 1) et `nombreDeLignes` (en-tête comprise).
- Fin de session : la fixture `expirerLaSession()` retire la session comme le ferait le serveur (mock : `keeptrack.mock-session` vidée ; serveur : cookie `KT-Auth` retiré, une fois le réseau au repos, sinon une réponse en route, `GET /me` au démarrage, le réémet). Tout appel suivant répond 401 ; recharger ensuite la page (`ouvrir()`) : ses appels attendent la reconnexion, alors qu’un appel encore en route sur la page ouverte ouvrirait le dialogue à un moment imprévisible (voir `connexion.spec.ts`). Les entrées « Simuler l’expiration de la session » et « Réinitialiser les données mock » du menu n’existent qu’avec le mock : aucun test ne s’en sert.

**Mode serveur.** Le `globalSetup` (`tests/e2e/server/global-setup.ts`) construit le front avec le mock coupé (`pnpm build:e2e:server` : mode `e2e-server`, `.env.e2e-server`, build de développement comme `.env.e2e`, dans `dist-e2e-server/`), puis lance un `mongod` 4.0.28 pour le lancement (`mongodb-memory-server`, comme les tests du serveur) et y crée la base de chaque worker (`keeptrack_e2e_<parallelIndex>`, initdb : index, révisions) avant le premier test (faites par chaque worker à son démarrage, ces créations d’index ralentissaient les premiers tests des autres au-delà des 5 s) ; il l’arrête à la fin. Chaque worker démarre **son** serveur dans son processus (fixture de worker `serveurApi`, `tests/e2e/server/api-server.ts` : `buildApp` de `server/`, port libre sur `127.0.0.1`, sa base, `UPLOAD_ROOT` temporaire, `JWT_SECRET` de test commun à tous, `SIGN_IN_RATE_LIMIT=0`, `STATIC_DIR` = `dist-e2e-server/`) ; la fixture `baseURL` pointe sur lui. Au démarrage du worker, le seed du mock est converti une fois (`tests/e2e/server/seed-to-db.ts` : codecs du serveur, ObjectId, Date, valeurs des modèles, `clientId` selon le `clientLink`, `fullName`, un hash bcrypt par mot de passe distinct, formulaire client sans `createdOn` / `modifiedOn` comme initdb). **Avant chaque test** (fixture automatique `seed`) : une fois répondus les appels encore en cours (la dernière écriture d’une page fermée arriverait après ; 5 s au plus), toutes les collections sauf `DbRevision` vidées et remplies du seed, contenus de fichiers supprimés ; rien n’existe côté serveur pour cela (aucune route de test). Le `storageState` du `setup` est réécrit pour l’origine du worker (le localStorage dépend du port, le cookie non). Les fichiers du seed n’ont pas de contenu sur le disque (aucun test ne le lit). Seuls `tests/e2e/` (et sa fixture) importent à la fois `src/` (le seed) et `server/`. Mode mock : `serveurApi` vaut `null`, le serveur n’est jamais chargé.

**Fixtures** (`tests/e2e/fixtures.ts`) : `pageConnexion`, `pageApplication`, `dialogueConfirmation`, `dialogueFormulaire`, `notification`, `dialogueReconnexion`, `pageDocument` ; modules : `pageTableauDeBord`, `pageMotDePasse`, `pageClients`, `pageDossierClient`, `pageFormulaireClient`, `pageComptes`, `pageFormulaireCompte`, `pageDossiersBloques`, `pageModeles`, `pageEditeurModele`, `pageRaccourcis`, `pageFormulaireRaccourci`, `pageRapports`, `pagePurge`, `pageBancMoteurFormulaire`. Un module ajoute sa page à `Pages` et à `base.extend`. Modes : `modeApi` (option de worker), `serveurApi` (worker), `seedMock` (worker), `echauffement` (worker, automatique), `seed` (automatique), `expirerLaSession`.

**Page Objects partagés** (`tests/e2e/pages/`), à composer dans ceux des modules :

- `PageApplication` : l’enveloppe connectée. `navigation`, `menuProfil`, `lienAccueil`, `titre` (le `h1` de la page), `boutonLangue` ; `ouvrir()` (`/`), `allerALAccueil()` (par le logo, sans recharger), `changerDeLangue()` (bascule français / anglais).
- `PageNavigation` : le tiroir. `boutonMenu`, `tiroir`, `lien(libelle)` (porte `aria-current="page"` sur la page courante), `section(titre)` (liste nommée par son titre : « Saisie rapide », « Administration » ; absente si vide) ; `ouvrir()`, `allerA(libelle)`.
- `PageMenuProfil` : `bouton`, `menu`, `changerMotDePasse`, `simulerExpirationSession`, `reinitialiserDonneesMock`, `deconnexion` ; `ouvrir()`, `seDeconnecter()`, `allerAuChangementDeMotDePasse()`, `simulerExpirationDeSession()`, `reinitialiserLesDonneesMock()`.
- `PageConnexion` : `titre`, `nomUtilisateur`, `motDePasse`, `boutonConnexion`, `erreur` (connexion refusée, hors toast) ; `ouvrir()`, `seConnecter(nom, motDePasse)`.
- `PageDialogueConfirmation` (`useConfirmDialog`) : `dialogue` (nommé par son titre), `boutonAnnuler`, `boutonConfirmer(libelle = 'Confirmer')` ; `confirmer(libelle?)`, `annuler()`.
- `PageDialogueFormulaire` (`useFormDialog`) : `dialogue`, `boutonAnnuler`, `champ(libelle)`, `boutonSoumettre(libelle = 'Enregistrer')` ; `soumettre(libelle?)`, `annuler()`.
- `PageNotification` (toast de `SnackbarHost`) : `message`, `boutonFermer` ; `fermer()`.
- `PageReconnexion` (dialogue « Session expirée » ouvert par un 401) : `dialogue`, `message`, `motDePasse`, `boutonReconnexion`, `boutonAnnuler`, `lienDeconnexion`, `erreur` ; `seReconnecter(motDePasse)`, `annuler()`, `seDeconnecter()`.
- `PageListe` (`ListFilters` + `TableCard`, sans fixture : `new PageListe(page | racine, { recherche, vue })` dans le Page Object du module) : `recherche`, `boutonEffacerRecherche`, `vue`, `boutonActifs`, `boutonArchives`, `tableau`, `lignes` (corps seulement), `boutonPageSuivante`, `boutonPagePrecedente`, `ligne(texte)`, `caseACocher(libelle)` ; `rechercher(texte)`, `effacerRecherche()`, `afficherArchives()`, `afficherActifs()`, `cocher(libelle)`, `allerPageSuivante()`, `allerPagePrecedente()`.
- `PageChampsModele` (sans fixture : `new PageChampsModele(page, racine)` dans le Page Object qui affiche un formulaire du moteur) : les champs que `TemplateForm` génère, par libellé exact, pour tout modèle. `champ(libelle)` (texte court, zone de texte, texte riche, partie d’adresse, cellule de tableau « <ligne> — <colonne> » ; la première colonne d’un tableau porte les libellés des lignes), `liste(libelle)`, `option(libelle)`, `groupe(libelle)` (boutons radio, cases à cocher, adresse, date), `boutonRadio(groupe, option)`, `caseACocher(libelle)` ; `remplir(libelle, valeur)`, `choisirDansListe(libelle, option)`, `choisirOption(groupe, option)`, `cocher(libelle)`, `saisirDate(libelle, 'AAAA-MM-JJ')`, `viderPartieDeDate(libelle, 'Année' | 'Mois' | 'Jour')` (date incomplète), `effacerDate(libelle)`. Les erreurs de validation se lisent par `toHaveAccessibleDescription` sur le champ (texte, texte riche, liste, date) ou `toContainText` sur le groupe (boutons radio, cases à cocher).
- `PageDocument` (nouveau document, `/documents/:id` en édition ou en lecture seule, saisie rapide `/fill-form/:formId`) : `principal`, `statut` (groupe « Statut »), `boutonEnregistrer`, `boutonAnnuler`, `boutonReinitialiser` (saisie rapide), `lienRetour`, `avisLectureSeule`, `auteur` (lecture seule), `client` (recherche de la saisie rapide), `lienClient(nomComplet)` ; reprend les locators et actions de `PageChampsModele` (mêmes noms, sauf `viderPartieDeDate`) ; `ouvrir(id)`, `choisirStatut(libelle)`, `choisirClient(recherche, nomComplet)`, `enregistrer()`, `annuler()`, `reinitialiser()`, `retourner()`, `ouvrirDossierClient(nomComplet)`.

**Module Clients** : `PageClients` (liste), `PageDossierClient` (dossier, liens, impression ; compose `notes` = `PageNotesClient`, `documents` = `PageDocumentsClient`, `fichiers` = `PageFichiersClient`, ce dernier choisit les fichiers par l’événement `filechooser`), `PageFormulaireClient` (création et modification). Les identifiants et noms du seed utilisés sont commentés en tête des specs `client*.spec.ts`. Éviter `page.goto` en cours de test quand un lien de l’application y mène : un rechargement redémarre l’application et, sous 12 workers, rapproche le test du délai de 30 s.

**Module Documents** (`documents.spec.ts`) : `PageDocument` seul ; on y arrive par le dossier client (`notes.creerNote()`, `documents.creerDocument(modele)`, `documents.ouvrirDocument(modele)`), le tableau de bord (`ouvrirBrouillon`), les raccourcis de saisie rapide du tiroir, ou `ouvrir(id)` en début de test. Seed commenté en tête de la spec.

**Module Comptes** : `PageComptes` (liste : recherche, vue, archivage, restauration, liens vers un compte et ses dossiers bloqués), `PageFormulaireCompte` (création et modification ; `droit(libelle)` : la case d’un droit, dont le nom commence par son libellé), `PageDossiersBloques` (liste, blocage par le dialogue de recherche, déblocage). Seed commenté en tête des specs `compte*.spec.ts`.

**Module Modèles** : `PageModeles` (liste : recherche, vue, `puceSysteme(nom)`, archivage, restauration, `creerModele()`, `ouvrirModele(nom)`), `PageEditeurModele` (éditeur, `ouvrir(id)` / `ouvrirCreation()` ; pas de `h1` : attendre `nom`). Canevas : `controle(type)` (tuile de la palette ; un clic l’ajoute à la fin de la section sélectionnée), `section(n)` (groupe « Section n · … »), `champsDeLaSection(n)` (éléments de liste, dans l’ordre), `champ(type, libelle)` (« <type> · <libellé> »), `verrouChamp` ; les déplacements passent par les menus et boutons (`agirSurChamp(libelle, action)`, `monterSection`, `descendreSection`, `supprimerSection`), pas par le glisser-déposer. Attributs : `titreAttributs`, `attribut`, `nombreAttribut`, `caseAttribut`, `listeAttribut`, `groupe`, `option(n)` / `champOption` / `caseOption` (groupe « Option n ») ; `onglet(libelle)` (son nom finit par « Contient des erreurs » en cas d’erreur), `boutonRadio` des propriétés, `valider()` et `consultation` de l’aperçu, dont les champs se lisent par `PageDocument`. `PageDocumentsClient` : `ouvrirChoixDuModele()`, `optionModele(nom)`. Seed commenté en tête des specs `modele*.spec.ts`.

**Module Raccourcis** (`raccourcis.spec.ts`) : `PageRaccourcis` (liste dans l’ordre du serveur, `ligne(libelleFrancais)`, `ouvrirRaccourci(libelle)`, `creerRaccourci()`, `cocher(...)`, `toutSelectionner()`, `supprimer()`, `etatVide`), `PageFormulaireRaccourci` (création et modification : `modele`, `listeModeles`, `optionsModeles`, `optionModele(nom)`, `libelleFrancais`, `libelleAnglais` ; `ouvrir(id)`, `choisirModele(nom)`, `remplir(modele, francais, anglais)`, `enregistrer()`, `annuler()`). L’effet sur le tiroir se lit par `navigation.section('Saisie rapide')` et `navigation.lien(libelle)`. Seed commenté en tête de la spec.

**Module Rapports** (`rapports.spec.ts`) : `PageRapports` (`modele`, `listeModeles`, `optionsModeles`, `optionModele(nom)`, `du` / `au` (groupes des dates, leur texte commence par `AAAA-MM-JJ`), `caseExclureBrouillons`, `boutonGenerer` ; `ouvrir()`, `choisirModele(nom)`, `saisirPeriode(du, au)`, `effacerPeriode()`, `exclureLesBrouillons()`, `demanderLaGeneration()` (formulaire invalide), `generer()` (renvoie le `Download`)). Le fichier se lit par `lireTableur` (CSV du mock, xlsx du serveur, voir « Deux modes »). Périodes hors des dates relatives du seed : assez larges pour tout contenir, ou dans le futur. Seed commenté en tête de la spec.

**Module Purge** (`purge.spec.ts`) : `PagePurge` (`liste` (`PageListe`), `compte` (« N dossiers de plus de 7 ans à supprimer »), `etatVide`, `boutonSupprimer`, `ligne(nomComplet)` ; `ouvrir()`, `supprimerDefinitivement()` (ouvre la confirmation, à valider par `dialogueConfirmation.confirmer('Supprimer définitivement')`), `ouvrirDossier(nomComplet)`). La purge vide la liste du contexte : l’effet sur les clients se lit par `PageClients`. Seed commenté en tête de la spec.

**Module Banc d’essai du moteur de formulaires** (`moteur-formulaire.spec.ts`, `/dev/form-engine`, builds de développement seulement : le `beforeEach` attend le titre du banc ou « Page introuvable » et saute la spec avec sa raison dans le second cas) : `PageBancMoteurFormulaire` (`champs` (`PageChampsModele`), `modele`, `statut` (liste, modèles à brouillons seulement), `boutonValider`, `aucuneSoumission`, `valeursSoumises` (région « Valeurs soumises », vue en lecture seule), `titreValeursSoumises` (« Valeurs soumises · <statut> »), `titresValeursSoumises` (tous ses titres : les libellés des valeurs n’en sont pas), `titreDuModele(titre, niveau)`, `tableauValeursSoumises(libelle)` (tableau nommé par son libellé) ; `ouvrir(modeleId)`, `choisirModele(nom)` (sans recharger), `valider()`). Rien n’est enregistré. Couvre le rendu et l’interaction du moteur (lecture seule par type, titres sous la carte, valeurs par défaut, choix requis, date incomplète, longueur maximum, tableau archivé, adresse requise, langue des libellés) ; les règles purement logiques restent dans `template-schema.test.ts`. Seed commenté en tête de la spec.

Les devtools TanStack Query ne s’affichent pas sous Playwright (`navigator.webdriver`) : leur bouton flottant masquait la pagination.
