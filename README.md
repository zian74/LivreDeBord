# LivreDeBord

Livre de bord pour mes roadtrips en fourgon aménagé. Webapp statique (sans dépendance, sans serveur requis) consultable depuis téléphone, tablette et PC, en ligne comme hors ligne.

## Fonctionnalités

- Saisie des séjours :
  - nom du séjour
  - date de début / date de fin
  - kilométrage au départ / kilométrage au retour
  - type de stationnement : `Free`, `France Passion`, `Camping`, `Mixte`, `Autre`
  - météo : `Canicule`, `Chaud`, `Confort`, `Frais`, `Froid`, `Glacial`
- Calculs automatiques pour chaque séjour :
  - **durée en jours** = (fin − début) + 1
  - **nuits** = fin − début (en jours)
  - **kilomètres parcourus** = retour − départ
- Tableau de bord (TBO) : totaux et moyennes (séjours, km, nuits, durée), répartitions par stationnement, par météo et par année, et coûts par jour d'utilisation : brut = (prix d'achat + gazoil + AdBlue + dépenses d'entretien + pneus + recharges de gaz) / durée totale des séjours, net = frais seuls / durée totale.
- Export / import JSON de **toutes** les données (séjours, fiche, coûts, entretien, carburant, AdBlue, pneus, gaz, élec, cellule) depuis la page « Paramètres ».

## Structure du dépôt

```
├── index.html                  Page « Séjours » : liste + carte « Nouveau séjour » (bouton, masquée au chargement)
├── stats.html                  Page « Tableau de bord » : statistiques
├── parametres.html             Page « Paramètres » : statut NAS, Synchroniser, configuration WebDAV + export/import JSON de toutes les données
├── donnees-techniques.html     Page « Données techniques » : onglets Porteur (fiche du fourgon : immatriculation, châssis, dimensions, poids, huile/batterie…, prix d'achat) et Cellule (équipements de la cellule)
├── autonomie-electrique.html   Page « Calculateur d'autonomie électrique » : batterie Ah, équipements cochables, conso Ah/j et autonomie j/h
├── carnet-entretient.html      Page « Carnet d'entretient » : onglets Interventions (vidange, CT, courroie, étanchéité : historique + prochaine échéance) et Dépenses (date, type, coût)
├── carburant.html              Page « Carburant » : pleins (date, L, prix, km), €/L, L/100km, stats par année
├── adblue.html                 Page « AdBlue » : pleins (date, L, prix total facultatif, km), km depuis dernier plein, conso par année
├── pneumatique.html            Page « Pneumatique » : achats de pneus + jeux été/hiver (pose/retrait, km, jours)
├── gaz.html                    Page « Gaz » : tuile Bouteilles (13 kg) en haut (capacités restantes + autonomie) + onglets Equipements (recharges auto-numérotées avec prix, bouteille concernée remise à 100 %), Autonomie (calculateur de conso gaz) et Lyres (dates de péremption des 2 lyres)
├── css/style.css               Feuille de style responsive (mobile → PC)
├── js/
│   ├── model.js                Enums, validation et calculs (durée, nuits, km)
│   ├── storage.js              Stockage local (localStorage) + export/import JSON + adaptateur NAS WebDAV (LDB.NAS)
│   ├── common.js               Mise en forme (dates, km), navigation (LDB.PAGES) + service worker
│   ├── app.js                  Interface de la page Séjours (CRUD)
│   ├── stats.js                Interface du tableau de bord
│   ├── parametres.js           Interface de la page Paramètres (NAS + export/import JSON complet)
│   ├── donnees-techniques.js   Interface de la page Données techniques (fiche LDB.Fiche + onglets Porteur/Cellule : LDB.Cellule, LDB.calculGaz)
│   ├── carnet-entretient.js    Interface du carnet d'entretient (LDB.Entretien, échéances)
│   ├── carburant.js            Page Carburant (LDB.Carburant, LDB.statsCarburant)
│   ├── adblue.js               Page AdBlue (LDB.Adblue, LDB.statsAdblue)
│   ├── pneumatique.js          Page Pneumatique (LDB.Pneus, LDB.statsPneus)
│   ├── gaz.js                  Page Gaz (LDB.Gaz : lyres, recharges avec n° auto LDB.prochainNumeroRecharge ; tuile Bouteilles 13 kg ; onglet Autonomie : appareils gaz cochables LDB.Cellule.consoGaz, LDB.calculGaz)
│   └── autonomie-electrique.js Page Autonomie élec. (LDB.Elec, LDB.calculElec)
├── manifest.webmanifest        Manifest PWA (installation sur téléphone)
├── sw.js                       Service worker (hors ligne ; network-first : les mises à jour de Pages sont servies dès la navigation suivante)
├── assets/icon.svg             Icône de l'application
└── data/exemple-sejours.json   Exemple de fichier importable
```

La barre de navigation est générée par `js/common.js` à partir de `LDB.PAGES` : chaque page déclare `<nav class="app-nav" data-page="…"></nav>`.

## Utilisation

Ouvrir `index.html` directement dans un navigateur, ou servir le dossier (nécessaire pour le mode hors ligne / PWA) :

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

Sur téléphone : menu du navigateur → « Ajouter à l'écran d'accueil » pour installer l'application.

## Stockage des données

1. **Phase 1 — local** : les données sont enregistrées dans le `localStorage` du navigateur. La page **Paramètres** (boutons **Exporter JSON** / **Importer JSON**) produit un fichier JSON complet de toutes les données, réimportable.
2. **Phase 2 — NAS (MyCloudEX2Ultra, WebDAV)** : voir ci-dessous.

Pour tester avec des données : importer `data/exemple-sejours.json` depuis la page Paramètres.

## Phase 2 — synchronisation NAS (WebDAV)

Le module `LDB.NAS` (`js/storage.js`) parle WebDAV au NAS : un seul fichier JSON (`livre-de-bord.json`, **version 7**) est lu (GET) et écrit (PUT) sur le NAS. Il contient désormais quatorze blocs : `sejours`, `fiche` (données techniques), `couts`, `entretien`, `carburant`, `adblue`, `pneusAchats`, `pneusPeriodes`, `gazLyres`, `gazRecharges`, `elecConfig`, `elecEquipements`, `celluleEquipements`, `celluleConsoGaz`. Le `localStorage` reste le cache local : l'appli fonctionne hors ligne, et se synchronise avec le NAS quand il est joignable. La fiche technique, les coûts et l'historique d'entretient sont donc aussi stockés sur le NAS et partagés entre appareils.

## Carnet d'entretient

Règles de prochaine échéance (calculées dans `js/model.js`, `LDB.prochaineEcheance`) :

- **Vidange huile moteur** : tous les 2 ans ou 48 000 km (depuis la dernière vidange, ou la 1ère mise en circulation)
- **Contrôle technique** : 4 ans après la 1ère mise en circulation, puis tous les 2 ans
- **Courroie de distribution** : 5 ans après la 1ère mise en circulation ou 144 000 km
- **Contrôle d'étanchéité** : tous les ans

La 1ère mise en circulation est lue dans la fiche « Données techniques » ; le kilométrage actuel est estimé au dernier trajet saisi (max des km départ/retour). Chaque type affiche un badge de statut (À jour / Bientôt ≤ 30 j ou 2 000 km / En retard) et l'historique des interventions (date, km, note), supprimable. L'historique est synchronisé sur le NAS comme le reste (bloc `entretien`).

## Calculateur d'autonomie électrique

- **Batterie auxiliaire** : capacité en Ah (champ dédié).
- **Équipements** : liste avec case à cocher « inclure dans le calcul » ; par équipement : type/nom, quantité, puissance (W), temps d'utilisation/jour (h). Calculs (`js/model.js`) : consommation unitaire **A = W / 12 V**, consommation/jour **Ah/j = A × h/j × quantité**.
- **Résultats** : consommation totale **Ah/jour** (équipements cochés uniquement), **autonomie en jours** = capacité Ah / conso Ah/j, et **autonomie en heures** (jours × 24, affichée en h min).
- Données synchronisées sur le NAS (blocs `elecConfig`, `elecEquipements`).

**Règle de synchronisation** : le champ `exporteLe` du fichier distant est comparé à l'horodatage du dernier changement local ; la version la plus récente gagne (téléchargement si le NAS est plus récent, envoi sinon). Au chargement de la page et après chaque saisie/suppression/import, une synchro est tentée automatiquement ; le bouton **Synchroniser** la force à la demande. Le statut NAS s'affiche à côté des boutons.

### Mise en place côté NAS (MyCloudEX2Ultra)

> **My Cloud OS 5** : WD a retiré le service WebDAV du tableau de bord (les ports historiques 8080/4443 ne sont valables que sous OS 3). Sous OS 5, il faut réactiver les modules `mod_dav` d'Apache en SSH : charger `mod_dav`/`mod_dav_fs`, puis ajouter sur le partage un bloc `<Directory>` avec `DAV On`, une authentification Basic (`htpasswd`) et les en-têtes CORS (`Header always set Access-Control-Allow-Origin "*"`, `...-Methods "GET, PUT, OPTIONS, DELETE"`, `...-Headers "Authorization, Content-Type"`, avec `OPTIONS` exempté d'auth via `<LimitExcept OPTIONS>`). Le partage est alors servi par le serveur Web principal, en HTTP sur le **port 80**.

1. Créer un partage dédié (ex. `LivreDeBord`) et un **compte utilisateur dédié** n'ayant accès qu'à ce partage.
2. Noter l'URL WebDAV du fichier, par ex. `http://192.168.1.50/LivreDeBord/livre-de-bord.json` (adapter IP/port/partage à votre configuration ; le dossier doit exister, le fichier sera créé au premier envoi).

### Configuration dans l'appli

Page **Séjours** → bouton **NAS…** → renseigner l'URL, l'utilisateur, le mot de passe, cocher « Activer la synchronisation », puis **Tester la connexion** et **Enregistrer**.

- Les identifiants sont stockés **uniquement** dans le `localStorage` du navigateur (clé `livredebord.nas.config.v1`) : ils ne sont jamais écrits dans le dépôt.
- Certificat auto-signé du NAS : ouvrez d'abord l'URL WebDAV dans le navigateur et acceptez le certificat, sinon le navigateur refusera les appels `fetch`.
- CORS / contenu mixte : depuis `zian74.github.io` (HTTPS), le navigateur bloque à la fois l'absence d'en-têtes CORS et toute URL en `http://` (contenu mixte). Solutions : servir l'appli en local en HTTP (ex. `python -m http.server 8000` dans le dossier du dépôt, puis `http://localhost:8000`), ou utiliser une URL NAS en `https://` (port 443) après avoir accepté le certificat auto-signé ; dans les deux cas le NAS doit renvoyer `Access-Control-Allow-Origin: *`. À défaut, garder l'export/import JSON manuel via l'interface du NAS.
- Multi-appareils : ouvrez l'appli sur chaque appareil (téléphone, tablette, PC) et laissez la synchro récupérer le fichier le plus récent.

