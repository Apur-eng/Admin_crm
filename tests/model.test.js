import test from 'node:test'
import assert from 'node:assert/strict'
import {
  assign,
  buildAnalytics,
  bulkUpdateStatus,
  collectFollowUps,
  completeFollowUp,
  createTelecaller,
  distribute,
  importRows,
  phoneKey,
  queryEvents,
  queryLeads,
  requestPasswordReset,
  scheduleFollowUp,
  setTelecallerActive,
  stats,
  submitUpdate,
  unassignLeads,
  updateLeadDetails,
  updateTelecaller,
  validEmail,
  validPhone,
} from '../src/model.js'
import { seed } from '../src/seed.js'
import { validate } from '../src/files.js'

test('seed initializes deterministic CRM dataset', () => {
  const db = seed()
  assert.equal(db.leads.length, 1292)
  assert.equal(db.staff.length, 8)
  assert.equal(db.campaigns.length, 5)
  assert.equal(db.imports.length, 20)
  assert.ok(db.events.length > 2000)
  assert.equal(db.settings.statuses.length >= 6, true)
})

test('phone and email validation handle Indian +91 and empty emails', () => {
  assert.equal(validPhone('9876543210'), true)
  assert.equal(validPhone('+91 98765-43210'), true)
  assert.equal(validPhone('12345'), false)
  assert.equal(phoneKey('+91 9876543210'), '9876543210')
  assert.equal(validEmail(''), true)
  assert.equal(validEmail('user@example.com'), true)
  assert.equal(validEmail('bad-email'), false)
})

test('queryLeads filters, sorts, and paginates accurately', () => {
  const db = seed()
  const unassigned = queryLeads(db, { owner: 'none', page: 1, pageSize: 10 })
  assert.ok(unassigned.total > 0)
  assert.equal(unassigned.items.length, Math.min(10, unassigned.total))
  assert.equal(unassigned.items.every((l) => !l.owner), true)

  const page2 = queryLeads(db, { status: 'Interested', page: 2, pageSize: 15, sortBy: 'name', sortDir: 1 })
  assert.equal(page2.page, 2)
  assert.equal(page2.items.every((l) => l.status === 'Interested'), true)
})

test('distribute, assign, and unassignLeads update leads and events', () => {
  const db = seed()
  const unassigned = db.leads.filter((l) => !l.owner).slice(0, 6)
  const activeIds = db.staff.filter((s) => s.active).slice(0, 2).map((s) => s.id)

  const rrPlan = distribute(unassigned, activeIds, 'round-robin')
  assert.equal(rrPlan.length, 6)
  assert.equal(rrPlan.filter((p) => p.owner === activeIds[0]).length, 3)
  assert.equal(rrPlan.filter((p) => p.owner === activeIds[1]).length, 3)

  assign(db, rrPlan, 'Aditya Kapoor')
  assert.equal(unassigned.every((l) => activeIds.includes(l.owner)), true)

  unassignLeads(db, [unassigned[0].id], 'Test return', 'Aditya Kapoor')
  assert.equal(unassigned[0].owner, '')
  assert.ok(db.events.some((e) => e.lead === unassigned[0].id && e.type === 'Lead unassigned'))
})

test('updateLeadDetails, bulkUpdateStatus, submitUpdate, and follow-ups flow cleanly', () => {
  const db = seed()
  const lead = db.leads.find((l) => l.owner === 'TC-101')
  assert.ok(lead)

  updateLeadDetails(db, lead.id, {
    name: 'Updated Customer',
    email: 'updated.cust@example.com',
    extra: { City: 'Hyderabad', Segment: 'Prime' },
  })
  assert.equal(lead.name, 'Updated Customer')
  assert.equal(lead.extra.Segment, 'Prime')

  bulkUpdateStatus(db, [lead.id], 'Interested', 'Campaign audit')
  assert.equal(lead.status, 'Interested')

  const future = Date.now() + 86400000
  const hasOpen = lead.follow.some((f) => !f.done)
  if (hasOpen) {
    completeFollowUp(db, lead.id, lead.follow.find((f) => !f.done).id, 'Cleared before update')
  }

  submitUpdate(db, lead.id, {
    outcome: 'Spoke to customer',
    response: 'Asked for proposal',
    remarks: 'Send revised quote tomorrow',
    status: 'Follow-up required',
    due: future,
    complete: false,
  })
  assert.equal(lead.status, 'Follow-up required')
  assert.equal(lead.remarks, 'Send revised quote tomorrow')

  const followUps = collectFollowUps(db, { owner: 'TC-101' })
  assert.ok(followUps.some((f) => f.leadId === lead.id && !f.done))

  completeFollowUp(db, lead.id, lead.follow[lead.follow.length - 1].id, 'Done')
  scheduleFollowUp(db, lead.id, { at: future + 3600000, remarks: 'Final confirmation' })
  assert.ok(lead.follow.some((f) => !f.done && f.remarks === 'Final confirmation'))
})

test('telecaller CRUD and password reset log events accurately', () => {
  const db = seed()
  const created = createTelecaller(db, {
    name: 'Riya Deshmukh',
    phone: '9888877777',
    email: 'riya.d@example.com',
  })
  assert.equal(created.id, 'TC-109')
  assert.equal(created.active, true)

  updateTelecaller(db, created.id, { phone: '9888866666' })
  assert.equal(created.phone, '9888866666')

  const reset = requestPasswordReset(db, created.id)
  assert.equal(reset.employeeId, 'TC-109')
  assert.ok(reset.simulatedToken.startsWith('RST-TC-109-'))

  setTelecallerActive(db, created.id, false)
  assert.equal(created.active, false)
})

test('validate and importRows enforce deduplication, email/phone checks, and custom fields', () => {
  const db = seed()
  const existingPhone = db.leads[0].phone
  const rawRows = [
    {
      'Customer Name': 'Valid Lead One',
      'Phone Number': '9777700001',
      Email: 'one@example.com',
      City: 'Chennai',
    },
    {
      'Customer Name': '',
      'Phone Number': '9777700002',
      Email: 'two@example.com',
      City: 'Pune',
    },
    {
      'Customer Name': 'Bad Phone',
      'Phone Number': '1234',
      Email: 'three@example.com',
      City: 'Delhi',
    },
    {
      'Customer Name': 'Bad Email',
      'Phone Number': '9777700004',
      Email: 'not-an-email',
      City: 'Mumbai',
    },
    {
      'Customer Name': 'Dup Lead',
      'Phone Number': existingPhone,
      Email: 'dup@example.com',
      City: 'Mumbai',
    },
  ]
  const map = {
    name: 'Customer Name',
    phone: 'Phone Number',
    email: 'Email',
  }
  const check = validate(rawRows, map, db.leads, new Set(), {
    City: { include: true, label: 'City' },
  })
  assert.equal(check.validCount, 1)
  assert.equal(check.missingCount, 1)
  assert.equal(check.invalidPhoneCount, 1)
  assert.equal(check.invalidEmailCount, 1)
  assert.equal(check.duplicates, 1)
  assert.equal(check.rows[0].extra.City, 'Chennai')

  const beforeCount = db.leads.length
  const batch = importRows(db, {
    ...check,
    file: 'test-sheet.csv',
    campaign: 'C1',
    owners: ['TC-101'],
    assignmentMode: 'single',
    batchName: 'Test Batch',
    sourceLabel: 'CSV Import',
  })
  assert.equal(batch.success, 1)
  assert.equal(db.leads.length, beforeCount + 1)
  assert.equal(db.leads[db.leads.length - 1].owner, 'TC-101')
})

test('analytics and queryEvents reflect database state accurately', () => {
  const db = seed()
  const s = stats(db.leads, db)
  const analytics = buildAnalytics(db, { granularity: 'weekly' })
  assert.equal(analytics.summary.total, s.total)
  assert.equal(analytics.telecallerPerformance.length, 8)
  assert.ok(analytics.activitySeries.length > 0)

  const importEvents = queryEvents(db, { type: 'Lead imported' })
  assert.equal(importEvents.length, 1292)
})
