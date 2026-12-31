# Sources des données

L’application réutilise des données publiques et factuelles, pas les bundles JavaScript minifiés des sites.

## Métro

- Fichiers sources consultés : `https://metro-paris-simulator.openai.chatgpt.site/data/network.json`, `service.json` et `alignments.json`
- Contenu utilisé : noms des stations, positions, couleurs des lignes, séquences de routes, alignements et horaires GTFS.
- Le simulateur indique que les données géographiques et de transport proviennent d’Île-de-France Mobilités et d’OpenStreetMap / Geofabrik, sous **ODbL 1.0**.
- Licence : https://opendatacommons.org/licenses/odbl/1-0/
- OpenStreetMap : https://www.openstreetmap.org/copyright

La ligne 18, présentée comme une préfiguration par le simulateur, est exclue pour conserver les 16 lignes demandées.

## Paris Atlas

- Fichiers sources consultés : `https://paris-atlas-street-explorer.openai.chatgpt.site/assets/index-ae8Elwqd.js`, `data/overview.json` et `data/heritage.json`
- Contenu utilisé : noms et coordonnées de monuments et gares, routes, cours d’eau, parcs, districts et points de patrimoine.
- Sources géographiques indiquées par le site : `https://paris-atlas-street-explorer.openai.chatgpt.site/data/sources.json`
- Les photos, modèles 3D, sons et scripts ne sont pas copiés dans ce projet. Leurs licences respectives restent applicables.

## Models 3D Atlas

- Manifeste : `models/landmarks.json` et `models/credits.json`.
- 24 models GLB originaux et 76 textures sont inclus dans `models/`.
- Les models sont chargés avec Three.js et DRACOLoader ; les textures externes sont conservées dans `models/surfaces/`.
- Les licences et crédits des materials, photographs et sources géographiques sont conservés dans `models/credits.json`.

## Code

Le code de cette application est une réimplémentation légère en HTML, CSS, SVG et JavaScript. Les fichiers minifiés récupérés sur les deux sites ne sont pas intégrés au dépôt. Three.js est une dépendance npm sous licence MIT.
