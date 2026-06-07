// HMS SaaS — Firebase Admin (server). Lazy init: credentials are only required the first time
// a token is verified, so AUTH_MODE=dev never touches Firebase.
import * as admin from 'firebase-admin';

let app: admin.app.App | null = null;

function ensure(): admin.app.App {
  if (app) return app;
  // Service account provided as a single JSON env var (base64 or raw JSON).
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT not set (required when AUTH_MODE!=dev)');
  const json = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
  app = admin.initializeApp({ credential: admin.credential.cert(JSON.parse(json)) });
  return app;
}

/** Verify a Firebase ID token; returns the decoded token (uid, email, ...). */
export function verifyIdToken(token: string) {
  return ensure().auth().verifyIdToken(token);
}

/** Create a Firebase auth account (used when provisioning staff). */
export function createFirebaseUser(email: string, password: string) {
  return ensure().auth().createUser({ email, password });
}
