# Batch & Co · V1

Planning de repas, réserves, courses, journal personnel, calories et pesées. L’application fonctionne sans compte. Elle s’ouvre sur la journée, sur ordinateur comme sur téléphone.

## Démarrer sans installer de dépendances

Avec **Node.js 22 ou supérieur**, extraire toute l’archive. Sous Windows, double-cliquer sur **lancer.bat**. Sinon, ouvrir un terminal dans le dossier contenant package.json et exécuter :

```sh
npm start
```

Ouvrir [localhost:8082](http://localhost:8082). Garder le terminal ouvert. Ctrl+C arrête le serveur. Le dossier dist est déjà compilé. Ouvrir directement index.html avec file:// ne suffit pas.

L’invité et les nouveaux profils commencent avec 400 ingrédients et 114 recettes modifiables, sans repas, pesée ni cible. Les profils existants peuvent utiliser **Ingrédients → Ajouter … ingrédients** pour importer les aliments manquants de la sélection de 201 nouveautés (en grammes), y compris ceux qu’ils auraient supprimés. Les ingrédients de même nom sont conservés, même avec une autre unité. Utiliser **Compléter les valeurs nutritionnelles** pour renseigner les champs vides sans remplacer leurs valeurs ni modifier les calories des préparations déjà cuites.

### Nutrition

Le catalogue embarque un extrait adapté de la [table Ciqual 2025 de l’Anses](https://doi.org/10.57745/RDMHWY) (version du 3 novembre 2025, Licence Ouverte 2.0). Pour les [haricots noirs cuits](https://fdc.nal.usda.gov/food-details/173735/nutrients) et l’[edamame préparé](https://fdc.nal.usda.gov/food-details/168411/nutrients), les valeurs proviennent de l’USDA FoodData Central. Les glucides sont estimés en soustrayant les fibres des glucides totaux et le sel en multipliant le sodium exprimé en grammes par 2,5. Les correspondances de noms et les masses par unité ou par 100 ml sont des estimations de Batch & Co. La fiche de chaque ingrédient indique la référence retenue, parfois un aliment proche, et permet de corriger les valeurs selon l’étiquette.

Les valeurs sont exprimées pour 100 g, 100 ml, une unité ou une boîte. Les recettes additionnent les quantités avant cuisson et divisent par le nombre de portions. Les traces, seuils et valeurs absentes restent inconnus. Un astérisque indique une somme partielle. Le journal conserve uniquement les totaux caloriques complets.

[Planning sur ordinateur](docs/semaine.png) · [Courses sur mobile](docs/courses.png) · [Spécification de départ](docs/V1.md)

## Première semaine

1. Dans Réserves, renseigner les aliments à la maison. Plusieurs lots sont possibles. Laisser la quantité vide si elle est inconnue.
2. Sur un créneau de Ma semaine, choisir une recette, préparer 4 portions, en servir 2, indiquer 1 pour soi et affecter les 2 autres à demain midi.
3. Dans Courses, toucher la flèche pour voir le calcul. Cocher en magasin et utiliser **Ranger mes achats** au retour. Saisir la quantité achetée en unité de base, par exemple 1 000 g pour un paquet de riz.
4. Ouvrir le repas et choisir **Cuisiné et servi**. Corriger les ingrédients, le rendement et, si utile, le poids du plat cuit. Confirmer les éventuels compléments hors inventaire.
5. Confirmer le service du lendemain. Une correction remplace le service existant. Annuler un service restitue les portions. Les ingrédients d’une préparation confirmée restent déduits. Pour un plat déjà mangé et non planifié, utiliser **J’ai mangé…** dans Jour : partir de la recette la plus proche et ajuster ses ingrédients, sans modifier la recette.
6. Dans Paramètres, définir les repères datés. Dans Jour, enregistrer les extras et la pesée. Confirmer ou passer les repas avant **Journée complète**. Une journée passée reste incomplète tant que tu ne la confirmes pas. Une correction rouvre la journée. Les données partielles ne produisent aucun bilan de déficit ou de surplus.

## Développer et publier

```sh
npm ci
npm run dev
```

Le serveur Eleventy écoute sur [localhost:8083](http://localhost:8083). Le service worker est désactivé sur ce port pour éviter de masquer les changements. Les ports 8082 et 8083 ont des stockages distincts. Pour tester le mode hors connexion, compiler puis démarrer sur 8082.

```sh
npm run check
npm start
```

Publier le contenu de dist sur un serveur statique HTTPS. Le serveur Node fourni sert uniquement la version locale. Sur téléphone, utiliser le site HTTPS. Après une première ouverture en ligne et la mise en cache, ajouter l’application à l’écran d’accueil. Fermer toutes les fenêtres de l’application puis rouvrir pour activer une mise à jour en attente.

Le manifeste `src/manifest.json`, la marmite `src/icon.svg` (favicon et logo animé), les icônes transparentes de 192 et 512 px et l’icône adaptative `src/icon-maskable-512.png`, sur fond vert, sont copiés dans `dist/`. Leurs chemins relatifs permettent aussi une publication dans un sous-dossier. L’installation dépend du navigateur : utiliser son menu d’installation ou d’ajout à l’écran d’accueil (sur iOS, le menu Partager de Safari).

Après une première visite en ligne et l’installation du service worker, l’application et les données locales invité/démo restent accessibles et modifiables hors ligne. Un profil Google autorisé sur cet appareil peut rouvrir ses courses hors ligne. La connexion et la synchronisation Drive manuelle nécessitent le réseau. Les URL avec paramètres, notamment les retours d’authentification, ne sont pas servies depuis le cache.

## Deployment

Batch & Co is a static site served by Nginx. Three scripts, run from a clone on the server, manage it:

| Script | Role |
| --- | --- |
| `ops/deploy.sh` | Test, build and publish a release, and set up Nginx and HTTPS |
| `ops/check.sh` | Check the online site, without changing anything |
| `ops/clean.sh` | Remove Batch & Co from the server, and nothing else |

```bash
# First deployment
bash ops/deploy.sh --ssl --email=you@example.org
bash ops/check.sh

# Update, after a git pull
bash ops/deploy.sh

# Return to the previous release
bash ops/deploy.sh --rollback

# See what cleaning would remove, then remove it
bash ops/clean.sh --dry-run
bash ops/clean.sh
```

Each deployment creates a new release, then switches to it at once: a failed build leaves the site unchanged. To move to
another domain, clean, then deploy again with `--domain=`.

Read the [deployment instructions](docs/DOC.md#deployment) for prerequisites and
[domain changes](docs/DOC.md#remove-or-change-the-domain) before you start.

## Architecture

| Emplacement | Responsabilité |
|---|---|
| src/index.njk, eleventy.config.js | Structure Nunjucks, compilation Eleventy, regroupement local JS et CSS par esbuild |
| src/nz | Nicolabz Design System : jetons, composants et coquille d’application (vendu localement, voir ci-dessous) |
| src/style.css | Styles métier (calendrier, courses, graphiques) construits sur les jetons Nicolabz |
| src/ui | Modules JS natifs, vues, formulaires et délégation des événements. Dialogue et contrôles HTML natifs, Web Awesome pour positionner la liste des sélecteurs avec recherche, icônes Lucide et Chart.js pour le graphique du poids |
| src/core | Règles de portions, courses, calories, données initiales, validation Zod et contrôles des liens |
| src/services/storage.js | IndexedDB, une transaction et une révision par écriture |
| src/services/api.js, config.js, sync.js | Client du service d’identité, configuration et comparaison versionnée des documents |
| src/worker.js | Cache limité aux fichiers publics du build. Aucun appel d’identité ou de synchronisation mis en cache |
| tests | Scénarios métier et de synchronisation avec node:test |

La structure, le client HTTP et le thème s’inspirent de [Pécule](https://github.com/Diuxx/budget-nicolabz/tree/e5ab997330c218ed48622f81fcdf593e74998eb9). Aucun CDN n’est requis pour lancer l’application.

### Nicolabz Design System

Batch & Co bundles the [Nicolabz Design System](https://github.com/Diuxx/nicolabz-design-system/tree/518f710) at commit `518f710` under `src/nz/`. To refresh the assets and their revision headers from a clean sibling checkout, run

```sh
npm run sync:design-system -- ../nicolabz-design-system
npm run check
```

Review the diff and update the revision link above. Local UI additions are tracked in [new-element.md](new-element.md).

## Stockage et confidentialité

IndexedDB conserve un document complet par espace invité, démo ou identifiant utilisateur. Le code clone le document, applique le changement, le valide et vérifie sa révision dans la transaction. Un onglet périmé doit recharger la page. Les données restent dans le navigateur. Avant de remplacer les données locales par un import, une copie de l’espace invité ou une restauration Drive, exporte-les depuis Paramètres. L’application ne conserve pas de copie précédente.

The app automatically requests persistent browser storage when available; the browser may prompt or refuse. The account menu reports whether it was granted. Manual deletion and other data loss remain possible, so keep external backups. Drive synchronization remains manual.

Le thème, le profil à revérifier et l’autorisation hors ligne sont dans localStorage. L’onglet mémorise la démo et la date de courses dans sessionStorage. Les jetons Google ne sont pas stockés par ce client.

**Les espaces sont séparés dans l’interface, sans chiffrement local.** La déconnexion masque le profil et conserve ses données sur l’appareil. L’invité est accessible à toute personne utilisant le navigateur. Copier les données invitées vers un compte laisse l’original en place. Sur un appareil partagé, utiliser des profils système distincts. Exporter régulièrement le JSON dans un emplacement privé. Effacer les données du site supprime également les copies locales.

Avec un compte Google, activer **Autoriser les courses hors ligne** sur un appareil de confiance pour rouvrir la liste si le service de session est inaccessible. Le redémarrage hors ligne de cet espace limite la navigation aux courses. Une page déjà ouverte peut rester visible. Le verrouillage de l’appareil reste nécessaire.

## Google et Drive facultatifs

Le ZIP contient le client. Le service [nodjs-google-auth](https://github.com/Diuxx/nodjs-google-auth) doit être déployé séparément. Le contrat et la configuration ont été comparés à la révision 7d2bf66.

1. Dans la page `/admin/applications` du service, déclarer l’application `batch` avec les origines autorisées, par exemple `http://localhost:8082` et `http://localhost:8083` en développement. **CLIENT_APPS_JSON** n’est importé qu’une fois, à la création de la base du service.
2. En production, utiliser uniquement l’origine HTTPS exacte de l’application, sans chemin ni barre finale. Les changements s’appliquent sans redémarrage.
3. Dans src/services/config.js, vérifier l’identifiant et l’URL de l’API. Par défaut, localhost utilise http://localhost:3000 et les autres hôtes utilisent https://auth.nicolabz.dev. Recompiler après modification. Utiliser localhost sur les deux services en développement.
4. Ouvrir le menu de compte, choisir **Connexion Google**, puis **Autoriser Google Drive** si nécessaire. Dans ce même menu, utiliser **Synchroniser** pour lire ou envoyer les changements. Aucun secret OAuth ne doit être intégré au site statique.

L’identifiant de l’application est batch. Le client utilise GET et PUT sur /api/sync/batch et envoie une enveloppe contenant le propriétaire et le document complet, journal et pesées inclus. Le propriétaire est vérifié à la lecture. L’API reste responsable du contrôle d’accès et des versions. L’application n’importe pas les anciens formats d’autres projets.

**La synchronisation est manuelle.** Une empreinte SHA-256 et une version servent de référence. Si les deux copies ont changé, ou si la référence manque, choisir DRIVE pour restaurer la copie distante ou LOCAL pour remplacer la copie distante. Annuler conserve les deux. Il n’y a pas de fusion. Une remise à zéro locale retire la référence et ne déclenche aucun envoi. Un conflit serveur impose de relancer la synchronisation.

## Limites de la V1

- Document local et import limités à 5 Mio. Le corps d’envoi à Drive est limité à 1 Mio. Au-delà de la limite Drive, utiliser l’export local.
- Known stock covers meals in cooking order, so a later week only counts what earlier planned weeks leave. Manually added articles use an existing ingredient or create one in the catalog and add to calculated needs. Previously saved free articles do not create stock.
- La cuisson utilise en priorité les lots datés. Les lots dont la date est dépassée restent visibles mais sont exclus du stock utilisable. La date indiquée est incluse. Les quantités inconnues ne sont jamais déduites automatiquement. Une recette utilise une unité de base par ingrédient. kg et L sont convertis en g et ml. Créer une entrée distincte pour une boîte sans équivalence.
- Une préparation conserve ses ingrédients, son rendement et ses calories à la cuisson. Elle ne suit pas les modifications ultérieures du catalogue. Une estimation par poids suppose que le plat est homogène.
- Les calories et le maintien sont indicatifs. Le maintien et la cible sont saisis manuellement. La période de trois mois couvre 90 jours. Une pesée par date. Aucun partage entre comptes ni connexion à une montre.

## Vérifications réalisées

Compilation Eleventy et six tests Node. Parcours dans Chromium sur ordinateur et en largeur mobile de 360 px. Vérifications du curry sur deux repas, création d’une recette, saisie du poids, journal, panier hors ligne après rechargement, export et réimport, écritures concurrentes entre onglets. Avec une API locale simulée, vérifications de l’envoi versionné, des courses hors ligne avec compte, de la remise à zéro et du changement de compte.

Le consentement Google réel, le service en production, le lanceur Windows natif et l’installation sur un téléphone physique restent à vérifier dans ces environnements.

## Android companion (P0)

The native hydration demo widget is in [android/](android/README.md). It is independent of the web build and does not access Google or real account data yet.
