# Sahasra Bhojanam - Event Management System

A simple, static JavaScript-based event management website with Google Firebase backend.

## Features

✅ **User Authentication**
- Login for regular users and admins
- Role-based access control

✅ **Event Registration**
- Excel template download
- Bulk registration upload
- Individual registration entry
- Support for 5 time slots (9 AM, 10 AM, 11 AM, 12 Noon, 1 PM)

✅ **Check-in System**
- Quick attendee search by name or ID
- Automatic check-in ID generation
- Check-in time tracking

✅ **Dashboard**
- Real-time attendance summary
- Time slot breakdown
- Gender-wise statistics
- Referral tracking

✅ **Admin Features**
- User management
- Password changes
- Registration editing and cancellation
- Audit logging
- Data export (Excel)
- Database management

✅ **Search & Reports**
- Search by name, phone, email, referrer
- Audit log viewing
- Excel exports for registrations and check-ins

## Setup Instructions

### 1. Create a Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click **Create a new project**
3. Enter project name: `SahasraBhojanam`
4. Enable Google Analytics (optional)
5. Create the project

### 2. Enable Firebase Services

#### Enable Authentication
1. In Firebase Console, go to **Authentication**
2. Click **Get Started**
3. Enable **Email/Password** sign-in method
4. Click **Enable** and **Save**

#### Enable Firestore Database
1. Go to **Firestore Database**
2. Click **Create Database**
3. Select **Start in production mode**
4. Choose region (India: `asia-south1`)
5. Click **Create**

#### Set Firestore Security Rules
1. Go to **Firestore Database** → **Rules** tab
2. Replace with:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Allow read/write to authenticated users
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
    
    // Allow public read to registrations (for search)
    match /registrations/{document=**} {
      allow read: if request.auth != null;
      allow write: if request.auth != null;
    }
  }
}
```

3. Click **Publish**

### 3. Get Firebase Configuration

1. In Firebase Console, go to **Project Settings** (gear icon)
2. Scroll to **Your apps** section
3. Click **Web** (</> icon)
4. Register app: `SahasraBhojanam`
5. Copy the Firebase config object (looks like below)

### 4. Configure the Application

1. Open `firebase-config.js` file
2. Replace the placeholders with your Firebase config:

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

3. Save the file

### 5. Create Initial Admin User

Since Firestore doesn't allow self-signup, you need to create the first admin user manually:

1. In Firebase Console, go to **Authentication**
2. Click **Add user**
3. Enter email: `admin@sahasra.com` (or your choice)
4. Set password
5. Click **Add user**

6. Go to **Firestore Database** → **Data** tab
7. Click **+ Start collection**
8. Create collection: `users`
9. Click **Auto ID** to create first document
10. Add fields:
    - `email`: `admin@sahasra.com`
    - `role`: `admin`
    - `createdAt`: (server timestamp)

### 6. Deploy to GitHub Pages

#### Option A: Using Git Command Line

```bash
# Navigate to project directory
cd SahasraBhojanam

# Initialize git repository
git init
git add .
git commit -m "Initial commit"

# Create new repository on GitHub
# Then add remote:
git remote add origin https://github.com/YOUR_USERNAME/SahasraBhojanam.git
git branch -M main
git push -u origin main
```

#### Option B: Using GitHub Web Interface

1. Go to [github.com](https://github.com)
2. Click **New repository**
3. Name: `SahasraBhojanam`
4. Upload all files from project directory
5. Create repository

### 7. Enable GitHub Pages

1. Go to your repository on GitHub
2. Click **Settings** → **Pages**
3. Under **Source**, select **main** branch
4. Folder: **/ (root)**
5. Click **Save**

Your site will be published at: `https://YOUR_USERNAME.github.io/SahasraBhojanam`

## Project Structure

```
SahasraBhojanam/
├── index.html              # Main HTML file
├── styles.css              # CSS styling
├── app.js                  # JavaScript application logic
├── firebase-config.js      # Firebase configuration
└── README.md              # This file
```

## Usage Guide

### For Regular Users

1. **Login**: Use your email and password
2. **Dashboard**: View overall event statistics
3. **Registration**: 
   - Download Excel template
   - Fill and upload (Admins upload on behalf)
   - Or check existing registrations
4. **Check-in**: Search for attendee by name and check them in
5. **Search**: Find attendees by name, phone, email, or referrer

### For Admins

1. **User Management**: Add users, change passwords
2. **Add Registration**: Manually add individual registrations
3. **Manage Registrations**: 
   - Search registrations
   - Edit time slot
   - Reverse check-in
   - Cancel registration
4. **Audit Log**: View all actions with timestamps
5. **Download Data**:
   - All registrations (Excel)
   - Check-in data (Excel)
   - Audit log (Excel)
6. **Database**: Delete all data (irreversible)

## Firestore Collections

### registrations
```javascript
{
  name: String,
  gender: String,              // "Male", "Female", or legacy value
  phone: String,              // "Not Available" if blank
  email: String,
  referredBy: String,
  timeSlot: String,           // "9 AM", "10 AM", etc.
  checkedIn: Boolean,
  checkInId: Number,          // Unique positive integer
  registrationTime: Timestamp,
  checkInTime: Timestamp,
  source: String,             // "excel_upload", "manual_admin"
  cancelled: Boolean,
  cancelledTime: Timestamp,
  slotChanged: Boolean,
  slotChangedTime: Timestamp
}
```

### users
```javascript
{
  email: String,
  role: String,              // "admin" or "user"
  createdAt: Timestamp,
  createdBy: String,         // User ID
  lastPasswordChange: Timestamp
}
```

### auditLog
```javascript
{
  user: String,              // Email address
  action: String,            // e.g., "CHECK_IN", "ADD_REGISTRATION"
  details: Object,           // Action-specific details
  timestamp: Timestamp,
  userId: String             // Firebase User ID
}
```

## Troubleshooting

### "Authentication not configured"
- Ensure Firebase config is correctly set in `firebase-config.js`
- Check that Email/Password authentication is enabled in Firebase Console

### No data appears on Dashboard
- Check Firestore Security Rules are published correctly
- Verify user has proper permissions
- Check browser console for errors (F12 → Console tab)

### Excel upload fails
- Ensure file format is .xlsx or .xls
- Check that all required columns are present
- Remove example rows before uploading

### Check-in ID not generating
- Verify Firestore database is accessible
- Check browser console for errors

## Browser Compatibility

- Chrome/Chromium: ✅ Full support
- Firefox: ✅ Full support
- Safari: ✅ Full support
- Edge: ✅ Full support
- IE11: ❌ Not supported (Firebase 10.x requires ES6+)

## Security Notes

1. **Firebase Config**: The API key in this config is public by design. Use Firestore Security Rules to protect data.
2. **Passwords**: Stored securely by Firebase Auth. Never visible to anyone except the user.
3. **Audit Log**: All sensitive actions are logged for compliance.
4. **Data Export**: Downloaded files remain on user's device.

## Customization

### Change Event Date
Edit in `index.html`:
```html
<p class="subtitle">26th January 2026</p>
```

### Change Time Slots
Edit in `app.js`:
```javascript
const timeSlots = ['9 AM', '10 AM', '11 AM', '12 Noon', '1 PM'];
```

### Change Colors
Edit in `styles.css`:
```css
background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
```

## Support

For issues or questions:
1. Check browser console (F12 → Console)
2. Review Firestore database logs
3. Verify Firebase configuration
4. Check GitHub Issues section

## License

This project is provided as-is for the Sahasra Bhojanam event.

---

**Created with ❤️ for Sahasra Bhojanam Event**
