// Seeds fake demo data (2 contacts, 10 vendor requests) into MPH_DEV and proves the Status plug-in.
//
//   node scripts/seed-demo-data.mjs           read-only: shows what exists and what would be created
//   node scripts/seed-demo-data.mjs --apply   creates missing records, checks the plug-in, sets final statuses
//
// Auth: an Azure CLI token fetched at run time (az login first). No passwords or tokens are stored here.
// Safe to re-run: contacts are matched by email, requests by vendor + title. Nothing is ever deleted.
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const ORG_URL = 'https://orgb9859531.crm8.dynamics.com'
const MPH_DEV_ORG_ID = '467fb7c4-a0a9-f011-8706-6045bde849d6' // refuse to run against any other org
const APPLY = process.argv.includes('--apply')

// --- Choice values, read from the unpacked AIDemo solution (never typed in by hand) ---
const entityXml = readFileSync(fileURLToPath(new URL('../solution/AIDemo/src/Entities/aid_VendorRequest/Entity.xml', import.meta.url)), 'utf8')
function choiceValues(logicalName) {
  const attr = entityXml.match(new RegExp(`<LogicalName>${logicalName}</LogicalName>[\\s\\S]*?</optionset>`))
  if (!attr) throw new Error(`${logicalName} not found in Entity.xml`)
  const values = {}
  for (const m of attr[0].matchAll(/<option value="(\d+)"[\s\S]*?<label description="([^"]+)" languagecode="1033"/g)) values[m[2]] = Number(m[1])
  return values
}
const CATEGORY = choiceValues('aid_category') // IT, Finance, Facilities, Other
const STATUS = choiceValues('aid_status')     // New, In Review, Approved, Rejected
const statusName = (v) => Object.keys(STATUS).find((k) => STATUS[k] === v) ?? String(v)

// --- Demo data (fake) ---
const CONTACTS = [
  { key: 'A', firstname: 'Demo', lastname: 'VendorA', email: 'demo.vendora@example.com' },
  { key: 'B', firstname: 'Demo', lastname: 'VendorB', email: 'demo.vendorb@example.com' },
]
const REQUESTS = [
  { vendor: 'A', category: 'IT', final: 'New', title: '[DEMO] Laptop docking stations not detecting monitors',
    description: 'Since the latest driver update, 12 docking stations on floor 2 no longer detect external monitors. Please advise whether we should roll back the driver or wait for a fix.' },
  { vendor: 'A', category: 'Finance', final: 'In Review', title: '[DEMO] Invoice INV-30418 paid twice',
    description: 'Our bank statement shows two payments of 4,820.00 for invoice INV-30418 on 3 and 5 December. Please confirm and tell us whether you want a refund or a credit against the next invoice.' },
  { vendor: 'A', category: 'Facilities', final: 'Approved', title: '[DEMO] Loading bay door sensor faulty at Gate 3',
    description: 'The safety sensor on the Gate 3 loading bay door stops the door halfway. Our drivers cannot unload pallets there. Can your facilities team arrange a repair this week?' },
  { vendor: 'A', category: 'IT', final: 'New', title: '[DEMO] Supplier portal access for new account manager',
    description: 'Our new account manager starts on Monday and needs access to the supplier portal to view purchase orders and submit invoices.' },
  { vendor: 'A', category: 'Finance', final: 'Rejected', title: '[DEMO] Change payment terms to 30 days on PO 77215',
    description: 'We would like to move PO 77215 from 60-day to 30-day payment terms, in line with our other contracts with you.' },
  { vendor: 'A', category: 'Other', final: 'New', title: '[DEMO] Confirm site induction dates for March install crew',
    description: 'Our installation crew of six arrives in early March. Please confirm the dates and times for their site safety induction.' },
  { vendor: 'B', category: 'IT', final: 'In Review', title: '[DEMO] VPN certificate expired for remote technicians',
    description: 'Our remote technicians can no longer connect to your VPN because the client certificate expired yesterday. Please issue new certificates.' },
  { vendor: 'B', category: 'Finance', final: 'Approved', title: '[DEMO] Credit note missing for returned pallets',
    description: 'We returned 40 damaged pallets on delivery note DN-55812 but have not received the agreed credit note. Please issue it so we can close the account.' },
  { vendor: 'B', category: 'Facilities', final: 'Rejected', title: '[DEMO] Parking permits for contractors during refit',
    description: 'During the warehouse refit we need eight contractor parking permits for three weeks. Can these be issued from the facilities office?' },
  { vendor: 'B', category: 'Other', final: 'New', title: '[DEMO] Update company registration documents on file',
    description: 'Our company moved to a new registered address. We have attached the updated certificate and ask that you update your vendor records.' },
]

// --- Dataverse Web API ---
const token = JSON.parse(execSync(`az account get-access-token --resource ${ORG_URL} -o json`, { encoding: 'utf8', shell: true })).accessToken
async function dv(method, path, body, headers = {}) {
  const res = await fetch(`${ORG_URL}/api/data/v9.2/${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'Content-Type': 'application/json; charset=utf-8', 'OData-Version': '4.0', 'OData-MaxVersion': '4.0', ...headers },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`${method} ${path} -> HTTP ${res.status}\n${text}`)
  return text ? JSON.parse(text) : null
}
const q = (s) => s.replace(/'/g, "''") // OData string literal escaping

async function findContacts(email) {
  return (await dv('GET', `contacts?$select=contactid,fullname,emailaddress1&$filter=emailaddress1 eq '${q(email)}'`)).value
}
async function findRequest(title, contactId) {
  const rows = (await dv('GET', `aid_vendorrequests?$select=aid_vendorrequestid,aid_reference,aid_title,aid_category,aid_status&$filter=aid_title eq '${q(title)}' and _aid_vendor_value eq ${contactId}`)).value
  if (rows.length > 1) throw new Error(`Duplicate requests already exist for "${title}" - stopping, nothing deleted.`)
  return rows[0] ?? null
}
async function readRequest(id) {
  return dv('GET', `aid_vendorrequests(${id})?$select=aid_reference,aid_title,aid_category,aid_status`)
}
function printTable(rows) {
  console.table(rows.map((r) => ({ reference: r.reference ?? '(autonumber)', title: r.title, vendor: r.vendor, category: r.category, status: r.status })))
}

// --- Run ---
const who = await dv('GET', 'WhoAmI')
if (who.OrganizationId !== MPH_DEV_ORG_ID) throw new Error(`Connected org ${who.OrganizationId} is not MPH_DEV - stopping.`)
for (const r of REQUESTS) {
  if (!(r.category in CATEGORY) || !(r.final in STATUS)) throw new Error(`Unknown category/status in data: ${r.title}`)
  if (!r.title.startsWith('[DEMO]')) throw new Error(`Title must start with [DEMO]: ${r.title}`)
}
console.log('Choice values from solution files:', JSON.stringify({ CATEGORY, STATUS }))

// 1. Contacts: reuse by email, otherwise create
const contactIds = {}
const contactPlan = []
for (const c of CONTACTS) {
  const found = await findContacts(c.email)
  if (found.length > 1) throw new Error(`${found.length} contacts share ${c.email} - stopping, pick one by hand.`)
  if (found.length === 1) {
    contactIds[c.key] = found[0].contactid
    contactPlan.push({ contact: `${c.firstname} ${c.lastname}`, email: c.email, action: `reuse ${found[0].contactid}` })
  } else if (APPLY) {
    const created = await dv('POST', 'contacts?$select=contactid', { firstname: c.firstname, lastname: c.lastname, emailaddress1: c.email }, { Prefer: 'return=representation' })
    contactIds[c.key] = created.contactid
    contactPlan.push({ contact: `${c.firstname} ${c.lastname}`, email: c.email, action: `created ${created.contactid}` })
  } else {
    contactPlan.push({ contact: `${c.firstname} ${c.lastname}`, email: c.email, action: 'create' })
  }
}
console.log('\nCONTACTS'); console.table(contactPlan)

const vendorName = (key) => CONTACTS.find((c) => c.key === key).lastname
const existing = {}
for (const r of REQUESTS) existing[r.title] = contactIds[r.vendor] ? await findRequest(r.title, contactIds[r.vendor]) : null

if (!APPLY) {
  console.log('\nVENDOR REQUESTS (plan - nothing written)')
  printTable(REQUESTS.map((r) => ({
    reference: existing[r.title]?.aid_reference, title: r.title, vendor: vendorName(r.vendor), category: r.category,
    status: existing[r.title] ? `exists (${statusName(existing[r.title].aid_status)}) -> ${r.final}` : `create as Approved -> expect New -> ${r.final}`,
  })))
  console.log('\nRe-run with --apply to write.')
  process.exit(0)
}

// 2. Create missing requests deliberately as Approved
const createdIds = []
for (const r of REQUESTS) {
  if (existing[r.title]) continue
  const row = await dv('POST', 'aid_vendorrequests?$select=aid_vendorrequestid', {
    aid_title: r.title, aid_category: CATEGORY[r.category], aid_description: r.description,
    aid_status: STATUS.Approved, // on purpose: the plug-in must reset this to New
    'aid_Vendor@odata.bind': `/contacts(${contactIds[r.vendor]})`,
  }, { Prefer: 'return=representation' })
  existing[r.title] = row
  createdIds.push(row.aid_vendorrequestid)
}
console.log(`\nCreated ${createdIds.length} request(s) with Status = Approved; ${REQUESTS.length - createdIds.length} already existed.`)

// 3. Plug-in check: every newly created request must read back as New
const wrong = []
for (const id of createdIds) {
  const row = await readRequest(id)
  if (row.aid_status !== STATUS.New) wrong.push(`${row.aid_reference} ${row.aid_title}: ${statusName(row.aid_status)}`)
}
if (wrong.length) {
  console.log('\nPLUG-IN CHECK FAILED - these did not reset to New. Stopping before any status updates:')
  wrong.forEach((w) => console.log('  ' + w))
  process.exit(2)
}
console.log(createdIds.length ? `Plug-in check passed: all ${createdIds.length} new request(s) read back as New.` : 'Plug-in check skipped: no new requests were created this run.')

// 4. Set the final demo statuses (an Update, which the plug-in ignores)
for (const r of REQUESTS) {
  const id = existing[r.title].aid_vendorrequestid
  await dv('PATCH', `aid_vendorrequests(${id})`, { aid_status: STATUS[r.final] }, { 'If-Match': '*' })
}

// 5. Read back and confirm the updates stayed
const final = []
const mismatched = []
for (const r of REQUESTS) {
  const row = await readRequest(existing[r.title].aid_vendorrequestid)
  if (row.aid_status !== STATUS[r.final]) mismatched.push(`${row.aid_reference}: expected ${r.final}, got ${statusName(row.aid_status)}`)
  final.push({ reference: row.aid_reference, title: row.aid_title, vendor: vendorName(r.vendor),
    category: Object.keys(CATEGORY).find((k) => CATEGORY[k] === row.aid_category), status: statusName(row.aid_status) })
}
console.log('\nFINAL'); printTable(final)
if (mismatched.length) { console.log('\nSTATUS UPDATES DID NOT STAY:'); mismatched.forEach((m) => console.log('  ' + m)); process.exit(3) }
console.log('All status updates confirmed.')
