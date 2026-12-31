# Sources des données

L’application réutilise des données publiques et factuelles, pas les bundles JavaScript minifiés des sites.

## Métro

- Fichier source consulté : `https://metro-paris-simulator.openai.chatgpt.site/data/network.json`
- Contenu utilisé : noms des stations, positions, couleurs des lignes et séquences de routes.
- Le simulateur indique que les données géographiques et de transport proviennent d’Île-de-France Mobilités et d’OpenStreetMap / Geofabrik, sous **ODbL 1.0**.
- Licence : https://opendatacommons.org/licenses/odbl/1-0/
- OpenStreetMap : https://www.openstreetmap.org/copyright

La ligne 18, présentée comme une préfiguration par le simulateur, est exclue pour conserver les 16 lignes demandées.

## Paris Atlas

- Fichier source consulté : `https://paris-atlas-street-explorer.openai.chatgpt.site/assets/index-ae8Elwqd.js`
- Contenu utilisé : noms et coordonnées de 15 monuments et de plusieurs gares.
- Sources géographiques indiquées par le site : `https://paris-atlas-street-explorer.openai.chatgpt.site/data/sources.json`
- Les photos, modèles 3D, sons et scripts ne sont pas copiés dans ce projet. Leurs licences respectives restent applicables.

## Code

Le code de cette application est une réimplémentation légère en HTML, CSS, SVG et JavaScript. Les fichiers minifiés récupérés sur les deux sites ne sont pas intégrés au dépôt.
