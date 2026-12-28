# NEXORA MUSIC Firestore Security Specification

## Data Invariants
1. Every document under `/users/{userId}/...` belongs strictly to `userId` (`request.auth.uid == userId`).
2. PII (`email`) is isolated under `/users/{userId}/private/info` and never exposed on `/users/{userId}`.
3. Playlist tracks under `/users/{userId}/playlists/{playlistId}/tracks/{entryId}` verify parent playlist existence and ownership via `get()`.
4. All writes require verified authentication (`request.auth != null && request.auth.token.email_verified == true`), strict field allowlists (`hasOnly`), type & size bounds, and server timestamps (`request.time`).
5. Equalizer bands array is strictly bounded to exactly 5 numbers between `-12` and `+12`.
6. No client can inject shadow fields (`isAdmin`, `role`, `plan`, etc.) or overwrite `ownerId` / `createdAt`.
7. Audio binary blobs and secret API keys are strictly forbidden from Firestore.

## Dirty Dozen Rejection Scenarios
1. Unauthenticated read of `/users/alice/playlists/p1` -> DENIED.
2. Cross-user read of `/users/alice/private/info` by `bob` -> DENIED.
3. Unverified email write to `/users/alice/playlists/p1` -> DENIED.
4. Identity spoofing: `bob` creating `/users/bob/playlists/p1` with `ownerId: "alice"` -> DENIED.
5. Shadow field injection: adding `isAdmin: true` on playlist create -> DENIED.
6. Value poisoning: updating `name` to a 500-character string or non-string -> DENIED.
7. Oversized path ID: `/users/alice/playlists/<200-char-id>` -> DENIED.
8. Orphan playlist track: creating track under missing parent playlist -> DENIED.
9. Client timestamp forgery: creating favorite with `addedAt` set to a fake past timestamp -> DENIED.
10. Unbounded array attack: setting `equalizerBands` to 100 items -> DENIED.
11. Immutable field tamper: updating `createdAt` or `ownerId` on an existing playlist -> DENIED.
12. Blanket query scrape: listing `/users/alice/favorites` as `bob` -> DENIED.
