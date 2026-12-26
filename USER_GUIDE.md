# Sahasra Bhojanam Event Management - User Guide

## Quick Start

### Login
1. Go to: https://sahasrabhojanam-kas.github.io/SahasraBhojanam/
2. Email: `rama@sahasra.com`
3. Password: `Rama@123`
4. Click **Login**

---

## Dashboard
Shows real-time event statistics:
- **Total Registrations**: Count of all registrations
- **Total Check-ins**: People who have checked in
- **Yet to Check-in**: Remaining attendees
- **Time Slot Breakdown**: Registrations by time slot with gender split
- **Referrer Analysis**: How people heard about the event

---

## Registration Management

### Download Template
1. Click **Registration** menu
2. Click **Download Template** button
3. File downloads as CSV with sample data

### Upload Registrations
1. Click **Upload Excel** button
2. Select your CSV file
3. File must have columns:
   - `Name`
   - `Gender`
   - `Phone Number`
   - `Email Id`
   - `Referred By`
   - `Event Time Slot`

4. Click **Open** - registrations are added automatically

### View Recent Registrations
- Scroll down to see last 10 registrations
- Shows Name, Phone, Email, Time Slot, Status

---

## Check-in Process

### Before Event
1. Click **Check-in** menu
2. Search box ready for event day

### During Event
1. As attendee arrives, search by:
   - Name
   - Phone number
   - Or Check-in ID
2. Click name to mark as checked in
3. Automatic update to dashboard

---

## Search

### Find Attendees
1. Click **Search** menu
2. Enter search term (Name, Phone, Email, or Referrer)
3. Click **Search**
4. View all matching registrations

---

## Admin Features

### Add New User (Admin Only)
1. Click **Admin** menu
2. Click **Add User**
3. Enter email, password, role
4. User can then login

### View All Users
1. Click **Manage Users**
2. See all system users
3. Can edit roles or delete users

### Add Manual Registration
1. Click **Add Registration**
2. Fill form with attendee details
3. Submit - automatically added to dashboard

### View Audit Log
1. Click **Audit Log**
2. See all system actions:
   - Logins
   - Registrations uploaded
   - Check-ins recorded
   - Data exports

### Download Event Data
1. Click **Download Data**
2. Choose what to export:
   - All registrations
   - Check-in report
3. File downloads as CSV

---

## Time Slots Available
- 9 AM
- 10 AM
- 11 AM
- 12 Noon
- 1 PM

---

## Common Issues & Solutions

### Issue: Login fails
**Solution**: Verify credentials are correct (password is case-sensitive)

### Issue: Upload shows "File Error"
**Solution**: 
- File must be CSV format
- Must have correct column names
- No special characters in data

### Issue: Dashboard not updating
**Solution**: 
- Refresh page (Ctrl+R)
- Check internet connection
- Verify Firebase project is active

### Issue: Can't see Admin menu
**Solution**: Only admin users see this menu. Contact admin to add your account.

---

## Best Practices

✅ **DO:**
- Collect registrations before event day
- Test CSV file before uploading all data
- Keep backup of registrations
- Use Firefox or Chrome browser
- Ensure stable internet on event day

❌ **DON'T:**
- Upload same CSV twice (duplicates data)
- Change Firebase credentials
- Modify database directly
- Use old browsers
- Rely on mobile data only

---

## Support

For issues during the event:
1. Check browser console (F12)
2. Verify internet connection
3. Try refreshing page
4. Contact technical support with screenshot

---

## Data Security

- All data stored in Firebase (Google cloud)
- Passwords encrypted
- Only authenticated users can access
- Audit log tracks all actions
- Regular backups recommended

---

Generated: December 26, 2026
