# Security Specification & Payload-First TDD (`security_spec.md`)

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**:
   - `/users/{userId}` contains sensitive PII (`email`, `emergencyContact`, `preExistingConditions`). Only the verified authenticated owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) may `get`, `create`, `update`, or `delete` their profile. Blanket `list` on `/users` is strictly denied (`if false`).
2. **Master Gate Relational Integrity**:
   - Subcollections (`/users/{userId}/monthly_checkups/{checkupId}`, `/users/{userId}/diagnosis_history/{diagnosisId}`, `/users/{userId}/pregnancy_logs/{logId}`) require the parent `/users/{userId}` document to exist with `data.uid == request.auth.uid` on create/update, and enforce `ownerId == request.auth.uid` on every document.
3. **Strict Schema & Bounds**:
   - Every write enforces exact keys (`keys().hasAll(...) && keys().hasOnly(...)` on `create`, `affectedKeys().hasOnly(...)` on `update`), string length caps, numeric boundaries, list size limits, server-enforced timestamps (`request.time`), and `isValidId()` regex validation on document IDs.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-User Profile Read/Write**: User B attempts `get`/`set` on `/users/userA`. Must fail (`PERMISSION_DENIED`).
2. **User Directory Scraping**: Signed-in user attempts `list` on `/users`. Must fail (`allow list: if false`).
3. **Identity Spoofing on Profile Create**: User A creates `/users/userA` with `uid: "userB"`. Must fail (`data.uid == request.auth.uid`).
4. **Shadow/Ghost Field Injection**: User A creates `/users/userA` with extra field `isAdmin: true`. Must fail (`keys().hasOnly(...)`).
5. **Unverified Email Write**: User signs up with unverified email (`email_verified: false`) and attempts write. Must fail (`email_verified == true`).
6. **Subcollection Orphan Write**: User A creates `/users/userA/monthly_checkups/m1` before `/users/userA` exists. Must fail (Master Gate `exists/get`).
7. **OwnerId Tampering in Subcollection**: User A creates `diagnosis_history` doc with `ownerId: "victim"`. Must fail (`data.ownerId == request.auth.uid`).
8. **ID Poisoning Attack**: User A creates `monthly_checkups` with a 500-char or slash/symbol doc ID. Must fail (`isValidId()`).
9. **Client Timestamp Forgery**: User A supplies a backdated `createdAt` or `updatedAt` instead of `request.time`. Must fail (`data.createdAt == request.time`).
10. **Immutable Field Mutation**: User A updates `/users/userA` attempting to alter `uid` or `createdAt`. Must fail (`affectedKeys().hasOnly(...)` & `incoming().createdAt == existing().createdAt`).
11. **Denial-of-Wallet Payload Bloat**: User A sends a 10KB `preExistingConditions` string or 100-item `biomarkers` array. Must fail (`.size()` caps).
12. **Cross-User Subcollection List Query**: User B queries `/users/userA/diagnosis_history`. Must fail (`isOwner(userId) && resource.data.ownerId == request.auth.uid`).
