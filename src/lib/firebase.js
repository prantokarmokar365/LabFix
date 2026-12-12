import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { ALLOWED_SIGNIN_DOMAIN, isAllowedDiuEmail } from './labfix-logic.js';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({
  hd: ALLOWED_SIGNIN_DOMAIN,
  prompt: 'select_account',
});

export const signInWithGoogle = async () => {
  const credential = await signInWithPopup(auth, googleAuthProvider);
  const email = credential.user?.email ?? '';
  if (!isAllowedDiuEmail(email)) {
    await signOut(auth);
    throw new Error(
      `Only @${ALLOWED_SIGNIN_DOMAIN} Google accounts are allowed to sign in (received ${email || 'unknown email'}).`,
    );
  }
  return credential;
};
export const logOut = () => signOut(auth);

export async function authFetch(input, init = {}) {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('User must be signed in.');
  }
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}
