// Firebase web settings are public by design. Firebase protects accounts with
// its own rules, not by hiding these values.
const ours = {
  apiKey: 'AIzaSyDis5oOkBBx2uYU55zgR1UjO6IPYFiLPK4',
  authDomain: 'mediclear-31569.firebaseapp.com',
  projectId: 'mediclear-31569',
  appId: '1:179322579764:web:4708a52df18b98c7a49361',
};

// Anyone running their own copy can use their own Firebase project instead.
const fromEnv = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const config = Object.values(fromEnv).every(Boolean) ? fromEnv : ours;

export const isLoginReady = Object.values(config).every(Boolean);

let loading;

// Loaded only when login is set up, so the home page stays light.
export function loadAuth() {
  loading ??= (async () => {
    const [{ initializeApp }, sdk] = await Promise.all([import('firebase/app'), import('firebase/auth')]);
    const auth = sdk.getAuth(initializeApp(config));
    if (import.meta.env.DEV && import.meta.env.VITE_FIREBASE_AUTH_EMULATOR) {
      sdk.connectAuthEmulator(auth, import.meta.env.VITE_FIREBASE_AUTH_EMULATOR, { disableWarnings: true });
    }
    return { auth, sdk };
  })();
  return loading;
}
