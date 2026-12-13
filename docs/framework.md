# Architecture et décisions techniques

Ce document décrit ce que fait le projet, comment il est découpé, et les choix techniques retenus avec leur justification.

## 1. Objectif

Remplacer les registres logistiques centralisés (tableurs, ERP cloisonnés), modifiables sans trace, par une application décentralisée qui :

1. enregistre chaque événement logistique de façon immuable, horodatée et signée ;
2. applique automatiquement des règles par Smart Contract (chaîne du froid, délais) ;
3. permet de retracer l'historique d'un lot grâce à un identifiant unique et un QR Code.

Contraintes : composants open-source uniquement, confirmation des transactions en quelques secondes, confidentialité des données commerciales (seul leur hash est publié).

## 2. Décisions

| Sujet | Choix | Justification |
|---|---|---|
| Blockchain | **Ethereum / Solidity** sur un réseau privé **Hyperledger Besu**, consensus **QBFT** ; Hardhat pour compiler et tester le contrat | Open-source, compatible avec l'outillage Ethereum, finalité immédiate. Hyperledger Fabric est plus lourd à déployer pour un gain limité ici. Détail : [consensus.md](consensus.md). |
| Confidentialité | Hash des données privées sur la chaîne, données brutes **hors chaîne**, sur la machine de leur auteur | On prouve l'intégrité sans révéler le contenu : toute modification change le hash. |
| Contrôle d'accès | Rôles gérés dans le contrat : un compte demande un rôle (`requestAccess`), le Gestionnaire l'attribue (`grantRole`) | Les 4 profils ont des droits différents. L'annuaire étant sur la chaîne, toutes les machines voient les mêmes comptes sans serveur central. |
| Règles automatiques | Vérifiées par le contrat à chaque transaction (mesure, statut) ; un événement `AnomalyRaised` signale l'anomalie | Un contrat ne s'exécute que lorsqu'on l'appelle : les contrôles sont donc placés dans les transactions elles-mêmes. Une seule alerte chaîne du froid par lot. |
| Délais | Le **keeper** de chaque machine appelle `checkDeadline()` toutes les 10 s, signé par la clé du nœud | Sans transaction, un lot oublié ne serait jamais déclaré en retard ; le keeper fonctionne même si personne n'est connecté. |
| Capteurs IoT | Passerelle dans l'application, qui signe `recordSensorData` avec la session d'un Transporteur | Un capteur ne sait pas signer de transaction. |
| Deux identités | Le **nœud** (la machine) et le **compte** (la personne) sont distincts, dans une seule interface | Peu de validateurs, beaucoup d'utilisateurs ; un utilisateur n'a pas à héberger de nœud. Détail : [reseau.md](reseau.md). |
| Signature | Chaque application garde les clés de ses utilisateurs, chiffrées par leur mot de passe, et signe pendant leur session | Une clé par acteur sans installer de wallet. En production, chaque acteur signerait depuis son propre wallet. |
| Changement de règles | `setRules` réservé au Gestionnaire, sur un lot non clôturé, avec un motif obligatoire dont le hash est joint à la transaction | La modification reste justifiée et vérifiable sans modifier le contrat. Les mesures déjà inscrites restent jugées selon les règles en vigueur au moment du relevé. |
| Litiges | Le destinataire clôture le lot en litige avec un motif ; la résolution se fait hors blockchain | Le contrat constate ; il n'arbitre pas. Le Gestionnaire peut marquer un litige comme traité, sur sa machine. |
| Persistance | Chaque nœud Besu écrit la chaîne sur disque ; les données hors chaîne sont un fichier par blockchain | La persistance vient de la réplication : chaque nœud garde une copie complète. Détail : [section 4](#4-persistance). |
| Déploiement | Un seul processus Node.js lance l'interface, l'API et le nœud Besu ; Java et Besu sont téléchargés au premier lancement | Une seule installation (Node.js) et une seule commande par machine. |
| Interface | Pages par rôle, deux niveaux de détail (Vue métier, Vue blockchain), panneau Coulisses, tutoriel sur données fictives | Rendre visible ce que fait la blockchain sans l'imposer à ceux qui n'en ont pas besoin. |
| Périmètre | La réservation des ressources de transport et de stockage n'est pas couverte | Décision du client : hors périmètre. |

## 3. Architecture

```
 Sur chaque machine :
 Capteurs IoT / simulateur ──► Application (API Express) ──► Nœud Besu local ◄──► nœuds des autres machines
 Interface web (HTML/JS)   ──►   │  comptes chiffrés              │
          ▲                      │  annuaire des nœuds            └─ Smart Contract (même état partout)
          └──────────────────────┴─ données privées hors chaîne (propres à la machine)
```

1. **Contrat** ([contracts/LogisticsTraceability.sol](../contracts/LogisticsTraceability.sol)) : source de vérité et règles. Stocke les lots, leur historique, les mesures et les rôles ; émet les événements.
2. **Application** ([backend/](../backend)) : cycle de vie du nœud (création, adhésion, pairs, validateurs), comptes et sessions, signature et envoi des transactions, QR Codes, passerelle IoT, stockage hors chaîne, contrôle d'intégrité, keeper des délais, notifications.
3. **Interface** ([frontend/](../frontend)) : assistant de premier lancement, connexion, accueil propre à chaque rôle, lots et dossier de lot, alertes, réseau, registre (explorateur de blocs), glossaire et tutoriel. Plus une page publique de traçabilité, ouverte par le QR Code, consultable sans compte.

## 4. Persistance

| Donnée | Où | Comment elle persiste |
|---|---|---|
| Blocs, transactions, état du contrat (lots, rôles, historique, mesures) | `app-data/besu-data/` | Écrite sur disque par chaque nœud Besu (RocksDB) et répliquée sur tous les nœuds |
| Données privées des lots, notes, litiges marqués « traités », notifications lues | `app-data/offchain/<chainId>-<contrat>.json` | Un fichier par blockchain, sur la machine de leur auteur ; changer de réseau ne mélange pas les données |
| Comptes utilisateurs | `app-data/keystore/` | Un fichier chiffré par compte (mot de passe) ; noms et rôles sont sur la blockchain |
| Identité et configuration de la machine | `app-data/nodekey`, `config.json`, `genesis.json` | Créés à la création du réseau ou à l'adhésion |

Fermer puis relancer l'application conserve tout : le nœud repart de sa base et rattrape les blocs produits entre-temps. Une machine qui perd ses données les récupère des autres en rejoignant à nouveau le réseau. Sauvegarder `app-data/` (ou le dossier `APP_HOME`) sauvegarde tout ; Réseau > **Quitter le réseau** efface le nœud et sa chaîne, mais garde les comptes.

Options étudiées pour la chaîne :

| Option | Verdict |
|---|---|
| Hardhat | Tout en mémoire, perdu à l'arrêt : gardé seulement pour les tests du contrat. |
| Ganache avec base sur disque | Projet archivé, plus maintenu. |
| Anvil (Foundry) avec export d'état | Nœud unique de développement : ne répond pas au besoin de décentralisation. |
| **Nœuds Besu avec un dossier de données** | **Retenu** : persistance sur disque et réplication, sur le même réseau que l'application. |

## 5. Fonctions et code

| Fonction | Profils | Où dans le code |
|---|---|---|
| Fct1 Création et enregistrement d'un lot | Fournisseur | `createLot`, `POST /api/lots`, accueil Fournisseur |
| Fct2 Mise à jour du statut | Transporteur | `updateStatus`, `POST /api/lots/:id/status`, accueil Transporteur |
| Fct3 Données IoT | Transporteur | `recordSensorData`, `POST /api/iot/:lotId`, `scripts/iot-simulator.js` |
| Fct4 Exécution des règles | Tous | `recordSensorData`, `checkDeadline`, `backend/src/keeper.js`, événement `AnomalyRaised` |
| Fct5 Consultation par QR Code | Tous, et le public | `getLot`, `getHistory`, `frontend/lot.html` |
| Fct6 Validation de la livraison | Destinataire | `confirmDelivery`, `raiseDispute`, accueil Destinataire |
| Fct7 Tableau de bord et alertes | Gestionnaire | `GET /api/alerts`, `GET /api/notifications`, accueil Gestionnaire (À traiter), page Alertes |
| Fct8 Gestion des accès et des règles | Gestionnaire | `requestAccess`, `grantRole`, `setRules`, accueil Gestionnaire |

## 6. Limites connues

- Les clés des utilisateurs sont gardées (chiffrées) par l'application qui les héberge ; un wallet par acteur les remplacerait en production.
- Le code d'invitation protège l'annuaire, pas le protocole pair-à-pair : il faudrait y ajouter la liste d'autorisation des nœuds de Besu (*permissioning*).
- L'ordre des statuts de transport n'est pas imposé (ex. `Créé → En douane` est accepté).
- Les données privées d'un lot sont lisibles par quiconque accède à l'application de la machine qui les détient. Les notes hors chaîne ne sont lisibles ailleurs que tant que la machine de leur auteur est en ligne.
- Notifications dans l'application uniquement (ni e-mail ni push). Scan du QR Code par caméra et GPS du navigateur indisponibles sans HTTPS.
- Le stockage hors chaîne est un fichier JSON par machine, sans accès concurrent ni sauvegarde automatique ; en production, une base de données par organisation. Les documents volumineux (bons de livraison, photos) iraient dans un stockage de fichiers, avec leur hash sur la chaîne.
