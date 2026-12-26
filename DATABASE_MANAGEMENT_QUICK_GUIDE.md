# Database Management - Quick Reference

## 🗂️ Access the Feature

**Admin Panel → Database Management** button

---

## 🎯 Four Options Available

### 1️⃣ Delete Registrations Only 🟠
```
Deletes: Registrations ONLY
Keeps:   Users, Audit Logs
Best for: Clearing registrations between events
```
**Use when:** You want to reuse user accounts for next event

---

### 2️⃣ Delete Audit Logs Only 🟠
```
Deletes: Audit Logs ONLY
Keeps:   Users, Registrations
Best for: Cleaning up audit trail
```
**Use when:** You want to free space or remove sensitive logs

---

### 3️⃣ Delete All Event Data 🔴 ⭐ MOST COMMON
```
Deletes: Registrations + Audit Logs
Keeps:   User Accounts
Best for: Resetting for next event
```
**Use when:** Event is over, ready for next event
**Why it's best:** Keeps admin users, one operation, common workflow

---

### 4️⃣ Delete Everything ☢️
```
Deletes: EVERYTHING (Users, Registrations, Audit Logs)
Keeps:   Nothing
Best for: Complete database reset (rare)
Requires: Type "DELETE ALL" to confirm
```
**Use when:** Complete fresh start needed
**Warning:** Auto-logs you out, must create new users

---

## 📊 Statistics Display

**Shows:**
- Total users in system
- Total registrations
- Total audit log entries
- Estimated database size (KB)
- Last update timestamp

**Refresh:** Click "🔄 Refresh Stats" button

---

## 🛡️ Safety Features

| Level | Protection |
|-------|-----------|
| 1️⃣ Delete Registrations | Single confirmation |
| 2️⃣ Delete Audit Logs | Single confirmation |
| 3️⃣ Delete Event Data | Single confirmation |
| 4️⃣ Delete Everything | Double confirmation + text verification |

---

## 📈 Typical Event Workflow

```
Event A Complete:
  ├── 185 registrations collected
  ├── 50+ actions logged
  └── Event runs

Prepare for Event B:
  ├── Admin Panel → Database Management
  ├── Click "Delete All Event Data"
  ├── Confirm dialog
  ├── User accounts preserved ✅
  └── Audit logs cleared ✅

Event B Ready:
  ├── Upload new registrations CSV
  ├── Users already configured
  └── Dashboard ready
```

---

## ⚡ Quick Actions

| Need | Do This |
|------|---------|
| Check database size | Go to Database Management, view statistics |
| Reset event | Delete All Event Data |
| Clear audit trail | Delete Audit Logs Only |
| Remove registrations only | Delete Registrations Only |
| Start completely fresh | Delete Everything (rare) |

---

## ✅ Before Deleting

1. **Download data as backup**
   - Admin Panel → Download Data
   - Download Registrations CSV
   - Download Audit Log CSV
   - Save files locally

2. **Check statistics**
   - See how much data you're about to delete
   - Database Management → View Statistics

3. **Confirm choice**
   - Choose correct deletion option
   - Read the description
   - Confirm in dialog

4. **Wait for reload**
   - Page will reload automatically
   - Shows updated statistics

---

## 🔄 Data Flow

```
Database Management Screen
        ↓
   Choose Option
        ↓
   Confirm Dialog
        ↓
   Process Deletion
        ↓
   Automatic Reload
        ↓
   Updated Statistics
```

---

## 📋 Checklist Before Major Delete

- [ ] Downloaded registrations backup
- [ ] Downloaded audit logs backup
- [ ] Reviewed statistics
- [ ] Confirmed correct option
- [ ] Read descriptions carefully
- [ ] Confirmed dialog
- [ ] Waited for page reload
- [ ] Verified new statistics

---

## 💾 Backup Strategy

**Weekly:**
- Download registrations
- Save with date: `registrations_2026-01-27.csv`

**On Event End:**
- Download registrations
- Download audit logs
- Save both files

**Before Major Changes:**
- Always download data first
- Then perform deletion
- Keep local copies for reference

---

## 🆘 If Something Goes Wrong

| Issue | Solution |
|-------|----------|
| Deleted wrong data | Restore from local backup CSV |
| Statistics not showing | Click "Refresh Stats" button |
| Page not reloading | Manually refresh (F5) |
| Can't complete "Delete Everything" | Type exactly "DELETE ALL" (case-sensitive) |

---

## 🎯 Remember

✅ **Always backup first**
✅ **Read descriptions carefully**
✅ **Use "Delete All Event Data" for event resets**
✅ **Confirm twice for major operations**
✅ **Check statistics before deciding**

❌ **Don't rush deletions**
❌ **Don't delete without backup**
❌ **Don't use "Delete Everything" unless necessary**
❌ **Don't ignore confirmation warnings**

---

**Version:** 1.0
**Last Updated:** January 27, 2026
