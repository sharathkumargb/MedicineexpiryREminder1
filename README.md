# SJMIT MED REMINDER

A beginner-friendly medicine expiry and stock tracking starter website built with Vite, vanilla JavaScript, Firebase Authentication, Firestore, and Netlify.

## 1. Requirements
- Node.js LTS installed
- VS Code
- A Firebase project
- A GitHub account (for the easiest Netlify deployment)

## 2. Open and run in VS Code
1. Extract this ZIP.
2. In VS Code, open the extracted `SJMIT-MED-REMINDER` folder.
3. Open Terminal -> New Terminal.
4. Run:

```bash
npm install
npm run dev
```

5. Open the local URL shown by Vite, usually `http://localhost:5173`.

## 3. Configure Firebase
1. Go to https://console.firebase.google.com/ and open your project.
2. Click the gear icon -> Project settings -> General.
3. Under Your apps, register a Web app if you have not already.
4. Copy the Firebase web configuration.
5. Open `src/firebase.js`.
6. Replace all placeholder values with the exact values from your Firebase project.
7. In Firebase Console -> Build -> Authentication -> Get started -> Sign-in method, enable Email/Password.
8. In Firebase Console -> Build -> Firestore Database, create a database.
9. Open Firestore -> Rules, paste the contents of `firestore.rules`, and click Publish.

Do not put a service-account private key in this frontend project. The Firebase web config is intended for browser apps; Firestore security rules protect user data.

## 4. Build for deployment
Run:

```bash
npm run build
```

Vite creates the production website in the `dist` folder.

## 5. Deploy to Netlify using GitHub
1. Create a GitHub repository and upload the project files.
2. In Netlify, choose Add new project -> Import an existing project.
3. Connect GitHub and choose this repository.
4. Build command: `npm run build`
5. Publish directory: `dist`
6. Deploy.

## 6. Add Netlify domain to Firebase Authentication
After deployment, copy your Netlify URL, for example `your-site-name.netlify.app`.
In Firebase Console -> Authentication -> Settings -> Authorized domains, add the hostname only:
`your-site-name.netlify.app`

## Included in this starter
- Email/password registration and login
- Forgot-password email
- Logout
- Per-user medicine records in Firestore
- Add and delete medicine records
- Expiry status: expired, expires today, expires within 30 days, or good
- Dashboard counts

## Important limitations
- Barcode scanning and camera OCR are not included in this starter.
- Browser notifications, PDF/Excel exports, medicine editing, and multilingual UI are not included yet.
- This app is a date/stock organizer, not a medical decision tool. Check medicine packaging and ask a qualified professional about medicine use.
