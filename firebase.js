import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Firebase Console -> Project settings -> General -> Your apps -> SDK setup
// Replace every placeholder below with your own Firebase web-app config.
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyA5fd0TWN-XXHp8VtbS8i00Nj_mCAwe9I4",
  authDomain: "sjmit-70b69.firebaseapp.com",
  projectId: "sjmit-70b69",
  storageBucket: "sjmit-70b69.firebasestorage.app",
  messagingSenderId: "727425145606",
  appId: "1:727425145606:web:3626a030da3545d6f15c87"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);