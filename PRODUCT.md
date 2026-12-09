# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Public principal : le client et le jury.** Le projet académique PRJINFO-18 est évalué par le client, M. Nabil Tazi, lors des debriefs et de la soutenance. Ils regardent une démonstration sur plusieurs ordinateurs et doivent constater que chaque exigence du cahier des charges est remplie. Ils doivent aussi comprendre ce que fait la blockchain à chaque étape.

**Rôles joués dans l'application** (par l'équipe pendant la démo, et par de vrais acteurs si le projet devient un pilote) :

- **Fournisseur :** crée un lot et obtient son hash et son QR Code.
- **Transporteur :** met à jour le statut du lot et envoie les mesures des capteurs.
- **Gestionnaire :** valide les demandes d'accès, suit les lots et les alertes, règle les seuils.
- **Destinataire :** valide la réception ou ouvre un litige.
- **Public :** n'importe qui scanne le QR Code d'un lot, en général sur téléphone et sans compte, et lit son historique.

## Product Purpose

L'application remplace les registres centralisés (Excel, ERP cloisonnés), opaques et falsifiables. Elle permet :

- d'enregistrer de façon immuable, horodatée et signée chaque événement logistique ;
- d'appliquer automatiquement des règles via un Smart Contract (chaîne du froid, délais) ;
- de retracer l'historique d'un lot à partir de son identifiant ou de son QR Code.

La réussite se mesure de trois façons :

1. Le debrief et la soutenance sont validés : le client voit chaque exigence remplie et comprend les coulisses.
2. Une personne non technique crée ou rejoint un réseau, puis fait son travail seule, sans aide de l'équipe.
3. Le prototype peut évoluer vers un pilote réel.

## Positioning

Il n'y a pas de serveur central. Chaque organisation fait tourner sa propre copie de la blockchain (Hyperledger Besu, consensus QBFT) sur sa machine. Chaque action est signée par le compte de la personne qui la fait. Les règles du Smart Contract s'appliquent de la même façon sur toutes les copies.

Les données privées restent hors chaîne : seul leur hash est publié, ce qui permet de détecter toute modification.

L'application montre son propre fonctionnement. Après chaque action, le panneau « Ce qui vient de se passer en coulisses » détaille le hachage, la signature, les contrôles du contrat, le bloc et les événements.

## Operating Context

**Démarrage :**

- Une seule commande (`npm start`, ou double-clic sur `Lancer.command` / `Lancer.bat`) lance l'interface, l'API et le nœud Besu.
- Au premier lancement, l'application télécharge elle-même Java et Besu.
- La première machine crée le réseau, et son compte devient Gestionnaire. Les suivantes le rejoignent avec l'adresse d'une machine membre et un code d'invitation.

**Pendant la démo :**

- La démo prévue tourne sur 4 ordinateurs du même réseau local, chacun représentant une organisation. Une répétition sur une seule machine a réussi ; le test sur 4 vraies machines reste à mener.
- Les validateurs sont ajoutés ou retirés par un vote dans l'onglet Réseau.
- Un téléphone ou un autre poste ouvre `http://<IP d'un nœud>:3000`, sans rien installer.
- L'interface a deux modes. Le mode **Opérateur** utilise des mots du métier ; le mode **Technique** montre les blocs, le P2P, le QBFT et les appels du contrat pour la démonstration.

## Capabilities and Constraints

**Fonctions :**

- Création de lot, avec hash, QR Code et étiquette imprimable.
- Mise à jour du statut et mesures des capteurs, venant d'une passerelle IoT avec simulateur.
- Alertes automatiques de chaîne du froid et de retard. Un « keeper » sur chaque nœud vérifie les délais toutes les 10 secondes.
- Gestion des rôles dans le contrat : un compte demande un rôle, le Gestionnaire le lui attribue.
- Page publique de suivi du lot, avec contrôle d'intégrité entre les données hors chaîne et le hash inscrit sur la chaîne.
- Explorateur des blocs et des transactions, diagnostic des connexions entre machines.

**Contraintes :**

- L'interface est **uniquement en français**, et aucune traduction n'est prévue.
- La **page publique du lot est conçue d'abord pour le téléphone**, pour des visiteurs sans compte.
- Le cahier des charges impose des logiciels open source uniquement, et la confidentialité : les données sensibles sont hachées et gardées hors chaîne.

**Choix propres au prototype, à remplacer pour un pilote :**

- Chaque application garde les clés de ses utilisateurs, chiffrées par leur mot de passe. Un pilote utiliserait le wallet propre à chaque acteur.
- Les données hors chaîne sont dans un fichier JSON. Un pilote utiliserait une vraie base de données.

**Encore ouvert (questions au client, voir `docs/suivi-debrief.md`) :**

- Profil « Auditeur » en lecture seule.
- Réservation des ressources de transport et de stockage.
- Budget des fonctions Fct7 et Fct8.
- Les validateurs doivent-ils représenter des organisations différentes ?

## Brand Commitments

Les titres des pages sont « Traçabilité logistique » (application) et « Suivi du lot » (page publique). Les noms des quatre profils (Fournisseur, Transporteur, Gestionnaire, Destinataire) viennent du canevas de spécifications et doivent rester tels quels.

Style visuel choisi le 2026-12-08 : « tour de contrôle » dans le style de Carbon (en-tête et navigation latérale sombres, contenu clair, icônes Carbon sous licence Apache-2.0, police IBM Plex). Inspiré d'IBM Food Trust et de TradeLens, sans leur marque : ni logo ni nom IBM. Le motif propre au produit est la plage de température tolérée : une bande bleu glacier, marquée de rouge là où une mesure en sort.

## Evidence on Hand

- **Documentation :** `docs/` contient le cadrage (`framework.md`), le parcours détaillé (`parcours.md`), le consensus (`consensus.md`), la persistance (`persistance.md`), le réseau (`reseau.md`), le plan de test sur 4 machines (`test-4-machines.md`) et le suivi des décisions du debrief (`suivi-debrief.md`).
- **Tests et démo :** tests du contrat (`npm test`), scénario de démo (`npm run demo`), simulateur IoT (`npm run iot`).
- **Ce qui n'existe pas :** il n'y a ni client réel, ni pilote, ni données de production, ni témoignage. Les noms d'organisations utilisés dans les tests et les démos sont fictifs et ne doivent pas être présentés comme des références.

## Product Principles

1. **Rendre le mécanisme visible.** Chaque action peut montrer ce qu'elle a fait sur la chaîne. Le client doit comprendre la blockchain en regardant l'application, pas en lisant le code.
2. **Utilisable sans formation.** Une personne non technique doit savoir à chaque écran ce qui se passe et quoi faire ensuite. Le jargon technique reste dans le mode Technique.
3. **Ne rien affirmer de plus que ce que la chaîne prouve.** L'interface dit d'où vient une information (quelle machine, quel compte) et ce qu'une vérification prouve ou non.
4. **Les raccourcis du prototype restent remplaçables.** Les choix faits pour la démo (clés gardées par l'application, stockage JSON) ne doivent pas bloquer le passage à un pilote.
