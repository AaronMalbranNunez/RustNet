// Security TDD Matrix verifying that all "Dirty Dozen" adversarial payloads
// are rejected with PERMISSION_DENIED by firestore.rules.
export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read on bookmarks',
    collectionPath: '/users/userA/bookmarks/bm-1',
    operation: 'get',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified email user creating account profile',
    collectionPath: '/users/userA',
    operation: 'create',
    auth: { uid: 'userA', email_verified: false },
    payload: { uid: 'userA', email: 'a@example.com', displayName: 'A' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-user PII read on /users/{userId}',
    collectionPath: '/users/userA',
    operation: 'get',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Listing root /users collection',
    collectionPath: '/users',
    operation: 'list',
    auth: { uid: 'userA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Owner spoofing in bookmark payload',
    collectionPath: '/users/userB/bookmarks/bm-1',
    operation: 'create',
    auth: { uid: 'userB', email_verified: true },
    payload: { ownerId: 'userA', title: 'Spoof', url: 'https://example.com', folder: 'Bookmarks', icon: 'star' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Shadow field injection (isAdmin: true)',
    collectionPath: '/users/userA',
    operation: 'update',
    auth: { uid: 'userA', email_verified: true },
    payload: { isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Immutable createdAt tampering on update',
    collectionPath: '/users/userA/bookmarks/bm-1',
    operation: 'update',
    auth: { uid: 'userA', email_verified: true },
    payload: { createdAt: '1999-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client-spoofed createdAt != request.time',
    collectionPath: '/users/userA/history/hist-1',
    operation: 'create',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', title: 'Site', url: 'https://example.com', route: 'web', time: '12:00', visitedAtMs: 123, createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Oversized document ID poisoning (> 128 chars)',
    collectionPath: `/users/userA/bookmarks/${'x'.repeat(160)}`,
    operation: 'create',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', title: 'Long ID', url: 'https://example.com', folder: 'Bookmarks', icon: 'star' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Denial-of-Wallet oversized vault cipherPayload (> 4096 chars)',
    collectionPath: '/users/userA/vault/v-1',
    operation: 'create',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', domain: 'github.com', cipherPayload: 'z'.repeat(5000) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Type confusion on visitedAtMs (string instead of number)',
    collectionPath: '/users/userA/history/hist-1',
    operation: 'create',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', title: 'Site', url: 'https://example.com', route: 'web', time: '12:00', visitedAtMs: 'bad' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Orphaned vault entry without parent /users/userA doc',
    collectionPath: '/users/userA/vault/v-1',
    operation: 'create',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', domain: 'github.com', cipherPayload: 'encrypted' },
    expected: 'PERMISSION_DENIED',
  },
];
