import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { isLoginReady, loadAuth } from './firebase';

const AuthContext = createContext(null);

const actions = {
  async signIn(email, password) {
    const { auth, sdk } = await loadAuth();
    await sdk.signInWithEmailAndPassword(auth, email, password);
  },
  async signUp(name, email, password) {
    const { auth, sdk } = await loadAuth();
    const { user } = await sdk.createUserWithEmailAndPassword(auth, email, password);
    // The account exists by now, so a failed email must not look like a failed sign-up.
    await Promise.allSettled([
      sdk.updateProfile(user, { displayName: name }),
      sdk.sendEmailVerification(user),
    ]);
  },
  async signInWithGoogle() {
    const { auth, sdk } = await loadAuth();
    await sdk.signInWithPopup(auth, new sdk.GoogleAuthProvider());
  },
  async resetPassword(email) {
    const { auth, sdk } = await loadAuth();
    await sdk.sendPasswordResetEmail(auth, email);
  },
  async signOut() {
    const { auth, sdk } = await loadAuth();
    await sdk.signOut(auth);
  },
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);

  useEffect(() => {
    if (!isLoginReady) return undefined;
    let stop = () => {};
    let closed = false;
    loadAuth()
      .then(({ auth, sdk }) => {
        if (!closed) {
          stop = sdk.onAuthStateChanged(auth, (next) => setUser(next && { name: next.displayName, email: next.email }));
        }
      })
      .catch(() => console.warn('Login could not be loaded.'));
    return () => {
      closed = true;
      stop();
    };
  }, []);

  const value = useMemo(() => ({ user, isLoginReady, ...actions }), [user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
