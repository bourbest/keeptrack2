---
description: Implémenter une étape de plan.md déjà brainstormée
argument-hint: <numéro d'étape>
---

Implémente l'étape $ARGUMENTS selon les sous-étapes et les décisions de doc/plan/step-$ARGUMENTS.md. Si l'étape n'est pas au statut 🟨 (brainstorm fait) dans plan.md, arrête-toi et dis-le. Respecte CLAUDE.md. Avant de coder, lis doc/conventions.md puis chaque convention concernée par l'étape.
Vérifie avec pnpm check et pnpm lint, consigne le réalisé, les écarts et les reports dans doc/plan/step-$ARGUMENTS.md (nouvelles décisions dans son journal), ajoute à doc/plan/backend.md ce que l'implémentation a révélé sur l'ancien backend, puis passe l'étape à ✅ dans plan.md.
