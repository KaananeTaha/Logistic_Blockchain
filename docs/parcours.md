# Parcours détaillé, étape par étape

Ce document décrit chaque étape de la vie d'un lot et ce que fait la blockchain à chacune.

Dans l'application, le panneau **Coulisses** suit chaque action en 5 étapes (préparée, signée, diffusée, approuvée par les validateurs, inscrite au bloc) avec les vraies valeurs (hash, signature, numéro de bloc). Il reste ouvert à droite en **Vue blockchain** ; en **Vue métier**, le lien « Voir en coulisses » sous chaque résultat l'ouvre. La page **Registre** montre les blocs et la clé publique de chaque signataire.

Pour parcourir ces étapes sans réseau, la page **Tutoriel** rejoue l'histoire d'un lot sur des données fictives, dans le rôle choisi.

Légende : 🔗 inscrit sur la blockchain · 🗄 stocké hors chaîne · 🖥 visible à l'écran

---

## Étape 0 : la machine entre dans le réseau (assistant de premier lancement)

**Qui :** la personne qui installe l'application sur une machine. Détail : [reseau.md](reseau.md).

| # | En coulisses | Où |
|---|---|---|
| 1 | Une **clé de nœud** est créée sur la machine. Elle donne son identifiant réseau et son adresse de validateur. | 🗄 |
| 2a | **Créer un réseau** : le bloc génésis est écrit avec cette machine comme seul validateur, le nœud démarre, puis le compte du fondateur déploie le Smart Contract et devient Gestionnaire. | 🔗 |
| 2b | **Rejoindre** : avec l'adresse d'un membre et le code d'invitation, la machine reçoit le génésis, l'adresse du contrat et l'annuaire des nœuds, puis télécharge toute la chaîne. | 🔗 |
| 3 | Pour devenir **validateur**, la machine doit recueillir le vote de plus de la moitié des validateurs en place. | 🔗 |

## Étape 1 : créer un compte (écran « Se connecter » > Créer un compte)

**Qui :** tout nouvel acteur (fournisseur, transporteur, destinataire), sur sa machine. **Validé par :** le Gestionnaire, sur la sienne.

| # | En coulisses | Où |
|---|---|---|
| 1 | Une **clé privée** de 256 bits est tirée au hasard. Elle sert à signer ; elle ne doit jamais être partagée. | 🖥 (masquée) |
| 2 | La **clé publique** est calculée à partir de la clé privée (courbe elliptique secp256k1). Le calcul est à sens unique : on ne peut pas retrouver la clé privée. | 🖥 |
| 3 | L'**adresse** est dérivée de la clé publique : les 20 derniers octets de son hash keccak256. | 🖥 |
| 4 | La clé privée est **chiffrée avec le mot de passe** (8 caractères au moins) et enregistrée sur la machine. Se connecter, c'est la déchiffrer le temps de la session. | 🗄 |
| 5 | Le compte signe sa première transaction, `requestAccess(rôle, nom)` : il se présente et demande un rôle. Il n'a encore **aucun droit**. | 🔗 |
| 6 | La demande apparaît dans la liste **À traiter** du Gestionnaire (et sa cloche), sur sa propre machine : elle a voyagé par la blockchain, pas par un serveur. Il signe `grantRole(adresse, rôle)`. | 🔗 |
| 7 | Le contrat vérifie que l'appelant est bien Gestionnaire, puis enregistre le rôle. L'accueil du rôle apparaît chez le demandeur. | 🔗 🖥 |

**À retenir :** créer un compte, c'est créer une paire de clés ; personne ne l'« inscrit ». Ce qui donne des droits, c'est le rôle écrit dans le contrat par le Gestionnaire. Les noms et les rôles forment un annuaire public, lu par toutes les machines.

## Étape 2 : créer un lot (accueil Fournisseur)

| # | En coulisses | Où |
|---|---|---|
| 1 | Les données privées (n° de lot interne, prix) sont **hachées** : seul ce hash partira sur la blockchain. | 🖥 |
| 2 | La transaction `createLot(...)` est construite : nature, quantité, plage de température, date limite, destinataire, hash. | 🖥 |
| 3 | Le fournisseur la **signe** avec sa clé privée. Les nœuds retrouvent sa clé publique à partir de la signature : l'auteur est prouvé. | 🔗 |
| 4 | Le contrat vérifie : rôle Fournisseur, destinataire valide, seuils cohérents, date limite future. | 🔗 |
| 5 | La transaction est diffusée aux autres nœuds et entre dans un **bloc**, qui contient le hash du bloc précédent. Avec 4 validateurs, 3 doivent l'approuver. | 🔗 |
| 6 | L'événement `LotCreated` donne l'**identifiant unique** du lot. | 🔗 |
| 7 | Les données privées sont enregistrées hors chaîne, sur la machine du fournisseur uniquement ; le **QR Code** contenant le lien vers la page publique du lot est généré. **Imprimer l'étiquette** le met en page pour le colis. | 🗄 🖥 |

## Étape 3 : transporter (accueil Transporteur)

| # | En coulisses | Où |
|---|---|---|
| 1 | Le transporteur retrouve le lot (« Scanner le QR Code » avec la caméra, en HTTPS seulement ; sinon « Coller un lien » ou la liste de ses lots) et choisit le nouveau statut (pris en charge, douane, stockage, transit). Le transporteur ne peut pas déclarer le lot livré : c'est le destinataire qui le fait. | 🖥 |
| 2 | La note éventuelle (« Entrepôt de Casablanca ») est hachée ; le texte reste hors chaîne, sur la machine du transporteur. Une autre machine qui affiche le lot la lui demande et vérifie son hash avant de l'afficher. | 🗄 |
| 3 | `updateStatus` est signée par le transporteur ; le contrat vérifie son rôle et que le lot n'est pas clôturé. | 🔗 |
| 4 | Le contrat vérifie aussi la **date limite** : si elle est dépassée, il lève une alerte « retard ». | 🔗 |

## Étape 4 : mesures des capteurs (`npm run iot` ou accueil Transporteur)

| # | En coulisses | Où |
|---|---|---|
| 1 | Le capteur ouvre une session au nom du transporteur, puis envoie température et position à la **passerelle IoT** (l'application de sa machine). | 🖥 |
| 2 | Un capteur ne sait pas signer : la passerelle signe `recordSensorData` avec le compte du transporteur. | 🔗 |
| 3 | Le contrat compare la température à la plage tolérée. Hors plage : alerte **« Rupture de la chaîne du froid »**, une seule fois par lot. | 🔗 |
| 4 | L'alerte apparaît chez le Gestionnaire (**À traiter**, page **Alertes**, cloche) et sur la page de traçabilité. | 🖥 |

## Étape 5 : contrôle automatique des délais (sans action humaine)

Un contrat ne s'exécute jamais seul. Toutes les 10 s, le **keeper** de chaque machine cherche les lots en retard et appelle `checkDeadline`, qui inscrit l'alerte « retard » sur la blockchain. Cette transaction est signée par la clé du nœud : elle fonctionne même si personne n'est connecté.

## Étape 5 bis : changer les règles d'un lot en cours (Gestionnaire)

| # | En coulisses | Où |
|---|---|---|
| 1 | Le Gestionnaire modifie la plage de température ou la date limite d'un lot non clôturé et saisit un **motif, obligatoire**. | 🖥 |
| 2 | Le motif est haché et stocké hors chaîne sur sa machine ; son hash est **joint à la transaction** `setRules` (ajouté à la fin des données envoyées), sans changer le contrat. | 🗄 🔗 |
| 3 | Le contrat vérifie le rôle Gestionnaire et la cohérence des seuils, puis émet `RulesUpdated`. Les mesures déjà inscrites gardent les règles en vigueur au moment de leur relevé. | 🔗 |

## Étape 6 : réception (accueil Destinataire)

| # | En coulisses | Où |
|---|---|---|
| 1 | Le destinataire consulte l'historique complet du lot avant de signer son constat. | 🖥 |
| 2a | **Conforme** : `confirmDelivery` signée. Le contrat vérifie que c'est bien le destinataire prévu, puis clôture le lot. Si aucun transporteur ne l'a pris en charge ou si aucune température n'a été mesurée, il doit cocher « J'ai vérifié le colis moi-même ». | 🔗 |
| 2b | **Non conforme** : le motif (visible par quiconque scanne le QR Code) est haché, puis `raiseDispute` est signée. Le lot est clôturé en « Litige ». | 🔗 🗄 |
| 3 | Après clôture, plus aucune écriture n'est acceptée sur ce lot. La blockchain ne prévoit pas de résolution du litige : elle se règle entre les parties. | 🔗 |
| 4 | Le Gestionnaire peut **Marquer comme traité** un litige réglé : simple note sur sa machine, qui le retire de sa liste À traiter. | 🗄 |

## Étape 7 : consultation et audit (page ouverte par le QR Code)

| # | En coulisses | Où |
|---|---|---|
| 1 | L'historique est lu directement dans le contrat (lecture gratuite, aucune transaction). | 🔗 |
| 2 | La machine qui détient les données privées les **re-hache** et compare avec le hash inscrit : « Données privées intactes » ou « Données privées MODIFIÉES » (verdict : « Données du fournisseur modifiées après coup »). Les autres machines affichent « non disponibles sur cette machine ». | 🖥 |
| 3 | La courbe de température affiche toutes les mesures et la plage tolérée. | 🖥 |

## Cas de refus

Un acteur tente une action qui ne relève pas de son rôle, par exemple le Fournisseur qui veut mettre à jour un statut de transport. Le nœud **simule** la transaction, le contrat répond « Role non autorise », et **rien n'est inscrit**. Les coulisses affichent l'étape « Refusée par le Smart Contract ».

---

Pour voir tout ce parcours en une commande : `npm run demo -- --manager "<compte Gestionnaire>" --password <mot de passe> --details`.
