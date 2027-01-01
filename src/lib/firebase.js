// Firebase web settings are public by design. Firebase protects accounts with
// its own rules, not by hiding these values.
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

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
