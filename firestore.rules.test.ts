/**
 * Phase 0: Security Rules Verification Suite (Dirty Dozen Payloads)
 * Evaluates structural invariants & validation constraints mirrored in firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  targetPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const dirtyDozenSuite: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Privilege Escalation on User Profile Create',
    targetPath: '/users/attacker_uid',
    operation: 'create',
    payload: { uid: 'attacker_uid', displayName: 'Mallory', role: 'admin' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow Ghost Field Injection on Pageant Update',
    targetPath: '/pageants/default-pageant',
    operation: 'update',
    payload: { eventName: 'Hijacked', ghostAdminField: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Email Spoof with Unverified Token',
    targetPath: '/pageants/default-pageant',
    operation: 'update',
    payload: { email: 'brucealmaden@gmail.com', email_verified: false },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'PII Cross-User Private Info Read',
    targetPath: '/users/victim_uid/private/info',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Orphaned Score Entry Missing Contestant Reference',
    targetPath: '/pageants/default-pageant/scores/orphan_1',
    operation: 'create',
    payload: { contestantId: 'non_existent_contestant', segmentId: 'seg_final_qa', totalScore: 99 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Locked Segment Ballot Tampering',
    targetPath: '/pageants/default-pageant/scores/score_seg_swimwear_c_01_user_judge_1',
    operation: 'update',
    payload: { totalScore: 100, status: 'submitted' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Verified Ballot Tampering by Judge',
    targetPath: '/pageants/default-pageant/scores/verified_ballot_1',
    operation: 'update',
    payload: { totalScore: 100, status: 'submitted' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Audit Log Mutation / Deletion',
    targetPath: '/pageants/default-pageant/auditLogs/log_01',
    operation: 'delete',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Document ID Poisoning (>128 chars or illegal characters)',
    targetPath: `/pageants/default-pageant/contestants/${'x'.repeat(200)}`,
    operation: 'create',
    payload: { name: 'Poison', number: 99 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Backdated Client Timestamp Forgery',
    targetPath: '/pageants/default-pageant/scores/forged_time_1',
    operation: 'create',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Unbounded or Non-String Array Exhaustion',
    targetPath: '/pageants/default-pageant/contestants/c_01',
    operation: 'update',
    payload: { specialAwards: [12345] },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Blanket Collection List Scraping on Users',
    targetPath: '/users',
    operation: 'list',
    expectedResult: 'PERMISSION_DENIED',
  },
];
