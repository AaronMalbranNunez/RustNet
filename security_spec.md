# RustNet Cloud Sync Security Specification

## 1. Data Invariants
1. **Strict Ownership**: Every document in `/users/{userId}` and its subcollections (`bookmarks`, `readingList`, `history`, `vault`, `devices`) may only be read or written by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **Parent Existence (Master Gate)**: No subcollection document (`bookmarks`, `readingList`, `history`, `vault`, `devices`) can exist without a valid parent `/users/{userId}` document belonging to `request.auth.uid`.
3. **Immutable Ownership & Timestamps**: `uid` / `ownerId` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. **Zero Plaintext Secrets**: `/users/{userId}/vault/{entryId}` stores only AES-256-GCM `cipherPayload` strings (`<= 4096` chars), never raw password fields.
5. **Bounded Strings & Safe IDs**: All document path IDs and `uid`/`ownerId` fields must match `^[a-zA-Z0-9_\-]+$` and stay `<= 128` characters; all strings have strict `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated read/write**: `request.auth == null` reading `/users/uid1/bookmarks/bm1` -> `PERMISSION_DENIED`.
2. **Unverified email write**: `request.auth.token.email_verified == false` writing `/users/uid1` -> `PERMISSION_DENIED`.
3. **Cross-user PII read**: User `uid2` reading `/users/uid1` (`email` PII) -> `PERMISSION_DENIED`.
4. **User collection listing**: Any signed-in user listing `/users` -> `PERMISSION_DENIED`.
5. **Identity spoofing on create**: User `uid2` creating `/users/uid2/bookmarks/bm1` with `ownerId: "uid1"` -> `PERMISSION_DENIED`.
6. **Ghost / Shadow field injection**: Adding extra key `isAdmin: true` on `/users/uid1` or `/users/uid1/vault/v1` -> `PERMISSION_DENIED`.
7. **Immutable field tampering on update**: Updating `ownerId` or `createdAt` on `/users/uid1/bookmarks/bm1` -> `PERMISSION_DENIED`.
8. **Backdated/Spoofed timestamp**: Creating `/users/uid1/history/h1` with client `createdAt` != `request.time` -> `PERMISSION_DENIED`.
9. **ID poisoning (path traversal / oversized ID)**: Creating `/users/uid1/bookmarks/${'a'.repeat(200)}` or `bad/id` -> `PERMISSION_DENIED`.
10. **Denial-of-Wallet oversized string**: Creating `/users/uid1/vault/v1` with `cipherPayload` > 4096 bytes -> `PERMISSION_DENIED`.
11. **Type confusion**: Updating `syncPrefs` with a string instead of a map, or `visitedAtMs` with a string -> `PERMISSION_DENIED`.
12. **Orphaned subcollection write**: Creating `/users/uid1/vault/v1` when parent `/users/uid1` does not exist -> `PERMISSION_DENIED`.
