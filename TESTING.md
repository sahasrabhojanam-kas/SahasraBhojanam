# Testing Checklist - Sahasra Bhojanam

## Unit Testing Checklist

### Authentication Module
- [ ] Login with valid email/password → Success
- [ ] Login with invalid email → Error message
- [ ] Login with wrong password → Error message
- [ ] Logout → User logged out, dashboard hidden
- [ ] Admin vs User role detection → Correct menu shown
- [ ] Session persistence → Reload page, still logged in

### Registration Module
- [ ] Download template → Excel file with correct columns
- [ ] Upload template with 1 registration → Added to Firestore
- [ ] Upload template with 10 registrations → All added
- [ ] Upload with blank phone → "Not Available" saved
- [ ] Upload with blank email → Accepted and saved
- [ ] Upload without required fields (name, gender, slot) → Error
- [ ] Upload empty rows → Skipped
- [ ] Manual add registration (admin) → Added to Firestore
- [ ] Manual add requires name, gender, slot → Validation works
- [ ] Manual add with blank phone → "Not Available" saved

### Check-in Module
- [ ] Search by name → Correct attendee found
- [ ] Search by registration ID → Correct attendee found
- [ ] Search with partial name → Found
- [ ] Check attendee details displayed → Name, phone, slot shown
- [ ] Check-in first time → Status changes to "Checked In"
- [ ] Check-in generates unique ID → 1, 2, 3, etc.
- [ ] Multiple check-ins → IDs increment properly
- [ ] Check-in time recorded → Current time saved
- [ ] Check-in reversal → Status back to "Not Checked In"
- [ ] Check-in after reversal → New ID assigned

### Search Module
- [ ] Search by name → Results shown
- [ ] Search by phone → Results shown
- [ ] Search by email → Results shown
- [ ] Search by referrer → Results shown
- [ ] No results → "Not found" message
- [ ] Admin can edit from search → Edit page opens

### Dashboard
- [ ] Total registrations count → Accurate
- [ ] Total check-ins count → Accurate
- [ ] Yet to check-in count → Accurate
- [ ] Time slot breakdown → All 5 slots shown
- [ ] Check-in by slot → Accurate count
- [ ] Gender breakdown → Male/Female/Legacy shown
- [ ] Referrer summary → All referrers listed

### Admin Features
- [ ] Add user (admin) → User created in Firestore
- [ ] Add user with role → Role saved correctly
- [ ] Password validation → Min 6 characters
- [ ] Change user password → Updated
- [ ] Edit time slot → Changed and audited
- [ ] Reverse check-in → Status reverted
- [ ] Cancel registration → Marked as cancelled
- [ ] Download registrations → Excel file created with all columns
- [ ] Download check-in data → Excel with status and time
- [ ] Download audit log → Excel with timestamps
- [ ] Audit log shows all actions → Complete history

### Excel Export
- [ ] Column headers present → All required columns
- [ ] Date format → IST timestamp
- [ ] Special characters → Properly encoded
- [ ] Large data (100+ rows) → No corruption

### Audit Logging
- [ ] Registration added → Logged
- [ ] Check-in performed → Logged with ID
- [ ] Password changed → Logged
- [ ] Slot changed → Logged with old/new values
- [ ] Timestamps → IST format
- [ ] User info → Email recorded

---

## Edge Cases Testing

### Input Validation
- [ ] Special characters in name (ü, ç, etc.) → Accepted
- [ ] Long names (100+ chars) → Stored correctly
- [ ] Phone numbers without country code → Accepted
- [ ] Email formats → Valid emails accepted
- [ ] Duplicate phone/email → Allowed (spec says yes)
- [ ] Very long referrer name → Accepted

### Concurrent Actions
- [ ] Two users check-in same person → Only first succeeds
- [ ] Admin deletes while user viewing → Proper error
- [ ] Multiple admins uploading → Both succeed

### Data Limits
- [ ] Upload 1000+ registrations → All added
- [ ] Very large Excel file (10MB+) → Handled or error message
- [ ] Database with 10000+ records → Dashboard loads
- [ ] Check-in IDs → Continue incrementing correctly

### Browser Compatibility
- [ ] Chrome → Full functionality
- [ ] Firefox → Full functionality
- [ ] Safari → Full functionality
- [ ] Edge → Full functionality
- [ ] Mobile (iOS) → Responsive layout
- [ ] Mobile (Android) → Responsive layout

### Network Issues
- [ ] Upload with slow connection → Progress shown
- [ ] Logout while uploading → Graceful handling
- [ ] No internet → Error message shown
- [ ] Reconnect after disconnect → Automatic sync

---

## User Acceptance Testing

### Admin Workflow
- [ ] Create new admin user → Success
- [ ] Add registrations manually → Quick and simple
- [ ] Upload 50 registrations → Works smoothly
- [ ] Download all data before event → Excel complete
- [ ] Review audit log → Clear and useful

### Staff Workflow (Check-in)
- [ ] Find attendee by name in 2 seconds → Success
- [ ] Check-in process → Simple (1 click)
- [ ] ID written on tag → Visible check-in ID
- [ ] Dashboard updates live → Real-time stats
- [ ] On busy day (high volume) → No lag

### User Workflow (Registration)
- [ ] Download template → Correct format
- [ ] Fill and save → Easy
- [ ] Submit → Confirmation received
- [ ] Self check-in → Can find by name

---

## Performance Testing

- [ ] Dashboard loads → < 2 seconds
- [ ] Search results → < 1 second
- [ ] Excel upload → < 10 seconds for 100 rows
- [ ] Excel download → < 5 seconds for 100 rows
- [ ] Check-in process → < 1 second
- [ ] No lag during typing in search → Smooth UX

---

## Security Testing

- [ ] Cannot access admin features as user → Blocked
- [ ] Cannot edit registration as non-admin → Blocked
- [ ] Cannot change others' password → Blocked
- [ ] Cannot delete database as user → Blocked
- [ ] API key exposed → Yes (normal for client-side)
- [ ] Firestore rules prevent unauthorized access → Verified
- [ ] Audit log cannot be tampered → Database enforced

---

## Foolproofing Tests

### Prevent Data Loss
- [ ] Warning before delete → Shown
- [ ] Confirmation required → Yes
- [ ] Download option → Available before delete
- [ ] Audit log preserved → Yes

### Prevent Check-in Errors
- [ ] Cannot check-in non-existent attendee → Error shown
- [ ] Cannot double-check-in → Prevented
- [ ] Reversal invalidates old ID → Can reuse

### Prevent Registration Errors
- [ ] Cannot upload blank template → Rejected
- [ ] Required fields enforced → Yes
- [ ] Duplicate emails allowed → Yes (spec)
- [ ] Duplicate phones allowed → Yes (spec)

### Prevent User Access Issues
- [ ] Password too short → Validation error
- [ ] Email invalid → Validation error
- [ ] User locked out → Can reset via Firebase
- [ ] Session timeout → Re-login required

### Prevent Time Slot Issues
- [ ] All 5 slots available → Yes
- [ ] Cannot select invalid slot → Dropdown only
- [ ] Slot change audited → Yes
- [ ] Legacy gender values preserved → Yes

---

## Final Deployment Checklist

Before going live:
- [ ] Firebase config set correctly
- [ ] Firestore rules published
- [ ] Admin user created
- [ ] All files in GitHub repo
- [ ] GitHub Pages enabled
- [ ] Site loads at public URL
- [ ] Can login with test account
- [ ] Dashboard displays correctly
- [ ] Can upload test registrations
- [ ] Can perform check-in
- [ ] Can download data

---

## Sign-Off

| Tester | Date | Status |
|--------|------|--------|
| | | ✅ Pass / ❌ Fail |
| | | ✅ Pass / ❌ Fail |
| | | ✅ Pass / ❌ Fail |

---

**Testing Priority:**
1. 🔴 **Critical**: Authentication, check-in, data integrity
2. 🟠 **High**: Excel upload/download, audit log
3. 🟡 **Medium**: Search, dashboard, admin features
4. 🟢 **Low**: UI polish, performance optimization
