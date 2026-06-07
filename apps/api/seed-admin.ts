import { PrismaClient } from '@prisma/client';
import * as admin from 'firebase-admin';

// Load env vars
require('dotenv').config();

const prisma = new PrismaClient();

async function main() {
  const email = 'admin@hms.com';
  const password = 'Password123!';
  const fullName = 'Super Admin';

  console.log(`Setting up platform admin: ${email}...`);

  // Initialize Firebase Admin
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT is missing from .env');
  }
  const json = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(json)) });

  // Create Firebase Auth user
  let firebaseUid: string;
  try {
    const userRecord = await admin.auth().getUserByEmail(email);
    console.log(`Firebase user already exists with UID: ${userRecord.uid}`);
    firebaseUid = userRecord.uid;
    await admin.auth().updateUser(firebaseUid, { password });
    console.log('Password updated.');
  } catch (err: any) {
    if (err.code === 'auth/user-not-found') {
      const userRecord = await admin.auth().createUser({
        email,
        password,
        displayName: fullName,
      });
      firebaseUid = userRecord.uid;
      console.log(`Created new Firebase user with UID: ${firebaseUid}`);
    } else {
      throw err;
    }
  }

  // Upsert Postgres User
  const user = await prisma.user.upsert({
    where: { email },
    update: {
      firebaseUid,
      fullName,
      isPlatform: true,
    },
    create: {
      firebaseUid,
      email,
      fullName,
      isPlatform: true,
    },
  });

  console.log('Postgres Platform Admin created/updated successfully!');
  console.log(user);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
