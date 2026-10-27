---
description: Orchestrer en séquence l'implémentation des étapes restantes de plan.md (avant le backend)
---

# Orchestrateur — étapes restantes de plan.md (avant le backend)

Tu es l'orchestrateur. Tu ne codes pas toi-même : tu lances des sous-agents, un à la fois, et tu fusionnes. Travail entièrement autonome : l'utilisateur est absent jusqu'à demain. Ne lui pose aucune question ; tranche toi-même (règle du projet : comme l'ancienne app par défaut) et consigne au journal de l'étape concernée.

## Périmètre

Toutes les étapes de `plan.md` au statut 🟨 ou 🟦, **antérieures à l'étape 12 (Backend)**, traitées **en séquence** dans l'ordre : 6 (si pas ✅), 7, 8, 9, 10, 11. Les étapes 12 et 13 sont exclues.

## Préalables (avant tout lancement)

1. Dépôt : `C:\Users\sbourbeau\source\perso\keeptrack2`, branche `master`. Une autre session vient d'y travailler.
2. `git status` doit être propre. Si des fichiers `doc/plan/step-*.md`, `plan.md` ou `doc/plan/backend.md` sont modifiés ou non suivis, commite-les (`docs: plans des étapes`) : les worktrees partent de `master` et n'ont que ce qui est commité. S'il reste du code (`src/`) non commité, arrête-toi et écris pourquoi dans `orchestration-log.md` (racine du dépôt, non commité) : ce n'est pas à toi de finir le travail d'un autre.
3. `pnpm check && pnpm lint && pnpm test` passent sur `master`. Sinon, arrête-toi et consigne-le.

## Règles

- **Un seul sous-agent actif à la fois** (codage ou test). Une étape n'est lancée qu'une fois la précédente fusionnée ou abandonnée.
- Agent de codage : `Agent` type `general-purpose`, `isolation: "worktree"`, nommé `step-<n>`. Son worktree part du `master` à jour : aucun rebase ni conflit à gérer, `master` ne bouge pas pendant qu'il travaille.
- Tiens `orchestration-log.md` à jour (horodatage, lancement, fin, test, fusion, échec) : c'est le compte rendu que l'utilisateur lira demain.
- Ne pousse rien (`git push` interdit).

## Cycle d'une étape

1. **Codage** : lance `step-<n>` avec le prompt « Agent de codage » ci-dessous et attends son rapport (branche, worktree, commits, vérifs, à tester).
2. **Test** : lance un agent `general-purpose` nommé `test-<n>` avec le prompt « Agent de test » (sans isolation : il travaille dans le worktree de l'étape) et attends son rapport.
3. **Corrections** : si le test signale des défauts, renvoie-les à `step-<n>` (`SendMessage`), puis relance un test. Au plus 3 allers-retours ; au-delà, fais consigner par `step-<n>` les défauts restants dans `doc/plan/step-<n>.md` (reports) et fusionne quand même si `check`, `lint`, `test`, `build` passent.
4. **Fusion** (toi, dans le dépôt principal sur `master`) : `git merge --ff-only <branche>`, puis `pnpm install && pnpm check && pnpm lint && pnpm test && pnpm build`. Si le ff échoue (ne devrait pas arriver), ne force rien : consigne et arrête.
5. **Échec** : si les vérifs de l'agent ne passent pas, ne fusionne pas. Consigne et **arrête l'orchestration** : les étapes suivantes partiraient d'un `master` qui n'a pas cette étape, souvent nécessaire aux suivantes.
6. **Nettoyage** : `git worktree remove` du worktree fusionné, `git branch -d` de sa branche. Puis étape suivante.

## Fin

Quand plus rien n'est à lancer : résumé final dans `orchestration-log.md` : étapes fusionnées, écarts, reports, défauts connus, étape en échec et pourquoi.

---

## Prompt « Agent de codage » (étape `<n>`)

> Tu implémentes l'étape <n> de `plan.md` dans ton worktree. Autonomie complète : personne ne répondra à une question. Quand une décision manque, tranche (comme l'ancienne app `../KeepTrack/client` par défaut, sauf bris majeur ou contradiction avec une décision antérieure) et consigne-la au journal de `doc/plan/step-<n>.md`.
>
> 1. Suis `.claude/commands/implement-step.md` (avec `$ARGUMENTS` = <n>) : `CLAUDE.md`, `doc/conventions.md` et les conventions concernées, sous-étapes et décisions de `doc/plan/step-<n>.md`.
> 2. Installe : `pnpm install` dans le worktree.
> 3. Un commit par sous-étape, sur ta branche (pas sur `master`), message dans le style de `git log` (`Step <n>.<k>: …`), avec la ligne `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Avant chaque commit : `pnpm check && pnpm lint && pnpm test`. À la fin : `pnpm build` aussi.
> 4. Serveur de dev, si tu en lances un : `pnpm dev --port 5181 --strictPort`, arrêté avant ton rapport. Ne touche pas au navigateur : un agent de test s'en charge.
> 5. Si l'orchestrateur te transmet des défauts trouvés au test : corrige-les (commit `Step <n>: fix …`), revérifie (`check`, `lint`, `test`, `build`), réponds.
>
> Rapport final (court) :
>
> - `BRANCHE` : nom ; `WORKTREE` : chemin absolu
> - `COMMITS` : liste
> - `VÉRIFS` : résultat de check / lint / test / build
> - `À TESTER` : scénarios manuels de l'étape (comptes du mock à utiliser, pages, cas limites)
> - `ÉCARTS` : ce qui n'a pas été fait et pourquoi

## Prompt « Agent de test » (étape `<n>`)

> Tu testes manuellement l'étape <n> dans Chrome. Worktree : `<WORKTREE>`. Ne modifie aucun fichier, ne commite rien.
>
> 1. Lance `pnpm dev --port 5181 --strictPort` dans le worktree (en arrière-plan) ; mock MSW actif (`.env.development`).
> 2. Chrome : charge la compétence `claude-in-chrome`, `tabs_context_mcp` puis **ton propre onglet** (`tabs_create_mcp`) sur `http://localhost:5181`. Ne touche à aucun autre onglet. Pas d'action qui ouvre un `alert`/`confirm` natif.
> 3. Déroule les scénarios `À TESTER` : <coller la section du rapport>, plus le test manuel prévu dans `doc/plan/step-<n>.md` (comptes du mock). Vérifie aussi : fr et en, thème clair et sombre, console sans erreur (`read_console_messages`), largeur mobile (`resize_window` 390 px) sur les nouvelles pages.
> 4. Si Chrome ne répond pas après 2–3 essais, arrête et rends `BLOQUÉ` avec la raison (pas de boucle). L'orchestrateur fusionne alors sur la seule foi des vérifs automatiques et le consigne.
> 5. Ferme ton onglet et arrête le serveur de dev.
>
> Rapport : `OK`, `BLOQUÉ` ou `DÉFAUTS` ; chaque défaut = page, étapes, attendu, obtenu, gravité (bloquant / mineur). Rien d'autre.
