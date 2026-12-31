# Limites de la récupération depuis les bundles

Cette note distingue les ressources réellement récupérées des éléments qui ne peuvent pas être réintégrés fidèlement à partir des seuls bundles publics.

## Récupéré et intégré

- Coordonnées de monuments et gares de Paris Atlas.
- Routes, cours d’eau, parcs, districts et points de patrimoine d’Atlas via `overview.json` et `heritage.json`.
- Stations, lignes, routes et alignements du métro via `network.json` et `alignments.json`.
- Horaires, patterns et courses GTFS via `service.json`.
- Calcul des prochains départs et destinations pour une station.

## Non récupérable fidèlement depuis les seuls bundles

- **Sources lisibles des deux projets** : les fichiers sont minifiés, avec des noms de variables restaurés et aucun source map exploitable.
- **Graphe complet des assets 3D d’Atlas** : le bundle charge dynamiquement de nombreux modules, modèles, textures, photos et sons. Les fichiers JavaScript seuls ne contiennent pas tout cet arbre de ressources.
- **API publique du simulateur de métro** : le bundle n’exporte aucune classe ou fonction et lance son initialisation automatiquement. Ses classes de simulation sont imbriquées dans le bundle.
- **Fusion continue surface/souterrain en 3D** : elle exige les deux graphes de scène, les transformations de coordonnées et les assets originaux. Elle n’est pas présente comme module réutilisable dans les bundles.
- **Garantie de conservation de toutes les fonctionnalités** : impossible à vérifier sans exécuter les projets complets avec toutes leurs ressources et leurs tests.

## Licences tierces

Les données géographique et de transport sont accompagnées d’attributions et de licences, notamment ODbL. Les photos, models 3D, textures, polices et sons ont des licences distinctes. Leur redistribution doit être validée asset par asset ; ils ne sont pas copiés dans ce projet.

## Conséquence

Le projet actuel est une adaptation légère utilisant les ressources récupérées. Il ne doit pas être présenté comme la fusion intégrale des deux jeux 3D originaux. Les sources complètes restent nécessaires pour terminer cette fusion sans remplacement générique des contenus.
