/**
 * Payload-First Security Rule Assertions for HealthLens AI
 * Validates the Dirty Dozen security boundaries against blueprint schemas.
 */

export interface DirtyDozenCheck {
  name: string;
  expectedOutcome: 'PERMISSION_DENIED';
  enforcedByRule: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCheck[] = [
  {
    name: 'Cross-User Profile Read/Write',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'isOwner(userId) checks request.auth.uid == userId',
  },
  {
    name: 'User Directory Scraping (list /users)',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'allow list: if false on /users/{userId}',
  },
  {
    name: 'Identity Spoofing on Profile Create',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidUserProfile enforces data.uid == userId && data.uid == request.auth.uid',
  },
  {
    name: 'Shadow Field Injection (isAdmin: true)',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'data.keys().hasOnly(...) and affectedKeys().hasOnly(...)',
  },
  {
    name: 'Unverified Email Write',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'isVerifiedUser() mandates request.auth.token.email_verified == true',
  },
  {
    name: 'Subcollection Orphan Write without Parent User',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'hasValidParentUser(userId) enforces exists/get on /users/{userId}',
  },
  {
    name: 'OwnerId Tampering in Subcollection',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'data.ownerId == userId && data.ownerId == request.auth.uid',
  },
  {
    name: 'Document ID Poisoning (>128 chars or special chars)',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidId() checks length <= 128 and ^[a-zA-Z0-9_\\-]+$',
  },
  {
    name: 'Client Timestamp Forgery',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().createdAt == request.time && incoming().updatedAt == request.time',
  },
  {
    name: 'Immutable Field Mutation on Update',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().createdAt == existing().createdAt and affectedKeys().hasOnly(...)',
  },
  {
    name: 'Payload Bloat / Denial of Wallet',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'Strict .size() bounds on every string and list field',
  },
  {
    name: 'Cross-User Subcollection List Query',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'isOwner(userId) && existing().ownerId == request.auth.uid',
  },
];
