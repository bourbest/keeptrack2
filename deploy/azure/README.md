# Déploiement de test sur Azure

Un environnement de test public pour faire valider des changements, distinct de la prod ([`doc/deploiement.md`](../../doc/deploiement.md)) :

| Composant           | Choix                                                                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| App                 | Azure Container Apps (consommation), image publique `node:24-slim`, 0 à 1 instance : gratuit dans le quota mensuel                   |
| Code                | l'archive de `pnpm release`, dans le partage Azure Files `app`, décompressée au démarrage (pas d'image à construire, pas de registre) |
| Fichiers téléversés | partage Azure Files `uploads` (`UPLOAD_ROOT`) : quelques cents par mois                                                              |
| Base                | MongoDB Atlas, cluster gratuit (Free), base `keeptrack`                                                                               |
| HTTPS               | fourni par Container Apps : `https://keeptrack.<…>.canadacentral.azurecontainerapps.io`                                               |

Abonnement personnel `Vestigia-QADev`, groupe `rg-keeptrack`, `canadacentral` ; un budget `budget_5usd` envoie un courriel au-delà de 5 $ par mois. Réglages : `config.ps1`.

## Limites

- **Atlas tourne en MongoDB 7/8, pas 4.0** : un test ici ne valide pas un comportement propre à la 4.0 de la prod (le driver 6.16 supporte les deux).
- **Démarrage à froid** : après quelques minutes sans requête, l'app descend à zéro ; la requête suivante attend environ 5 à 10 s.
- Pas de VM : cet abonnement n'a aucun quota pour les familles B v2 (Basv2, Bpsv2) de l'offre gratuite, et Azure refuse les hausses en libre-service (décembre 2026).

## Une fois

1. Profil Azure CLI personnel, séparé de celui du travail : `AZURE_CONFIG_DIR="$HOME/.azure-perso" az login --tenant ff48fcab-b881-434d-81f4-8caecbea64e7` (les scripts posent `AZURE_CONFIG_DIR` eux-mêmes).
2. Atlas : un utilisateur `kt-admin` limité à `readWrite` sur `keeptrack`, accès réseau `0.0.0.0/0` (les IP sortantes de Container Apps varient). Sa chaîne `mongodb+srv://kt-admin:<mot de passe encodé>@…` dans `deploy/azure/mongo-url.local` (ignoré par git : `*.local`). Encoder dans le mot de passe `@` `%40`, `:` `%3A`, `/` `%2F`, `?` `%3F`, `#` `%23`, `&` `%26`, `%` `%25`.
3. `pwsh deploy/azure/provision.ps1` : compte de stockage et ses deux partages, environnement Container Apps (sans Log Analytics).

## À chaque passe de tests

- `pwsh deploy/azure/deploy.ps1` : `pnpm release` de l'arbre de travail tel quel (modifications non commitées comprises), envoi de l'archive, nouvelle révision ; initdb tourne au démarrage. Le secret JWT est créé au premier déploiement et gardé ensuite.
- `pwsh deploy/azure/seed.ps1` (ou `-Force` pour remplacer les données) : la seed fictive dans Atlas (`server/scripts/seed-remote.ts`). Chaque compte (`admin`, `coordo`, `intervenant`…) reçoit **un même mot de passe aléatoire, affiché une seule fois** : jamais `ok` sur une URL publique. Refusé sur une base qui a déjà des comptes, sauf `-Force`.

Rien à éteindre entre deux passes : l'app à zéro ne coûte rien.

## Dépannage

- Journaux : `az containerapp logs show -g rg-keeptrack -n keeptrack --follow` (avec `AZURE_CONFIG_DIR` posé).
- `tar` : `deploy.ps1` utilise le GNU tar de Git, le `tar.exe` de Windows plante sur un nom de fichier non ASCII d'une dépendance (`@fastify/send`).
- `pnpm release` en `EPERM` sur `release/` : un terminal ou un éditeur a ce dossier ouvert.

## Tout supprimer

`az group delete -n rg-keeptrack` (avec `AZURE_CONFIG_DIR` posé), puis le cluster dans Atlas.
