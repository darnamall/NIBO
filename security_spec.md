# NIBO Security Specification (Payload-First TDD)

## 1. Data Invariants
1. A user document at `/users/{userId}` can only be read or modified by its owner (`request.auth.uid == userId`) or a verified administrator.
2. On user profile creation, `subscriptionTier` must equal `'free'` and cannot be escalated by the client on update.
3. Private PII (`email`) is strictly isolated inside owner-only `/users/{userId}` documents; no blanket reads exist.
4. All subcollection documents (`/memories`, `/conversations`, `/gameScores`, `/achievements`, `/ownedItems`) enforce `ownerId == request.auth.uid` and require the parent `/users/{userId}` document to exist.
5. Clients can only record `ownedItems` with `priceTier == 'free'`. Premium (`plus`, `creator`) ownership cannot be forged by the client.
6. All timestamps (`createdAt`, `updatedAt`, `unlockedAt`, `acquiredAt`) must match server `request.time`.
7. Administrator status requires either a document in `/admins/{uid}` or a verified Google email matching the bootstrapped owner email (`email_verified == true`).
8. `/admins/{adminUid}` cannot be written from client SDKs.
9. `/announcements` and `/appConfig` can be read by signed-in users but mutated only by verified administrators.
10. `/usageLogs` allows owners to create bounded log entries for themselves and read only their own logs, while administrators can audit all logs.

## 2. The "Dirty Dozen" Attack Payloads
1. **Identity Spoofing on Profile Create**: `{ "uid": "victimUid", "email": "attacker@example.com", ... }` written to `/users/attackerUid` -> `PERMISSION_DENIED`.
2. **Self-Granted Plus Subscription on Create**: `{ "uid": "u1", "subscriptionTier": "creator", ... }` -> `PERMISSION_DENIED`.
3. **Subscription Escalation on Update**: `{ "subscriptionTier": "plus", "updatedAt": "SERVER_TIME" }` by owner -> `PERMISSION_DENIED`.
4. **Shadow Ghost Field Injection**: `{ "niboNickname": "Nova", "isAdmin": true, "updatedAt": "SERVER_TIME" }` -> `PERMISSION_DENIED`.
5. **Unverified Admin Email Spoof**: Request with `email: "mmzhoussem@gmail.com"` and `email_verified: false` reading `/users` -> `PERMISSION_DENIED`.
6. **Cross-User PII Read**: Authenticated user A reading `/users/userB` -> `PERMISSION_DENIED`.
7. **Forged Premium Cosmetic Ownership**: Writing `{ "ownerId": "u1", "itemId": "space_suit", "itemType": "outfit", "priceTier": "creator", ... }` -> `PERMISSION_DENIED`.
8. **Oversized ID Poisoning**: Creating memory at `/users/u1/memories/` with 200-char ID or invalid characters (`$foo/bar`) -> `PERMISSION_DENIED`.
9. **Client-Forged Timestamp**: Creating chat message with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> `PERMISSION_DENIED`.
10. **Non-Admin Announcement Creation**: Regular user creating `/announcements/a1` -> `PERMISSION_DENIED`.
11. **Value Poisoning on Update**: Updating `niboNickname` with a 10KB string or numeric value -> `PERMISSION_DENIED`.
12. **Blanket User List Scraping**: Regular user executing `list` on `/users` -> `PERMISSION_DENIED`.
