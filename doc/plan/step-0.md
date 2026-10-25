# Étape 0 — Fondations

[← plan](../../plan.md)

Layout, routing, auth mock, i18n, `http`, garde par droit, toasts, page d'erreur. Brainstorm le 2026-10-24, réalisation le 2026-10-25 (après 0.5 et 0.6). Avant : coquille, login mock, `http`, toasts (un seul à la fois), `ErrorPage`, boundary. Sous-étapes :

1. Droits : type `Permission` (`clientFiles.access`, `clientFiles.readContent`, `clientFiles.purge`, `formTemplates.manage`, `reports.generate`, `accounts.manage`), `User.permissions`, hook `usePermissions()` / `hasPermission`. Prédicats nommés pour les règles contextuelles (contenu des dossiers, propriété d'un document) au fil des étapes concernées.
2. Mock d'auth : profils par nom d'utilisateur — `admin` (tout), `intervenant` (`clientFiles.access` + `clientFiles.readContent`), `saisie` (aucun droit), `desactive` (erreur « compte désactivé »), tout autre nom = tous les droits. Moyen de faire expirer la session (401) pour tester la reconnexion.
3. Garde : `<RequirePermission permission>` en layout route ; refus = `ErrorPage` (403) rendue sur place dans la coquille, URL conservée.
4. Erreurs de page : 403/404 d'une requête de page → `throwOnError` + `errorElement` de route → `ErrorPage` sur place ; route inconnue → même page (404). 5xx / réseau → `ErrorAlert` dans la page avec « Réessayer ». Erreurs de formulaire inchangées (inline). Pas de route `/error/:code`.
5. Session expirée : un 401 sur n'importe quel appel ouvre une modale de reconnexion verrouillée sur l'utilisateur courant (lien « Ce n'est pas moi / se déconnecter ») ; appels concurrents en attente de la même modale ; l'appel échoué est rejoué après reconnexion ; Annuler = déconnexion → `/login`.
6. Toasts : `SnackbarProvider` maison conservé (pas de lib), message seul ; appelable hors React pour le `MutationCache` : `meta.success` (message de succès) et toast d'erreur automatique pour les mutations hors formulaire.
7. Navigation : section sans titre (Tableau de bord, Clients, Rapports), « Saisie rapide » (raccourcis, alimentée à l'étape 6), « Administration » (Modèles, Raccourcis, Comptes, Purge) ; liens filtrés par droit, section vide masquée. L'accueil devient le tableau de bord ; mot de passe dans le menu profil.
8. Clés i18n fr/en (droits, erreurs, reconnexion, nav).

Réalisé (2026-10-25) :
- Revue de l'existant selon 0.5 / 0.6 : chemins en dur (`/`, `/login`) remplacés par des constructeurs ; `RouteObject[]` par feature ; effets inline d'`I18nProvider` et `HideBootSplash` extraits dans des hooks (`*-hooks.ts`) ; `login` lève une `TranslatedError` au lieu de renvoyer `false`.
- Une feature par dossier de `containers/` avec `<feature>-routes.tsx` (routes + chemins) ; pages des étapes suivantes en attente (« Page à venir »), pour tester gardes et nav. `Home` → `Dashboard` ; mot de passe : `/profile/password`.
- 401 : `withSession` (`src/api/session.ts`) enveloppe `http` et les mocks authentifiés (`mockAuthenticatedResponse`) ; `ReauthenticationHandler` enregistre la modale (non fermable au clic extérieur : option `dismissible` d'`openDialog`). Test : menu profil → « Simuler l'expiration de la session » (deux appels concurrents, toast « Session valide »).
- Toasts : store module + `useSyncExternalStore` (`src/providers/snackbar.ts`, `showSnackbar`) rendu par `SnackbarHost` ; plus de contexte. `MutationCache` dans `src/api/query-client.ts` : `meta.success` (clé i18n), toast d'erreur sauf `meta.inlineError` et 401.
- Erreurs de page : `isPageError` (`throwOnError`), `RouteErrorPage` (`errorElement` sous la coquille, réinitialise l'error boundary de TanStack) ; `ErrorAlert` `onRetry` ; « Recharger » masqué pour 403 / 404.
- Conventions : `errors.md`, `permissions.md`, `feedback.md`.
- Non vérifié : test manuel dans le navigateur (profils, garde, 404, reconnexion).
- Reporté à l'étape 12 : l'appel de login réel ne doit pas passer par `withSession` (un 401 = mauvais mot de passe ; sinon la modale attendrait sa propre reconnexion).

Droits par route (référence pour les étapes suivantes) :
| Route | Droit |
|---|---|
| tableau de bord, mot de passe, saisie rapide, document (`client-documents/:id`) | aucun (API : propres documents seulement sans `clientFiles.readContent`) |
| clients (liste, fiche, édition, nouveau document, liens), **impression** | `clientFiles.access` ; notes/documents visibles avec `clientFiles.readContent` |
| purge | `clientFiles.purge` |
| revue des fichiers téléversés | `clientFiles.readContent` |
| modèles, **raccourcis** | `formTemplates.manage` |
| comptes, dossiers bloqués | `accounts.manage` |
| rapports | `reports.generate` |

## Journal des décisions

| Date | Décision | Raison |
|---|---|---|
| 2026-10-24 | Fiche client statique existante renommée `Examples` (exemple de patterns, pas un module métier) | La fiche client sera dynamique comme l'ancienne |
| 2026-10-24 | Design system copié d'Iceberg.Common retiré (avec `Examples`) ; MUI 9 brut + thème « Fresh » écrit de zéro (cyan `#0284c7`/`#06b6d4`, teal `#0d9488`/`#14b8a6`, Inter, typo compacte) ; formulaires, dialogs, pipeline d'erreurs et coquille réécrits en version minimale | ~300 fichiers non maîtrisés, conçus pour un autre domaine, bloquants pour la migration MUI 9 ; seuls ces 4 blocs avaient de la valeur |
| 2026-10-24 | Primary/secondary clairs en teinte 600 plutôt que les 500 de la charte | Texte blanc sur `#0ea5e9` / `#14b8a6` : 2.8:1 / 2.5:1 (échec AA) |
| 2026-10-24 | AppBar claire (surface + bordure) ; couleurs du logo (`palette.legacy`) réservées au wordmark et au splash | Look « Linear » ; le logo navy/vert reste l'identité de marque |
| 2026-10-24 | Le front ne teste que des **droits** (`User.permissions`), jamais des rôles ; les comptes reçoivent leurs droits directement pour l'instant | Les rôles deviendront des regroupements de droits configurables par organisme (horizon lointain) ; le front n'a pas à savoir d'où viennent les droits |
| 2026-10-24 | Droits renommés côté front (`clientFiles.access`, `clientFiles.readContent`, `formTemplates.manage`, `reports.generate`, `accounts.manage`) ; traduction vers les anciennes valeurs dans l'API d'auth si l'ancien backend est conservé | Les anciens identifiants décrivent mal leur portée (`canCreateClientFiles` ouvre toute la section clients) ou sont des noms de rôles |
| 2026-10-24 | Nouveau droit `clientFiles.purge` | La purge (suppression de masse irréversible) dépendait de `canCreateClientFiles`, détenu par quasi tous les intervenants |
| 2026-10-24 | Raccourcis de formulaire sous `formTemplates.manage` | Ancienne incohérence : écran `usersManager`, écriture API `formsManager` |
| 2026-10-24 | Impression du dossier : même garde que la fiche | Sans garde avant : quiconque avait l'URL pouvait imprimer un dossier non consultable à l'écran |
| 2026-10-24 | Accès refusé / 403 / 404 / route inconnue : `ErrorPage` sur place, URL conservée ; plus de `/error/:code` | Retour navigateur fonctionnel ; un seul rendu d'erreur |
| 2026-10-24 | 401 → modale de reconnexion verrouillée sur l'utilisateur courant, appel rejoué | Perte de saisie réelle (longues notes) ; traçabilité : pas de saisie sous l'identité d'un autre |
| 2026-10-24 | Toasts : un seul à la fois, message sans titre, `SnackbarProvider` maison (pas de notistack / sonner) | L'empilement servait aux erreurs en cascade, désormais inline ou en page ; une lib n'apporte rien pour un toast unique |
| 2026-10-24 | Dossiers bloqués appliqués par le backend seulement (mock à l'étape 2) | Le front n'affiche que ce que l'API renvoie ; refus = 403/404 → page d'erreur |
| 2026-10-24 | Mock d'auth : profils préréglés par nom d'utilisateur | Tester gardes et nav sans UI jetable |
| 2026-10-24 | Nav en sections (général / Saisie rapide / Administration), filtrée par droit, sections vides masquées | Remplace la barre + menu Admin de l'ancienne app |
| 2026-10-25 | Toasts : store module (`useSyncExternalStore`) + `showSnackbar`, sans contexte | Le `MutationCache` est hors React ; un contexte plus un pont vers l'extérieur ferait deux chemins pour la même chose |
| 2026-10-25 | 401 : rejeu par `withSession` dans `http` (et les mocks authentifiés), modale enregistrée par le composant `ReauthenticationHandler` | Un seul point d'interception pour requêtes et mutations ; une promesse partagée fait attendre les appels concurrents sur la même modale |
| 2026-10-25 | Modale de reconnexion non fermable par le fond ni Échap | Un clic à côté déconnecterait et ferait perdre la saisie que la modale doit sauver |
| 2026-10-25 | Mutations : `meta.success` (clé i18n) et `meta.inlineError` (formulaires) ; pas de toast d'erreur pour un 401 | Clé traduite à l'affichage (langue courante) ; une erreur de formulaire est déjà affichée dans le formulaire ; un 401 arrivé jusque-là = déconnexion volontaire |
| 2026-10-25 | Pages des étapes suivantes créées vides (« Page à venir ») avec leurs routes, gardes et chemins | Tester gardes et nav par profil maintenant ; chaque page sera remplie à son étape |
| 2026-10-25 | `RouteErrorPage` réinitialise l'error boundary de TanStack | Sinon une requête en erreur (`gcTime: Infinity`, `retryOnMount` coupé par `throwOnError`) relève la même erreur à chaque réouverture de la page |
