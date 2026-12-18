# Security Specification: Ludo Arena Firestore Rules

## 1. Data Invariants
1. **Strict Ownership**: A user profile `/users/{userId}` can only be read or written by the authenticated user whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. **Match History Master Gate**: A match record `/users/{userId}/matches/{matchId}` requires both `request.auth.uid == userId`, `incoming().userId == userId`, and existence of the parent `/users/{userId}` document with matching `uid`.
3. **No PII Leakage**: User profiles and weekly leaderboard entries store only `uid`, `username`, `avatarId`, and numeric game stats; email, phone, and address are never persisted.
4. **Immutable Ownership & Timestamps**: `uid`, `cycleId`, and `createdAt` cannot change after creation; `createdAt` and `updatedAt` must equal `request.time`.
5. **Strict Schema & Bounds**: Unknown fields (shadow fields) are rejected via `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly` on update. Strings and integers are strictly type- and range-checked.
6. **Leaderboard Fairness & Cycle Isolation**: Under `/leaderboards/{cycleId}/players/{userId}`, players may only create/update their own document (`request.auth.uid == userId`), `cycleId` must match `^week_[0-9]+$`, `gamesPlayed == wins + losses`, `playtimeSec` is bounded to one week (`<= 604800`), `coinsEarned` and `coinsBalance` are bounded (`<= 100000000`), and counters cannot decrease during updates. Only verified signed-in players can list leaderboard entries scoped to the matching `cycleId`.
7. **Public Non-PII UID Directory**: Under `/uid_directory/{uidKey}`, documents store strictly non-PII public profile card fields (`playerUid`, `ownerId`, `username`, `avatarId`, `frameId`, `bannerId`, `role`, `cycleId`, `weeklyCoins`, `weeklyPlaytimeSec`, `weeklyWins`, `weeklyLosses`, `updatedAt`). No `email`, custom banner data/URLs, or admin-exclusive cosmetics are permitted. Only the verified owner (`ownerId == request.auth.uid`) may create, update, or delete their entry, `role` is fixed to `'player'`, `frameId`/`bannerId` are restricted to regular cosmetic allowlists, and `playerUid` must match `{uidKey}`.

## 2. Dirty Dozen Attack Vectors (Must All Be Denied)
1. Unauthenticated read or write on `/users/{userId}`, `/leaderboards/{cycleId}/players/{userId}`, or `/uid_directory/{uidKey}`.
2. Unverified email user (`email_verified == false`) attempting to create `/users/{uid}`, write a leaderboard entry, or write `/uid_directory/{uidKey}`.
3. Cross-user read/list/write on `/users/{userId}` where `auth.uid != userId`.
4. ID poisoning on `{userId}`, `{matchId}`, `{cycleId}`, or `{uidKey}` with invalid characters or length.
5. Shadow field injection on create (`{ ..., isAdmin: true }` or `{ ..., email: 'x@y.com' }`).
6. Shadow field injection on update (`{ ..., role: 'admin' }`).
7. Spoofed `uid` or `ownerId` inside document body (`ownerId: 'other_uid'`).
8. Mutating `uid`, `ownerId`, `playerUid`, `role`, `cycleId`, or `createdAt` during an update.
9. Client-forged `createdAt` or `updatedAt` not equal to `request.time`.
10. Oversized `username` (> 18 chars) or invalid `avatarId`/`frameId`/`bannerId` enum value (including admin-exclusive VIP cosmetics on `/uid_directory`).
11. Negative or unbounded leaderboard/directory stats (`playtimeSec: 9999999`, `weeklyCoins: -10`, `wins < existing().wins`).
12. Deleting or mutating immutable match history records (`/users/{userId}/matches/{matchId}`), deleting leaderboard documents, or deleting another player's `/uid_directory/{uidKey}` record.
