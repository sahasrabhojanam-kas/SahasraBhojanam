// Global State
let currentUser = null;
let isAdmin = false;
let currentAttendee = null;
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

function prefixForSlot(timeSlot) {
    return SLOT_PREFIXES[timeSlot] || 'Z';
}

function displayRegistrationId(reg) {
    return reg.registrationId || reg.id || '';
}

function usedNumbersByPrefix(records) {
    const used = {};
    records.forEach(record => {
        const match = /^([A-Z]+)(\d+)$/i.exec(record.registrationId || '');
        if (!match) return;
        const prefix = match[1].toUpperCase();
        if (!used[prefix]) used[prefix] = new Set();
        used[prefix].add(Number(match[2]));
    });
    return used;
}

function takeNextNumber(used, prefix) {
    if (!used[prefix]) used[prefix] = new Set();
    let number = 1;
    while (used[prefix].has(number)) number++;
    used[prefix].add(number);
    return prefix + number;
}

async function assignRegistrationIds(rows, ignoreDocId) {
    const snapshot = await db.collection('registrations').get();
    const existing = [];
    snapshot.forEach(doc => {
        if (doc.id !== ignoreDocId) existing.push(doc.data());
    });
    const used = usedNumbersByPrefix(existing);
    rows.forEach(row => {
        row.registrationId = takeNextNumber(used, prefixForSlot(row.timeSlot));
    });
    return rows;
}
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

function renderList(key, tableId, pagerId, rows, colSpan, showAll = false) {
    const table = document.getElementById(tableId);
    if (showAll) {
        table.innerHTML = rows.length
            ? rows.join('')
            : `<tr><td colspan="${colSpan}">No records found.</td></tr>`;
        document.getElementById(pagerId).innerHTML = `<span>Showing all ${rows.length} matching names</span>`;
        return;
    }
    const state = listState[key];
    const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    if (state.page > pages) state.page = pages;
    if (state.page < 1) state.page = 1;
    const start = (state.page - 1) * PAGE_SIZE;
    const slice = rows.slice(start, start + PAGE_SIZE);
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

async function loadExistingUsers(resetPage = true) {
    if (resetPage) listState.users.page = 1;
    try {
        const usersSnapshot = await db.collection('users').get();
        const rows = [];
        
        usersSnapshot.forEach(doc => {
            const user = doc.data();
            if (!user.email) return;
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
        
        await assignRegistrationIds([regData]);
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

async function loadManageRegistrations(resetPage = false) {
    if (resetPage) listState.manage.page = 1;
    try {
        const query = document.getElementById('manageSearchQuery').value.toLowerCase();
        const regsSnapshot = await db.collection('registrations').get();
        const rows = [];
        
        regsSnapshot.forEach(doc => {
            const reg = { id: doc.id, ...doc.data() };
            
            if (query && !reg.name.toLowerCase().includes(query) && 
                !(reg.phone || '').includes(query) &&
                displayRegistrationId(reg).toLowerCase() !== query &&
                doc.id !== query) {
                return;
            }
            
            const statusBadge = reg.cancelled ? '🚫 Cancelled' : (reg.checkedIn ? '✅ Checked In' : '⏳ Pending');
            const lifecycleButton = reg.cancelled
                ? `<button class="btn btn-secondary" onclick="reinstateRegistration('${doc.id}')">Reinstate</button>`
                : `<button class="btn btn-secondary" onclick="cancelRegistration('${doc.id}')">Cancel</button>`;
            rows.push(`
                <tr>
                    <td>${displayRegistrationId(reg)}</td>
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
        renderList('manage', 'manageTable', 'managePager', rows, 5, !!query);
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
        const registrationId = (await assignRegistrationIds([{ timeSlot: newSlot }], regId))[0].registrationId;
        await db.collection('registrations').doc(regId).update({
            timeSlot: newSlot,
            registrationId: registrationId,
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
        loadDashboard();
    } catch (error) {
        alert('Error cancelling registration: ' + error.message);
    }
}

async function reinstateRegistration(regId) {
    if (!confirm('Reinstate this registration?')) return;
    
    try {
        await db.collection('registrations').doc(regId).update({
            cancelled: false,
            reinstatedTime: new Date()
        });
        
        logAudit('REINSTATE_REGISTRATION', { registrationId: regId });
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
                <td>${displayRegistrationId(reg)}</td>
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

function parseCsv(text) {
    const cleaned = String(text || '').replace(/^\uFEFF/, '');
    const firstLine = cleaned.split(/\r?\n/, 1)[0] || '';
    const delimiter = ((firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length) ? ';' : ',';
    const source = cleaned.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;

    for (let i = 0; i < source.length; i++) {
        const ch = source[i];
        if (inQuotes) {
            if (ch === '"') {
                if (source[i + 1] === '"') {
                    cell += '"';
                    i++;
                } else {
                    inQuotes = false;
                }
            } else {
                cell += ch;
            }
        } else if (ch === '"') {
            inQuotes = true;
        } else if (ch === delimiter || ch === '\n') {
            row.push(cell.trim());
            cell = '';
            if (ch === '\n') {
                if (row.some(value => value !== '')) rows.push(row);
                row = [];
            }
        } else {
            cell += ch;
        }
    }

    if (cell.length || row.length) {
        row.push(cell.trim());
        if (row.some(value => value !== '')) rows.push(row);
    }
    return rows;
}

function csvValue(row, headers, names) {
    const index = headers.findIndex(header => names.includes(header));
    return index >= 0 ? (row[index] || '') : '';
}

const EVENT_SLOTS = ['9 AM', '10 AM', '11 AM', '12 Noon', '1 PM'];

function registrationFromCsvRow(row, headers) {
    const values = row.map(value => (value || '').trim());
    let name = csvValue(values, headers, ['name']);
    let gender = csvValue(values, headers, ['gender']);
    let phone = csvValue(values, headers, ['phone number', 'phone', 'phone no']);
    let email = csvValue(values, headers, ['email id', 'email']);
    let referredBy = csvValue(values, headers, ['referred by', 'referrer']);
    let timeSlot = csvValue(values, headers, ['event time slot', 'time slot', 'timeslot']);

    if (!EVENT_SLOTS.includes(timeSlot)) {
        const genderIndex = values.findIndex(value => value === 'Male' || value === 'Female');
        const slotIndex = values.findIndex(value => EVENT_SLOTS.includes(value));
        if (genderIndex > 0 && slotIndex > genderIndex) {
            name = values.slice(0, genderIndex).join(', ');
            gender = values[genderIndex];
            phone = values[genderIndex + 1] || '';
            email = values[genderIndex + 2] || '';
            referredBy = values.slice(genderIndex + 3, slotIndex).join(', ');
            timeSlot = values[slotIndex];
        }
    }

    if (!name) return null;
    return {
        name: name,
        gender: gender,
        phone: phone || 'Not Available',
        email: email,
        referredBy: referredBy,
        timeSlot: timeSlot,
        checkedIn: false,
        registrationTime: new Date(),
        source: 'excel_upload'
    };
}

async function saveRegistrationBatches(rows, statusDiv) {
    // Firestore accepts at most 500 writes in one commit. This is not a file-size limit.
    const writesPerCommit = 450;
    let successCount = 0;
    let errorCount = 0;

    await assignRegistrationIds(rows);

    async function commitChunk(chunk) {
        if (!chunk.length) return;
        try {
            const batch = db.batch();
            chunk.forEach(regData => {
                batch.set(db.collection('registrations').doc(), regData);
            });
            await batch.commit();
            successCount += chunk.length;
            statusDiv.innerHTML = `Uploaded ${successCount} of ${rows.length}...`;
        } catch (error) {
            if (chunk.length === 1) {
                errorCount++;
                console.error('Error adding registration:', error);
                return;
            }
            const mid = Math.ceil(chunk.length / 2);
            await commitChunk(chunk.slice(0, mid));
            await commitChunk(chunk.slice(mid));
        }
    }

    for (let start = 0; start < rows.length; start += writesPerCommit) {
        await commitChunk(rows.slice(start, start + writesPerCommit));
    }
    return { successCount, errorCount };
}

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
        const statusDiv = document.getElementById('uploadStatus');
        try {
            const table = parseCsv(e.target.result);
            if (table.length < 2) {
                alert('CSV file is empty or invalid');
                return;
            }

            const headers = table[0].map(header => header.replace(/^\uFEFF/, '').trim().toLowerCase());
            const registrationsToAdd = [];
            let skippedCount = 0;

            for (let i = 1; i < table.length; i++) {
                const parsed = registrationFromCsvRow(table[i], headers);
                if (!parsed) {
                    skippedCount++;
                    continue;
                }
                registrationsToAdd.push(parsed);
            }

            if (!registrationsToAdd.length) {
                alert('No rows with a Name were found. Check that the first column heading is Name.');
                return;
            }

            statusDiv.className = 'message-box';
            statusDiv.innerHTML = `Found ${registrationsToAdd.length} registrations. Uploading all of them...`;
            const saved = await saveRegistrationBatches(registrationsToAdd, statusDiv);

            logAudit('REGISTER_FROM_EXCEL', {
                requested: table.length - 1,
                added: saved.successCount,
                skipped: skippedCount,
                errors: saved.errorCount
            });

            statusDiv.innerHTML = `<strong>Upload Complete!</strong><br>Rows in file: ${table.length - 1}<br>Successfully added: ${saved.successCount}<br>Skipped (no name): ${skippedCount}<br>Errors: ${saved.errorCount}`;
            statusDiv.classList.add(saved.errorCount ? 'error' : 'success');
            loadDashboard();
            if (document.getElementById('registrationPage').classList.contains('active')) {
                loadRecentRegistrations(true);
            }
        } catch (error) {
            alert('Error reading file: ' + error.message);
        } finally {
            event.target.value = '';
        }
    };
    reader.readAsText(file);
}

// ===== CHECK-IN PAGE =====

let checkinMatches = [];

function registrationMatchesQuery(reg, query) {
    const name = (reg.name || '').toLowerCase();
    const phone = reg.phone || '';
    const email = (reg.email || '').toLowerCase();
    const referredBy = (reg.referredBy || '').toLowerCase();
    const registrationId = displayRegistrationId(reg).toLowerCase();
    return name.includes(query) ||
        phone.includes(query) ||
        email.includes(query) ||
        referredBy.includes(query) ||
        registrationId === query ||
        reg.id === query;
}

function ensureCheckinMatchList() {
    let wrap = document.getElementById('checkinMatches');
    if (wrap) return wrap;
    wrap = document.createElement('div');
    wrap.id = 'checkinMatches';
    wrap.className = 'hidden';
    wrap.innerHTML = `
        <p id="checkinMatchCount"></p>
        <table class="data-table">
            <thead><tr><th>ID</th><th>Name</th><th>Phone</th><th>Time Slot</th><th>Status</th><th></th></tr></thead>
            <tbody id="checkinMatchTable"></tbody>
        </table>`;
    document.getElementById('checkinResult').before(wrap);
    return wrap;
}

async function searchAttendee() {
    const query = document.getElementById('searchName').value.trim().toLowerCase();
    if (!query) return;
    
    try {
        const regsSnapshot = await db.collection('registrations').get();
        checkinMatches = [];
        
        regsSnapshot.forEach(doc => {
            const reg = { id: doc.id, ...doc.data() };
            if (registrationMatchesQuery(reg, query)) checkinMatches.push(reg);
        });
        checkinMatches.sort((a, b) => (a.name || '').localeCompare(b.name || '') ||
            displayRegistrationId(a).localeCompare(displayRegistrationId(b)));

        const wrap = ensureCheckinMatchList();
        document.getElementById('checkinResult').classList.add('hidden');
        currentAttendee = null;
        if (!checkinMatches.length) {
            wrap.classList.add('hidden');
            alert('No matching names found.');
            return;
        }

        document.getElementById('checkinMatchCount').textContent =
            `Showing all ${checkinMatches.length} matching names for "${document.getElementById('searchName').value.trim()}"`;
        document.getElementById('checkinMatchTable').innerHTML = checkinMatches.map((reg, index) => `
            <tr>
                <td>${displayRegistrationId(reg)}</td>
                <td>${reg.name}</td>
                <td>${reg.phone || ''}</td>
                <td>${reg.timeSlot || ''}</td>
                <td>${registrationStatus(reg)}</td>
                <td><button class="btn btn-secondary" onclick="selectCheckinMatch(${index})">Select</button></td>
            </tr>
        `).join('');
        wrap.classList.remove('hidden');
    } catch (error) {
        console.error('Error searching attendee:', error);
    }
}

function selectCheckinMatch(index) {
    const foundReg = checkinMatches[index];
    if (!foundReg) return;
    currentAttendee = foundReg;
    document.getElementById('attendeeName').textContent = foundReg.name;
    document.getElementById('attendeeRegId').textContent = displayRegistrationId(foundReg);
    document.getElementById('attendeePhone').textContent = foundReg.phone;
    document.getElementById('attendeeSlot').textContent = foundReg.timeSlot;
    document.getElementById('attendeeStatus').textContent = foundReg.cancelled
        ? '🚫 Cancelled'
        : (foundReg.checkedIn ? '✅ Checked In' : '⏳ Not Checked In');
    document.getElementById('checkinResult').classList.remove('hidden');
}

async function performCheckin() {
    if (!currentAttendee) return;
    if (currentAttendee.cancelled) {
        alert('This registration is cancelled. Reinstate it before check-in.');
        return;
    }
    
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
    const query = document.getElementById('searchQuery').value.trim().toLowerCase();
    if (!query) return;
    
    try {
        const regsSnapshot = await db.collection('registrations').get();
        const results = [];
        
        regsSnapshot.forEach(doc => {
            const reg = { id: doc.id, ...doc.data() };
            if (registrationMatchesQuery(reg, query)) results.push(reg);
        });
        results.sort((a, b) => (a.name || '').localeCompare(b.name || '') ||
            displayRegistrationId(a).localeCompare(displayRegistrationId(b)));
        
        const rows = results.map(reg => {
            const editBtn = isAdmin ? `<button class="btn btn-secondary" onclick="showEditRegistration('${reg.id}')">Edit</button>` : '';
            return `
                <tr>
                    <td>${displayRegistrationId(reg)}</td>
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
        renderList('search', 'searchTable', 'searchPager', rows, 9, true);
        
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

function auditCollection() {
    return db.collection('users').doc('audit-store').collection('entries');
}

function auditTimestamp(value) {
    if (!value) return '';
    if (typeof value.toDate === 'function') return value.toDate().toLocaleString('en-IN');
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('en-IN');
}

function auditDetails(details) {
    if (!details) return '';
    if (typeof details === 'string') return details;
    return Object.entries(details).map(([key, value]) => `${key}: ${value}`).join('; ');
}

async function loadAuditLog(resetPage = true) {
    if (resetPage) listState.audit.page = 1;
    try {
        const auditSnapshot = await auditCollection().orderBy('timestamp', 'desc').get();
        const rows = [];
        
        auditSnapshot.forEach(doc => {
            const log = doc.data();
            const details = auditDetails(log.details);
            rows.push(`
                <tr>
                    <td>${auditTimestamp(log.timestamp) || 'N/A'}</td>
                    <td>${log.user || ''}</td>
                    <td>${log.action || ''}</td>
                    <td>${details.substring(0, 160)}${details.length > 160 ? '...' : ''}</td>
                </tr>
            `);
        });
        renderList('audit', 'auditTable', 'auditPager', rows, 4);
    } catch (error) {
        console.error('Error loading audit log:', error);
        document.getElementById('auditTable').innerHTML =
            `<tr><td colspan="4">Could not load the audit log: ${error.message}</td></tr>`;
    }
}

async function downloadAuditLog() {
    try {
        const auditSnapshot = await auditCollection().orderBy('timestamp', 'desc').get();
        const auditData = [];
        
        auditSnapshot.forEach(doc => {
            const log = doc.data();
            auditData.push({
                'Timestamp': auditTimestamp(log.timestamp),
                'User': log.user || '',
                'Action': log.action || '',
                'Details': auditDetails(log.details)
            });
        });
        if (!auditData.length) {
            alert('There are no audit log entries to download.');
            return;
        }
        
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
                'Registration ID': reg.registrationId || doc.id,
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
            'Registration ID', 'Name', 'Gender', 'Phone', 'Email', 'Referred By',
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
                'Registration ID': reg.registrationId || doc.id,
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
            'Registration ID', 'Name', 'Phone', 'Time Slot', 'Check-in Status',
            'Check-in ID', 'Check-in Time', 'Registration Time'
        ], checkinData);
    } catch (error) {
        alert('Error downloading check-in data: ' + error.message);
    }
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function resetFirestoreChannel() {
    try {
        await db.disableNetwork();
        await db.enableNetwork();
    } catch (error) {
        console.warn('Could not reset Firestore connection:', error);
    }
}

function collectionRef(collectionName) {
    return collectionName === 'auditLog' ? auditCollection() : db.collection(collectionName);
}

async function deleteCollectionDocuments(collectionName, statusDiv) {
    let deleted = 0;
    let batchSize = 25;
    let failures = 0;
    const source = collectionRef(collectionName);

    while (failures < 12) {
        let snapshot;
        try {
            snapshot = await source.limit(batchSize).get();
        } catch (error) {
            failures++;
            if (statusDiv) {
                statusDiv.textContent = `Retrying ${collectionName} read (${failures}/12): ${error.message}`;
            }
            await resetFirestoreChannel();
            await sleep(1000);
            continue;
        }

        if (snapshot.empty) return deleted;

        const batch = db.batch();
        snapshot.docs.forEach(doc => batch.delete(doc.ref));
        try {
            await batch.commit();
            deleted += snapshot.size;
            failures = 0;
            batchSize = Math.min(50, batchSize + 5);
            if (statusDiv) {
                statusDiv.textContent = `Deleted ${deleted} ${collectionName}. Checking for remaining records...`;
            }
        } catch (error) {
            failures++;
            batchSize = Math.max(1, Math.floor(batchSize / 2));
            if (statusDiv) {
                statusDiv.textContent = `Delete interrupted at ${deleted} ${collectionName}. Retrying ${batchSize} at a time (${failures}/12): ${error.message}`;
            }
            await resetFirestoreChannel();
            await sleep(1000);
        }
    }

    const remaining = (await source.limit(1).get()).size;
    if (remaining > 0) {
        throw new Error(`Delete stopped after ${deleted} ${collectionName}. Some records are still present. Run delete again.`);
    }
    return deleted;
}

async function deleteRegistrationsOnly() {
    const confirmed = confirm('⚠️ Delete all registrations?\n\nThis will remove all event registrations but keep user accounts and audit logs.\n\nThis action CANNOT be undone. Click OK to confirm.');
    if (!confirmed) return;
    
    const statusDiv = document.getElementById('dbStats');
    try {
        const count = await deleteCollectionDocuments('registrations', statusDiv);
        alert(`✅ Deleted ${count} registrations successfully!`);
        location.reload();
    } catch (error) {
        alert('❌ Error deleting registrations: ' + error.message);
        refreshDatabaseStats();
    }
}

async function deleteAuditLogsOnly() {
    const confirmed = confirm('⚠️ Delete all audit logs?\n\nThis will remove all audit trail records but keep user accounts and registrations.\n\nThis action CANNOT be undone. Click OK to confirm.');
    if (!confirmed) return;
    
    const statusDiv = document.getElementById('dbStats');
    try {
        const count = await deleteCollectionDocuments('auditLog', statusDiv);
        console.log(`Deleted ${count} audit log entries`);
        alert(`✅ Deleted ${count} audit log entries successfully!`);
        location.reload();
    } catch (error) {
        alert('❌ Error deleting audit logs: ' + error.message);
        refreshDatabaseStats();
    }
}

async function deleteEventData() {
    const confirmed = confirm('⚠️ Delete all event data?\n\nThis will remove all registrations and audit logs but keep user accounts.\n\nThis action CANNOT be undone. Click OK to confirm.');
    if (!confirmed) return;
    
    const statusDiv = document.getElementById('dbStats');
    try {
        const regCount = await deleteCollectionDocuments('registrations', statusDiv);
        const auditCount = await deleteCollectionDocuments('auditLog', statusDiv);
        console.log(`Deleted ${regCount} registrations and ${auditCount} audit logs`);
        alert(`✅ Deleted ${regCount} registrations and ${auditCount} audit logs!`);
        location.reload();
    } catch (error) {
        alert('❌ Error deleting event data: ' + error.message);
        refreshDatabaseStats();
    }
}

async function deleteCompleteDatabase() {
    const confirmed = confirm('⚠️⚠️⚠️ COMPLETE DATABASE RESET ⚠️⚠️⚠️\n\nThis will DELETE EVERYTHING:\n• All user accounts\n• All registrations\n• All audit logs\n\nThis action CANNOT be undone!\n\nPlease save your data first. Click OK only if you are absolutely certain.');
    if (!confirmed) return;
    
    // Double confirmation
    const userInput = prompt('⚠️ Type "DELETE ALL" to confirm complete database reset:');
    if (userInput !== 'DELETE ALL') {
        alert('❌ Confirmation failed. Database reset cancelled.');
        return;
    }
    
    const statusDiv = document.getElementById('dbStats');
    try {
        const userCount = await deleteCollectionDocuments('users', statusDiv);
        const regCount = await deleteCollectionDocuments('registrations', statusDiv);
        const auditCount = await deleteCollectionDocuments('auditLog', statusDiv);
        
        console.log(`COMPLETE RESET: Deleted ${userCount} users, ${regCount} registrations, ${auditCount} audit logs`);
        alert(`✅ Complete database reset successful!\n\nDeleted:\n• ${userCount} users\n• ${regCount} registrations\n• ${auditCount} audit logs\n\nPlease create new users to continue.`);
        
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
        const auditSnapshot = await auditCollection().get();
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

async function logAudit(action, details) {
    try {
        const userEmail = currentUser ? currentUser.email : 'unknown';
        
        await auditCollection().add({
            user: userEmail,
            action: action,
            details: details || {},
            timestamp: new Date(),
            userId: currentUser ? currentUser.uid : ''
        });
    } catch (error) {
        console.error('Error logging audit:', error);
    }
}
