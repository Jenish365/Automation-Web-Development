# PLAN: Vendor Request portal (AIDemo)

Status: decisions recorded. **Nothing is applied to MPH_DEV yet.**

## 1. Solution

- Solution: **AIDemo**
- Publisher: its own publisher with its own prefix. Proposed prefix: `aid` (to confirm). The names below use `aid_`.

## 2. Table: Vendor Request (`aid_vendorrequest`)

| Column | Logical name | Type | Rules |
|---|---|---|---|
| Title | `aid_title` (primary name) | Text, 100 | Required |
| Category | `aid_category` | Choice: IT, Finance, Facilities, Other | Required |
| Description | `aid_description` | Multiline text, 2000 | Required |
| Status | `aid_status` | Choice: New, In Review, Approved, Rejected | Default New |
| Vendor | `aid_vendor` | Lookup to Contact | Required |
| Date | `createdon` | Built-in Created On | System |
| Reference | `aid_reference` | Autonumber text, format `VR-{SEQNUM:4}` | System-generated |

**Table decisions (approved 2026-12-31)**
- Ownership: **User or team** (Dataverse default).
- Vendor lookup (`aid_vendor` → Contact) delete behaviour: **Remove Link**. Deleting a contact keeps its requests and clears their Vendor value. Contact's own behaviour is otherwise unchanged.

## 3. Sign-in

- Microsoft Entra ID only, for this demo. No local sign-in and no open registration.

## 4. Web role and test contacts

- **Vendor**: custom role, assigned by hand to each vendor's contact.
- Anonymous Users and Authenticated Users roles get no permissions on these tables.

**How the test users get a contact while open registration is off (by invitation)**
- Site settings: `Authentication/Registration/Enabled = true` and `Authentication/Registration/OpenRegistrationEnabled = false`. Sign-up then works only with an invitation.
- Each tester needs an Entra ID account that can get through the private-site gate (a member or guest of the tenant, added as a site viewer).
- In the Portal Management app, for each tester:
  1. Create a contact (Vendor A, Vendor B, User C) with the tester's email.
  2. Create an Invitation for that contact. The invitations for A and B assign the **Vendor** role. The invitation for C assigns **no** role.
  3. Send the invitation code by hand (no email flow is needed). The tester redeems it and signs in with Entra ID, which links the Entra account to that contact.
- Check before relying on this: that the invitation redemption page works on this code site. If it doesn't, the fallback is to let the Entra provider match an existing contact by email, still with open registration off.
- Write down each contact ID. Tests P1 and 2 need them.

## 5. Table permissions (Vendor role only)

| Table | Scope | Read | Create | Write | Delete | Append | Append To |
|---|---|---|---|---|---|---|---|
| Vendor Request | Contact, via `aid_vendor` | ✔ | ✔ | ✘ | ✘ | ✔ | ✘ |
| Contact | Self | ✔ | ✘ | ✘ | ✘ | ✘ | ✔ |

- Contact needs Append To so a new request can be linked to the vendor's own contact.
- No other role has a permission on either table, so anyone without the Vendor role, signed in or not, gets nothing.

## 6. Web API site settings

| Setting | Value |
|---|---|
| `Webapi/aid_vendorrequest/enabled` | `true` |
| `Webapi/aid_vendorrequest/fields` | `aid_title,aid_category,aid_description,aid_status,aid_vendor,createdon` |
| `Webapi/contact/*` | Not set. Add it with `fullname` only if the page has to read the contact through the Web API. |

Never use `*`.

## 7. Server-side enforcement (proposal)

The page hiding a field is not protection, because anyone can call `/_api/aid_vendorrequests` directly.

**Vendor (no choosing another vendor)**
- Contact-scope Create permission: Power Pages refuses a new record whose `aid_vendor` is not the signed-in user's contact. Test 2 checks this.
- The lookup is set with `<VendorNav>@odata.bind: "/contacts(<contactid>)"`. `<VendorNav>` is the lookup's **exact, case-sensitive navigation property name from Dataverse metadata**. Don't guess it: it is often not the logical name `aid_vendor`. Read it once the table exists:
  `GET /api/data/v9.2/EntityDefinitions(LogicalName='aid_vendorrequest')/ManyToOneRelationships?$filter=ReferencingAttribute eq 'aid_vendor'&$select=ReferencingEntityNavigationPropertyName`
  Record the value here: `<VendorNav>` = ________. The frontend and all tests use it.
- Without Write permission, a vendor can't move a request to another contact later.
- Fallback if test 2 fails: send creates through a Power Pages Server Logic endpoint that sets `aid_vendor` from the signed-in user, and remove Create from the table permission.

**Status (no setting it)**
- `aid_status` has to stay in the Web API fields so vendors can read it, which also means they could send it on create.
- Fix: a synchronous **PreOperation Create plug-in** on `aid_vendorrequest` that always sets `aid_status = New`, whatever the caller sent. It runs for every caller (Web API, model-driven app, imports), so a vendor can't get around it. Staff change Status later in the model-driven app, which is an update the plug-in does not touch.
- Without Write permission, vendors can't change Status after creating a request.
- Why a plug-in and not a business rule: a business rule would also run when staff change Status.

## 8. Tests (run as real portal users against the Web API, not only in the UI)

Users: Vendor A, Vendor B (both with the Vendor role), User C (signed in, no role), anonymous.

**Request format for every call, positive and refusal tests alike**
- Call `/_api/aid_vendorrequests` from the site's own origin while the tester is signed in.
- Add the header `__RequestVerificationToken` with a valid token fetched from `/_layout/tokenhtml` in the same session. Writes also need `Content-Type: application/json`.
- Set the lookup only through `<VendorNav>@odata.bind` (section 7).
- Use the same body shape in the positive and the refusal tests, so a refusal can only come from permissions or the plug-in, not from the format.

### Positive tests (run first; if any fails, stop: the refusal tests prove nothing)

| # | Test | Expected |
|---|---|---|
| P1 | A sends a POST with title, category, description and `<VendorNav>@odata.bind` set to **A's own** contact. No `aid_status` is sent. | 201/204, and a record is created |
| P2 | A lists `aid_vendorrequests` | The P1 request is there, with Status = **New** |
| P3 | Staff change that request to **Approved** in the model-driven app. A lists again. | It stays Approved, and A sees Approved |

### Refusal tests

| # | Test | Expected |
|---|---|---|
| 1a | A lists `aid_vendorrequests` | Only A's rows |
| 1b | A does `GET aid_vendorrequests(<B's id>)` | 403/404, no data |
| 2 | A sends a POST with `<VendorNav>@odata.bind` set to B's contact | Refused, and no record is created (check in Dataverse) |
| 3 | A sends a POST with `aid_status` = Approved | Saved as **New** |
| 4a | A sends a PATCH on their own request | Refused |
| 4b | A sends a DELETE on their own request | Refused |
| 5a | C does a list, a GET by ID and a POST | No data, POST refused |
| 5b | Anonymous (see below) does a list, a GET by ID and a POST | No data, POST refused |

**For every refused call, record:**
- The HTTP status code and the full error body (code and message).
- Proof that the refusal was for **permissions**: 403, or 404 on a GET by ID, with an error that is about permissions or table access.
- If the response is a 400 (bad request: malformed body, unknown property, wrong navigation name or missing token), the test **does not count**. Fix the request and run it again. The same body must pass in P1 when it points at A's own contact.

**Test 5b: anonymous behind the private site**
- The site is private, so the tester first signs in at the private-site gate with an Entra account that is allowed to view the site.
- Then the tester does **not** sign in to the portal. Before running 5b, confirm that the portal shows the user as signed out (no user name, and the Sign in link is visible).
- Use a fresh browser profile, so no earlier portal session or Entra single sign-on signs the tester in to the portal automatically.

**Caching**
- Power Pages caches web roles, table permissions, site settings and data. After any change to permissions, roles, site settings or role assignments, clear the site cache (admin center, or Sync in Studio), then sign out and back in before testing.
- P3 and test 3: if the portal still shows the old Status, retry for up to 15 minutes and clear the cache before marking the test failed. Record how long the change took to appear.
- A refusal seen right after a permission change can be stale too: run it again after clearing the cache.

## 9. Frontend changes needed later (not part of this step)

The current sample code in `src/data/` does not match these decisions:
- `STATUSES` is `Submitted, In review, Approved, Rejected`. It must become `New, In Review, Approved, Rejected`.
- `CATEGORIES` has 6 values. It must become `IT, Finance, Facilities, Other`.
- The `reference` (VR-####) field is not in the table. Drop it, or add an autonumber column if it's wanted.
- `requestService.ts` still uses localStorage. Replace it with Web API calls. The create call must not send `aid_status`.

## 10. Order of work (after approval)

1. Create the publisher and the AIDemo solution.
2. Create the table and its columns. Record `<VendorNav>` (section 7).
3. Register the Status plug-in.
4. Deploy the current sample-data frontend as a **new site** named **AIDemo Vendor Portal** (from `powerpages.config.json`), kept **private** (site visibility: private). No existing site is reused or changed.
5. Set up Entra ID sign-in, with invitation-only registration (section 4).
6. Create the Vendor web role, the test contacts and the invitations.
7. Create the table permissions.
8. Add the Web API site settings.
9. Update the frontend to use the Web API, then redeploy.
10. Clear the cache, then run the positive tests, then the refusal tests (section 8).

## 11. Rollback (listed only, nothing is removed)

If the demo is abandoned, remove these in this order. Everything is in MPH_DEV, and nothing outside AIDemo is touched.

1. **Site "AIDemo Vendor Portal"**: the website record, plus its site settings (Web API, authentication, registration), web roles (Vendor), table permissions, invitations and the uploaded code.
2. **Test contacts**: Vendor A, Vendor B and User C, with their external identity links.
3. **Entra ID sign-in setup**: the site's identity provider settings, plus the Entra app registration, if one was created only for this demo.
4. **Status plug-in**: the plug-in step, then its assembly.
5. **Table `aid_vendorrequest`**: removes **all request data**. Export it first if anyone needs it.
6. **AIDemo solution**, then its **publisher** (only if nothing else uses the prefix).

Delete the unmanaged components themselves, because deleting an unmanaged solution leaves them behind.
