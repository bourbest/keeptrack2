# Étape 7 — Tableau de bord, suivi et notifications

[← plan](../../plan.md)

(brainstorm et implémentation le 2026-10-25). Tableau de bord (mes dossiers suivis avec leurs notifications, mes documents à compléter), bouton Suivre de la fiche, pastilles de notifications (onglets, notes, documents, fichiers, liens) et marquage « lu ». Couche API déjà complète (étape 2 : `useGetMyClients`, `useGetMyIncompleteDocuments`, `useGetClientSubscription`, `useSubscribeToClient` / `useUnsubscribeFromClient`, `useGetUnreadNotifications` / `useGetNotificationCounts`, `useMarkNotificationsAsRead`) ; onglets en routes filles depuis l'étape 5. Règle de l'étape : comme l'ancienne app sauf bris majeur ou contradiction avec une décision antérieure. Un commit par sous-étape ; `pnpm check`, `pnpm lint`, `pnpm build`, vitest ; test manuel contre le mock (`admin` abonné avec notifications, `intervenant` avec dossiers bloqués, `saisie` sans `readContent` : documents à compléter seulement).

## Périmètre (ancienne app, à reproduire)

Référence : `containers/dashboard/DashboardPage.jsx`, `modules/dashboard/selectors.js`, `modules/notifications/`, `modules/client-feed-subscriptions/`, `modules/clients/selectors.js` (`getNotificationsBy*`), `containers/clients/{ViewClientPage,EditClientDocumentPage}.jsx`, `containers/clients/components/{ClientView,DocumentList,FileList}.jsx`, `api/controllers/{NotificationsController,ClientFeedSubscriptionController}.js`, `api/controllers/notifications/create-notifications.js`, `/my-clients`, `/client-documents/my-incomplete/list`.

- **Droits** : « Mes dossiers suivis » et bouton Suivre : `clientFiles.readContent` (`canSeeClientFileContent`) ; « Documents à compléter » : tout compte (ses propres brouillons) ; pastilles de la fiche là où le contenu est visible (onglets sous `readContent`, liens dans la synthèse).
- **Tableau de bord, « Mes dossiers suivis »** : `/my-clients` (abonnements de l'utilisateur, dossiers bloqués exclus) ; tri prénom puis nom ; colonnes nom, prénom (liens vers la fiche), type, notifications ; message si aucun dossier suivi.
- **Colonne notifications** : une ligne par catégorie non nulle — nouvelles notes, notes modifiées, nouveaux documents, documents modifiés, nouveaux dossiers liés (pluriels). Comptage par **cible distincte** ; pour une même cible, « créé » l'emporte sur « modifié ». L'ancienne app rangeait les fichiers dans « nouveaux documents » (voir le journal).
- **Tableau de bord, « Documents à compléter »** : mes documents `DRAFT` non archivés, client joint ; tri `createdOn` croissant ; colonnes modèle, participant (vide sans client), date de création, date du document, toutes liées au document ; message si aucun.
- **Suivi** : bascule dans l'en-tête de la fiche (œil, mise en évidence quand suivi) ; `POST` (`clientId`, `userId`, `fromDate`) / `DELETE` par id ; archiver un client supprime ses abonnements (pas ses notifications).
- **Notifications** : créées par le serveur pour chaque abonné sauf l'auteur — document créé / modifié (brouillons compris, à chaque enregistrement), fichier créé, lien créé (des deux bouts) ; polling 5 min.
- **Fiche** : pastille de compte sur les onglets Notes, Documents, Fichiers (cibles distinctes) ; pastille « Nouveau » / « Modifié » sur la carte de note, la ligne de document, la ligne de fichier, le lien.
- **Marquage « lu »** (`DELETE` de toutes les notifications de la cible) : clic sur la pastille ; ouverture de la page du document ; clic sur la date ou le nom d'un fichier ; clic sur le nom d'un dossier lié.

Bogues et défauts de l'ancienne app corrigés : document ouvert avant l'arrivée des notifications jamais marqué lu (`todo.txt`) ; notifications orphelines (document archivé, fichier ou lien supprimé) comptées pour toujours sans pastille cliquable ; nom vide d'un modèle archivé dans « Documents à compléter » ; « Nouveau » au masculin sur une note ; bouton Suivre en icône seule ; ligne « nouveaux documents » qui compte les fichiers.

## Sous-étapes

1. **Comptage** (`api/notification-api.ts`, fonctions pures, vitest) :
   - `countNotifications` réécrit sur des **cibles distinctes** : par client, catégories du tableau de bord (`newNotes`, `updatedNotes`, `newDocuments`, `updatedDocuments`, `newFiles`, `newLinks`, « créé » prioritaire) ; par client et onglet (notes, documents, fichiers) ; par cible : type affiché (créé prioritaire) et ids des notifications à marquer lues ;
   - `findOrphans(notifications, clientId, subjects, presentTargetIds)` : notifications du client dont la cible manque à une liste chargée.
2. **Fraîcheur et marquage** :
   - quand le polling ramène une cible inconnue du cache précédent, invalider les listes de ce client selon le sujet (`document.byClient`, `uploadedFile.byClient`, `clientLink.byClient`) ; `client.mine` si un client apparaît (`staleTime: Infinity` : sans cela une pastille compterait un document absent de la liste cachée) ;
   - `useMarkTargetAsRead()` : marque lues les notifications d'une cible (no-op sans notification) ;
   - nettoyage des orphelines : une liste d'onglet (documents pour Notes + Documents, fichiers) ou de liens marque lues les notifications du client dont la cible y manque, **seulement** si la liste n'est pas en cours de chargement et a été lue après la dernière réponse des notifications (`dataUpdatedAt`), pour ne jamais effacer la notification d'une cible pas encore rechargée.
3. **Suivi** : bouton dans l'en-tête de `ClientPage` sous `clientFiles.readContent` : `Eye` « Suivre » (outlined) / `EyeOff` ou variante pleine « Suivi » avec infobulle « Ne plus suivre » ; `useGetClientSubscription`, `useSubscribeToClient` (`userId` de l'utilisateur connecté), `useUnsubscribeFromClient` ; désactivé pendant la mutation ; toasts existants.
4. **Pastilles de la fiche** :
   - onglets : `Badge` (ou compte dans le libellé) depuis les comptes par client et onglet ;
   - `NotificationChip` partagé (`components/Notification/` si utilisé hors `Clients`) : « Nouveau / Nouvelle / Modifié / Modifiée » selon type et sujet, cliquable, infobulle « Marquer comme lu » ;
   - `NoteCard`, lignes de `ClientDocumentsTab`, `FileRows`, `ClientLinksCard` ; clic sur l'ouverture d'un fichier et sur le nom d'un dossier lié = marquage ;
   - `DocumentPage` (modification) : marquage dès que document et notifications sont là (effet sur les deux, pas au montage).
5. **Tableau de bord** (`DashboardPage`) :
   - « Mes dossiers suivis » (`h2`, sous `readContent`) : `Table` triée prénom puis nom (`localeCompare` de la langue courante), nom / prénom liés à la fiche avec `from`, type (`useClientChoiceLabel`, masqué sous `sm`), notifications : une ligne par catégorie non nulle, **chacune liée à son onglet** (notes, documents, fichiers ; liens → fiche) avec `from` ; état vide ;
   - « Documents à compléter » (`h2`) : tri `createdOn` croissant, colonnes modèle (nom depuis les modèles **archivés compris**), participant, date de création, date du document (`useFormatDay`), liens vers `documentPaths.detail` avec `from` ; état vide ;
   - squelettes, `ErrorAlert` par section.
6. **Mock, doc et i18n** : seed — notifications orphelines (document archivé, fichier supprimé) et cible créée + modifiée pour le comptage, base mock en version suivante ; clés fr / en (`dashboard.*`, `notifications.*`, `subscriptions.*`) ; `data-fetching.md` si la règle d'invalidation sur polling devient un motif.

Réalisé (2026-10-25, branche de worktree, un commit par sous-étape, plus un correctif de lint préalable) :

- 0. `oxlint.config.ts` : l'exception `**/*-paths.ts` de `no-restricted-paths` ne passait pas un dossier caché au-dessus du projet (worktree sous `.claude/worktrees/`, `minimatch` sans `dot`) → glob absolu `<projet>/src/containers/*/*-paths.ts` ; règle revérifiée sur une importation interdite.
- 1. `countNotifications` réécrit (types `NotificationCategory`, `TargetNotifications`) : par client (6 catégories), par client et sujet, par cible (`status`, `notificationIds`) ; une cible de lien compte pour ses deux bouts. `findOrphans`. Tests dans `conversions.test.ts`.
- 2. `queryFn` des notifications : toute notification absente de la réponse précédente invalide la liste de son client (documents, fichiers ou liens), marque le document `item` périmé sans le recharger, et `client.mine` pour un client jamais vu ; rien au premier chargement. `staleTime` = intervalle de polling. `useMarkTargetAsRead`, `useMarkAsReadWhileShown`, `useClearOrphanNotifications` (dans `notification-api.ts`) branché sur les onglets Notes / Documents (liste des documents), Fichiers, et la carte des liens (liens sans autre bout comptés absents).
- 3. `FollowButton` dans l'en-tête de `ClientPage` (sous `clientFiles.readContent`) : « Suivre » (contour) / « Suivi » (plein, infobulle « Ne plus suivre »), `aria-pressed`, désactivé pendant le chargement et les mutations.
- 4. `ClientTabs` : compte (`Chip`) dans le libellé des onglets Notes, Documents, Fichiers. `NotificationChip` (`containers/Clients/components/`, seul consommateur) sur `NoteCard`, lignes de documents et de fichiers, liens. Marquage : pastille, ouverture ou téléchargement d'un fichier (date et nom cliquables), nom d'un dossier lié, `DocumentPage` (lecture seule comprise).
- 5. `DashboardPage` : `FollowedClients` (tri prénom puis nom par `Intl.Collator` de la langue courante, type masqué sous `sm`, lignes liées à leur onglet) et `IncompleteDocuments` (tri `createdOn`, modèles archivés compris, date de création masquée sous `sm`), squelette et `ErrorAlert` par section.
- 6. Seed : note créée puis modifiée, document archivé notifié, fichier supprimé notifié, deux brouillons de `saisie` (sans client, sur un dossier) ; base `keeptrack.mock-db.v5` ; test du seed. Clés `dashboard.*`, `notifications.*`, `subscriptions.*`. `data-fetching.md` : invalidation depuis une requête de polling.

Écarts et reports :

- Pas de test automatisé des hooks (nettoyage, marquage, invalidation) : aucune bibliothèque de rendu de hooks dans le projet ; logique pure testée, le reste au test manuel.
- Test manuel : le service worker MSW a cessé trois fois d'intercepter (requêtes servies par Vite jusqu'au rechargement), comme à l'étape 6 ; aucune cause dans le code de l'étape (pas de changement à `src/api/mock/server.ts` ni à l'amorçage). Cause à chercher hors étape.
- Correctifs du test (2026-10-25) : pastille d'un fichier sous son nom (la colonne d'actions débordait à 390 px) ; infobulle de la pastille en `describeChild` (le libellé visible reste le nom accessible) ; seed : l'auteur n'est plus notifié de ses fichiers ni du document archivé, base `v6`.
- Retest : onglet Fichiers à 390 px avec une barre de défilement classique (15 px, bureau Windows), le tableau défile encore de 12 px (scrollWidth 353 / clientWidth 341) ; il tient sur téléphone (barres superposées). Non corrigé.
- Hors étape : `<html>` sans attribut `lang`, jamais mis à jour au changement de langue (accessibilité) → étape ultérieure.
- Polling seulement quand une page abonnée est affichée (tableau de bord, fiche, document) : pas d'indicateur global, donc rien à rafraîchir ailleurs ; `staleTime` de 5 min rattrape au retour.

Points relevés à cette étape : voir [`backend.md`](backend.md) (repère `[7]`).

## Journal des décisions

| Date | Décision | Raison |
|---|---|---|
| 2026-10-25 | Marquage « lu » aux moments de l'ancienne app : pastille, ouverture du document, ouverture d'un fichier, clic sur un dossier lié ; pas de marquage à l'affichage d'un onglet | Règle de l'étape ; tranche la décision ouverte depuis l'étape 2 |
| 2026-10-25 | Marquage à l'ouverture du document déclenché quand document et notifications sont chargés | Corrige le bogue de `todo.txt` (marquage au montage, notifications pas encore là) |
| 2026-10-25 | Comptage par cible distincte, « créé » prioritaire ; `countNotifications` réécrit | Comportement de l'ancienne app ; le comptage brut de l'étape 2 gonflait les pastilles (un document modifié trois fois = 3) |
| 2026-10-25 | Orphelines : ignorées dans les comptes et marquées lues quand une liste chargée (après les notifications) ne contient pas leur cible ; suppression côté serveur à l'étape 12 | Sinon compteur bloqué à jamais (bris) ; seul choix qui libère aussi le tableau de bord avant l'étape 12 ; garde `dataUpdatedAt` contre l'effacement d'une cible pas encore rechargée |
| 2026-10-25 | Lignes de notifications du tableau de bord liées à leur onglet ; fichiers sur leur propre ligne (« nouveaux fichiers ») | Onglets en routes filles choisis à l'étape 5 pour ces liens profonds ; un fichier compté dans « documents » mènerait au mauvais onglet |
| 2026-10-25 | Nouvelle cible ramenée par le polling → invalidation des listes du client | `staleTime: Infinity` : l'ancienne app rechargeait à chaque visite ; sans cela la pastille pointe une cible absente et le nettoyage la prendrait pour orpheline |
| 2026-10-25 | Pas d'indicateur global de notifications dans la barre du haut | Absent de l'ancienne app |
| 2026-10-25 | Bouton Suivre avec libellé et état, pas une icône seule | Accessibilité ; même fonction |
| 2026-10-25 | Noms des modèles archivés résolus dans « Documents à compléter » | Brouillon d'un modèle archivé depuis : nom vide dans l'ancienne app |
| 2026-10-25 | Implémentation : invalidation sur toute **notification** nouvelle (pas seulement une cible inconnue) ; document `item` marqué périmé sans rechargement ; rien au premier chargement | Une cible déjà notifiée puis modifiée à nouveau a aussi changé (texte d'une note) ; recharger le document affiché réinitialiserait son formulaire ; au premier chargement les listes arrivent en même temps |
| 2026-10-25 | Implémentation : nettoyage des orphelines avec une liste plus ancienne que les notifications → la liste est rechargée une fois, puis nettoyage ; chaque id n'est marqué qu'une fois | Au premier affichage, les notifications arrivent souvent après la liste : sans cela la garde `dataUpdatedAt` ne nettoyait jamais ; un échec du `DELETE` remet les ids dans le cache, sans boucle |
| 2026-10-25 | Implémentation : `staleTime` des notifications = 5 min | Sans observateur le polling s'arrête ; avec `Infinity`, revenir sur le tableau de bord après une heure montrait l'état d'avant |
| 2026-10-25 | Implémentation : date et nom d'un fichier cliquables, téléchargement aussi marqué lu | Ancienne app (date et nom) ; télécharger, c'est ouvrir le fichier |
| 2026-10-25 | Implémentation : bouton Suivre `Eye` dans les deux états, contour / plein (`secondary`) | Un `EyeOff` sur « Suivi » se lit comme « non suivi » |
| 2026-10-25 | Implémentation : `NotificationChip` dans `containers/Clients/components/` | Seul consommateur (le tableau de bord n'a pas de pastille) |
| 2026-10-25 | Implémentation : notes au vocabulaire actuel (« note d'évolution », « progress note ») et fichiers sur leur ligne au tableau de bord | Clés de l'étape 5 ; l'ancien « note évolutive » n'apparaît plus ailleurs |
| 2026-10-25 | Implémentation : exception `*-paths.ts` du lint en glob absolu | Lint cassé dans un worktree sous `.claude/` ; nécessaire pour vérifier les commits de l'étape |
