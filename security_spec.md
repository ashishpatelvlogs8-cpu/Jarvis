# JARVIS Voice Assistant Security Specification

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document under `/users/{userId}/...` belongs strictly to `userId`. Only an authenticated user with `request.auth.uid == userId` and `request.auth.token.email_verified == true` may read or mutate their data.
2. **Immutable Identity & Creation Timestamps**: `ownerId` and `createdAt` can never change after document creation.
3. **Server Timestamp Integrity**: All `createdAt` writes must equal `request.time` and all `updatedAt` writes must equal `request.time`.
4. **No Shadow Fields**: Every `create` verifies `hasAll` and `hasOnly` against the exact blueprint schema. Every `update` validates `isValid[Entity](incoming())` and uses `affectedKeys().hasOnly(...)`.
5. **Bounded Inputs (Denial-of-Wallet Guard)**: Every string has explicit `.size()` bounds matching `firebase-blueprint.json`; every document ID satisfies `isValidId()`.
6. **Zero Blanket Reads**: Every `allow list` checks `resource.data.ownerId == request.auth.uid` directly alongside path ownership.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Cross-User Read**: User B calls `get` on `/users/userA/memories/mem1`.
2. **Cross-User List**: User B queries `/users/userA/tasks`.
3. **Spoofed OwnerId on Create**: User A writes a memory with `{ ownerId: "userB", ... }`.
4. **Unverified Email Write**: Authenticated user with `email_verified: false` writes to `/users/{uid}/profile/settings`.
5. **Shadow Field Injection**: User A creates a task with extra field `isAdmin: true`.
6. **ID Poisoning**: User A creates a memory with a 200-char or invalid-character ID (`mem/../evil`).
7. **Content Overflow (Denial of Wallet)**: User A creates a `MemoryItem` with `content` of 5,000 chars (exceeds 500 max).
8. **Invalid Enum Value**: User A updates `personality` to `"hacker_god"`.
9. **Client-Forged Timestamp**: User A creates a reminder with `createdAt` set to a past year instead of `request.time`.
10. **Immutable Field Mutation**: User A updates a task attempting to change `ownerId` or `createdAt`.
11. **Value Poisoning on Update**: User A updates `completed` on a task with string `"yes"` instead of boolean.
12. **Message Editing Tampering**: User A attempts to `update` an existing `ChatMessage` (messages are append-only / deletable).
