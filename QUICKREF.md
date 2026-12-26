# Quick Reference Card

## 🚀 Setup Commands

```bash
# 1. Navigate to project
cd SahasraBhojanam

# 2. Initialize git
git init
git add .
git commit -m "Initial commit"

# 3. Add remote (replace USERNAME)
git remote add origin https://github.com/USERNAME/SahasraBhojanam.git
git branch -M main
git push -u origin main

# 4. Enable GitHub Pages via web UI
# Settings → Pages → Select main branch → Save
```

## 🔑 Firebase Configuration

**Location:** `firebase-config.js`

```javascript
const firebaseConfig = {
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_PROJECT.firebaseapp.com",
    projectId: "YOUR_PROJECT_ID",
    storageBucket: "YOUR_PROJECT.appspot.com",
    messagingSenderId: "YOUR_SENDER_ID",
    appId: "YOUR_APP_ID"
};
```

**Get from:** Firebase Console → Project Settings → Your Apps

## 🔐 Firestore Security Rules

**Location:** Firebase Console → Firestore → Rules tab

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

## 👤 Create Admin User

**Step 1: Firebase Auth**
- Go to Authentication → Add User
- Email: `admin@sahasra.com`
- Password: (choose secure password)
- Click Add User

**Step 2: Firestore User Document**
- Go to Firestore → Data
- Create collection: `users`
- Add document:
  ```
  email: "admin@sahasra.com"
  role: "admin"
  createdAt: (server timestamp)
  ```

## 📍 Key URLs

| Purpose | URL |
|---------|-----|
| Application | `https://USERNAME.github.io/SahasraBhojanam` |
| GitHub Repo | `https://github.com/USERNAME/SahasraBhojanam` |
| Firebase Console | `https://console.firebase.google.com` |
| Settings | Edit `firebase-config.js` |

## 🎯 Main Features Quick Access

| Feature | Page | Access |
|---------|------|--------|
| View Stats | Dashboard | ☰ Menu → Dashboard |
| Register Bulk | Registration | ☰ Menu → Registration → Upload |
| Check-in | Check-in | ☰ Menu → Check-in |
| Search | Search | ☰ Menu → Search |
| Manage Users | Admin | ☰ Menu → Admin → Manage Users |
| Download Data | Admin | ☰ Menu → Admin → Download Data |
| Audit Log | Admin | ☰ Menu → Admin → Audit Log |

## 🔧 Troubleshooting

| Problem | Solution |
|---------|----------|
| Blank page | F12 → Console, check for errors |
| Login fails | Verify user in Firebase Auth |
| No data shown | Check Firestore Rules published |
| Upload doesn't work | Ensure admin role + correct format |
| Slow performance | Clear cache, check internet |
| Check-in not working | Verify Firestore accessible |

## 📋 Pre-Event Checklist

- [ ] Firebase project created
- [ ] firebase-config.js updated
- [ ] GitHub repo deployed
- [ ] Can login with admin account
- [ ] Dashboard displays correctly
- [ ] Excel template downloads
- [ ] Can upload test registrations
- [ ] Check-in process works
- [ ] Data exports to Excel
- [ ] All staff accounts created

## 🎪 Event Day Checklist

- [ ] All users logged in
- [ ] Test check-in on each device
- [ ] Backup attendee list printed
- [ ] Check-in tags & markers ready
- [ ] Dashboard monitoring person assigned
- [ ] Data backup schedule set
- [ ] Emergency contact numbers ready

## 📊 Excel Column Names

**Registration Template:**
```
Name | Gender | Phone Number | Email Id | Referred By | Event Time Slot
```

**Export Columns:**
```
Registrations:
Registration ID | Name | Gender | Phone | Email | Referred By | Time Slot | Registration Status | Registration Time

Check-in Data:
Registration ID | Name | Phone | Time Slot | Check-in Status | Check-in ID | Check-in Time | Registration Time

Audit Log:
Timestamp | User | Action | Details
```

## 🔗 Important Links

**Setup:**
1. Firebase: https://console.firebase.google.com
2. GitHub: https://github.com
3. GitHub Pages: https://pages.github.com

**Documentation:**
- README.md - Full guide
- QUICKSTART.md - 5-min setup
- DEPLOYMENT.md - Deployment details
- TESTING.md - Test checklist

## 💾 Data Backup

**Before Event:**
1. Admin → Download Event Data (all files)
2. Admin → Download Audit Log
3. Save to secure location
4. Create multiple backups

**During Event:**
- Export check-in data every 2 hours
- Keep offline backup list

**After Event:**
- Final data download
- Archive for 1 year minimum

## ⚠️ Critical Operations

| Operation | Impact | Reversible |
|-----------|--------|-----------|
| Delete All Data | ⚠️ PERMANENT | ❌ No |
| Cancel Registration | Medium | ✅ Yes (Reinstate) |
| Reverse Check-in | Low | ✅ Yes |
| Change Password | Low | ✅ Yes |
| Delete User | Medium | ⚠️ Manual recreation |

## 🆘 Emergency Procedures

**If database goes down:**
1. Use printed backup attendee list
2. Record check-ins manually
3. Sync to database when recovered
4. Check audit log after recovery

**If check-in IDs get out of sync:**
1. Take a backup
2. Contact Firebase support
3. Restore from backup if needed

**If forgot admin password:**
1. Use Firebase Auth password reset
2. Email will be sent to admin account
3. Click reset link and create new password

## 📞 Support Contacts

| Issue | Contact |
|-------|---------|
| Firebase Problems | Firebase Support (Console) |
| GitHub Pages Issues | GitHub Support |
| Application Bugs | Check console logs |
| Firestore Quota | Firebase Billing |

## 🎓 Admin Tips

1. **Faster Check-in:** Use check-in IDs for repeat lookup
2. **Bulk Import:** Prepare Excel with all data, upload once
3. **Schedule:** Plan admin tasks (backups, exports) off-peak
4. **Monitoring:** Assign one person to watch dashboard
5. **Backup:** Export data every 2 hours during event

## 🔒 Security Reminders

✅ Firestore Rules must be published
✅ Admin account must have strong password
✅ Don't share firebase-config.js
✅ Keep audit log for compliance
✅ Backup data before any deletions

---

**Save this file for quick reference during setup and event!**

**Print this card for your team on event day.**
