# Paris à pied & métro

Un petit jeu web statique qui fusionne l’exploration de Paris et le métro dans une carte schématique en SVG 2D.

## Comment jouer

- **Marche** avec les flèches du clavier, les touches WASD, les boutons directionnels ou un clic sur la carte.
- Approche-toi des monuments pour les **découvrir** et remplir ta progression.
- Quand une station est à portée, appuie sur **E** ou clique sur **Monter au métro**.
- Choisis ta destination, puis lance le train. Le trajet est animé avec les arrêts et les correspondances.
- À l’arrêt, appuie sur **E** ou clique sur **Descendre** pour continuer l’exploration à pied.
- Le **mode économie** réduit la fréquence d’affichage pour les petits PC.

L’application n’utilise ni 3D, ni bibliothèque externe, ni tuile de carte. Le plan, les distances et les temps sont simplifiés et indicatifs ; ce n’est pas un plan officiel du réseau.

## Lancer le jeu

Depuis la racine du projet :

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

Les tests vérifient la cohérence des données, les calculs de trajets et les fonctions de déplacement du jeu.
