const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function fixture(records = [], denyWrites = false) {
    const elements = new Map();
    const commits = [];
    const alerts = [];
    const documents = new Map(records.map(reg => [`registrations/${reg.id}`, { ...reg }]));
    const versions = new Map();
    let generatedId = 0;
    const key = ref => `${ref.collection}/${ref.id}`;
    function commitWrites(writes) {
        if (denyWrites) {
            const error = new Error('Missing or insufficient permissions.');
            error.code = 'permission-denied';
            throw error;
        }
        for (const write of writes) {
            const id = key(write.ref);
            if (write.operation === 'delete') documents.delete(id);
            else documents.set(id, write.operation === 'update'
                ? { ...documents.get(id), ...write.data } : { ...write.data });
            versions.set(id, (versions.get(id) || 0) + 1);
        }
        commits.push(writes);
    }
    function element() {
        const classes = new Set(['hidden']);
        return {
            value: '',
            textContent: '',
            children: [],
            events: {},
            scrollIntoView(options) { this.scrollOptions = options; },
            focus(options) { this.focusOptions = options; },
            classList: {
                add: name => classes.add(name),
                remove: name => classes.delete(name),
                contains: name => classes.has(name)
            },
            replaceChildren() { this.children = []; },
            appendChild(child) { this.children.push(child); },
            addEventListener(name, callback) { this.events[name] = callback; }
        };
    }
    const context = {
        console: { error() {} },
        alert: message => alerts.push(message),
        confirm: () => true,
        location: { reload() {} },
        document: {
            addEventListener() {},
            createElement: element,
            getElementById(id) {
                if (!elements.has(id)) elements.set(id, element());
                return elements.get(id);
            }
        },
        db: {
            collection(collection) {
                return {
                    doc: id => ({ collection, id: id || `new-${++generatedId}` }),
                    get: async () => {
                        const docs = [...documents].filter(([id]) => id.startsWith(`${collection}/`))
                            .map(([id, data]) => ({
                                id: id.substring(collection.length + 1),
                                ref: { collection, id: id.substring(collection.length + 1) },
                                data: () => ({ ...data })
                            }));
                        return { docs, forEach: callback => docs.forEach(callback) };
                    }
                };
            },
            batch() {
                const writes = [];
                return {
                    set: (ref, data) => writes.push({ operation: 'set', ref, data }),
                    update: (ref, data) => writes.push({ operation: 'update', ref, data }),
                    delete: ref => writes.push({ operation: 'delete', ref }),
                    async commit() {
                        commitWrites(writes);
                    }
                };
            },
            async runTransaction(callback) {
                for (let attempt = 0; attempt < 5; attempt++) {
                    const reads = new Map();
                    const writes = [];
                    const result = await callback({
                        async get(ref) {
                            assert.equal(writes.length, 0, 'transaction reads must precede writes');
                            reads.set(key(ref), versions.get(key(ref)) || 0);
                            const data = documents.get(key(ref));
                            return { exists: !!data, data: () => ({ ...data }) };
                        },
                        set: (ref, data) => writes.push({ operation: 'set', ref, data }),
                        update: (ref, data) => writes.push({ operation: 'update', ref, data })
                    });
                    if ([...reads].some(([id, version]) => (versions.get(id) || 0) !== version)) continue;
                    if (writes.length) commitWrites(writes);
                    return result;
                }
                throw new Error('Transaction retry limit reached.');
            }
        }
    };
    vm.createContext(context);
    vm.runInContext(fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8'), context);
    vm.runInContext("currentUser = {email: 'operator@example.com', uid: 'operator'};", context);
    context.loadManageRegistrations = async () => {};
    return { context, elements, commits, alerts, documents };
}

test('check-in shows every name match and selects the requested attendee', async () => {
    const records = Array.from({ length: 25 }, (_, i) => ({
        id: `reg-${i}`, name: `Lakshmi ${i}`, phone: `9000${i}`, timeSlot: '9 AM'
    }));
    const { context, elements } = fixture(records);
    context.document.getElementById('searchName').value = '  LAKSHMI  ';
    await context.searchAttendee();
    const rows = elements.get('checkinSearchTable').children;
    assert.equal(rows.length, 25);
    assert.equal(vm.runInContext('currentAttendee', context), null);
    rows[3].children[5].children[0].events.click();
    assert.equal(vm.runInContext('currentAttendee.id', context), 'reg-3');
    assert.equal(elements.get('attendeeName').textContent, 'Lakshmi 3');
    assert.equal(elements.get('checkinResult').classList.contains('hidden'), false);
    assert.equal(elements.get('checkinResult').scrollOptions.block, 'center');
    assert.equal(elements.get('checkinSubmit').focusOptions.preventScroll, true);
});

test('new, empty and unmatched searches clear the previous selection', async () => {
    const { context, elements } = fixture([{ id: 'reg-1', name: 'Anita', timeSlot: '9 AM' }]);
    context.document.getElementById('searchName').value = 'Anita';
    await context.searchAttendee();
    elements.get('checkinSearchTable').children[0].children[5].children[0].events.click();
    elements.get('searchName').value = 'not found';
    await context.searchAttendee();
    assert.equal(vm.runInContext('currentAttendee', context), null);
    assert.equal(elements.get('checkinSearchTable').children.length, 0);
    assert.equal(elements.get('checkinMatchCount').textContent, 'No matching attendees found.');
    elements.get('searchName').value = ' ';
    await context.searchAttendee();
    assert.equal(elements.get('checkinSearchResults').classList.contains('hidden'), true);
});

test('check-in matches registration IDs and numeric check-in IDs', async () => {
    const { context, elements } = fixture([
        { id: 'MixedCase', name: 'Anita', checkInId: 7 },
        { id: 'other', checkInId: 8 }
    ]);
    for (const query of ['mixedcase', '7']) {
        context.document.getElementById('searchName').value = query;
        await context.searchAttendee();
        assert.equal(elements.get('checkinSearchTable').children.length, 1);
        assert.equal(elements.get('checkinSearchTable').children[0].children[0].textContent, 'MixedCase');
    }
});

test('time-slot edits commit their audit entry with the modification', async () => {
    const { context, commits, alerts } = fixture([{ id: 'reg-1', timeSlot: '9 AM', registrationNumber: 'A1' }]);
    await context.updateRegistrationTimeSlot('reg-1', '11 AM');
    assert.equal(commits.length, 1);
    assert.equal(commits[0].length, 3);
    const [counter, update, audit] = commits[0];
    assert.equal(counter.ref.collection, 'registrationCounters');
    assert.equal(update.data.timeSlot, '11 AM');
    assert.equal(update.data.registrationNumber, 'C1');
    assert.equal(audit.ref.collection, 'auditLog');
    assert.equal(audit.data.action, 'UPDATE_TIMESLOT');
    assert.equal(audit.data.details.oldSlot, '9 AM');
    assert.equal(audit.data.details.newSlot, '11 AM');
    assert.equal(audit.data.details.oldRegistrationNumber, 'A1');
    assert.equal(audit.data.details.registrationNumber, 'C1');
    assert.equal(audit.data.userId, 'operator');
    assert.equal(alerts[0], 'Time slot updated!');
});

test('denied audit permission prevents edits and success notifications', async () => {
    const { context, commits, alerts, documents } = fixture([{ id: 'reg-1', timeSlot: '9 AM' }], true);
    vm.runInContext("registrations = [{id: 'reg-1', timeSlot: '9 AM'}];", context);
    await context.updateRegistrationTimeSlot('reg-1', '11 AM');
    assert.equal(commits.length, 0);
    assert.equal(vm.runInContext('registrations[0].timeSlot', context), '9 AM');
    assert.match(alerts[0], /No changes were saved/);
    assert.match(alerts[0], /security rules/);
    assert.equal(documents.has('registrationCounters/C'), false);
});

test('creation and deletion batches include audit entries', async () => {
    const { context, commits } = fixture();
    const ref = context.db.collection('registrations').doc('reg-1');
    await context.commitWithAudit('ADD_REGISTRATION', { registrationId: ref.id },
        batch => batch.set(ref, { name: 'Anita' }));
    await context.commitWithAudit('DELETE_REGISTRATIONS', { registrationId: ref.id },
        batch => batch.delete(ref));
    assert.equal(commits.length, 2);
    assert.equal(commits[0][0].operation, 'set');
    assert.equal(commits[1][0].operation, 'delete');
    assert.equal(commits[0][1].ref.collection, 'auditLog');
    assert.equal(commits[1][1].ref.collection, 'auditLog');
});

test('clearing audit records audits each deletion without clearing the new trail', async () => {
    const { context, commits, alerts, documents } = fixture();
    documents.set('auditLog/old-1', {});
    documents.set('auditLog/old-2', {});
    await context.deleteAuditLogsOnly();
    assert.equal(commits.length, 2);
    assert.deepEqual(commits.map(writes => writes[0].ref.id), ['old-1', 'old-2']);
    for (const writes of commits) {
        assert.equal(writes[0].operation, 'delete');
        assert.equal(writes[1].data.action, 'DELETE_AUDIT_LOG');
        assert.equal(writes[1].data.details.auditLogId, writes[0].ref.id);
    }
    assert.match(alerts[0], /deletion audit trail is retained/);
});

test('failed user-record audit rolls back the new Auth account and keeps the operator signed in', async () => {
    const { context, alerts } = fixture([], true);
    let userDeleted = false;
    let appDeleted = false;
    context.firebaseConfig = {};
    context.firebase = {
        initializeApp() {
            return {
                auth: () => ({
                    createUserWithEmailAndPassword: async () => ({
                        user: { uid: 'new-user', async delete() { userDeleted = true; } }
                    })
                }),
                async delete() { appDeleted = true; }
            };
        }
    };
    vm.runInContext('isAdmin = true;', context);
    context.document.getElementById('newUserEmail').value = 'new@example.com';
    context.document.getElementById('newUserPassword').value = 'test-password';
    context.document.getElementById('newUserRole').value = 'user';
    await context.handleAddUser({ preventDefault() {} });
    assert.equal(userDeleted, true);
    assert.equal(appDeleted, true);
    assert.equal(vm.runInContext('currentUser.uid', context), 'operator');
    assert.match(alerts[0], /No changes were saved/);
});

test('new registrations receive independent A through E slot sequences', async () => {
    const { context, documents } = fixture();
    for (const [slot, prefix] of [['9 AM', 'A'], ['10 AM', 'B'], ['11 AM', 'C'], ['12 Noon', 'D'], ['1 PM', 'E']]) {
        assert.equal(await context.createRegistration({ name: 'First', timeSlot: slot }, 'ADD_REGISTRATION'), `${prefix}1`);
        assert.equal(await context.createRegistration({ name: 'Second', timeSlot: slot }, 'REGISTER_FROM_EXCEL'), `${prefix}2`);
    }
    const registrations = [...documents].filter(([id]) => id.startsWith('registrations/'));
    assert.equal(registrations.length, 10);
    assert.equal(new Set(registrations.map(([, data]) => data.registrationNumber)).size, 10);
    assert.equal([...documents].filter(([id]) => id.startsWith('auditLog/')).length, 10);
});

test('concurrent registrations retry counter conflicts without duplicate numbers', async () => {
    const { context, commits } = fixture();
    const numbers = await Promise.all(Array.from({ length: 4 }, () =>
        context.createRegistration({ name: 'Attendee', timeSlot: '9 AM' }, 'ADD_REGISTRATION')));
    assert.deepEqual(numbers.sort(), ['A1', 'A2', 'A3', 'A4']);
    assert.equal(commits.length, 4);
});

test('slot changes use the next target number and never reuse retired numbers', async () => {
    const { context, documents, commits } = fixture([{ id: 'reg-1', timeSlot: '9 AM', registrationNumber: 'A1' }]);
    documents.set('registrationCounters/A', { lastNumber: 1 });
    documents.set('registrationCounters/B', { lastNumber: 2 });
    await context.updateRegistrationTimeSlot('reg-1', '10 AM');
    assert.equal(documents.get('registrations/reg-1').registrationNumber, 'B3');
    await context.updateRegistrationTimeSlot('reg-1', '9 AM');
    assert.equal(documents.get('registrations/reg-1').registrationNumber, 'A2');
    const commitCount = commits.length;
    await context.updateRegistrationTimeSlot('reg-1', '9 AM');
    assert.equal(commits.length, commitCount, 'saving an unchanged slot must not consume another number');
    const next = await context.createRegistration({ name: 'Next', timeSlot: '10 AM' }, 'ADD_REGISTRATION');
    assert.equal(next, 'B4');
});

test('backfilling existing records preserves database IDs and is safe to repeat concurrently', async () => {
    const { context, documents, commits } = fixture([{ id: 'original-id', name: 'Existing', timeSlot: '9 AM' }]);
    const ref = context.db.collection('registrations').doc('original-id');
    const numbers = await Promise.all([
        context.numberExistingRegistration(ref),
        context.numberExistingRegistration(ref)
    ]);
    assert.deepEqual(numbers.sort(), ['A1', null].sort());
    assert.equal(commits.length, 1);
    assert.equal(documents.get('registrations/original-id').registrationNumber, 'A1');
    assert.equal(commits[0][2].data.action, 'ASSIGN_REGISTRATION_NUMBER');
    assert.equal(await context.numberExistingRegistration(ref), null);
    assert.equal(commits.length, 1);
});

test('admin backfill reports progress, retains existing numbers and preflights invalid slots', async () => {
    const { context, documents, elements } = fixture([
        { id: 'existing', timeSlot: '9 AM', registrationNumber: 'A1' },
        { id: 'missing', timeSlot: '10 AM' }
    ]);
    documents.set('registrationCounters/A', { lastNumber: 1 });
    context.loadDashboard = async () => {};
    vm.runInContext('isAdmin = true;', context);
    const button = { disabled: false };
    await context.assignExistingRegistrationNumbers(button);
    assert.equal(documents.get('registrations/existing').registrationNumber, 'A1');
    assert.equal(documents.get('registrations/missing').registrationNumber, 'B1');
    assert.match(elements.get('registrationNumberStatus').textContent, /Complete: assigned 1/);
    assert.equal(button.disabled, false);

    const invalid = fixture([
        { id: 'valid', timeSlot: '9 AM' },
        { id: 'invalid', timeSlot: 'unknown' }
    ]);
    vm.runInContext('isAdmin = true;', invalid.context);
    await invalid.context.assignExistingRegistrationNumbers(button);
    assert.equal(invalid.commits.length, 0);
    assert.match(invalid.alerts[0], /invalid time slot/);
    assert.equal(button.disabled, false);
});

test('denied writes, invalid slots and corrupt counters cannot consume numbers', async () => {
    const denied = fixture([], true);
    await assert.rejects(denied.context.createRegistration({ name: 'Test', timeSlot: '9 AM' }, 'ADD_REGISTRATION'), /No changes were saved/);
    assert.equal(denied.documents.size, 0);
    const { context, documents, commits } = fixture();
    await assert.rejects(context.createRegistration({ name: 'Test', timeSlot: 'unknown' }, 'ADD_REGISTRATION'), /Invalid time slot/);
    documents.set('registrationCounters/A', { lastNumber: -1 });
    await assert.rejects(context.createRegistration({ name: 'Test', timeSlot: '9 AM' }, 'ADD_REGISTRATION'), /Invalid registration counter/);
    assert.equal(commits.length, 0);
});

test('search, selection and exports use slot numbers while preserving database references', async () => {
    const { context, elements } = fixture([
        { id: 'database-id', name: 'Anita', timeSlot: '9 AM', registrationNumber: 'A1' },
        { id: 'other', name: 'Other', timeSlot: '9 AM', registrationNumber: 'A10' }
    ]);
    context.document.getElementById('searchName').value = 'a1';
    await context.searchAttendee();
    const rows = elements.get('checkinSearchTable').children;
    assert.equal(rows.length, 1);
    assert.equal(rows[0].children[0].textContent, 'A1');
    rows[0].children[5].children[0].events.click();
    assert.equal(elements.get('attendeeRegId').textContent, 'A1');
    assert.equal(vm.runInContext('currentAttendee.id', context), 'database-id');
    context.document.getElementById('searchQuery').value = 'a1';
    await context.performSearch();
    assert.match(elements.get('searchTable').innerHTML, /<td>A1<\/td>/);
    assert.doesNotMatch(elements.get('searchTable').innerHTML, /<td>A10<\/td>/);
    const exports = [];
    context.downloadCsv = (filename, headers, rows) => exports.push({ headers, rows });
    await context.downloadAllRegistrations();
    await context.downloadCheckinData();
    for (const data of exports) {
        assert.equal(data.rows[0]['Registration ID'], 'database-id');
        assert.equal(data.rows[0]['Registration Number'], 'A1');
        assert.ok(data.headers.includes('Registration Number'));
    }
});
