# Deployment Guide - Sahasra Bhojanam

## Pre-Deployment Checklist

- [ ] Firebase project created
- [ ] Authentication enabled
- [ ] Firestore database created
- [ ] Security rules configured
- [ ] Firebase config obtained
- [ ] Admin user created in Firestore
- [ ] All files ready
- [ ] Testing completed

---

## Step 1: Final Configuration

### Update firebase-config.js
1. Open `firebase-config.js`
2. Replace all placeholders with actual values from Firebase Console:

```javascript
const firebaseConfig = {
    apiKey: "AIzaSyD...",              // From Project Settings
    authDomain: "myproject.firebaseapp.com",
    projectId: "myproject",
    storageBucket: "myproject.appspot.com",
    messagingSenderId: "123456789",
    appId: "1:123456789:web:abcdef123456"
};
```

3. Save and commit

---

## Step 2: Create GitHub Repository

### Option A: Using Git CLI

```bash
# Navigate to project folder
cd SahasraBhojanam

# Initialize git
git init
git add .
git commit -m "Initial commit: Sahasra Bhojanam event management system"
git branch -M main

# Add remote (replace USERNAME with your GitHub username)
git remote add origin https://github.com/USERNAME/SahasraBhojanam.git
git push -u origin main
```

### Option B: Using GitHub Web UI

1. Go to [github.com/new](https://github.com/new)
2. Repository name: `SahasraBhojanam`
3. Description: `Event management system for Sahasra Bhojanam`
4. Choose **Public** (for GitHub Pages)
5. Click **Create repository**
6. Follow the instructions to upload files

---

## Step 3: Enable GitHub Pages

1. Go to your repository: `https://github.com/USERNAME/SahasraBhojanam`
2. Click **Settings** (top right)
3. Select **Pages** (left sidebar)
4. Under **Source**:
   - Branch: `main`
   - Folder: `/ (root)`
   - Click **Save**

5. Wait 2-3 minutes for deployment
6. Your site will be live at: `https://USERNAME.github.io/SahasraBhojanam`

---

## Step 4: Verify Deployment

### Check Website
1. Open `https://USERNAME.github.io/SahasraBhojanam`
2. You should see the Sahasra Bhojanam login page
3. Try logging in with admin credentials

### Troubleshoot if Blank
If you see a blank page:
1. Press F12 (open Developer Tools)
2. Go to **Console** tab
3. Look for red error messages
4. Common issues:
   - `Firebase config not set` → Check firebase-config.js
   - `CORS error` → Likely network issue, wait and reload
   - `Module not found` → Files not uploaded, re-check

### Test Functionality
- [ ] Login works
- [ ] Dashboard loads
- [ ] Can see registrations (if any)
- [ ] Admin menu visible (if admin account)

---

## Step 5: Create Admin User Setup Script

Create a document for your team:

**Admin Setup Instructions:**

1. **Email**: Create the first admin:
   - Firebase Console → Authentication
   - Click **Add user**
   - Email: `admin@sahasra.com`
   - Password: (choose secure password)

2. **Firestore**: Create user document:
   - Firebase Console → Firestore Database
   - Firestore → Data
   - Create collection: `users`
   - Create document with:
     ```
     email: "admin@sahasra.com"
     role: "admin"
     createdAt: (server timestamp)
     ```

3. **Login**: Go to website and login

4. **Add Staff**: Use Admin → Add User to create more accounts

---

## Step 6: Pre-Event Preparation

### 1-2 Weeks Before Event

- [ ] Test full registration flow
- [ ] Upload sample registrations
- [ ] Test Excel download
- [ ] Verify check-in process
- [ ] Test dashboard statistics

### 3-5 Days Before Event

- [ ] Create user accounts for registration desk staff
- [ ] Create user accounts for check-in staff
- [ ] Upload all confirmed registrations
- [ ] Test on target devices (tablets for check-in desk)
- [ ] Prepare printed materials with backup attendee list
- [ ] Download and backup all data

### Day Before Event

- [ ] Final backup of all data
- [ ] Verify all users can login
- [ ] Check-in IDs start from 1
- [ ] Dashboard shows correct totals
- [ ] Print attendee list as backup

---

## Step 7: Event Day Operations

### Morning Setup (1 hour before event)
- [ ] All staff arrive and login
- [ ] Test check-in on each device
- [ ] Verify internet connectivity
- [ ] Print backup attendee list
- [ ] Prepare check-in tags and markers

### During Event
- [ ] Monitor dashboard in real-time
- [ ] Keep backup attendee list at desk
- [ ] Export check-in data periodically (every 2 hours)
- [ ] Address any issues immediately

### After Event
- [ ] Download final check-in data
- [ ] Download registrations export
- [ ] Download audit log
- [ ] Keep backups for future reference

---

## Scaling & Performance

### For Large Events (1000+ registrations)

1. **Optimize Dashboard**
   - Limit audit log to last 50 entries
   - Use pagination for large tables
   - Consider caching strategies

2. **Optimize Database**
   - Create indexes in Firestore Console
   - Suggested indexes:
     - `registrations` → (name, checkedIn)
     - `registrations` → (timeSlot, checkedIn)
     - `auditLog` → (timestamp, action)

3. **Optimize Network**
   - Ensure good WiFi coverage at event
   - Have backup wired connection
   - Limit to essential features during peak times

### Add Indexes

1. Firebase Console → Firestore Database → Indexes
2. Create Composite Index:
   - Collection: `registrations`
   - Fields: `timeSlot` ↑, `checkedIn` ↑
3. Repeat for other common queries

---

## Backup & Recovery

### Daily Backups During Event

```bash
# Export Firestore data using Firebase CLI
firebase firestore:export ./backups/backup-$(date +%Y%m%d-%H%M%S)
```

Or manually:
1. Admin → Download Event Data (all 3 exports)
2. Save to secure location with timestamp

### Emergency Recovery

If data is corrupted:
1. Firebase Console → Firestore Database
2. If recent backup exists, can restore (requires Firestore backup plan)
3. Otherwise, re-upload from Excel backup

---

## Monitoring & Support

### Monitor Performance
- [ ] Dashboard loads in < 2 seconds
- [ ] Check-in completes in < 1 second
- [ ] No 404 errors in console
- [ ] Firebase quota usage normal

### Common Issues & Solutions

| Issue | Solution |
|-------|----------|
| "Can't connect to database" | Check internet, verify Firebase config |
| "Login not working" | Verify user exists in Firebase Auth |
| "Numbers not updating" | Refresh page, check Firestore rules |
| "Excel download empty" | Ensure registrations exist in Firestore |
| "Slow performance" | Clear browser cache, restart device |

### Contact Support
- Firebase Issues: [firebase.google.com/support](https://firebase.google.com/support)
- GitHub Pages Issues: [docs.github.com/pages](https://docs.github.com/pages)
- Application Issues: Check browser console (F12 → Console)

---

## Post-Event

### Data Preservation
- [ ] Download all registrations
- [ ] Download all check-in data
- [ ] Download audit log
- [ ] Keep for minimum 1 year
- [ ] Store securely (encrypted drive)

### Analysis
- [ ] Generate attendance report
- [ ] Gender-wise breakdown
- [ ] Time slot utilization
- [ ] Referral tracking

### Cleanup (Optional)
- [ ] Archive Firestore data
- [ ] Can delete app if not needed
- [ ] Keep GitHub repo for reference

---

## Documentation

Keep these files:
- [ ] `README.md` - Full documentation
- [ ] `QUICKSTART.md` - Quick reference
- [ ] `TESTING.md` - Test results
- [ ] `firebase-config.js` - Application config
- [ ] All downloaded Excel reports

---

## Support Contacts

| Issue | Contact |
|-------|---------|
| Firebase Setup | Firebase Support / Google Cloud Console |
| GitHub Pages | GitHub Support / Discussions |
| Application Bugs | Check console, review code |
| Performance | Firebase scaling docs |

---

**Deployment Complete! ✅**

Your application is now live and ready for the Sahasra Bhojanam event!

For any issues, refer to:
1. Browser console (F12 → Console tab)
2. Firebase Console logs
3. This guide's troubleshooting section
