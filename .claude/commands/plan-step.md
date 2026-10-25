---
description: Brainstormer une étape de plan.md (inventaire, décisions, mise à jour du plan)
argument-hint: <numéro d'étape>
---

On travaille l'étape $ARGUMENTS de plan.md. Lis plan.md (index), doc/plan/step-$ARGUMENTS.md s'il existe, et CLAUDE.md ; ne lis les fichiers des autres étapes que s'ils sont cités ou nécessaires. Utilise l'ancien code (../KeepTrack/client) seulement comme référence fonctionnelle.

1. Dresse l'inventaire exhaustif des fonctionnalités de l'ancienne app couvertes par cette étape (aucune perte permise), y compris les cas limites et les règles de droits.
2. Liste les décisions à prendre pour cette étape. Pour chacune : les options, ta recommandation et le pourquoi. Marque celles qui demandent un spike.
3. Pose-moi tes questions une à la fois et brainstorme avec moi jusqu'à ce que tout soit tranché.
4. Ensuite seulement, mets à jour : doc/plan/step-$ARGUMENTS.md (crée-le sur le modèle des autres : périmètre, sous-étapes concrètes, journal des décisions de l'étape) ; plan.md (statut et lien de l'étape sur une ligne, décisions ouvertes ajoutées ou retirées) ; doc/plan/backend.md (ce que l'étape révèle sur l'ancien backend : trou, bogue, contrat à revoir). N'écris pas de code.
