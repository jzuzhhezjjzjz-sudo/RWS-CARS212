import type { FirebaseOptions } from 'firebase/app';

/**
 * ============================================================================
 * CONFIGURATION FIREBASE POUR login.html (RWS CARS)
 * ============================================================================
 *
 * Collez ci-dessous la configuration Firebase de VOTRE propre projet
 * (copiée depuis Firebase Console -> Paramètres du projet -> Vos applications -> SDK npm,
 * ou depuis votre fichier firebase-applet-config.json).
 *
 * Ce fichier est volontairement VIDE : aucune ancienne clé ni fausse configuration
 * n'est chargée. login.html utilise EXCLUSIVEMENT cet objet pour éviter tout
 * conflit de projet ou d'erreur auth/unauthorized-domain.
 *
 * Exemple de champs à coller dans l'objet ci-dessous :
 *   apiKey: "...",
 *   authDomain: "votre-projet.firebaseapp.com",
 *   projectId: "votre-projet",
 *   storageBucket: "votre-projet.firebasestorage.app",
 *   messagingSenderId: "...",
 *   appId: "..."
 *
 * Pensez ensuite à vérifier dans Firebase Console -> Authentication -> Settings ->
 * Authorized domains que le domaine courant (ex: localhost, 192.168.0.103, ou votre
 * domaine de production) est bien autorisé sur CE MÊME projectId.
 */
export const firebaseConfig: FirebaseOptions = {
  // Collez votre configuration Firebase ici
};

/**
 * Page de destination après une connexion Google réussie.
 * Par défaut : la page principale de RWS CARS ("/").
 */
export const DEFAULT_POST_LOGIN_REDIRECT = '/';
