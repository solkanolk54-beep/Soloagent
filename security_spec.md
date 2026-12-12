# Security Specification — Personal AI Agent (`وكيلي الخاص`)

## 1. Data Invariants
1. **Strict Single-Owner Isolation:** Every document under `/users/{userId}` and all subcollections (`memories`, `tasks`, `notes`, `conversations`, `messages`) is strictly private to `request.auth.uid == userId` with `request.auth.token.email_verified == true`.
2. **Master Gate Parent Integrity:** Subcollection records (`memories`, `tasks`, `notes`, `conversations`) require `/users/{userId}` to exist, and `messages` require the parent `/users/{userId}/conversations/{conversationId}` document to exist.
3. **Immutable Ownership & Timestamps:** `ownerId`/`uid` and `createdAt` cannot be modified after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. **No Shadow Fields or Oversized Payloads:** Every entity enforces `keys().hasAll(...)` and `keys().hasOnly(...)` along with explicit `.size()` bounds matching `firebase-blueprint.json`.
5. **No Blanket List Scraping:** Collection list queries explicitly verify `resource.data.ownerId == request.auth.uid` and `userId == request.auth.uid`.

## 2. "Dirty Dozen" Adversarial Test Payloads
1. **Cross-User Read/Write:** User B (`uid: "user_b"`) attempts to read or create `/users/user_a/memories/m1` -> `PERMISSION_DENIED`.
2. **Unverified Email Bypass:** User A with `email_verified: false` attempts to write `/users/user_a` -> `PERMISSION_DENIED`.
3. **Owner Spoofing on Create:** User A attempts to create `/users/user_a/tasks/t1` with `ownerId: "user_b"` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection:** User A includes `"isAdmin": true` or `"ghost": 1` when creating/updating a `PersonalMemory` -> `PERMISSION_DENIED`.
5. **ID Poisoning:** User A attempts to create `/users/user_a/notes/` with a 300-character or invalid-character ID (`../bad`) -> `PERMISSION_DENIED`.
6. **Oversized Payload (Denial of Wallet):** User A sends `fact` > 600 chars or `content` > 8000 chars -> `PERMISSION_DENIED`.
7. **Timestamp Forgery:** User A sends a custom past/future Date for `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
8. **Immutable Field Tampering:** User A attempts to mutate `createdAt` or `ownerId` during a task update -> `PERMISSION_DENIED`.
9. **Invalid Enum Value:** User A creates a task with `priority: "critical_override"` or `status: "hacked"` -> `PERMISSION_DENIED`.
10. **Orphaned Message Write:** User A writes a message under a non-existent `conversationId` -> `PERMISSION_DENIED`.
11. **Unbounded User Directory List:** Any user attempts `list` on `/users` -> `PERMISSION_DENIED`.
12. **Type Confusion on Update:** User A updates `PersonalNote.pinned` with a string `"yes"` instead of a boolean -> `PERMISSION_DENIED`.
