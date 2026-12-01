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
- Tableau de bord (TBO) : totaux et moyennes (séjours, km, nuits, durée), répartitions par stationnement, par météo et par année.
- Export / import JSON pour sauvegarder et transférer les données.

## Structure du dépôt

```
├── index.html                  Page « Séjours » : formulaire de saisie + liste
├── stats.html                  Page « Tableau de bord » : statistiques
├── css/style.css               Feuille de style responsive (mobile → PC)
├── js/
│   ├── model.js                Enums, validation et calculs (durée, nuits, km)
│   ├── storage.js              Couche de stockage (localStorage + export/import JSON)
│   ├── common.js               Mise en forme (dates, km) + enregistrement du service worker
│   ├── app.js                  Interface de la page Séjours (CRUD)
│   └── stats.js                Interface du tableau de bord
├── manifest.webmanifest        Manifest PWA (installation sur téléphone)
├── sw.js                       Service worker (fonctionnement hors ligne)
├── assets/icon.svg             Icône de l'application
└── data/exemple-sejours.json   Exemple de fichier importable
```

## Utilisation

Ouvrir `index.html` directement dans un navigateur, ou servir le dossier (nécessaire pour le mode hors ligne / PWA) :

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

Sur téléphone : menu du navigateur → « Ajouter à l'écran d'accueil » pour installer l'application.

## Stockage des données

1. **Phase 1 — local** : les séjours sont enregistrés dans le `localStorage` du navigateur (clé `livredebord.sejours.v1`). Le bouton **Exporter JSON** produit un fichier complet, importable via **Importer JSON**.
2. **Phase 2 — NAS (MyCloudEX2Ultra)** : le fichier JSON exporté est déposé sur le partage du NAS. L'architecture prévoit un second adaptateur dans `js/storage.js` (même interface : `lister`, `enregistrer`, `supprimer`, `exporterJSON`, `importerJSON`) branché sur le NAS en WebDAV, sans toucher à l'interface.

Pour tester avec des données : importer `data/exemple-sejours.json` depuis la page Séjours.
