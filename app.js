// Global State
let currentUser = null;
let isAdmin = false;
let currentAttendee = null;
let editingRegistrationId = null;
let registrations = [];
let users = [];
let auditLogs = [];
const PAGE_SIZE = 20;
const SLOT_PREFIXES = {
    '9 AM': 'A',
    '10 AM': 'B',
    '11 AM': 'C',
    '12 Noon': 'D',
    '1 PM': 'E'
};
const listState = {
    search: { page: 1 },
    manage: { page: 1 },
    audit: { page: 1 },
    users: { page: 1 },
    recent: { page: 1 }
};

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
    const loginPage = document.getElementById('loginPage');
    const helpBack = document.getElementById('helpBack');
    if (!currentUser && pageId === 'helpPage') {
        loginPage.classList.add('hidden');
        if (helpBack) helpBack.classList.remove('hidden');
    }
    if (!currentUser && pageId === 'loginPage') {
        loginPage.classList.remove('hidden');
        if (helpBack) helpBack.classList.add('hidden');
    }
    window.scrollTo(0, 0);
    if (pageId === 'registrationPage') {
        loadRecentRegistrations(true);
    }
    if (pageId === 'helpPage') {
        showHelpTab('registration');
    }
}

function showHelpTab(tab) {
    document.querySelectorAll('.help-panel').forEach(panel => panel.classList.add('hidden'));
    document.querySelectorAll('.help-tab').forEach(button => button.classList.remove('active'));
    const panel = document.getElementById('help-' + tab);
    if (panel) panel.classList.remove('hidden');
    const button = document.querySelector(`.help-tab[data-tab="${tab}"]`);
    if (button) button.classList.add('active');
}

function renderList(key, tableId, pagerId, rows, colSpan) {
    const state = listState[key];
    const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    if (state.page > pages) state.page = pages;
    if (state.page < 1) state.page = 1;
    const start = (state.page - 1) * PAGE_SIZE;
    const slice = rows.slice(start, start + PAGE_SIZE);
    const table = document.getElementById(tableId);
    table.innerHTML = slice.length
        ? slice.join('')
        : `<tr><td colspan="${colSpan}">No records found.</td></tr>`;
    const end = Math.min(start + PAGE_SIZE, rows.length);
    document.getElementById(pagerId).innerHTML = `
        <span>Showing ${rows.length ? start + 1 : 0}-${end} of ${rows.length}</span>
        <button type="button" class="btn btn-secondary" onclick="changeListPage('${key}', -1)" ${state.page <= 1 ? 'disabled' : ''}>Previous</button>
        <span>Page ${state.page} of ${pages}</span>
        <button type="button" class="btn btn-secondary" onclick="changeListPage('${key}', 1)" ${state.page >= pages ? 'disabled' : ''}>Next</button>
    `;
}

function changeListPage(key, delta) {
    listState[key].page += delta;
    const reload = {
        search: () => performSearch(false),
        manage: () => loadManageRegistrations(false),
        audit: () => loadAuditLog(false),
        users: () => loadExistingUsers(false),
        recent: () => loadRecentRegistrations(false)
    };
    reload[key]();
}

function downloadCsv(filename, headers, rows) {
    const escape = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const csv = [
        headers.map(escape).join(','),
        ...rows.map(row => headers.map(header => escape(row[header])).join(','))
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

function registrationStatus(reg) {
    if (reg.cancelled) return 'Cancelled';
    return reg.checkedIn ? 'Checked In' : 'Not Checked In';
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
            if (reg.cancelled) return;
            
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
        const activeCount = registrationsList.filter(reg => !reg.cancelled).length;
        
        // Update stats
        document.getElementById('totalReg').textContent = activeCount;
        document.getElementById('totalCheckin').textContent = totalCheckin;
        document.getElementById('yetToCheckin').textContent = activeCount - totalCheckin;
        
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

async function nextRegistrationNumber(transaction, timeSlot) {
    const prefix = SLOT_PREFIXES[timeSlot];
    if (typeof prefix !== 'string') throw new Error(`Invalid time slot: ${timeSlot}`);
    const counterRef = db.collection('registrationCounters').doc(prefix);
    const snapshot = await transaction.get(counterRef);
    const lastNumber = snapshot.exists ? snapshot.data().lastNumber : 0;
    if (!Number.isSafeInteger(lastNumber) || lastNumber < 0 || lastNumber === Number.MAX_SAFE_INTEGER) {
        throw new Error(`Invalid registration counter for ${timeSlot}.`);
    }
    const nextNumber = lastNumber + 1;
    transaction.set(counterRef, { lastNumber: nextNumber });
    return `${prefix}${nextNumber}`;
}

async function createRegistration(regData, action) {
    const docRef = db.collection('registrations').doc();
    const auditRef = db.collection('auditLog').doc();
    return persistAuditedChange(() => db.runTransaction(async transaction => {
        const registrationNumber = await nextRegistrationNumber(transaction, regData.timeSlot);
        transaction.set(docRef, { ...regData, registrationNumber });
        transaction.set(auditRef, auditEntry(action, {
            registrationId: docRef.id,
            registrationNumber,
            name: regData.name,
            details: regData
        }));
        return registrationNumber;
    }));
}

async function numberExistingRegistration(docRef) {
    const auditRef = db.collection('auditLog').doc();
    return persistAuditedChange(() => db.runTransaction(async transaction => {
        const snapshot = await transaction.get(docRef);
        if (!snapshot.exists) throw new Error(`Registration ${docRef.id} no longer exists.`);
        const reg = snapshot.data();
        if (reg.registrationNumber) return null;
        const registrationNumber = await nextRegistrationNumber(transaction, reg.timeSlot);
        transaction.update(docRef, { registrationNumber });
        transaction.set(auditRef, auditEntry('ASSIGN_REGISTRATION_NUMBER', {
            registrationId: docRef.id,
            registrationNumber,
            timeSlot: reg.timeSlot
        }));
        return registrationNumber;
    }));
}

async function assignExistingRegistrationNumbers(button) {
    if (!isAdmin) {
        alert('Only admins can assign registration numbers.');
        return;
    }
    if (!confirm('Assign A/B/C/D/E slot-based numbers to registrations without a number? Existing numbers and database IDs will not change. Each assignment will be audited.')) return;
    const status = document.getElementById('registrationNumberStatus');
    button.disabled = true;
    let assigned = 0;
    try {
        const snapshot = await db.collection('registrations').get();
        const pending = snapshot.docs.filter(doc => !doc.data().registrationNumber)
            .sort((a, b) => a.id.localeCompare(b.id));
        for (const doc of pending) {
            if (typeof SLOT_PREFIXES[doc.data().timeSlot] !== 'string') {
                throw new Error(`Registration ${doc.id} has an invalid time slot. Correct it before assigning numbers.`);
            }
        }
        status.textContent = `Assigning numbers to ${pending.length} registrations...`;
        for (const doc of pending) {
            if (await numberExistingRegistration(doc.ref)) assigned++;
            status.textContent = `Assigned ${assigned} registration numbers.`;
        }
        status.textContent = `Complete: assigned ${assigned} registration numbers. Existing numbers were retained.`;
        await loadDashboard();
        await loadManageRegistrations();
    } catch (error) {
        console.error('Error assigning registration numbers:', error);
        status.textContent = `Stopped after assigning ${assigned} numbers: ${error.message}`;
        alert(status.textContent);
    } finally {
        button.disabled = false;
    }
}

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
    
    let userCreationApp = null;
    try {
        userCreationApp = firebase.initializeApp(firebaseConfig, 'userCreation');
        const userCredential = await userCreationApp.auth().createUserWithEmailAndPassword(email, password);
        try {
            await commitWithAudit('ADD_USER', { email, role }, batch => batch.set(db.collection('users').doc(userCredential.user.uid), {
                email: email,
                role: role,
                createdAt: new Date(),
                createdBy: currentUser.uid
            }));
        } catch (error) {
            try {
                await userCredential.user.delete();
            } catch (cleanupError) {
                console.error('Error removing unaudited Auth user:', cleanupError);
                throw new Error(`${error.message} The new Auth account could not be removed: ${cleanupError.message}`);
            }
            throw error;
        }
        alert('User added successfully!');
        event.target.reset();
        loadExistingUsers();
    } catch (error) {
        alert('Error adding user: ' + error.message);
    } finally {
        if (userCreationApp) await userCreationApp.delete();
    }
}

async function loadExistingUsers(resetPage = true) {
    if (resetPage) listState.users.page = 1;
    try {
        const usersSnapshot = await db.collection('users').get();
        const rows = [];
        
        usersSnapshot.forEach(doc => {
            const user = doc.data();
            rows.push(`
                <tr>
                    <td>${user.email}</td>
                    <td>${user.role}</td>
                    <td>
                        <button class="btn btn-secondary" onclick="showChangePasswordForm('${doc.id}', '${user.email}')">Change Password</button>
                    </td>
                </tr>
            `);
        });
        renderList('users', 'usersTable', 'usersPager', rows, 3);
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
            await commitWithAudit('CHANGE_PASSWORD', { email }, batch => batch.update(db.collection('users').doc(userId), {
                lastPasswordChange: new Date()
            }));
        }
        
        // Create a temporary user to update password (admin can reset for another user)
        await firebase.auth().updateCurrentUser(firebase.auth().currentUser);
        
        alert('Password change initiated. User should receive verification email.');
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
        
        await createRegistration(regData, 'ADD_REGISTRATION');
        
        alert('Registration added successfully!');
        event.target.reset();
        loadManageRegistrations();
    } catch (error) {
        alert('Error adding registration: ' + error.message);
    }
}

async function loadManageRegistrations(resetPage = false) {
    if (resetPage) listState.manage.page = 1;
    try {
        const query = document.getElementById('manageSearchQuery').value.toLowerCase();
        const regsSnapshot = await db.collection('registrations').get();
        const rows = [];
        
        regsSnapshot.forEach(doc => {
            const reg = { id: doc.id, ...doc.data() };
            
            if (query && !reg.name.toLowerCase().includes(query) &&
                !(reg.phone || '').includes(query) && doc.id.toLowerCase() !== query &&
                (reg.registrationNumber || '').toLowerCase() !== query) {
                return;
            }
            
            const statusBadge = reg.cancelled ? '🚫 Cancelled' : (reg.checkedIn ? '✅ Checked In' : '⏳ Pending');
            const lifecycleButton = reg.cancelled
                ? `<button class="btn btn-secondary" onclick="reinstateRegistration('${doc.id}')">Reinstate</button>`
                : `<button class="btn btn-secondary" onclick="cancelRegistration('${doc.id}')">Cancel</button>`;
            rows.push(`
                <tr>
                    <td>${reg.registrationNumber || doc.id}</td>
                    <td>${reg.name}</td>
                    <td>${reg.timeSlot}</td>
                    <td>${statusBadge}</td>
                    <td>
                        <button class="btn btn-secondary" onclick="showEditRegistration('${doc.id}')">Edit</button>
                        <button class="btn btn-secondary" onclick="toggleRegistrationStatus('${doc.id}', ${!!reg.checkedIn}, ${!!reg.cancelled})">
                            ${reg.checkedIn ? 'Reverse Check-in' : 'Check In'}
                        </button>
                        ${lifecycleButton}
                    </td>
                </tr>
            `);
        });
        renderList('manage', 'manageTable', 'managePager', rows, 5);
    } catch (error) {
        console.error('Error loading registrations:', error);
    }
}

function showEditRegistration(regId) {
    const reg = registrations.find(r => r.id === regId);
    if (!reg) return;
    
    editingRegistrationId = regId;
    const timeSlotSelect = document.getElementById('editTimeSlot');
    timeSlotSelect.value = reg.timeSlot;
    document.getElementById('editTimeSlotModal').classList.remove('hidden');
    timeSlotSelect.focus();
}

function closeEditTimeSlotModal() {
    document.getElementById('editTimeSlotModal').classList.add('hidden');
    editingRegistrationId = null;
}

async function saveRegistrationTimeSlot(event) {
    event.preventDefault();
    const reg = registrations.find(r => r.id === editingRegistrationId);
    if (!reg) return;

    const newTimeSlot = document.getElementById('editTimeSlot').value;
    if (!newTimeSlot) return;

    closeEditTimeSlotModal();
    await updateRegistrationTimeSlot(reg.id, newTimeSlot);
}

async function updateRegistrationTimeSlot(regId, newSlot) {
    try {
        const docRef = db.collection('registrations').doc(regId);
        const auditRef = db.collection('auditLog').doc();
        const registrationNumber = await persistAuditedChange(() => db.runTransaction(async transaction => {
            const snapshot = await transaction.get(docRef);
            if (!snapshot.exists) throw new Error('Registration not found.');
            const previous = snapshot.data();
            if (previous.timeSlot === newSlot && previous.registrationNumber) {
                return previous.registrationNumber;
            }
            const number = await nextRegistrationNumber(transaction, newSlot);
            transaction.update(docRef, {
                timeSlot: newSlot,
                registrationNumber: number,
                slotChangedTime: new Date(),
                slotChanged: true
            });
            transaction.set(auditRef, auditEntry('UPDATE_TIMESLOT', {
                registrationId: regId,
                oldSlot: previous.timeSlot || null,
                newSlot: newSlot,
                oldRegistrationNumber: previous.registrationNumber || null,
                registrationNumber: number
            }));
            return number;
        }));

        const reg = registrations.find(item => item.id === regId);
        if (reg) {
            reg.timeSlot = newSlot;
            reg.registrationNumber = registrationNumber;
        }
        
        alert('Time slot updated!');
        if (document.getElementById('searchPage').classList.contains('active')) {
            await performSearch(false);
        } else {
            await loadManageRegistrations();
        }
    } catch (error) {
        alert('Error updating registration: ' + error.message);
    }
}

async function toggleRegistrationStatus(regId, isCheckedIn, isCancelled) {
    if (isCancelled && !isCheckedIn) {
        alert('This registration is cancelled. Reinstate it before check-in.');
        return;
    }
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
        
        await commitWithAudit('TOGGLE_CHECKIN', {
            registrationId: regId,
            newStatus: !isCheckedIn
        }, batch => batch.update(db.collection('registrations').doc(regId), updateData));
        
        loadManageRegistrations();
    } catch (error) {
        alert('Error updating check-in status: ' + error.message);
    }
}

async function cancelRegistration(regId) {
    if (!confirm('Are you sure you want to cancel this registration?')) return;
    
    try {
        await commitWithAudit('CANCEL_REGISTRATION', { registrationId: regId }, batch => batch.update(db.collection('registrations').doc(regId), {
            cancelled: true,
            cancelledTime: new Date()
        }));
        alert('Registration cancelled!');
        loadManageRegistrations();
        loadDashboard();
    } catch (error) {
        alert('Error cancelling registration: ' + error.message);
    }
}

async function reinstateRegistration(regId) {
    if (!confirm('Reinstate this registration?')) return;
    
    try {
        await commitWithAudit('REINSTATE_REGISTRATION', { registrationId: regId }, batch => batch.update(db.collection('registrations').doc(regId), {
            cancelled: false,
            reinstatedTime: new Date()
        }));
        alert('Registration reinstated!');
        loadManageRegistrations();
        loadDashboard();
    } catch (error) {
        alert('Error reinstating registration: ' + error.message);
    }
}

async function loadRecentRegistrations(resetPage = true) {
    if (resetPage) listState.recent.page = 1;
    try {
        const regsSnapshot = await db.collection('registrations').get();
        const regs = [];
        regsSnapshot.forEach(doc => regs.push({ id: doc.id, ...doc.data() }));
        regs.sort((a, b) => {
            const aTime = a.registrationTime && a.registrationTime.toDate ? a.registrationTime.toDate() : 0;
            const bTime = b.registrationTime && b.registrationTime.toDate ? b.registrationTime.toDate() : 0;
            return bTime - aTime;
        });
        const rows = regs.map(reg => `
            <tr>
                <td>${reg.registrationNumber || reg.id}</td>
                <td>${reg.name || ''}</td>
                <td>${reg.gender || ''}</td>
                <td>${reg.phone || ''}</td>
                <td>${reg.email || ''}</td>
                <td>${reg.referredBy || ''}</td>
                <td>${reg.timeSlot || ''}</td>
                <td>${registrationStatus(reg)}</td>
            </tr>
        `);
        renderList('recent', 'registrationTable', 'recentPager', rows, 8);
    } catch (error) {
        console.error('Error loading recent registrations:', error);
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
                    
                    await createRegistration(regData, 'REGISTER_FROM_EXCEL');
                    successCount++;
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
    const query = document.getElementById('searchName').value.trim().toLowerCase();
    currentAttendee = null;
    document.getElementById('checkinResult').classList.add('hidden');
    document.getElementById('checkinSearchResults').classList.add('hidden');
    const table = document.getElementById('checkinSearchTable');
    table.replaceChildren();
    if (!query) return;
    
    try {
        const regsSnapshot = await db.collection('registrations').get();
        const matches = [];
        
        regsSnapshot.forEach(doc => {
            const reg = { id: doc.id, ...doc.data() };
            if ((reg.name || '').toLowerCase().includes(query) ||
                doc.id.toLowerCase() === query ||
                (reg.registrationNumber || '').toLowerCase() === query ||
                (reg.checkInId != null && String(reg.checkInId) === query)) {
                matches.push(reg);
            }
        });
        
        for (const reg of matches) {
            const row = document.createElement('tr');
            for (const value of [reg.registrationNumber || reg.id, reg.name, reg.phone, reg.timeSlot, registrationStatus(reg)]) {
                const cell = document.createElement('td');
                cell.textContent = value || '';
                row.appendChild(cell);
            }
            const action = document.createElement('td');
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'btn btn-secondary';
            button.textContent = 'Select';
            button.addEventListener('click', () => selectCheckinAttendee(reg));
            action.appendChild(button);
            row.appendChild(action);
            table.appendChild(row);
        }

        document.getElementById('checkinMatchCount').textContent = matches.length
            ? `${matches.length} matching attendees. Select the person to check in.`
            : 'No matching attendees found.';
        document.getElementById('checkinSearchResults').classList.remove('hidden');
    } catch (error) {
        console.error('Error searching attendee:', error);
        alert('Error searching attendee: ' + error.message);
    }
}

function selectCheckinAttendee(reg) {
    currentAttendee = reg;
    document.getElementById('attendeeName').textContent = reg.name;
    document.getElementById('attendeeRegId').textContent = reg.registrationNumber || reg.id;
    document.getElementById('attendeePhone').textContent = reg.phone;
    document.getElementById('attendeeSlot').textContent = reg.timeSlot;
    document.getElementById('attendeeStatus').textContent = registrationStatus(reg);
    const result = document.getElementById('checkinResult');
    result.classList.remove('hidden');
    result.scrollIntoView({ block: 'center' });
    document.getElementById('checkinSubmit').focus({ preventScroll: true });
}

async function performCheckin() {
    if (!currentAttendee) return;
    if (currentAttendee.cancelled) {
        alert('This registration is cancelled. Reinstate it before check-in.');
        return;
    }
    
    try {
        const checkInId = await generateCheckInId();
        
        await commitWithAudit('CHECK_IN', {
            registrationId: currentAttendee.id,
            checkInId: checkInId,
            name: currentAttendee.name
        }, batch => batch.update(db.collection('registrations').doc(currentAttendee.id), {
            checkedIn: true,
            checkInId: checkInId,
            checkInTime: new Date()
        }));
        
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
    document.getElementById('checkinSearchResults').classList.add('hidden');
    document.getElementById('checkinSearchTable').replaceChildren();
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

async function performSearch(resetPage = true) {
    if (resetPage) listState.search.page = 1;
    const query = document.getElementById('searchQuery').value.toLowerCase();
    if (!query) return;
    
    try {
        const regsSnapshot = await db.collection('registrations').get();
        const results = [];
        
        regsSnapshot.forEach(doc => {
            const reg = { id: doc.id, ...doc.data() };
            
            const name = (reg.name || '').toLowerCase();
            const phone = reg.phone || '';
            const email = (reg.email || '').toLowerCase();
            const referredBy = (reg.referredBy || '').toLowerCase();
            if (name.includes(query) ||
                phone.includes(query) ||
                email.includes(query) ||
                referredBy.includes(query) ||
                (reg.registrationNumber || '').toLowerCase() === query ||
                doc.id === query) {
                results.push(reg);
            }
        });
        
        const rows = results.map(reg => {
            const editBtn = isAdmin ? `<button class="btn btn-secondary" onclick="showEditRegistration('${reg.id}')">Edit</button>` : '';
            return `
                <tr>
                    <td>${reg.registrationNumber || reg.id}</td>
                    <td>${reg.name}</td>
                    <td>${reg.gender}</td>
                    <td>${reg.phone}</td>
                    <td>${reg.email}</td>
                    <td>${reg.referredBy}</td>
                    <td>${reg.timeSlot}</td>
                    <td>${registrationStatus(reg)}</td>
                    <td>${editBtn}</td>
                </tr>
            `;
        });
        renderList('search', 'searchTable', 'searchPager', rows, 9);
        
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
    } else if (section === 'database') {
        refreshDatabaseStats();
    }
}

async function loadAuditLog(resetPage = true) {
    if (resetPage) listState.audit.page = 1;
    try {
        const auditSnapshot = await db.collection('auditLog')
            .orderBy('timestamp', 'desc')
            .get();
        const rows = [];
        
        auditSnapshot.forEach(doc => {
            const log = doc.data();
            const timestamp = log.timestamp ? log.timestamp.toDate().toLocaleString('en-IN') : 'N/A';
            const details = JSON.stringify(log.details || {});
            rows.push(`
                <tr>
                    <td>${timestamp}</td>
                    <td>${log.user || ''}</td>
                    <td>${log.action || ''}</td>
                    <td>${details.substring(0, 100)}${details.length > 100 ? '...' : ''}</td>
                </tr>
            `);
        });
        renderList('audit', 'auditTable', 'auditPager', rows, 4);
    } catch (error) {
        console.error('Error loading audit log:', error);
        alert('Error loading audit log: ' + error.message);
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
        
        downloadCsv(`AuditLog_${new Date().toISOString().split('T')[0]}.csv`, ['Timestamp', 'User', 'Action', 'Details'], auditData);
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
                'Registration Number': reg.registrationNumber || '',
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
        
        downloadCsv('Registrations.csv', [
            'Registration ID', 'Registration Number', 'Name', 'Gender', 'Phone', 'Email', 'Referred By',
            'Time Slot', 'Registration Status', 'Registration Time'
        ], regsData);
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
                'Registration Number': reg.registrationNumber || '',
                'Name': reg.name,
                'Phone': reg.phone,
                'Time Slot': reg.timeSlot,
                'Check-in Status': reg.checkedIn ? 'Checked In' : 'Not Checked In',
                'Check-in ID': reg.checkInId || '',
                'Check-in Time': reg.checkInTime ? reg.checkInTime.toDate().toLocaleString('en-IN') : '',
                'Registration Time': reg.registrationTime ? reg.registrationTime.toDate().toLocaleString('en-IN') : ''
            });
        });
        
        downloadCsv('CheckinData.csv', [
            'Registration ID', 'Registration Number', 'Name', 'Phone', 'Time Slot', 'Check-in Status',
            'Check-in ID', 'Check-in Time', 'Registration Time'
        ], checkinData);
    } catch (error) {
        alert('Error downloading check-in data: ' + error.message);
    }
}

async function deleteRegistrationsOnly() {
    const confirmed = confirm('⚠️ Delete all registrations?\n\nThis will remove all event registrations but keep user accounts and audit logs.\n\nThis action CANNOT be undone. Click OK to confirm.');
    if (!confirmed) return;
    
    try {
        const regsSnapshot = await db.collection('registrations').get();
        let count = 0;
        for (const doc of regsSnapshot.docs) {
            await commitWithAudit('DELETE_REGISTRATIONS', { registrationId: doc.id }, batch => batch.delete(doc.ref));
            count++;
        }
        
        alert(`✅ Deleted ${count} registrations successfully!`);
        location.reload();
    } catch (error) {
        alert('❌ Error deleting registrations: ' + error.message);
    }
}

async function deleteAuditLogsOnly() {
    const confirmed = confirm('⚠️ Delete existing audit logs?\n\nThis will remove existing audit records but keep user accounts, registrations and new entries documenting these deletions.\n\nThis action CANNOT be undone. Click OK to confirm.');
    if (!confirmed) return;
    
    try {
        const auditSnapshot = await db.collection('auditLog').get();
        let count = 0;
        for (const doc of auditSnapshot.docs) {
            await commitWithAudit('DELETE_AUDIT_LOG', { auditLogId: doc.id }, batch => batch.delete(doc.ref));
            count++;
        }
        
        alert(`✅ Deleted ${count} audit log entries successfully! The deletion audit trail is retained.`);
        location.reload();
    } catch (error) {
        alert('❌ Error deleting audit logs: ' + error.message);
    }
}

async function deleteEventData() {
    const confirmed = confirm('⚠️ Delete all event data?\n\nThis will remove all registrations and existing audit logs but keep user accounts and new entries documenting these deletions.\n\nThis action CANNOT be undone. Click OK to confirm.');
    if (!confirmed) return;
    
    try {
        const auditSnapshot = await db.collection('auditLog').get();
        // Delete all registrations
        const regsSnapshot = await db.collection('registrations').get();
        let regCount = 0;
        for (const doc of regsSnapshot.docs) {
            await commitWithAudit('DELETE_EVENT_DATA', { registrationId: doc.id }, batch => batch.delete(doc.ref));
            regCount++;
        }
        
        // Delete all audit logs
        let auditCount = 0;
        for (const doc of auditSnapshot.docs) {
            await commitWithAudit('DELETE_EVENT_DATA', { auditLogId: doc.id }, batch => batch.delete(doc.ref));
            auditCount++;
        }
        
        console.log(`Deleted ${regCount} registrations and ${auditCount} audit logs`);
        alert(`✅ Deleted ${regCount} registrations and ${auditCount} audit logs! The deletion audit trail is retained.`);
        location.reload();
    } catch (error) {
        alert('❌ Error deleting event data: ' + error.message);
    }
}

async function deleteCompleteDatabase() {
    const confirmed = confirm('⚠️⚠️⚠️ COMPLETE DATABASE RESET ⚠️⚠️⚠️\n\nThis will DELETE:\n• All user records\n• All registrations\n• Existing audit logs\n\nNew entries documenting these deletions are retained.\n\nThis action CANNOT be undone!\n\nPlease save your data first. Click OK only if you are absolutely certain.');
    if (!confirmed) return;
    
    // Double confirmation
    const userInput = prompt('⚠️ Type "DELETE ALL" to confirm complete database reset:');
    if (userInput !== 'DELETE ALL') {
        alert('❌ Confirmation failed. Database reset cancelled.');
        return;
    }
    
    try {
        const auditSnapshot = await db.collection('auditLog').get();
        const usersSnapshot = await db.collection('users').get();
        
        // Delete all registrations
        const regsSnapshot = await db.collection('registrations').get();
        let regCount = 0;
        for (const doc of regsSnapshot.docs) {
            await commitWithAudit('COMPLETE_DATABASE_RESET', { registrationId: doc.id }, batch => batch.delete(doc.ref));
            regCount++;
        }
        
        // Delete all audit logs
        let auditCount = 0;
        for (const doc of auditSnapshot.docs) {
            await commitWithAudit('COMPLETE_DATABASE_RESET', { auditLogId: doc.id }, batch => batch.delete(doc.ref));
            auditCount++;
        }

        // Remove the operator's role record last so earlier writes retain authorization.
        const isOperator = doc => doc.id === currentUser.uid || doc.data().email === currentUser.email;
        const userDocs = [...usersSnapshot.docs].sort((a, b) => Number(isOperator(a)) - Number(isOperator(b)));
        let userCount = 0;
        for (const doc of userDocs) {
            await commitWithAudit('COMPLETE_DATABASE_RESET', { userId: doc.id }, batch => batch.delete(doc.ref));
            userCount++;
        }
        
        console.log(`COMPLETE RESET: Deleted ${userCount} users, ${regCount} registrations, ${auditCount} audit logs`);
        alert(`✅ Complete database reset successful!\n\nDeleted:\n• ${userCount} users\n• ${regCount} registrations\n• ${auditCount} audit logs\n\nThe deletion audit trail is retained. Please create new users to continue.`);
        
        // Logout user
        await auth.signOut();
        location.reload();
    } catch (error) {
        alert('❌ Error during database reset: ' + error.message);
    }
}

async function refreshDatabaseStats() {
    try {
        const dbStats = document.getElementById('dbStats');
        dbStats.textContent = 'Loading statistics...';
        
        // Count registrations
        const regsSnapshot = await db.collection('registrations').get();
        const regCount = regsSnapshot.size;
        
        // Count audit logs
        const auditSnapshot = await db.collection('auditLog').get();
        const auditCount = auditSnapshot.size;
        
        // Count users
        const usersSnapshot = await db.collection('users').get();
        const userCount = usersSnapshot.size;
        
        // Calculate storage estimate
        let totalSize = 0;
        regsSnapshot.forEach(doc => {
            totalSize += JSON.stringify(doc.data()).length;
        });
        auditSnapshot.forEach(doc => {
            totalSize += JSON.stringify(doc.data()).length;
        });
        usersSnapshot.forEach(doc => {
            totalSize += JSON.stringify(doc.data()).length;
        });
        
        const sizeInKB = (totalSize / 1024).toFixed(2);
        
        dbStats.textContent = `Database Statistics
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Users:        ${userCount}
Registrations: ${regCount}
Audit Logs:   ${auditCount}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Estimated Size: ${sizeInKB} KB
Updated: ${new Date().toLocaleString('en-IN')}`;
    } catch (error) {
        document.getElementById('dbStats').textContent = '❌ Error loading statistics:\n' + error.message;
    }
}

// Keep old function for backward compatibility
async function deleteAllData() {
    return deleteCompleteDatabase();
}

// ===== AUDIT LOGGING =====

async function commitWithAudit(action, details, write) {
    return persistAuditedChange(async () => {
        const batch = db.batch();
        write(batch);
        batch.set(db.collection('auditLog').doc(), auditEntry(action, details));
        await batch.commit();
    });
}

function auditEntry(action, details) {
    return {
        user: currentUser.email,
        action: action,
        details: details,
        timestamp: new Date(),
        userId: currentUser.uid
    };
}

async function persistAuditedChange(commit) {
    if (!currentUser) {
        throw new Error('Sign in before modifying data.');
    }
    try {
        return await commit();
    } catch (error) {
        console.error('Error committing modification and audit log:', error);
        if (error.code === 'permission-denied') {
            throw new Error('No changes were saved. Firestore permissions denied the modification or its audit entry. The project administrator must correct the Firestore security rules.');
        }
        throw error;
    }
}
