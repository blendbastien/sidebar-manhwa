# Interface – Manhwa

**Version 1.42.3 pour Foundry VTT 13** · Module `sidebar-manhwa`

La version 1.42.3 rétablit le collage avec mise en forme dans les fiches Document, en mode Roll20 et Manhwa. Dans « Description & notes » et « Notes du MJ », **Ctrl + V** conserve les titres, polices, tailles, couleurs, alignements et listes fournis par la source. **Ctrl + Maj + V** colle le texte sans sa mise en forme dans Chromium. Si la source ne fournit que du texte brut, le style du paragraphe de destination s’applique. Les polices absentes de l’appareil et du catalogue de l’éditeur utilisent une police de remplacement.

La version 1.42.2 corrige le navigateur rapide des cartes du MJ. Dans « Toutes les cartes » et dans chaque dossier, la liste reste sur une seule colonne et défile jusqu’à la dernière carte. L’onglet Scènes de la barre latérale reste inchangé.

La version 1.42.1 unifie le bouton de boucle dans la liste, la lecture en cours et la recherche. Un trait discret marque la boucle active. Le fonctionnement audio et les fondus restent inchangés.

La version 1.42.0 simplifie le volet Playlists. Elle retire les étiquettes et les favoris des pistes et des playlists. Les données déjà enregistrées sont ignorées et restent intactes. Les favoris des scènes et les étiquettes du Journal gardent leur fonctionnement.

## Pendant la partie

- **Ambiance et transition** se trouve au clic droit sur une scène ou un dossier de scènes. Les paramètres du module contiennent les réglages du monde. Chaque choix se transmet du monde aux dossiers puis aux scènes. Le bouton « Hériter » rétablit le choix du niveau supérieur pour la seule rubrique concernée.
- **Ambiance** règle la lumière, la météo et l’intensité. **Transition** donne accès au fondu et aux sept autres effets. La vitesse se règle au niveau du monde. **Nom affiché** permet de masquer le titre ou de le personnaliser par scène. Sans titre personnalisé, les joueurs voient le nom de navigation, ou le vrai nom si celui de navigation est vide. « Rejouer l’arrivée » utilise la miniature de prévisualisation. Annuler ferme l’aperçu sans sauvegarder.
- **Fondu et transitions pour le MJ** reste activé par défaut. Les choix déjà enregistrés sont respectés. La qualité « Éteints » coupe les effets, transitions et titres sur l’écran concerné.
- **Journal** conserve les préférences individuelles, l’ordre, les groupes, les replis, les noms courts, les icônes, les couleurs, la police, les hauteurs, le retrait et les permissions. « Apparence du dossier » gère les cadres et leur héritage dans l’affichage classique. Les deux vues Codex utilisent leur présentation habituelle.
- **Scènes et Playlists** gardent les images et les icônes au clic droit. Les effets de cadre et les dégradés personnalisés des dossiers sont retirés. Les anciens réglages restent enregistrés. Acteurs et Objets conservent les couleurs Foundry et les réglages Codex. L’historique des activations de scènes est local au navigateur, par monde et MJ.
- **Playlists** permet de rechercher par nom de dossier, de playlist et de piste. Les mots peuvent se répartir entre ces trois niveaux. La barre d’outils regroupe la recherche, le tri, la sélection multiple et les réglages. Les tris disponibles sont l’ordre Foundry, l’ordre alphabétique et les lectures récentes de la session. Un ancien tri par favoris revient à l’ordre Foundry. Les fondus et les valeurs par défaut en cascade restent disponibles.

## Contrôles avant publication

Exécuter `node --test tests/interface.test.mjs` avec Node 24 pour les vérifications sans Foundry. Avec Playwright pour Python et Chromium installés, exécuter `python tests/playlists.py` pour les playlists, `python tests/scenenav.py` pour la navigation rapide et `python tests/handouts.py` pour le collage et la sauvegarde des fiches Document. Sur une copie du monde avec un MJ et un joueur, vérifier les points suivants.

1. Tester chaque accès au menu et le réglage de fond de carte. Choisir un fondu et un titre personnalisé, changer de scène puis contrôler les deux écrans. Essayer aussi une scène dont le nom réel est secret.
2. Alterner réglages du monde, du dossier et de la scène. Vérifier « Hériter », « Annuler » et le retour à l’ambiance précédente. Contrôler le clic simple, le double-clic, le mémo, l’Atlas et les raccourcis.
3. Replier un groupe du Journal, modifier un sous-dossier, puis recharger. Contrôler les trois vues, les noms longs, les permissions et le tri manuel. Vérifier les accès au Kiosque et aux Chroniques côté joueur.
4. Essayer la lecture multiple, les fondus et la recherche avec des playlists volumineuses. Vérifier le chat de groupe, les contrastes et la sauvegarde d’une chronique.
5. Comparer les temps d’interaction entre les deux versions sur la même machine, avec les mêmes modules, à froid puis à chaud. Les tests de navigateur avec API simulée ne mesurent pas la latence du serveur ni celle du monde réel.

## Liens avec la suite Manhwa

La suite compte un système (Fiche - Manhwa) et 11 modules. La Fiche centralise les données que les modules lisent via `globalThis.MANHWA`.

- Suit le thème `data-ms-theme` posé par la Fiche.
- Lit `HORLOGIA` (Horlogia) pour dater les Chroniques.
- Vérifier `game.modules.get(id)?.active` avant d'appeler l’API d’un autre module.

## Livraison

1. Vérifier que le numéro de version est disponible et que le module démarre dans le monde de test.
2. Construire l’archive depuis le commit validé.
   ```bash
   git archive --format=zip --prefix=sidebar-manhwa/ -o sidebar-manhwa.zip HEAD module.json scripts styles
   ```
3. Après validation, joindre `module.json` et `sidebar-manhwa.zip` à la release GitHub correspondante. Le manifeste désigne la dernière version publiée.
4. Dans The Forge, utiliser « Install From Manifest » avec l’URL versionnée de la release. Éviter la mise à jour globale. Redémarrer le monde de test et vérifier la version installée.
