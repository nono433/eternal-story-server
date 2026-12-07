'use strict';
// Lancé AVANT le serveur (voir "start" dans package.json) : récupère la base depuis le nuage si besoin.
// Si le nuage est configuré mais injoignable, on s'arrête avec une erreur : mieux vaut ne pas démarrer
// que démarrer avec une base vide qui écraserait ensuite la vraie sauvegarde.
const C = require('./config');
const Cloud = require('./cloud');
Cloud.restoreIfNeeded(C.DB_PATH).then((msg) => { console.log(msg); }).catch((e) => {
  console.error('\n  ERREUR : ' + e.message + '\n  Le serveur ne démarre pas, pour ne pas écraser votre sauvegarde. Vérifiez les variables EA_S3_*.\n');
  process.exit(1);
});
