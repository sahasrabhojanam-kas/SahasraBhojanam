# Quick Start Guide - Sahasra Bhojanam

## 5-Minute Setup

### Step 1: Get Firebase Config (2 minutes)
1. Open [Firebase Console](https://console.firebase.google.com/)
2. Create new project → `SahasraBhojanam`
3. Enable Firebase → Authentication (Email/Password)
4. Enable Firestore Database (Production mode, Asia South)
5. Go to Project Settings → Copy Web Config

### Step 2: Configure App (1 minute)
1. Open `firebase-config.js`
2. Paste your Firebase config
3. Save file

### Step 3: Create Admin User (1 minute)
1. Firebase Console → Authentication
2. Add User → `admin@sahasra.com` / password
3. Create collection `users` in Firestore
4. Add document with: `email: admin@sahasra.com`, `role: admin`

### Step 4: Deploy (1 minute)
1. Create GitHub repo
2. Upload all files
3. Settings → Pages → Enable GitHub Pages
4. Done! 🎉

## Login Credentials

After setup, login with:
- **Email**: admin@sahasra.com
- **Password**: (what you set)
- **Role**: Admin (can upload Excel, manage users)

## First Tasks

1. **Add Users**
   - Admin → Add User
   - Create accounts for registration staff

2. **Upload Registrations**
   - Download template from Registration page
   - Fill with attendee data
   - Upload (or add manually)

3. **Day of Event**
   - Staff uses Check-in page
   - Search by name
   - Click Check-in → Write ID on tag

4. **View Stats**
   - Dashboard shows real-time stats
   - By time slot, by gender

## Important Files

| File | Purpose |
|------|---------|
| `index.html` | Main webpage |
| `app.js` | All logic and Firebase calls |
| `firebase-config.js` | **MUST EDIT** with your Firebase config |
| `styles.css` | Styling (can customize colors) |

## Firestore Security Rules

Replace Rules tab content:
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

## Common Issues

| Problem | Solution |
|---------|----------|
| "Authentication failed" | Check Firebase config in `firebase-config.js` |
| No data shows | Check Firestore Rules are published |
| Upload doesn't work | Ensure you're logged in as admin |
| Blank page on GitHub | Wait 2-3 minutes after first upload |

## Support

📋 Check `README.md` for detailed documentation
🐛 Press F12 → Console tab to see error messages
🔥 Check Firebase Console → Firestore → Data & Rules tabs

---

**You're all set! Open the application at:**
`https://your-username.github.io/SahasraBhojanam`
