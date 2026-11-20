# CrownTab Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity & Privilege Invariant**: No client may self-assign `admin`, `auditor`, `judge`, or `emcee` roles during `users/{userId}` document creation unless authenticated as an existing verified admin (`brucealmaden@gmail.com` or UID in `/admins/{uid}`).
2. **PII Isolation Invariant**: User emails reside exclusively in `/users/{userId}/private/info` and are strictly readable only by the document owner or a verified admin.
3. **Master Gate Relational Invariant**: Judges, Segments, Contestants, Scores, and Audit Logs under `/pageants/{pageantId}` cannot be created unless the parent `/pageants/{pageantId}` document exists. Scores also verify existence of both the referenced `segmentId` and `contestantId`.
4. **Terminal State & Segment Lock Invariant**: Once a segment is marked `isLocked == true` OR a score ballot reaches `status == 'verified'`, non-admin users cannot modify or overwrite the ballot.
5. **Append-Only Audit Trail Invariant**: Documents in `/pageants/{pageantId}/auditLogs/{logId}` are immutable (`update: false`, `delete: false`) after creation.
6. **Temporal & Structural Integrity**: All `createdAt` and `updatedAt` timestamps must match `request.time`. Ghost fields and oversized strings/arrays are rejected via `keys().hasAll()`, `keys().hasOnly()`, `affectedKeys().hasOnly()`, and explicit `.size()` bounds.

## 2. The "Dirty Dozen" Attack Payloads
1. **Privilege Escalation on User Create**: `{ uid: attackerUid, displayName: "Mallory", role: "admin", createdAt: serverTime, updatedAt: serverTime }` -> **PERMISSION_DENIED**
2. **Shadow Ghost Field Injection on Pageant**: `{ ...validPageant, isOfficialBypass: true }` -> **PERMISSION_DENIED**
3. **Unverified Email Spoof**: Request with `token.email === "brucealmaden@gmail.com"` and `token.email_verified === false` -> **PERMISSION_DENIED**
4. **PII Cross-User Read**: Authenticated non-admin attempting `get(/users/otherUid/private/info)` -> **PERMISSION_DENIED**
5. **Orphaned Score Entry**: Creating a score referencing a non-existent `contestantId` or `segmentId` -> **PERMISSION_DENIED**
6. **Locked Segment Ballot Tampering**: Non-admin judge updating a score when `segments/{segmentId}.isLocked == true` -> **PERMISSION_DENIED**
7. **Verified Score Tampering**: Non-admin judge updating a score whose `existing().status == "verified"` -> **PERMISSION_DENIED**
8. **Audit Log Erasure / Mutation**: Attempting `updateDoc` or `deleteDoc` on `/pageants/{pageantId}/auditLogs/{logId}` -> **PERMISSION_DENIED**
9. **ID Poisoning Attack**: Creating a contestant with a 500-character invalid ID containing `/` or spaces -> **PERMISSION_DENIED**
10. **Client-Forged Timestamp**: Creating a score with a backdated client `Date` instead of `request.time` -> **PERMISSION_DENIED**
11. **Array Exhaustion Attack**: Passing 50 strings into `contestants/{id}.specialAwards` (> 10 max) or non-string element `[123]` -> **PERMISSION_DENIED**
12. **Blanket List Scraping**: Listing `/users` or `/pageants/{id}/scores` without satisfying `resource.data` ownership/published constraints -> **PERMISSION_DENIED**
