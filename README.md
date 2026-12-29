# Seb To Do

## 1. Mettre en ligne (GitHub Pages)

1. Sur github.com, crée un dépôt, par exemple `seb-todo`.
2. **Add file > Upload files** : glisse tout le contenu de ce dossier (pas le dossier lui-même), puis **Commit changes**.
3. **Settings > Pages** : Source « Deploy from a branch », branche `main`, dossier `/ (root)`, **Save**.
4. Après une ou deux minutes, l'adresse s'affiche, du type `https://TONNOM.github.io/seb-todo/`.

À ce stade, l'appli fonctionne en mode essai : les données restent sur chaque appareil, sans synchro.

## 2. Brancher Firebase (synchro PC et Android)

Les menus de la console Firebase changent de temps en temps. Si un intitulé manque, cherche le nom du service (Authentication, Firestore).

1. Sur https://console.firebase.google.com : **créer un projet** (Google Analytics inutile). Reste sur l'offre gratuite **Spark** et n'ajoute aucune carte.
2. **Security > Authentication > Commencer > Sign-in method > Google** : activer, choisir ton adresse comme e-mail d’assistance, **Enregistrer**.
3. Toujours dans Authentication, **Settings > Authorized domains** : ajouter `TONNOM.github.io` (sans `https://` ni `/seb-todo`).
4. **Databases & Storage > Firestore > Create database** : édition **Standard**, région en Europe (elle ne se change plus ensuite), mode **production**.
5. Onglet **Rules** de Firestore : remplace tout par le contenu de `firestore.rules`, mets ton adresse Gmail à la place de `TON.ADRESSE@gmail.com`, puis **Publish**.
6. **Paramètres du projet > Vos applications > Web (</>)** : enregistre l'appli, puis copie le bloc `firebaseConfig`.
7. Sur GitHub, modifie `js/config.js` : remplace `null` par ce bloc (l'objet `{ ... }` seul) et mets ton adresse dans `allowedEmail`.

La clé présente dans `firebaseConfig` n'est pas un mot de passe : ce sont les règles de l'étape 5 qui protègent les données.

## 3. Installer

- Android : ouvre l'adresse dans Chrome, menu ⋮ > **Installer l'application**.
- PC : icône d'installation dans la barre d'adresse de Chrome ou Edge.

## Mettre à jour l’appli

1. Dans l’ancienne version : Réglages > Sauvegarde > Exporter une sauvegarde (par précaution).
2. Sur GitHub : **Add file > Upload files**, glisse tout le contenu du zip par-dessus, sauf `js/config.js` si tu l’as déjà rempli, puis **Commit changes**.
3. Attends deux ou trois minutes, puis ouvre l’appli deux fois de suite.

Les données sont conservées, et les règles Firestore ne changent pas.

Version 1.11 : retard calculé par rapport à aujourd’hui, « Non programmé » déplié sous la semaine, toucher « Semaine » revient à la semaine en cours, bouton retour qui remonte d’un écran, nom seul de l’équipement sur les tâches, majuscule au début des titres, type Cheminée.

Version 1.10 : une note se saisit avec « Quoi ? », dictée, photo et type d’ajout ; le reste est replié sous « Plus de détails ».

Version 1.9 : sur chaque tâche rattachée, le nom de l’équipement s’affiche en évidence.

Version 1.8 : dans une intervention, le modèle de checklist remplace la liste et « Aucun » la vide, les points sont seulement à cocher (modification dans les réglages), flèches monter et descendre, pas de doublon entre tes types et les nouveaux types.

Version 1.7 : liste d’interventions par type d’équipement avec rythme (modifiable dans les types), nouveaux types (lave-linge, sèche-linge, lave-vaisselle, four, frigo, VMC, taille-haie), délai en semaines ou mois, tâche placée d’après la dernière réalisation, relevé de compteur daté, page d’accueil qui ne se rejoue plus après un rapport.

Version 1.6 : un appui sur une photo ou une facture l’ouvre en plein écran avec zoom ; plus de bouton « Annuler » dans le choix appareil ou galerie.

Version 1.5 : icône bouclier pour les équipements, choix « Prendre une photo » ou « Choisir dans la galerie » sur téléphone, nouvelles photos limitées à 300 Ko.

Version 1.4 : le bouton « Télécharger une sauvegarde » devient « Exporter une sauvegarde ». Depuis la précédente (notée 4) : numéro de version dans les réglages, « Lien site », type d’ajout et catégorie séparés, coche défaite retirée de l’historique, sauvegarde sur Google Drive.

## Sauvegarde sur Google Drive

Une seule fois : ouvre https://console.cloud.google.com/apis/library/drive.googleapis.com?project=seb-to-do avec le même compte Google, puis **Activer**.

L’appli ne voit que les fichiers qu’elle a créés (dossier « Seb To Do - sauvegardes »). Pour restaurer : télécharge un fichier de ce dossier, puis Réglages > Sauvegarde > Réimporter une sauvegarde. Les anciens fichiers s’accumulent : supprime-les de temps en temps.

## Partager vers Seb To Do (Android)

La fonction n’existe que sur l’appli installée. Depuis une autre appli : **Partager > Seb To Do**. Si Seb To Do n’apparaît pas dans la liste, désinstalle l’icône puis réinstalle depuis Chrome, après avoir fait une sauvegarde.

## Reprendre les données saisies en mode essai

Réglages > Sauvegarde > Exporter une sauvegarde, avant l'étape 2. Après la connexion : Réglages > Réimporter.

## Sécurité

- Active la validation en deux étapes sur ton compte Google : c'est la porte d'entrée des données.
- Après avoir publié les règles, essaie dans Firestore, onglet Rules, « Rules Playground » : une lecture sans compte doit être refusée.
- Ne dépose jamais un fichier de sauvegarde sur GitHub.
- N'importe que des sauvegardes que tu as téléchargées toi-même.
- Toutes les pages sous `TONNOM.github.io` partagent le même espace dans le navigateur. N'y publie pas, à côté, une page contenant du code que tu ne connais pas.

Version 1.12 : un lien d’achat sur chaque ligne « Matériel à acheter » (bouton « Voir » dans Achats), date du relevé de compteur au choix, délai entre deux relevés réglable sur chaque équipement.

Version 1.13 : en mettant le suivi sur « Fait » dans le formulaire, on choisit la date de réalisation et le compteur de ce jour-là ; la prochaine échéance part de cette date. La coche reste à la date du jour.

Version 1.14 : corriger la dernière réalisation dans l’Historique (date ou compteur) recalcule la prochaine échéance.

Version 1.15 : formulaire réorganisé, un seul bloc « Quand ? » (semaine ou compteur, puis rythme en temps ou en kilomètres) ; « Dernière fois fait » est retiré.

Version 1.16 : supprimer une seule ligne de l’historique, sans toucher à la programmation ; la suppression d’une intervention annonce le nombre de lignes d’historique perdues.

Version 1.17 : équipements triés, véhicules en tête puis les autres, par ordre alphabétique dans chaque groupe (liste et choix dans une intervention).

Version 1.18 : texte de la recherche lisible sur ordinateur ; dans le planning mensuel, nom de l’équipement devant l’intervention, sur deux lignes au besoin.

Version 1.19 : bouton « Ouvrir » à côté du lien d’achat dans la fiche ; un partage collé avec du texte ne garde que l’adresse.

Version 1.20 : prix estimé sur chaque ligne de matériel à acheter, compté dans le total des achats.

Version 1.21 : nouveau lieu « Site marchand », avec sa rubrique dans les achats.

Version 1.22 : lien, prix et magasin repris quand une tâche devient un achat ; magasin au choix sur chaque ligne de matériel ; la recherche se ferme quand on change d’écran.

Version 1.23 : bouton « Effacer » sous les dates facultatives.
