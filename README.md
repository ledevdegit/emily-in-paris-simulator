# Paris à pied & métro

Un petit jeu web statique qui fusionne l’exploration de Paris et le métro dans une carte schématique en SVG 2D.

## Comment jouer

- **Marche** avec les flèches du clavier, les touches WASD, les boutons directionnels ou un clic sur la carte.
- Approche-toi des monuments pour les **découvrir** et remplir ta progression.
- Quand une station est à portée, appuie sur **E** ou clique sur **Monter au métro**.
- Choisis ta destination, puis lance le train. Le trajet est animé avec les arrêts et les correspondances.
- À l’arrêt, appuie sur **E** ou clique sur **Descendre** pour continuer l’exploration à pied.
- Le **mode économie** réduit la fréquence d’affichage et masque les couches secondaires pour les petits PC.
- Les routes, la Seine, les parcs et les districts proviennent des données géographiques publiques de Paris Atlas.
- Les prochains départs et destinations sont calculés depuis les horaires GTFS publics du simulateur de métro.

L’application n’utilise ni 3D, ni bibliothèque externe, ni tuile de carte. Le plan reste schématique et les temps sont indicatifs ; ce n’est pas un plan officiel du réseau.

## Données et licences

Le réseau utilise les stations, positions, lignes et routes publiques récupérées depuis le simulateur de métro, avec attribution **Île-de-France Mobilités / OpenStreetMap — ODbL 1.0**. Les monuments et gares sont issus des coordonnées publiques de Paris Atlas. Les scripts minifiés et les assets des sites ne sont pas copiés.

Consulte [DATA_SOURCES.md](DATA_SOURCES.md) pour les sources et licences détaillées, et [FUSION_LIMITS.md](FUSION_LIMITS.md) pour la distinction entre ressources récupérées et fusion 3D encore bloquée.

## Lancer le jeu

Depuis la racine du projet :

```bash
python3 -m http.server 8080
```

Pour la vue 3D des monuments, installer d’abord les dépendances :

```bash
npm ci
```

Puis ouvrir `http://localhost:8080` et cliquer sur **Ouvrir la vue 3D des monuments Atlas**.

## Vérifications

Avec Node.js 20 ou plus récent :

```bash
npm run check
npm test
```

Les tests vérifient la cohérence des données, les calculs de trajets et les fonctions de déplacement du jeu.
