# Turning On Firebase Auth & Security Rules

Your live site currently keeps working with the existing login so nothing breaks.
When you are ready to lock down authentication and database access properly:

1. **Enable Email/Password Auth**
   - Firebase Console -> Build -> Authentication -> Sign-in method -> enable **Email/Password**.
2. **Create Accounts (with new strong passwords)**
   - Admin: `admin@hotel-admin.local` (mark email verified in Firebase Console / Admin SDK — required by `firestore.rules`).
   - Each room: `room101@hotel-admin.local` ... `room303@hotel-admin.local`.
3. **Switch the app to Firebase Auth**
   - In `js/firebase-config.js`, change `AUTH_CONFIG.mode` from `'legacy'` to `'firebase'`.
   - Remove `js/credentials.js` and its `<script>` tag from `index.html`.
   - Commit & push to GitHub (Vercel redeploys automatically).
4. **Deploy Firestore Rules**
   - Paste `firestore.rules` into Firebase Console -> Firestore Database -> Rules -> Publish, **or** run:
     ```sh
     npx -y firebase-tools@latest deploy --only firestore:rules
     ```
5. **Rotate old passwords**
   - Because `login-credentials.png` and `js/credentials.js` were previously in git history, choose fresh passwords for `admin` and all rooms.
6. **Cross-device guest encryption key**
   - On the device where existing guest records were created, open **Settings -> Encryption Key Backup**, copy the key, and paste it on your other staff device(s) so existing encrypted ID records decrypt seamlessly across devices.
