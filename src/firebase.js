import { initializeApp, getApps } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { getDatabase, connectDatabaseEmulator } from 'firebase/database';

const env = import.meta.env;
export const useEmulator = env.VITE_USE_EMULATOR === '1';

const konfigurasi = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: env.VITE_FIREBASE_DATABASE_URL,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  appId: env.VITE_FIREBASE_APP_ID
};
const app = initializeApp(konfigurasi);

// Email dari Firebase (atur ulang kata sandi) dikirim dalam bahasa Indonesia memakai templat bawaannya,
// tanpa perlu mengubah templat di Console.
const BAHASA_EMAIL = 'id';
export const auth = getAuth(app);
auth.languageCode = BAHASA_EMAIL;
export const db = getDatabase(app);

if (useEmulator) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectDatabaseEmulator(db, '127.0.0.1', 9000);
}

// Auth kedua yang terpisah dari sesi admin. Membuat akun guru lewat auth utama akan mengganti
// sesi admin dengan akun baru; dengan instans terpisah, admin tetap masuk.
export function authSekunder() {
  const ada = getApps().find(a => a.name === 'sekunder');
  const sekunder = ada || initializeApp(konfigurasi, 'sekunder');
  const a = getAuth(sekunder);
  a.languageCode = BAHASA_EMAIL;
  if (!ada && useEmulator) connectAuthEmulator(a, 'http://127.0.0.1:9099', { disableWarnings: true });
  return a;
}
