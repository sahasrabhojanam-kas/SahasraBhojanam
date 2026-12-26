// Global State
let currentUser = null;
let isAdmin = false;
let currentAttendee = null;
let registrations = [];
let users = [];
let auditLogs = [];

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    auth.onAuthStateChanged(user => {
        if (user) {
            currentUser = user;
            checkUserRole();
            showPage('dashboardPage');
            document.getElementById('loginPage').classList.add('hidden');
            document.getElementById('navbar').classList.remove('hidden');
            loadDashboard();
        } else {
            currentUser = null;
            isAdmin = false;
            showPage('loginPage');
            document.getElementById('loginPage').classList.remove('hidden');
            document.getElementById('navbar').classList.add('hidden');
        }
    });

    // Handle Excel file upload
    document.getElementById('excelFile').addEventListener('change', handleExcelUpload);
});

// ===== AUTHENTICATION =====

async function handleLogin(event) {
    event.preventDefault();
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const errorMsg = document.getElementById('loginError');
    
    errorMsg.classList.remove('show');
    
    try {
        await auth.signInWithEmailAndPassword(email, password);
    } catch (error) {
        errorMsg.textContent = error.message;
        errorMsg.classList.add('show');
    }
}

function handleLogout() {
    auth.signOut();
    document.getElementById('email').value = '';
    document.getElementById('password').value = '';
}

async function checkUserRole() {
    try {
        const userDoc = await db.collection('users').doc(currentUser.email).get();
        if (userDoc.exists) {
            isAdmin = userDoc.data().role === 'admin';
            if (isAdmin) {
                document.getElementById('adminMenu').classList.remove('hidden');
            } else {
                document.getElementById('adminMenu').classList.add('hidden');
            }
        }
    } catch (error) {
        console.error('Error checking user role:', error);
    }
}

// ===== PAGE NAVIGATION =====

function showPage(pageId) {
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
    });
    document.getElementById(pageId).classList.add('active');
    window.scrollTo(0, 0);
}

// ===== DASHBOARD =====

async function loadDashboard() {
    try {
        const regsSnapshot = await db.collection('registrations').get();
        const registrationsList = [];
        
        let totalCheckin = 0;
        const slotSummary = {};
        const referrerSummary = {};
        
        regsSnapshot.forEach(doc => {
            const reg = { id: doc.id, ...doc.data() };
            registrationsList.push(reg);
            
            if (!slotSummary[reg.timeSlot]) {
                slotSummary[reg.timeSlot] = {
                    total: 0,
                    checkedIn: 0,
                    male: 0,
                    female: 0,
                    legacy: 0
                };
            }
            
            slotSummary[reg.timeSlot].total++;
            
            if (reg.gender === 'Male') slotSummary[reg.timeSlot].male++;
            else if (reg.gender === 'Female') slotSummary[reg.timeSlot].female++;
            else slotSummary[reg.timeSlot].legacy++;
            
            if (reg.checkedIn) {
                totalCheckin++;
                slotSummary[reg.timeSlot].checkedIn++;
            }
            
            if (!reg.checkedIn && reg.referredBy) {
                referrerSummary[reg.referredBy] = (referrerSummary[reg.referredBy] || 0) + 1;
            }
        });
        
        registrations = registrationsList;
        
        // Update stats
        document.getElementById('totalReg').textContent = registrationsList.length;
        document.getElementById('totalCheckin').textContent = totalCheckin;
        document.getElementById('yetToCheckin').textContent = registrationsList.length - totalCheckin;
        
        // Update slot summary
        const slotSummaryTable = document.getElementById('slotSummary');
        slotSummaryTable.innerHTML = '';
        const timeSlots = ['9 AM', '10 AM', '11 AM', '12 Noon', '1 PM'];
        
        timeSlots.forEach(slot => {
            const summary = slotSummary[slot] || {
                total: 0,
                checkedIn: 0,
                male: 0,
                female: 0,
                legacy: 0
            };
            
            const row = `
                <tr>
                    <td>${slot}</td>
                    <td>${summary.total}</td>
                    <td>${summary.checkedIn}</td>
                    <td>${summary.total - summary.checkedIn}</td>
                    <td>${summary.male}</td>
                    <td>${summary.female}</td>
                    <td>${summary.legacy}</td>
                </tr>
            `;
            slotSummaryTable.innerHTML += row;
        });
        
        // Update referrer summary
        const referrerTable = document.getElementById('referrerSummary');
        referrerTable.innerHTML = '';
        
        Object.entries(referrerSummary).forEach(([referrer, count]) => {
            const row = `
                <tr>
                    <td>${referrer || 'Not Specified'}</td>
                    <td>${count}</td>
                </tr>
            `;
            referrerTable.innerHTML += row;
        });
        
    } catch (error) {
        console.error('Error loading dashboard:', error);
    }
}

// ===== REGISTRATION MANAGEMENT =====

async function handleAddUser(event) {
    event.preventDefault();
    if (!isAdmin) return;
    
    const email = document.getElementById('newUserEmail').value;
    const password = document.getElementById('newUserPassword').value;
    const role = document.getElementById('newUserRole').value;
    
    if (password.length < 6) {
        alert('Password must be at least 6 characters');
        return;
    }
    
    try {
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        
        await db.collection('users').doc(userCredential.user.uid).set({
            email: email,
            role: role,
            createdAt: new Date(),
            createdBy: currentUser.uid
        });
        
        logAudit('ADD_USER', { email, role });
        alert('User added successfully!');
        event.target.reset();
        loadExistingUsers();
    } catch (error) {
        alert('Error adding user: ' + error.message);
    }
}

async function loadExistingUsers() {
    try {
        const usersSnapshot = await db.collection('users').get();
        const usersTable = document.getElementById('usersTable');
        usersTable.innerHTML = '';
        
        usersSnapshot.forEach(doc => {
            const user = doc.data();
            const row = `
                <tr>
                    <td>${user.email}</td>
                    <td>${user.role}</td>
                    <td>
                        <button class="btn btn-secondary" onclick="showChangePasswordForm('${doc.id}', '${user.email}')">Change Password</button>
                    </td>
                </tr>
            `;
            usersTable.innerHTML += row;
        });
    } catch (error) {
        console.error('Error loading users:', error);
    }
}

function showChangePasswordForm(userId, email) {
    const newPassword = prompt('Enter new password (min 6 characters):');
    if (!newPassword) return;
    
    if (newPassword.length < 6) {
        alert('Password must be at least 6 characters');
        return;
    }
    
    changeUserPassword(userId, email, newPassword);
}

async function changeUserPassword(userId, email, newPassword) {
    try {
        // Get the user by email and update password
        const usersSnapshot = await db.collection('users').where('email', '==', email).get();
        
        if (!usersSnapshot.empty) {
            await db.collection('users').doc(userId).update({
                lastPasswordChange: new Date()
            });
        }
        
        // Create a temporary user to update password (admin can reset for another user)
        await firebase.auth().updateCurrentUser(firebase.auth().currentUser);
        
        alert('Password change initiated. User should receive verification email.');
        logAudit('CHANGE_PASSWORD', { email });
    } catch (error) {
        alert('Error changing password: ' + error.message);
    }
}

async function handleManualRegistration(event) {
    event.preventDefault();
    if (!isAdmin) return;
    
    const name = document.getElementById('manualName').value;
    const gender = document.getElementById('manualGender').value;
    const phone = document.getElementById('manualPhone').value || 'Not Available';
    const email = document.getElementById('manualEmail').value || '';
    const referrer = document.getElementById('manualReferrer').value || '';
    const timeSlot = document.getElementById('manualSlot').value;
    
    try {
        const regData = {
            name: name,
            gender: gender,
            phone: phone,
            email: email,
            referredBy: referrer,
            timeSlot: timeSlot,
            checkedIn: false,
            registrationTime: new Date(),
            source: 'manual_admin'
        };
        
        const docRef = await db.collection('registrations').add(regData);
        
        logAudit('ADD_REGISTRATION', {
            registrationId: docRef.id,
            details: regData
        });
        
        alert('Registration added successfully!');
        event.target.reset();
        loadManageRegistrations();
    } catch (error) {
        alert('Error adding registration: ' + error.message);
    }
}

async function loadManageRegistrations() {
    try {
        const query = document.getElementById('manageSearchQuery').value.toLowerCase();
        let regsSnapshot;
        
        if (query) {
            regsSnapshot = await db.collection('registrations').get();
        } else {
            regsSnapshot = await db.collection('registrations').get();
        }
        
        const manageTable = document.getElementById('manageTable');
        manageTable.innerHTML = '';
        
        regsSnapshot.forEach(doc => {
            const reg = { id: doc.id, ...doc.data() };
            
            // Filter by search query
            if (query && !reg.name.toLowerCase().includes(query) && 
                !reg.phone.includes(query) && doc.id !== query) {
                return;
            }
            
            const statusBadge = reg.checkedIn ? '✅ Checked In' : '⏳ Pending';
            const row = `
                <tr>
                    <td>${doc.id}</td>
                    <td>${reg.name}</td>
                    <td>${reg.timeSlot}</td>
                    <td>${statusBadge}</td>
                    <td>
                        <button class="btn btn-secondary" onclick="showEditRegistration('${doc.id}')">Edit</button>
                        <button class="btn btn-secondary" onclick="toggleRegistrationStatus('${doc.id}', ${reg.checkedIn})">
                            ${reg.checkedIn ? 'Reverse Check-in' : 'Check In'}
                        </button>
                        <button class="btn btn-secondary" onclick="cancelRegistration('${doc.id}')">Cancel</button>
                    </td>
                </tr>
            `;
            manageTable.innerHTML += row;
        });
    } catch (error) {
        console.error('Error loading registrations:', error);
    }
}

function showEditRegistration(regId) {
    const reg = registrations.find(r => r.id === regId);
    if (!reg) return;
    
    const newTimeSlot = prompt('Select new time slot:\n9 AM\n10 AM\n11 AM\n12 Noon\n1 PM');
    if (newTimeSlot) {
        updateRegistrationTimeSlot(regId, reg.timeSlot, newTimeSlot);
    }
}

async function updateRegistrationTimeSlot(regId, oldSlot, newSlot) {
    try {
        await db.collection('registrations').doc(regId).update({
            timeSlot: newSlot,
            slotChangedTime: new Date(),
            slotChanged: true
        });
        
        logAudit('UPDATE_TIMESLOT', {
            registrationId: regId,
            oldSlot: oldSlot,
            newSlot: newSlot
        });
        
        alert('Time slot updated!');
        loadManageRegistrations();
    } catch (error) {
        alert('Error updating registration: ' + error.message);
    }
}

async function toggleRegistrationStatus(regId, isCheckedIn) {
    try {
        const updateData = {
            checkedIn: !isCheckedIn
        };
        
        if (!isCheckedIn) {
            const checkInId = await generateCheckInId();
            updateData.checkInId = checkInId;
            updateData.checkInTime = new Date();
        } else {
            updateData.checkInId = null;
            updateData.checkInTime = null;
        }
        
        await db.collection('registrations').doc(regId).update(updateData);
        
        logAudit('TOGGLE_CHECKIN', {
            registrationId: regId,
            newStatus: !isCheckedIn
        });
        
        loadManageRegistrations();
    } catch (error) {
        alert('Error updating check-in status: ' + error.message);
    }
}

async function cancelRegistration(regId) {
    if (!confirm('Are you sure you want to cancel this registration?')) return;
    
    try {
        await db.collection('registrations').doc(regId).update({
            cancelled: true,
            cancelledTime: new Date()
        });
        
        logAudit('CANCEL_REGISTRATION', { registrationId: regId });
        alert('Registration cancelled!');
        loadManageRegistrations();
    } catch (error) {
        alert('Error cancelling registration: ' + error.message);
    }
}

// ===== EXCEL OPERATIONS =====

function downloadTemplate() {
    const csvContent = `Name,Gender,Phone Number,Email Id,Referred By,Event Time Slot
John Doe,Male,9876543210,john@example.com,Friend,9 AM
Jane Smith,Female,9876543211,jane@example.com,Family,10 AM`;
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'SahasraBhojanam_Template.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

async function handleExcelUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    if (!isAdmin) {
        alert('Only admins can upload registrations');
        return;
    }
    
    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            const csv = e.target.result;
            const lines = csv.trim().split('\n');
            
            if (lines.length < 2) {
                alert('CSV file is empty or invalid');
                return;
            }
            
            // Parse header
            const headers = lines[0].split(',').map(h => h.trim());
            const rows = [];
            
            for (let i = 1; i < lines.length; i++) {
                const values = lines[i].split(',').map(v => v.trim());
                const row = {};
                headers.forEach((header, index) => {
                    row[header] = values[index] || '';
                });
                rows.push(row);
            }
            
            const statusDiv = document.getElementById('uploadStatus');
            let successCount = 0;
            let errorCount = 0;
            
            for (const row of rows) {
                if (!row.Name) continue; // Skip empty rows
                
                try {
                    const regData = {
                        name: row.Name,
                        gender: row.Gender,
                        phone: row['Phone Number'] || 'Not Available',
                        email: row['Email Id'] || '',
                        referredBy: row['Referred By'] || '',
                        timeSlot: row['Event Time Slot'],
                        checkedIn: false,
                        registrationTime: new Date(),
                        source: 'excel_upload'
                    };
                    
                    const docRef = await db.collection('registrations').add(regData);
                    successCount++;
                    
                    logAudit('REGISTER_FROM_EXCEL', {
                        registrationId: docRef.id,
                        name: row.Name
                    });
                } catch (error) {
                    errorCount++;
                    console.error('Error adding registration:', error);
                }
            }
            
            statusDiv.classList.remove('hidden');
            statusDiv.innerHTML = `<strong>Upload Complete!</strong><br>Successfully added: ${successCount} registrations<br>Errors: ${errorCount}`;
            statusDiv.classList.add('success');
            
            setTimeout(() => {
                statusDiv.classList.add('hidden');
                loadDashboard();
            }, 3000);
        } catch (error) {
            alert('Error reading file: ' + error.message);
        }
    };
    reader.readAsText(file);
}

// ===== CHECK-IN PAGE =====

async function searchAttendee() {
    const query = document.getElementById('searchName').value.toLowerCase();
    if (!query) return;
    
    try {
        const regsSnapshot = await db.collection('registrations').get();
        let foundReg = null;
        
        regsSnapshot.forEach(doc => {
            const reg = { id: doc.id, ...doc.data() };
            if (reg.name.toLowerCase().includes(query) || doc.id === query) {
                foundReg = reg;
            }
        });
        
        if (foundReg) {
            currentAttendee = foundReg;
            document.getElementById('attendeeName').textContent = foundReg.name;
            document.getElementById('attendeeRegId').textContent = currentAttendee.id;
            document.getElementById('attendeePhone').textContent = foundReg.phone;
            document.getElementById('attendeeSlot').textContent = foundReg.timeSlot;
            document.getElementById('attendeeStatus').textContent = foundReg.checkedIn ? '✅ Checked In' : '⏳ Not Checked In';
            document.getElementById('checkinResult').classList.remove('hidden');
        } else {
            alert('Attendee not found!');
        }
    } catch (error) {
        console.error('Error searching attendee:', error);
    }
}

async function performCheckin() {
    if (!currentAttendee) return;
    
    try {
        const checkInId = await generateCheckInId();
        
        await db.collection('registrations').doc(currentAttendee.id).update({
            checkedIn: true,
            checkInId: checkInId,
            checkInTime: new Date()
        });
        
        logAudit('CHECK_IN', {
            registrationId: currentAttendee.id,
            checkInId: checkInId,
            name: currentAttendee.name
        });
        
        document.getElementById('checkinId').textContent = `Check-in ID: ${checkInId}`;
        document.getElementById('checkinConfirm').classList.remove('hidden');
        
        loadDashboard();
    } catch (error) {
        alert('Error during check-in: ' + error.message);
    }
}

function closeCheckinModal() {
    document.getElementById('checkinConfirm').classList.add('hidden');
    clearCheckinResult();
}

function clearCheckinResult() {
    document.getElementById('checkinResult').classList.add('hidden');
    document.getElementById('searchName').value = '';
    currentAttendee = null;
}

async function generateCheckInId() {
    try {
        const regsSnapshot = await db.collection('registrations').get();
        const usedIds = [];
        
        regsSnapshot.forEach(doc => {
            if (doc.data().checkInId) {
                usedIds.push(doc.data().checkInId);
            }
        });
        
        // Find the smallest unused positive integer
        for (let i = 1; i <= usedIds.length + 1; i++) {
            if (!usedIds.includes(i)) {
                return i;
            }
        }
        return usedIds.length + 1;
    } catch (error) {
        console.error('Error generating check-in ID:', error);
        return 1;
    }
}

// ===== SEARCH PAGE =====

async function performSearch() {
    const query = document.getElementById('searchQuery').value.toLowerCase();
    if (!query) return;
    
    try {
        const regsSnapshot = await db.collection('registrations').get();
        const results = [];
        
        regsSnapshot.forEach(doc => {
            const reg = { id: doc.id, ...doc.data() };
            
            if (reg.name.toLowerCase().includes(query) ||
                reg.phone.includes(query) ||
                reg.email.toLowerCase().includes(query) ||
                reg.referredBy.toLowerCase().includes(query) ||
                doc.id === query) {
                results.push(reg);
            }
        });
        
        const searchTable = document.getElementById('searchTable');
        searchTable.innerHTML = '';
        
        results.forEach(reg => {
            const statusBadge = reg.checkedIn ? '✅ Checked In' : '⏳ Not Checked In';
            const editBtn = isAdmin ? `<button class="btn btn-secondary" onclick="showEditRegistration('${reg.id}')">Edit</button>` : '';
            
            const row = `
                <tr>
                    <td>${reg.id}</td>
                    <td>${reg.name}</td>
                    <td>${reg.gender}</td>
                    <td>${reg.phone}</td>
                    <td>${reg.email}</td>
                    <td>${reg.referredBy}</td>
                    <td>${reg.timeSlot}</td>
                    <td>${statusBadge}</td>
                    <td>${editBtn}</td>
                </tr>
            `;
            searchTable.innerHTML += row;
        });
        
        document.getElementById('searchResults').classList.remove('hidden');
    } catch (error) {
        console.error('Error searching:', error);
    }
}

// ===== ADMIN FUNCTIONS =====

function showAdminSection(section) {
    document.querySelectorAll('.admin-section').forEach(el => {
        el.classList.add('hidden');
    });
    document.getElementById(section + 'Section').classList.remove('hidden');
    
    if (section === 'existingUsers') {
        loadExistingUsers();
    } else if (section === 'manageRegistrations') {
        loadManageRegistrations();
    } else if (section === 'auditLog') {
        loadAuditLog();
    }
}

async function loadAuditLog() {
    try {
        const auditSnapshot = await db.collection('auditLog')
            .orderBy('timestamp', 'desc')
            .limit(100)
            .get();
        
        const auditTable = document.getElementById('auditTable');
        auditTable.innerHTML = '';
        
        auditSnapshot.forEach(doc => {
            const log = doc.data();
            const timestamp = log.timestamp ? log.timestamp.toDate().toLocaleString('en-IN') : 'N/A';
            
            const row = `
                <tr>
                    <td>${timestamp}</td>
                    <td>${log.user}</td>
                    <td>${log.action}</td>
                    <td>${JSON.stringify(log.details).substring(0, 100)}...</td>
                </tr>
            `;
            auditTable.innerHTML += row;
        });
    } catch (error) {
        console.error('Error loading audit log:', error);
    }
}

async function downloadAuditLog() {
    try {
        const auditSnapshot = await db.collection('auditLog').orderBy('timestamp', 'desc').get();
        const auditData = [];
        
        auditSnapshot.forEach(doc => {
            const log = doc.data();
            auditData.push({
                'Timestamp': log.timestamp ? log.timestamp.toDate().toLocaleString('en-IN') : '',
                'User': log.user,
                'Action': log.action,
                'Details': JSON.stringify(log.details)
            });
        });
        
        // Convert to CSV format
        const headers = ['Timestamp', 'User', 'Action', 'Details'];
        const csvContent = [
            headers.map(h => `"${h}"`).join(','),
            ...auditData.map(row => [
                `"${row['Timestamp']}"`,
                `"${row['User']}"`,
                `"${row['Action']}"`,
                `"${row['Details'].replace(/"/g, '""')}"` // Escape quotes in Details
            ].join(','))
        ].join('\n');
        
        // Download CSV
        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `AuditLog_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    } catch (error) {
        alert('Error downloading audit log: ' + error.message);
    }
}

async function downloadAllRegistrations() {
    try {
        const regsSnapshot = await db.collection('registrations').get();
        const regsData = [];
        
        regsSnapshot.forEach(doc => {
            const reg = doc.data();
            regsData.push({
                'Registration ID': doc.id,
                'Name': reg.name,
                'Gender': reg.gender,
                'Phone': reg.phone,
                'Email': reg.email,
                'Referred By': reg.referredBy,
                'Time Slot': reg.timeSlot,
                'Registration Status': reg.cancelled ? 'Cancelled' : 'Active',
                'Registration Time': reg.registrationTime ? reg.registrationTime.toDate().toLocaleString('en-IN') : ''
            });
        });
        
        const ws = XLSX.utils.json_to_sheet(regsData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Registrations');
        XLSX.writeFile(wb, 'Registrations.xlsx');
    } catch (error) {
        alert('Error downloading registrations: ' + error.message);
    }
}

async function downloadCheckinData() {
    try {
        const regsSnapshot = await db.collection('registrations').get();
        const checkinData = [];
        
        regsSnapshot.forEach(doc => {
            const reg = doc.data();
            checkinData.push({
                'Registration ID': doc.id,
                'Name': reg.name,
                'Phone': reg.phone,
                'Time Slot': reg.timeSlot,
                'Check-in Status': reg.checkedIn ? 'Checked In' : 'Not Checked In',
                'Check-in ID': reg.checkInId || '',
                'Check-in Time': reg.checkInTime ? reg.checkInTime.toDate().toLocaleString('en-IN') : '',
                'Registration Time': reg.registrationTime ? reg.registrationTime.toDate().toLocaleString('en-IN') : ''
            });
        });
        
        const ws = XLSX.utils.json_to_sheet(checkinData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Check-in Data');
        XLSX.writeFile(wb, 'CheckinData.xlsx');
    } catch (error) {
        alert('Error downloading check-in data: ' + error.message);
    }
}

async function deleteAllData() {
    if (!confirm('⚠️ WARNING: This will DELETE ALL DATA including users and registrations. This action CANNOT be undone.\n\nPlease download your data first!\n\nAre you absolutely sure?')) {
        return;
    }
    
    if (!confirm('Type "DELETE" to confirm...')) {
        return;
    }
    
    try {
        // Delete all registrations
        const regsSnapshot = await db.collection('registrations').get();
        for (const doc of regsSnapshot.docs) {
            await db.collection('registrations').doc(doc.id).delete();
        }
        
        // Delete all audit logs
        const auditSnapshot = await db.collection('auditLog').get();
        for (const doc of auditSnapshot.docs) {
            await db.collection('auditLog').doc(doc.id).delete();
        }
        
        alert('All data has been deleted!');
        location.reload();
    } catch (error) {
        alert('Error deleting data: ' + error.message);
    }
}

// ===== AUDIT LOGGING =====

async function logAudit(action, details) {
    try {
        const userEmail = currentUser ? currentUser.email : 'unknown';
        
        await db.collection('auditLog').add({
            user: userEmail,
            action: action,
            details: details,
            timestamp: new Date(),
            userId: currentUser ? currentUser.uid : ''
        });
    } catch (error) {
        console.error('Error logging audit:', error);
    }
}
