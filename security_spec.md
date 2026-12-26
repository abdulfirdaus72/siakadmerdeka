# Security Specification — SIAKAD Merdeka Firestore Rules

## 1. Data Invariants
1. All writes require an authenticated user with `request.auth.token.email_verified == true`.
2. Users cannot self-assign `admin` role in `/accounts/{uid}` unless their verified token email matches the bootstrapped school administrator (`abdulfirdaus72@guru.sma.belajar.id`).
3. Every academic record carries `ownerUid == request.auth.uid` on creation, and `ownerUid` and `createdAt` are immutable across updates.
4. Every `create` sets `createdAt == request.time` and `updatedAt == request.time`; every `update` sets `updatedAt == request.time`.
5. No document allows unvalidated shadow fields (`data.keys().hasAll(...) && data.keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update).
6. All `allow list` rules explicitly restrict reads to `isAdmin() || resource.data.ownerUid == request.auth.uid` (and `/accounts/{uid}` restricts reads to `isOwner(uid) || isAdmin()`).
7. Relational child records verify parent existence (`lms_submissions` -> `lms_assignments`, `quiz_attempts` -> `lms_quizzes`, `learning_objectives_tp` -> `subjects`, `parent_notifications` -> `attendances` via `existsAfter`).
8. Terminal states (`parent_notifications.isRead == true`, `grades.isFinalized == true`, `report_cards.verifiedByHomeroom == true`) cannot be overwritten by standard users once locked without explicit unlock action or `isAdmin()`.

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. Unauthenticated read or write on `/academic_years` or `/academic_users`.
2. Unverified email (`email_verified: false`) attempting `create` on `/accounts/{uid}`.
3. Privilege escalation: non-admin user creating `/accounts/{uid}` with `role: "admin"`.
4. Shadow field injection: adding `isSuperUser: true` on `/classes/{classId}`.
5. Identity spoofing: setting `ownerUid` to another user's UID during `create` on `/subjects/{subjectId}`.
6. Malformed document ID: using `../evil` or >128 chars as `{yearId}` on `/academic_years/{yearId}`.
7. Timestamp spoofing: sending a client timestamp instead of `request.time` on `createdAt`/`updatedAt`.
8. Blanket list scraping: non-admin attempting `list` on `/academic_users` without `ownerUid == uid` filter.
9. PII read leak: non-owner non-admin attempting `get` on `/accounts/{otherUid}`.
10. Orphaned child write: creating `/lms_submissions/{id}` referencing a nonexistent `assignmentId`.
11. Type/value poisoning: setting `gradeLevel: 99` or `program: "INVALID"` on `/classes/{id}` or oversized `title` (>200 chars).
12. Terminal state bypass: modifying `message` on `/parent_notifications/{id}` after `isRead == true`, or editing `sasScore` directly while `grades.isFinalized == true` without admin/unlock.
