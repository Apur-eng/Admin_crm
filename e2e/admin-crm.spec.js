import { expect, test } from '@playwright/test'
import path from 'node:path'

const SCRATCH =
  'C:/Users/Apurv/.gemini/antigravity/brain/a90c992a-433d-446f-a5ae-636357ce8ef4/scratch'

test('full administrator and telecaller CRM workflow', async ({ page }) => {
  const consoleErrors = []
  const pageErrors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('pageerror', (err) => pageErrors.push(err.message))

  const nav = page.locator('.sidebarNav')

  // 1. Administrator logs in
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Relay CRM' })).toBeVisible()
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Operations Overview' })).toBeVisible()
  await expect(page.getByText('Total leads')).toBeVisible()
  await expect(page.getByText('Conversion rate')).toBeVisible()

  await page.screenshot({ path: path.join(SCRATCH, '01-dashboard.png'), fullPage: false })

  // Test sidebar collapse toggle and breadcrumbs
  await page.getByRole('button', { name: 'Collapse sidebar' }).click()
  await expect(page.locator('.appShell.collapsed')).toBeVisible()
  await page.getByRole('button', { name: 'Expand sidebar' }).click()

  // 2. Administrator uploads lead file (6-step import workflow)
  await nav.getByRole('link', { name: 'Import Leads' }).click()
  await expect(page.getByRole('heading', { name: 'Import Leads' })).toBeVisible()

  const csvPath = path.join(SCRATCH, 'e2e-leads.csv')
  await page.getByLabel('Upload lead file').setInputFiles(csvPath)
  await expect(page.getByText('e2e-leads.csv').first()).toBeVisible()
  await page.getByRole('button', { name: 'Continue' }).click()

  // Step 2: Column Mapping
  await expect(page.getByText('Map file columns to CRM fields')).toBeVisible()
  await expect(page.getByText('Unmapped columns & custom fields')).toBeVisible()
  await page.getByRole('button', { name: 'Continue' }).click()

  // Step 3: Editable Data Preview (fix invalid email row inline)
  await expect(page.getByText('Total detected')).toBeVisible()
  await page.screenshot({ path: path.join(SCRATCH, '02-import-preview.png') })
  const badEmailInput = page.getByLabel('Row 4 Email')
  await expect(badEmailInput).toHaveValue('not-an-email')
  await badEmailInput.fill('fixed.row4@example.com')
  await page.getByRole('button', { name: 'Continue' }).click()

  // Step 4: Validation
  await expect(page.getByRole('button', { name: 'Exclude all non-ready rows' })).toBeVisible()
  await page.getByRole('button', { name: 'Continue' }).click()

  // Step 5: Confirmation
  await page.getByLabel('Import batch name *').fill('E2E Test Batch')
  await page.getByLabel('Choose campaign').selectOption('C1')
  await page.getByRole('button', { name: 'Confirm & import leads' }).click()

  // Step 6: Summary
  await expect(page.getByText('E2E Test Batch').first()).toBeVisible()
  await expect(page.getByText('Successful records')).toBeVisible()

  // 3. Lead Assignment: assign newly imported Nikhil Bansal to Priya Sharma (TC-101)
  await page.getByRole('link', { name: 'Go to Lead Assignment' }).click()
  await expect(page.getByRole('heading', { name: 'Lead Assignment' })).toBeVisible()
  await page.getByPlaceholder('Find leads by name, phone or ID').fill('Nikhil Bansal')
  await expect(page.getByRole('link', { name: 'Nikhil Bansal' })).toBeVisible()
  await page.locator('tbody input[type="checkbox"]').first().check()
  await page.getByRole('tab', { name: 'Bulk' }).click()
  await page.locator('input[type="radio"][name="target"]').first().check()
  await page.getByRole('button', { name: /Confirm assignment/ }).click()
  await expect(page.getByText('1 leads assigned')).toBeVisible()

  // 4. Check All Leads, Lead Details editing, Telecaller Directory, Follow-ups, Reports, Activity, Settings
  await nav.getByRole('link', { name: 'All Leads' }).click()
  await expect(page.getByRole('heading', { name: 'All Leads' })).toBeVisible()
  await page.getByPlaceholder('Search name, phone, email or lead ID').fill('Nikhil Bansal')
  await page.getByRole('link', { name: 'Nikhil Bansal' }).click()
  await expect(page.getByText('Customer & contact information')).toBeVisible()
  await expect(page.getByText('Segment')).toBeVisible()

  await page.getByRole('button', { name: 'Edit lead' }).click()
  await page.getByLabel('Additional notes').fill('VIP verified inquiry')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('VIP verified inquiry')).toBeVisible()

  await nav.getByRole('link', { name: 'Telecaller Management' }).click()
  await expect(page.getByRole('heading', { name: 'Telecaller Management' })).toBeVisible()
  await page.getByRole('link', { name: 'Priya Sharma' }).first().click()
  await expect(page.getByText('Telecaller account details')).toBeVisible()

  await nav.getByRole('link', { name: 'Follow-ups' }).click()
  await expect(page.getByRole('heading', { name: 'Follow-up Management' })).toBeVisible()
  await page.getByRole('button', { name: 'Calendar view' }).click()
  await expect(page.locator('.calendarGrid')).toBeVisible()
  await page.screenshot({ path: path.join(SCRATCH, '03-followups-calendar.png') })
  await page.getByRole('button', { name: 'Table view' }).click()

  await nav.getByRole('link', { name: 'Reports & Analytics' }).click()
  await expect(page.getByRole('heading', { name: 'Reports & Analytics' })).toBeVisible()
  await page.screenshot({ path: path.join(SCRATCH, '04-reports.png') })

  await nav.getByRole('link', { name: 'Activity Logs' }).click()
  await expect(page.getByRole('heading', { name: 'Activity Logs' })).toBeVisible()

  await nav.getByRole('link', { name: 'Settings' }).click()
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()

  // 5. Switch to Telecaller (Priya Sharma TC-101), verify route guard, and submit call update
  await page.locator('.profileTrigger').click()
  await page.getByRole('menuitem', { name: 'Switch Role / Account' }).click()
  await page.getByRole('button', { name: /Priya Sharma/ }).click()
  await expect(page.getByRole('heading', { name: /Telecaller Workspace/ })).toBeVisible()

  // Verify role guard blocks telecaller from admin routes
  await page.evaluate(() => {
    location.hash = '#/overview'
  })
  await expect(page.getByText('Access Restricted (403)')).toBeVisible()
  await page.getByRole('link', { name: 'Return to Telecaller Workspace' }).click()

  // Find Nikhil Bansal and submit call update with follow-up
  await page.getByPlaceholder('Search assigned lead name, ID, or phone').fill('Nikhil Bansal')
  await page.getByRole('button', { name: 'Log call' }).first().click()
  await page.locator('select[name="outcome"]').selectOption('Spoke to customer')
  await page.getByLabel('Select status').selectOption('Follow-up required')
  await page.locator('input[name="response"]').fill('Confirmed document readiness')
  await page.locator('textarea[name="remarks"]').fill('E2E telecaller callback scheduled')

  const futureDate = new Date(Date.now() + 86400000)
  const localIso = new Date(futureDate.getTime() - futureDate.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16)
  await page.locator('input[name="due"]').fill(localIso)
  await page.getByRole('button', { name: 'Submit call update' }).click()
  await expect(page.getByText('Call update submitted')).toBeVisible()

  // 6, 7, 8, 9. Switch back to Administrator and verify updates everywhere
  await page.locator('.profileTrigger').click()
  await page.getByRole('menuitem', { name: 'Switch Role / Account' }).click()
  await page.getByRole('button', { name: /Sign in as Admin/ }).click()
  await expect(page.getByRole('heading', { name: 'Operations Overview' })).toBeVisible()

  await nav.getByRole('link', { name: 'All Leads' }).click()
  await page.getByPlaceholder('Search name, phone, email or lead ID').fill('Nikhil Bansal')
  await page.getByRole('link', { name: 'Nikhil Bansal' }).click()
  await expect(page.getByText('E2E telecaller callback scheduled').first()).toBeVisible()
  await expect(page.getByText('Confirmed document readiness').first()).toBeVisible()
  await page.screenshot({ path: path.join(SCRATCH, '05-lead-details.png') })

  // Verify Follow-up appears in centralized Follow-ups module
  await nav.getByRole('link', { name: 'Follow-ups' }).click()
  await page.getByRole('tab', { name: /Upcoming/ }).click()
  await page.getByPlaceholder('Search lead ID, customer, phone, or remarks').fill('Nikhil Bansal')
  await expect(page.getByRole('link', { name: 'Nikhil Bansal' })).toBeVisible()

  // Verify Reports updated and Activity Logs contain call submission
  await nav.getByRole('link', { name: 'Activity Logs' }).click()
  await page.getByPlaceholder('Search user, lead ID, remarks or details').fill('E2E telecaller callback scheduled')
  await expect(page.getByText('E2E telecaller callback scheduled').first()).toBeVisible()

  await nav.getByRole('link', { name: 'Reports & Analytics' }).click()
  await expect(page.getByRole('heading', { name: 'Reports & Analytics' })).toBeVisible()

  // Responsive mobile layout check
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#/overview')
  await expect(page.getByRole('heading', { name: 'Operations Overview' })).toBeVisible()
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  )
  expect(overflow).toBe(false)
  await page.screenshot({ path: path.join(SCRATCH, '06-mobile-overview.png') })

  expect(consoleErrors).toEqual([])
  expect(pageErrors).toEqual([])
})
