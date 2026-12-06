'use client';

/**
 * Reusable Firebase Authentication service (client-side).
 * Ready to activate once your Firebase project config is provided.
 */
import { getFirebaseClientServices } from './client';
import { isFirebaseClientConfigured } from './config';

async function loadAuthSdk() {
  const dynamicImport = new Function('specifier', 'return import(specifier)');
  return dynamicImport('firebase/auth');
}

export const firebaseAuthService = {
  isReady() {
    return isFirebaseClientConfigured();
  },

  async signInWithEmail(email, password) {
    const [{ auth }, sdk] = await Promise.all([getFirebaseClientServices(), loadAuthSdk()]);
    const credential = await sdk.signInWithEmailAndPassword(auth, email.trim(), password);
    const idToken = await credential.user.getIdToken();
    return { user: credential.user, idToken };
  },

  async signUpWithEmail(email, password, displayName) {
    const [{ auth }, sdk] = await Promise.all([getFirebaseClientServices(), loadAuthSdk()]);
    const credential = await sdk.createUserWithEmailAndPassword(auth, email.trim(), password);
    if (displayName) {
      await sdk.updateProfile(credential.user, { displayName: displayName.trim() });
    }
    const idToken = await credential.user.getIdToken();
    return { user: credential.user, idToken };
  },

  async sendPasswordReset(email) {
    const [{ auth }, sdk] = await Promise.all([getFirebaseClientServices(), loadAuthSdk()]);
    await sdk.sendPasswordResetEmail(auth, email.trim());
  },

  async sendVerificationEmail() {
    const [{ auth }, sdk] = await Promise.all([getFirebaseClientServices(), loadAuthSdk()]);
    if (!auth.currentUser) throw new Error('No signed-in Firebase user.');
    await sdk.sendEmailVerification(auth.currentUser);
  },

  async signOut() {
    const [{ auth }, sdk] = await Promise.all([getFirebaseClientServices(), loadAuthSdk()]);
    await sdk.signOut(auth);
  },

  async getCurrentIdToken(forceRefresh = false) {
    const { auth } = await getFirebaseClientServices();
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken(forceRefresh);
  },
};
