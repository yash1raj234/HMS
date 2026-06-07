import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCSJnHobP9w3vCeKIssaZ_gHfpL5HUBR-I",
  authDomain: "hospitalmanagement-de14a.firebaseapp.com",
  projectId: "hospitalmanagement-de14a",
  storageBucket: "hospitalmanagement-de14a.firebasestorage.app",
  messagingSenderId: "274948719963",
  appId: "1:274948719963:web:74fd9b1ae4de790c4bc67e",
  measurementId: "G-QHGRQYECBE"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

async function test() {
  try {
    const cred = await signInWithEmailAndPassword(auth, 'admin@hms.com', 'Admin@123!');
    const token = await cred.user.getIdToken();
    console.log("Firebase Token:", token.slice(0, 20) + "...");
    
    const res = await fetch('http://localhost:3000/auth/me', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    console.log("Backend Status:", res.status);
    const text = await res.text();
    console.log("Backend Response:", text);
    process.exit(0);
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
}
test();
