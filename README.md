# Paris à pied & métro

Une petite application web statique qui fusionne l’exploration de Paris et le métro dans une seule carte schématique en SVG 2D.

## Fonctionnalités

- **Mode à pied** : choisir un point de départ et une destination parmi les monuments et quartiers, puis calculer un itinéraire avec distance et durée indicatives.
- **Mode métro** : choisir deux stations et obtenir un itinéraire avec les lignes, les correspondances et le temps total estimatif.
- **Carte cliquable** : sélectionner directement un lieu ou une station sur le plan.
- **Affichage léger** : aucune 3D, aucune bibliothèque externe et aucune tuile de carte à charger. L’option « Affichage léger » désactive les animations.
- **Responsive** : interface utilisable sur un petit PC, une tablette ou un téléphone.

> Le plan et les temps sont volontairement simplifiés et indicatifs. Cette version n’est pas un plan officiel du réseau de métro.

## Lancer l’application

Les fichiers sont statiques. Depuis la racine du projet, lancer par exemple :

```bash
python3 -m http.server 8080
```

Puis ouvrir `http://localhost:8080`.

## Vérifications

Avec Node.js 20 ou plus récent :

```bash
npm run check
npm test
```

Les tests vérifient la cohérence des données et les calculs de trajets à pied et en métro.
