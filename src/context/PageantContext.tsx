import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
  writeBatch
} from 'firebase/firestore';
import {
  auth,
  db,
  BOOTSTRAPPED_ADMIN_EMAIL,
  DEFAULT_PAGEANT_ID,
  OperationType,
  handleFirestoreError,
  signInWithGooglePopup,
  signOutFirebase
} from '../firebase';
import {
  User,
  Contestant,
  ContestantDivision,
  DivisionFilter,
  EventStage,
  Criterion,
  Segment,
  ScoreEntry,
  EventConfig,
  AuditLogEntry,
  RankingSystem,
  CompetitionPhase,
  TabulationSummaryRow
} from '../types/pageant';
import {
  initialConfig,
  initialUsers,
  initialContestants,
  initialSegments,
  generateInitialScores,
  initialAuditLogs
} from '../data/initialData';
import { sounds } from '../utils/soundEffects';

interface PageantContextType {
  // Auth & Cloud Sync State
  authUser: FirebaseUser | null;
  authReady: boolean;
  authError: string | null;
  isBootstrappedAdmin: boolean;
  isOrganizerAuthenticated: boolean;
  cloudSyncEnabled: boolean;
  cloudPageantExists: boolean;
  isCloudLoading: boolean;
  demoBypass: boolean;
  setDemoBypass: (bypass: boolean) => void;
  signInWithGoogle: (targetUser?: User) => Promise<void>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;

  // Core Domain State
  currentUser: User;
  setCurrentUser: (user: User) => void;
  users: User[];
  contestants: Contestant[];
  segments: Segment[];
  scores: ScoreEntry[];
  eventConfig: EventConfig;
  auditLogs: AuditLogEntry[];
  offlineQueue: ScoreEntry[];
  isOnline: boolean;
  isSimulatedOffline: boolean;
  setIsSimulatedOffline: (sim: boolean) => void;
  soundMuted: boolean;
  setSoundMuted: (muted: boolean) => void;
  activeView: 'judge_pad' | 'organizer_dashboard' | 'rankings' | 'audit_trail' | 'emcee_stage' | 'reports';
  setActiveView: (view: 'judge_pad' | 'organizer_dashboard' | 'rankings' | 'audit_trail' | 'emcee_stage' | 'reports') => void;

  // Customization Actions
  updateEventConfig: (updates: Partial<EventConfig>) => void;
  setJudgeCount: (count: number) => void;
  addJudge: (input: { name: string; title?: string; eventStage: EventStage; pin?: string }) => Promise<User>;
  updateJudge: (judgeId: string, updates: Partial<User>) => void;
  deleteJudge: (judgeId: string) => void;
  deleteContestant: (id: string) => void;
  addSegment: (input: {
    name: string;
    subtitle?: string;
    eventStage: EventStage;
    weight: number;
    phase?: CompetitionPhase;
    criteria?: Criterion[];
  }) => Segment;
  updateSegment: (segmentId: string, updates: Partial<Segment>) => void;
  deleteSegment: (segmentId: string) => void;
  allUsers: User[];

  // Operational Actions
  submitJudgeScore: (entry: Omit<ScoreEntry, 'id' | 'submittedAt' | 'status'>, signature?: string) => Promise<{ success: boolean; isOffline: boolean }>;
  syncOfflineQueue: () => Promise<number>;
  toggleSegmentLock: (segmentId: string) => void;
  setActiveSegment: (segmentId: string) => void;
  setRankingSystem: (system: RankingSystem) => void;
  advanceCompetitionPhase: (phase: CompetitionPhase) => void;
  certifyAuditorResults: (auditorName: string, signature: string) => void;
  overrideScoreByAuditor: (scoreId: string, newTotalScore: number, reason: string) => void;
  addContestant: (contestant: Omit<Contestant, 'id'>) => void;
  updateContestant: (id: string, updates: Partial<Contestant>) => void;
  applyPrePageantCoronationTemplate: () => Promise<void>;
  resetDemoData: () => void;

  // Calculated Tabulations (Female & Male scored and ranked individually)
  activeDivision: DivisionFilter;
  setActiveDivision: (division: DivisionFilter) => void;
  tabulationRankings: TabulationSummaryRow[];
  femaleRankings: TabulationSummaryRow[];
  maleRankings: TabulationSummaryRow[];
  activeSegment: Segment;
  judges: User[];
  prePageantJudges: User[];
  coronationJudges: User[];
  hasPendingOfflineScores: boolean;
}

const STORAGE_KEYS = {
  CONFIG: 'crowntab_config_v1',
  CONTESTANTS: 'crowntab_contestants_v1',
  SEGMENTS: 'crowntab_segments_v1',
  SCORES: 'crowntab_scores_v1',
  AUDIT: 'crowntab_audit_v1',
  OFFLINE: 'crowntab_offline_queue_v1',
  CURRENT_USER: 'crowntab_current_user_v1',
  USERS: 'crowntab_users_v1',
  DEMO_BYPASS: 'crowntab_demo_bypass_v1',
  ACTIVE_DIVISION: 'crowntab_active_division_v1'
};

function normalizeDivision(value: unknown): ContestantDivision {
  return value === 'male' ? 'male' : 'female';
}

function normalizeEventStage(value: unknown): EventStage {
  return value === 'pre_pageant' ? 'pre_pageant' : 'coronation';
}

function computeDivisionRankings(
  divisionContestants: Contestant[],
  segments: Segment[],
  scores: ScoreEntry[],
  prePageantJudges: User[],
  coronationJudges: User[],
  rankingSystem: RankingSystem
): TabulationSummaryRow[] {
  const totalWeights = segments.reduce((sum, s) => sum + s.weight, 0);
  const prePageantTotalWeight = segments
    .filter((s) => normalizeEventStage(s.eventStage) === 'pre_pageant')
    .reduce((sum, s) => sum + s.weight, 0);
  const coronationTotalWeight = segments
    .filter((s) => normalizeEventStage(s.eventStage) === 'coronation')
    .reduce((sum, s) => sum + s.weight, 0);

  const rows: TabulationSummaryRow[] = divisionContestants.map((contestant) => {
    const segmentScoresMap: TabulationSummaryRow['segmentScores'] = {};
    let totalWeightedScore = 0;
    let prePageantWeightedSum = 0;
    let coronationWeightedSum = 0;

    segments.forEach((segment) => {
      const stage = normalizeEventStage(segment.eventStage);
      const stageJudges = stage === 'pre_pageant' ? prePageantJudges : coronationJudges;
      const contestantSegmentScores = scores.filter(
        (s) => s.contestantId === contestant.id && s.segmentId === segment.id && s.status !== 'draft'
      );

      const judgeScoreObj: Record<string, number> = {};
      const scoreValues: number[] = [];

      // First collect scores from judges registered for this event stage
      stageJudges.forEach((j) => {
        const entry = contestantSegmentScores.find((s) => s.judgeId === j.id);
        if (entry) {
          judgeScoreObj[j.id] = entry.totalScore;
          scoreValues.push(entry.totalScore);
        }
      });

      // Also include any verified/submitted score recorded on this segment by a judge not yet in stageJudges
      contestantSegmentScores.forEach((entry) => {
        if (judgeScoreObj[entry.judgeId] === undefined) {
          judgeScoreObj[entry.judgeId] = entry.totalScore;
          scoreValues.push(entry.totalScore);
        }
      });

      const isComplete =
        stageJudges.length > 0 && stageJudges.every((j) => judgeScoreObj[j.id] !== undefined);
      let rawAverage = 0;
      let effectiveScore = 0;

      if (scoreValues.length > 0) {
        rawAverage = scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length;

        if (rankingSystem === 'olympic_drop_high_low' && scoreValues.length >= 4) {
          const sorted = [...scoreValues].sort((a, b) => a - b);
          const trimmed = sorted.slice(1, sorted.length - 1);
          effectiveScore = trimmed.reduce((a, b) => a + b, 0) / trimmed.length;
        } else {
          effectiveScore = rawAverage;
        }
      }

      segmentScoresMap[segment.id] = {
        rawAverage,
        effectiveScore,
        judgeScores: judgeScoreObj,
        isComplete
      };

      const weightedProduct = effectiveScore * segment.weight;
      if (stage === 'pre_pageant') {
        prePageantWeightedSum += weightedProduct;
      } else {
        coronationWeightedSum += weightedProduct;
      }

      if (totalWeights > 0) {
        totalWeightedScore += weightedProduct / totalWeights;
      }
    });

    const prePageantWeightedScore = totalWeights > 0 ? prePageantWeightedSum / totalWeights : 0;
    const coronationWeightedScore = totalWeights > 0 ? coronationWeightedSum / totalWeights : 0;
    const prePageantAverage = prePageantTotalWeight > 0 ? prePageantWeightedSum / prePageantTotalWeight : 0;
    const coronationAverage = coronationTotalWeight > 0 ? coronationWeightedSum / coronationTotalWeight : 0;

    return {
      contestant,
      segmentScores: segmentScoresMap,
      totalWeightedScore: Math.round(totalWeightedScore * 100) / 100,
      prePageantWeightedScore: Math.round(prePageantWeightedScore * 100) / 100,
      prePageantAverage: Math.round(prePageantAverage * 100) / 100,
      coronationWeightedScore: Math.round(coronationWeightedScore * 100) / 100,
      coronationAverage: Math.round(coronationAverage * 100) / 100,
      rankPoints: 0,
      currentRank: 1,
      isTied: false
    };
  });

  if (rankingSystem === 'rank_points') {
    const allStageJudges = [
      ...prePageantJudges.map((j) => ({ judge: j, stage: 'pre_pageant' as EventStage })),
      ...coronationJudges.map((j) => ({ judge: j, stage: 'coronation' as EventStage }))
    ];

    allStageJudges.forEach(({ judge, stage }) => {
      const stageSegments = segments.filter((seg) => normalizeEventStage(seg.eventStage) === stage);
      const stageWeightSum = stageSegments.reduce((sum, seg) => sum + seg.weight, 0);
      if (stageWeightSum <= 0) return;

      const judgeContestantScores = rows.map((r) => {
        let jTotal = 0;
        stageSegments.forEach((seg) => {
          const val = r.segmentScores[seg.id]?.judgeScores[judge.id] || 0;
          jTotal += (val * seg.weight) / stageWeightSum;
        });
        return { contestantId: r.contestant.id, score: jTotal };
      });

      judgeContestantScores.sort((a, b) => b.score - a.score);
      judgeContestantScores.forEach((item, index) => {
        const targetRow = rows.find((r) => r.contestant.id === item.contestantId);
        if (targetRow) {
          targetRow.rankPoints += index + 1;
        }
      });
    });

    rows.sort((a, b) => a.rankPoints - b.rankPoints);
  } else {
    rows.sort((a, b) => b.totalWeightedScore - a.totalWeightedScore);
  }

  rows.forEach((row, idx) => {
    row.currentRank = idx + 1;
    const prev = rows[idx - 1];
    const next = rows[idx + 1];

    const scoreMatches = (a: TabulationSummaryRow, b?: TabulationSummaryRow) => {
      if (!b) return false;
      return rankingSystem === 'rank_points'
        ? a.rankPoints === b.rankPoints
        : Math.abs(a.totalWeightedScore - b.totalWeightedScore) < 0.001;
    };

    row.isTied = scoreMatches(row, prev) || scoreMatches(row, next);
  });

  return rows;
}

function sanitizePhotoUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.length > 2048) return '';
  return trimmed;
}

function sanitizeSignature(sig?: string): string | undefined {
  if (!sig) return undefined;
  if (sig.length <= 48000) return sig;
  return `SIG_VERIFIED_${sig.slice(0, 32)}_${sig.length}`;
}

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const PageantContext = createContext<PageantContextType | null>(null);

export const PageantProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Firebase Auth & Cloud Sync state
  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isCloudLoading, setIsCloudLoading] = useState<boolean>(false);
  const [pageantReady, setPageantReady] = useState<boolean>(false);
  const [cloudPageantExists, setCloudPageantExists] = useState<boolean>(false);
  const [pageantOwnerId, setPageantOwnerId] = useState<string | null>(null);
  const pendingAuthTargetUserRef = useRef<User | null>(null);
  const [demoBypass, setDemoBypassState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.DEMO_BYPASS) === 'true';
    } catch {
      return false;
    }
  });

  const setDemoBypass = useCallback((bypass: boolean) => {
    setDemoBypassState(bypass);
    try {
      localStorage.setItem(STORAGE_KEYS.DEMO_BYPASS, bypass ? 'true' : 'false');
    } catch {}
  }, []);

  const isBootstrappedAdmin = Boolean(
    authUser &&
      authUser.emailVerified === true &&
      authUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  );

  // 1. Initial State Hydration with LocalStorage Fallback
  const [users, setUsers] = useState<User[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.USERS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((u: User) =>
            u.role === 'judge' ? { ...u, eventStage: normalizeEventStage(u.eventStage) } : u
          );
        }
      }
    } catch {}
    return initialUsers;
  });

  const [currentUser, setCurrentUser] = useState<User>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
      if (saved) {
        const parsed = JSON.parse(saved) as User;
        return parsed.role === 'judge'
          ? { ...parsed, eventStage: normalizeEventStage(parsed.eventStage) }
          : parsed;
      }
    } catch {}
    return (
      initialUsers.find((u) => u.role === 'judge' && u.eventStage !== 'pre_pageant') ||
      initialUsers.find((u) => u.role === 'judge') ||
      initialUsers[0]
    );
  });

  const [eventConfig, setEventConfig] = useState<EventConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CONFIG);
      if (saved) return JSON.parse(saved);
    } catch {}
    return initialConfig;
  });

  const [contestants, setContestants] = useState<Contestant[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CONTESTANTS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((c: Contestant) => ({ ...c, division: normalizeDivision(c.division) }));
        }
      }
    } catch {}
    return initialContestants;
  });

  const [segments, setSegments] = useState<Segment[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SEGMENTS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((s: Segment) => ({ ...s, eventStage: normalizeEventStage(s.eventStage) }));
        }
      }
    } catch {}
    return initialSegments;
  });

  const [scores, setScores] = useState<ScoreEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SCORES);
      if (saved) return JSON.parse(saved);
    } catch {}
    return generateInitialScores();
  });

  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.AUDIT);
      if (saved) return JSON.parse(saved);
    } catch {}
    return initialAuditLogs;
  });

  const [offlineQueue, setOfflineQueue] = useState<ScoreEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.OFFLINE);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  // Network status & simulation
  const [isBrowserOnline, setIsBrowserOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isSimulatedOffline, setIsSimulatedOffline] = useState<boolean>(false);
  const [soundMuted, setSoundMutedState] = useState<boolean>(false);
  const [activeView, setActiveView] = useState<
    'judge_pad' | 'organizer_dashboard' | 'rankings' | 'audit_trail' | 'emcee_stage' | 'reports'
  >('judge_pad');
  const [activeDivision, setActiveDivisionState] = useState<DivisionFilter>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ACTIVE_DIVISION);
      return saved === 'male' || saved === 'all' ? saved : 'female';
    } catch {
      return 'female';
    }
  });
  const setActiveDivision = useCallback((division: DivisionFilter) => {
    setActiveDivisionState(division);
    try {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_DIVISION, division);
    } catch {}
  }, []);

  const isOnline = isBrowserOnline && !isSimulatedOffline;

  // Keep latest ownerId ref for async callbacks
  const ownerIdRef = useRef<string | null>(null);
  ownerIdRef.current = pageantOwnerId;

  const setSoundMuted = useCallback((muted: boolean) => {
    setSoundMutedState(muted);
    sounds.setMuted(muted);
  }, []);

  // Commit seeded/reset scores grouped by (segmentId, judgeId) in small chunks so each
  // Firestore writeBatch stays well under the 20 get()/exists() rules lookup limit.
  const commitScoreBatches = useCallback(
    async (scoreEntries: ScoreEntry[], ownerUid: string, authorUid: string) => {
      const grouped = new Map<string, ScoreEntry[]>();
      scoreEntries.forEach((s) => {
        const key = `${s.segmentId}__${s.judgeId}`;
        const list = grouped.get(key);
        if (list) list.push(s);
        else grouped.set(key, [s]);
      });

      const MAX_SCORES_PER_BATCH = 10; // 1 pageant + 1 segment + 1 judge + <=10 contestants = <=13 lookups
      const chunks: ScoreEntry[][] = [];
      grouped.forEach((list) => {
        for (let i = 0; i < list.length; i += MAX_SCORES_PER_BATCH) {
          chunks.push(list.slice(i, i + MAX_SCORES_PER_BATCH));
        }
      });

      const CONCURRENCY = 5;
      for (let i = 0; i < chunks.length; i += CONCURRENCY) {
        const wave = chunks.slice(i, i + CONCURRENCY);
        await Promise.all(
          wave.map(async (chunk) => {
            const batch = writeBatch(db);
            chunk.forEach((s) => {
              const payload: Record<string, unknown> = {
                id: s.id,
                pageantId: DEFAULT_PAGEANT_ID,
                ownerId: ownerUid,
                authorUid,
                judgeId: s.judgeId,
                judgeName: s.judgeName,
                judgeNumber: s.judgeNumber,
                contestantId: s.contestantId,
                segmentId: s.segmentId,
                scores: s.scores,
                totalScore: Math.min(100, Math.max(0, s.totalScore)),
                submittedAt: s.submittedAt,
                status: s.status,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
              };
              if (s.remarks) payload.remarks = s.remarks;
              const cleanSig = sanitizeSignature(s.digitalSignature);
              if (cleanSig) payload.digitalSignature = cleanSig;
              if (s.signatureTimestamp) payload.signatureTimestamp = s.signatureTimestamp;

              batch.set(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'scores', s.id), payload);
            });
            await batch.commit();
          })
        );
      }
    },
    []
  );

  // Seed default pageant data into Firestore cleanly in sequential batches
  const seedDefaultPageantInFirestore = useCallback(async (ownerUid: string) => {
    const pageantRef = doc(db, 'pageants', DEFAULT_PAGEANT_ID);

    try {
      await setDoc(pageantRef, {
        id: DEFAULT_PAGEANT_ID,
        ownerId: ownerUid,
        eventName: initialConfig.eventName,
        edition: initialConfig.edition,
        venue: initialConfig.venue,
        date: initialConfig.date,
        hostCity: initialConfig.hostCity,
        sanctioningBody: initialConfig.sanctioningBody,
        activeSegmentId: initialConfig.activeSegmentId,
        currentPhase: initialConfig.currentPhase,
        rankingSystem: initialConfig.rankingSystem,
        allowSelfUnlocking: initialConfig.allowSelfUnlocking,
        auditorCertified: initialConfig.auditorCertified,
        judgeCount: initialConfig.judgeCount,
        isPublished: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `pageants/${DEFAULT_PAGEANT_ID}`);
    }

    // Batch 1: Judges, Segments, Contestants, Initial Audit Logs
    try {
      const batch1 = writeBatch(db);

      initialUsers
        .filter((u) => u.role === 'judge')
        .forEach((j) => {
          batch1.set(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'judges', j.id), {
            id: j.id,
            pageantId: DEFAULT_PAGEANT_ID,
            ownerId: ownerUid,
            name: j.name,
            title: j.title || '',
            judgeNumber: j.judgeNumber || 1,
            eventStage: normalizeEventStage(j.eventStage),
            avatar: j.avatar || makeInitials(j.name),
            pin: j.pin || '1000',
            isPublished: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
        });

      initialSegments.forEach((seg, idx) => {
        const segPayload: Record<string, unknown> = {
          id: seg.id,
          pageantId: DEFAULT_PAGEANT_ID,
          ownerId: ownerUid,
          name: seg.name,
          subtitle: seg.subtitle,
          weight: seg.weight,
          isLocked: seg.isLocked,
          phase: seg.phase,
          eventStage: normalizeEventStage(seg.eventStage),
          order: idx,
          criteria: seg.criteria,
          isPublished: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        };
        if (typeof seg.applicableContestantCount === 'number') {
          segPayload.applicableContestantCount = seg.applicableContestantCount;
        }
        batch1.set(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'segments', seg.id), segPayload);
      });

      initialContestants.forEach((c) => {
        batch1.set(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'contestants', c.id), {
          id: c.id,
          pageantId: DEFAULT_PAGEANT_ID,
          ownerId: ownerUid,
          number: c.number,
          name: c.name,
          representing: c.representing,
          age: Math.min(99, Math.max(15, c.age)),
          height: c.height || '',
          hometown: c.hometown || '',
          advocacy: c.advocacy || '',
          photoUrl: sanitizePhotoUrl(c.photoUrl),
          status: c.status,
          division: normalizeDivision(c.division),
          specialAwards: Array.isArray(c.specialAwards) ? c.specialAwards.slice(0, 10) : [],
          isPublished: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      });

      initialAuditLogs.forEach((log) => {
        batch1.set(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'auditLogs', log.id), {
          id: log.id,
          pageantId: DEFAULT_PAGEANT_ID,
          ownerId: ownerUid,
          authorUid: ownerUid,
          timestamp: log.timestamp,
          userId: log.userId,
          userName: log.userName,
          userRole: log.userRole,
          action: log.action,
          details: log.details,
          hash: log.hash,
          createdAt: serverTimestamp()
        });
      });

      await batch1.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `pageants/${DEFAULT_PAGEANT_ID}/seed_batch1`);
    }

    // Batch 2+: Initial Scores grouped by (segmentId, judgeId) to stay under rules lookup limits
    try {
      const seededScores = generateInitialScores();
      await commitScoreBatches(seededScores, ownerUid, ownerUid);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `pageants/${DEFAULT_PAGEANT_ID}/scores`);
    }
  }, [commitScoreBatches]);

  // Upsert User Profile & Bootstrap Pageant on Auth Change
  // Judges do NOT require Google Sign-In; they connect read-only to published pageant docs + ballot submission.
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setAuthUser(fbUser);
      setAuthReady(true);
      setAuthError(null);

      if (!fbUser) {
        // Ensure unauthenticated devices stay in Judge Tablet mode
        setCurrentUser((prev) =>
          prev.role === 'judge'
            ? prev
            : initialUsers.find((u) => u.role === 'judge' && u.eventStage !== 'pre_pageant') ||
              initialUsers.find((u) => u.role === 'judge') ||
              initialUsers[0]
        );
        setActiveView((prev) => (prev === 'rankings' ? 'rankings' : 'judge_pad'));

        // Check if organizer has already published the pageant in Firestore
        try {
          const pageantSnap = await getDoc(doc(db, 'pageants', DEFAULT_PAGEANT_ID));
          if (pageantSnap.exists()) {
            const data = pageantSnap.data();
            if (typeof data?.ownerId === 'string') {
              setPageantOwnerId(data.ownerId);
            }
            setCloudPageantExists(true);
            setPageantReady(true);
          } else {
            setCloudPageantExists(false);
            setPageantOwnerId(null);
            setPageantReady(false);
          }
        } catch (err) {
          console.warn('Could not load published pageant state for judge tablet (using local cache):', err);
          setCloudPageantExists(false);
          setPageantReady(false);
        } finally {
          setIsCloudLoading(false);
        }
        return;
      }

      setIsCloudLoading(true);
      try {
        const isAdminAccount =
          fbUser.emailVerified === true &&
          fbUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

        const displayName = (fbUser.displayName || 'Pageant Operator').slice(0, 120);
        const avatar = makeInitials(displayName).slice(0, 10);

        // 1. Upsert public /users/{uid}
        const userRef = doc(db, 'users', fbUser.uid);
        try {
          const userSnap = await getDoc(userRef);
          if (!userSnap.exists()) {
            await setDoc(userRef, {
              uid: fbUser.uid,
              displayName,
              role: isAdminAccount ? 'admin' : 'user',
              avatar,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            });
          } else {
            await updateDoc(userRef, {
              displayName,
              avatar,
              updatedAt: serverTimestamp()
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${fbUser.uid}`);
        }

        // 2. Upsert isolated PII /users/{uid}/private/info
        const privateRef = doc(db, 'users', fbUser.uid, 'private', 'info');
        try {
          const privSnap = await getDoc(privateRef);
          const safeEmail = (fbUser.email || 'user@example.com').slice(0, 200);
          if (!privSnap.exists()) {
            await setDoc(privateRef, {
              uid: fbUser.uid,
              email: safeEmail,
              updatedAt: serverTimestamp()
            });
          } else {
            await updateDoc(privateRef, {
              email: safeEmail,
              updatedAt: serverTimestamp()
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${fbUser.uid}/private/info`);
        }

        // 3. Check or seed default pageant (separate try/catch so seed errors aren't wrapped as GET)
        const pageantRef = doc(db, 'pageants', DEFAULT_PAGEANT_ID);
        let pageantExists = false;
        let resolvedOwnerId = fbUser.uid;
        try {
          const pageantSnap = await getDoc(pageantRef);
          pageantExists = pageantSnap.exists();
          if (pageantExists) {
            const data = pageantSnap.data();
            resolvedOwnerId = typeof data?.ownerId === 'string' ? data.ownerId : fbUser.uid;
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `pageants/${DEFAULT_PAGEANT_ID}`);
        }

        if (!pageantExists) {
          await seedDefaultPageantInFirestore(fbUser.uid);
          resolvedOwnerId = fbUser.uid;
        }

        setPageantOwnerId(resolvedOwnerId);
        setCloudPageantExists(true);
        setPageantReady(true);

        // Switch to requested organizer role/view after successful sign-in
        const pendingTarget = pendingAuthTargetUserRef.current;
        pendingAuthTargetUserRef.current = null;
        if (pendingTarget) {
          setCurrentUser(pendingTarget);
          if (pendingTarget.role === 'admin') setActiveView('organizer_dashboard');
          else if (pendingTarget.role === 'auditor') setActiveView('audit_trail');
          else if (pendingTarget.role === 'emcee') setActiveView('emcee_stage');
          else setActiveView('judge_pad');
        } else {
          const adminProfile = initialUsers.find((u) => u.role === 'admin') || initialUsers[0];
          setCurrentUser(adminProfile);
          setActiveView('organizer_dashboard');
        }
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Failed to initialize cloud session');
      } finally {
        setIsCloudLoading(false);
      }
    });

    return () => unsubscribe();
  }, [seedDefaultPageantInFirestore]);

  // Attach real-time Firestore listeners once pageant is ready
  // - Judges (no login): pageant, judges, segments, contestants, submitted/verified scores
  // - Organizers (Google Sign-In): all of the above + auditLogs
  useEffect(() => {
    if (!authReady || !pageantReady || !cloudPageantExists) {
      return;
    }

    const pageantPath = `pageants/${DEFAULT_PAGEANT_ID}`;

    // 1. Pageant Event Config Listener
    const unsubPageant = onSnapshot(
      doc(db, 'pageants', DEFAULT_PAGEANT_ID),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        if (typeof d.ownerId === 'string') {
          setPageantOwnerId(d.ownerId);
        }
        setEventConfig({
          eventName: d.eventName || initialConfig.eventName,
          edition: d.edition || '',
          venue: d.venue || '',
          date: d.date || '',
          hostCity: d.hostCity || '',
          sanctioningBody: d.sanctioningBody || '',
          activeSegmentId: d.activeSegmentId || initialConfig.activeSegmentId,
          currentPhase: d.currentPhase || initialConfig.currentPhase,
          rankingSystem: d.rankingSystem || initialConfig.rankingSystem,
          allowSelfUnlocking: Boolean(d.allowSelfUnlocking),
          auditorCertified: Boolean(d.auditorCertified),
          auditorSignature: d.auditorSignature,
          auditorCertifiedAt: d.auditorCertifiedAt,
          organizerSignature: d.organizerSignature,
          judgeCount: typeof d.judgeCount === 'number' ? d.judgeCount : 5
        });
      },
      (err) => handleFirestoreError(err, OperationType.GET, pageantPath)
    );

    // 2. Judges Listener (Dynamic — reflects every judge logged for Pre-Pageant or Coronation)
    const unsubJudges = onSnapshot(
      query(collection(db, 'pageants', DEFAULT_PAGEANT_ID, 'judges'), where('isPublished', '==', true)),
      (snap) => {
        const cloudJudges: User[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name: data.name || 'Judge',
              role: 'judge' as const,
              title: data.title || '',
              pin: data.pin || '1000',
              avatar: data.avatar || makeInitials(data.name || 'J'),
              judgeNumber: typeof data.judgeNumber === 'number' ? data.judgeNumber : 1,
              eventStage: normalizeEventStage(data.eventStage)
            };
          })
          .sort((a, b) => {
            if (a.eventStage !== b.eventStage) {
              return a.eventStage === 'pre_pageant' ? -1 : 1;
            }
            return (a.judgeNumber || 99) - (b.judgeNumber || 99);
          });

        setUsers((prev) => {
          const nonJudges = prev.filter((u) => u.role !== 'judge');
          return [...nonJudges, ...cloudJudges];
        });

        setCurrentUser((prev) => {
          if (prev.role !== 'judge') return prev;
          const match = cloudJudges.find((j) => j.id === prev.id);
          if (match) return match;
          return cloudJudges[0] || prev;
        });
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `${pageantPath}/judges`)
    );

    // 3. Segments Listener
    const unsubSegments = onSnapshot(
      query(collection(db, 'pageants', DEFAULT_PAGEANT_ID, 'segments'), where('isPublished', '==', true)),
      (snap) => {
        const list = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name: data.name,
              subtitle: data.subtitle || '',
              weight: data.weight,
              criteria: Array.isArray(data.criteria) ? data.criteria : [],
              isLocked: Boolean(data.isLocked),
              phase: data.phase,
              eventStage: normalizeEventStage(data.eventStage),
              applicableContestantCount: data.applicableContestantCount,
              _order: typeof data.order === 'number' ? data.order : 99
            };
          })
          .sort((a, b) => a._order - b._order)
          .map(({ _order, ...seg }) => seg as Segment);

        if (list.length > 0) {
          setSegments(list);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `${pageantPath}/segments`)
    );

    // 4. Contestants Listener
    const unsubContestants = onSnapshot(
      query(collection(db, 'pageants', DEFAULT_PAGEANT_ID, 'contestants'), where('isPublished', '==', true)),
      (snap) => {
        const list: Contestant[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              number: Number(data.number) || 1,
              name: data.name || 'Candidate',
              representing: data.representing || '',
              age: Number(data.age) || 20,
              height: data.height || '',
              hometown: data.hometown || '',
              advocacy: data.advocacy || '',
              photoUrl: data.photoUrl || '',
              status: data.status || 'active',
              division: normalizeDivision(data.division),
              specialAwards: Array.isArray(data.specialAwards) ? data.specialAwards : []
            };
          })
          .sort((a, b) => a.number - b.number);

        setContestants(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `${pageantPath}/contestants`)
    );

    // 5. Scores Listener (submitted & verified scores pass Pillar 8 list rule for all signed-in users)
    const unsubScores = onSnapshot(
      query(
        collection(db, 'pageants', DEFAULT_PAGEANT_ID, 'scores'),
        where('status', 'in', ['submitted', 'verified'])
      ),
      (snap) => {
        const list: ScoreEntry[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            judgeId: data.judgeId,
            judgeName: data.judgeName,
            judgeNumber: Number(data.judgeNumber) || 1,
            contestantId: data.contestantId,
            segmentId: data.segmentId,
            scores: data.scores || {},
            totalScore: Number(data.totalScore) || 0,
            remarks: data.remarks,
            submittedAt: data.submittedAt,
            status: data.status,
            digitalSignature: data.digitalSignature,
            signatureTimestamp: data.signatureTimestamp
          };
        });
        setScores(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `${pageantPath}/scores`)
    );

    // 6. Audit Logs Listener (strictly authenticated organizers/admins only)
    let unsubAuditLogs: (() => void) | null = null;
    if (authUser) {
      const auditLogsRef = collection(db, 'pageants', DEFAULT_PAGEANT_ID, 'auditLogs');
      const auditQuery = isBootstrappedAdmin
        ? auditLogsRef
        : pageantOwnerId === authUser.uid
        ? query(auditLogsRef, where('ownerId', '==', authUser.uid))
        : query(auditLogsRef, where('authorUid', '==', authUser.uid));

      unsubAuditLogs = onSnapshot(
        auditQuery,
        (snap) => {
          const list: AuditLogEntry[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                timestamp: data.timestamp,
                userId: data.userId,
                userName: data.userName,
                userRole: data.userRole,
                action: data.action,
                details: data.details,
                hash: data.hash
              };
            })
            .sort((a, b) => (a.timestamp > b.timestamp ? -1 : a.timestamp < b.timestamp ? 1 : 0));

          setAuditLogs(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `${pageantPath}/auditLogs`)
      );
    }

    return () => {
      unsubPageant();
      unsubJudges();
      unsubSegments();
      unsubContestants();
      unsubScores();
      if (unsubAuditLogs) unsubAuditLogs();
    };
  }, [authReady, authUser, pageantReady, cloudPageantExists, pageantOwnerId, isBootstrappedAdmin]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const signInWithGoogle = useCallback(async (targetUser?: User) => {
    setAuthError(null);
    pendingAuthTargetUserRef.current = targetUser || null;
    try {
      await signInWithGooglePopup();
      setDemoBypass(false);
    } catch (err) {
      pendingAuthTargetUserRef.current = null;
      const code = (err as { code?: string })?.code || '';
      let msg: string;
      if (code === 'auth/popup-blocked') {
        msg = 'Google Sign-In popup was blocked by your browser. Allow popups for this site or open the app in a new tab and try again.';
      } else if (code === 'auth/popup-closed-by-user') {
        msg = 'Google Sign-In popup was closed before completing login. Please try again.';
      } else if (code === 'auth/unauthorized-domain') {
        msg = 'This domain is not authorized for Google Sign-In. Add the current site domain in Firebase Console → Authentication → Settings → Authorized domains.';
      } else if (code === 'auth/cancelled-popup-request') {
        msg = 'Another sign-in popup was already opened. Please close extra popups and try again.';
      } else if (code === 'auth/network-request-failed') {
        msg = 'Network error during Google Sign-In. Check your internet connection and try again.';
      } else if (code === 'auth/operation-not-allowed') {
        msg = 'Google Sign-In is not enabled for this Firebase project. Enable Google in Firebase Console → Authentication → Sign-in method.';
      } else {
        msg = err instanceof Error ? err.message : 'Google Sign-In failed or was cancelled.';
      }
      setAuthError(msg);
      throw err;
    }
  }, [setDemoBypass]);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    pendingAuthTargetUserRef.current = null;
    await signOutFirebase();
    setDemoBypass(false);
    const defaultJudge =
      initialUsers.find((u) => u.role === 'judge' && u.eventStage !== 'pre_pageant') ||
      initialUsers.find((u) => u.role === 'judge') ||
      initialUsers[0];
    setCurrentUser(defaultJudge);
    setActiveView('judge_pad');
  }, [setDemoBypass]);

  // Guard role switching so unauthenticated users remain inside Judge seats only
  const setCurrentUserSafe = useCallback(
    (user: User) => {
      if (!authUser && user.role !== 'judge') {
        return;
      }
      setCurrentUser(user);
    },
    [authUser]
  );

  // Save to localStorage for offline durability
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(eventConfig));
    } catch {}
  }, [eventConfig]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CONTESTANTS, JSON.stringify(contestants));
    } catch {}
  }, [contestants]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SEGMENTS, JSON.stringify(segments));
    } catch {}
  }, [segments]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SCORES, JSON.stringify(scores));
    } catch {}
  }, [scores]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.AUDIT, JSON.stringify(auditLogs));
    } catch {}
  }, [auditLogs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.OFFLINE, JSON.stringify(offlineQueue));
    } catch {}
  }, [offlineQueue]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(currentUser));
    } catch {}
  }, [currentUser]);

  // Online/Offline detection
  useEffect(() => {
    const handleOnline = () => setIsBrowserOnline(true);
    const handleOffline = () => setIsBrowserOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Cross-Tab Real-time BroadcastChannel Sync (supplementary for local preview tabs)
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined' && !authUser) {
        channel = new BroadcastChannel('crowntab_realtime_sync');
        channel.onmessage = (event) => {
          const { type, payload } = event.data || {};
          if (type === 'SCORE_UPDATE') {
            setScores((prev) => {
              const existingIndex = prev.findIndex((s) => s.id === payload.id);
              if (existingIndex >= 0) {
                const next = [...prev];
                next[existingIndex] = payload;
                return next;
              }
              return [...prev, payload];
            });
          } else if (type === 'CONFIG_UPDATE') {
            setEventConfig(payload);
          } else if (type === 'SEGMENTS_UPDATE') {
            setSegments(payload);
          } else if (type === 'AUDIT_LOG') {
            setAuditLogs((prev) => [payload, ...prev]);
          }
        };
      }
    } catch {}
    return () => {
      if (channel) channel.close();
    };
  }, [authUser]);

  const broadcastEvent = useCallback(
    (type: string, payload: unknown) => {
      if (authUser) return;
      try {
        if (typeof BroadcastChannel !== 'undefined') {
          const channel = new BroadcastChannel('crowntab_realtime_sync');
          channel.postMessage({ type, payload });
          setTimeout(() => channel.close(), 100);
        }
      } catch {}
    },
    [authUser]
  );

  // Cloud helper: persist pageant event config updates
  const persistPageantPatch = useCallback(
    async (patch: Record<string, unknown>) => {
      if (!authUser || !isOnline) return;
      const path = `pageants/${DEFAULT_PAGEANT_ID}`;
      try {
        await updateDoc(doc(db, 'pageants', DEFAULT_PAGEANT_ID), {
          ...patch,
          updatedAt: serverTimestamp()
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [authUser, isOnline]
  );

  // Log Audit Entry Helper
  const addAuditLog = useCallback(
    (action: AuditLogEntry['action'], details: string) => {
      const newEntry: AuditLogEntry = {
        id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        timestamp: new Date().toISOString(),
        userId: currentUser.id,
        userName: currentUser.name,
        userRole: currentUser.role,
        action,
        details: details.slice(0, 1000),
        hash: `0x${Math.floor(Math.random() * 0xffffffff).toString(16)}`
      };
      setAuditLogs((prev) => [newEntry, ...prev]);
      broadcastEvent('AUDIT_LOG', newEntry);

      const canWriteAsOrganizer = Boolean(authUser);
      const canWriteAsGuestJudge =
        !authUser &&
        cloudPageantExists &&
        Boolean(ownerIdRef.current) &&
        currentUser.role === 'judge' &&
        (action === 'SCORE_SUBMITTED' || action === 'OFFLINE_SYNC_EXECUTED');

      if (isOnline && (canWriteAsOrganizer || canWriteAsGuestJudge)) {
        const logPath = `pageants/${DEFAULT_PAGEANT_ID}/auditLogs/${newEntry.id}`;
        const ownerId = ownerIdRef.current || authUser?.uid || '';
        const authorUid = authUser ? authUser.uid : `guest_${currentUser.id}`;
        void setDoc(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'auditLogs', newEntry.id), {
          id: newEntry.id,
          pageantId: DEFAULT_PAGEANT_ID,
          ownerId,
          authorUid,
          timestamp: newEntry.timestamp,
          userId: newEntry.userId,
          userName: newEntry.userName,
          userRole: newEntry.userRole,
          action: newEntry.action,
          details: newEntry.details,
          hash: newEntry.hash,
          createdAt: serverTimestamp()
        }).catch((err) => handleFirestoreError(err, OperationType.CREATE, logPath));
      }
    },
    [currentUser, authUser, cloudPageantExists, isOnline, broadcastEvent]
  );

  // Cloud helper: upsert ScoreEntry safely respecting create vs update rules
  const persistScoreToCloud = useCallback(
    async (score: ScoreEntry) => {
      if (!cloudPageantExists) return;
      const ownerId = ownerIdRef.current || authUser?.uid;
      if (!ownerId) return;

      const scorePath = `pageants/${DEFAULT_PAGEANT_ID}/scores/${score.id}`;
      const scoreRef = doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'scores', score.id);
      const authorUid = authUser ? authUser.uid : `guest_${score.judgeId}`;
      const safeStatus = authUser ? score.status : 'submitted';

      try {
        const existingSnap = await getDoc(scoreRef);
        const cleanSig = sanitizeSignature(score.digitalSignature);
        const clampedTotal = Math.min(100, Math.max(0, Number(score.totalScore) || 0));

        if (!existingSnap.exists()) {
          const createPayload: Record<string, unknown> = {
            id: score.id,
            pageantId: DEFAULT_PAGEANT_ID,
            ownerId,
            authorUid,
            judgeId: score.judgeId,
            judgeName: score.judgeName,
            judgeNumber: score.judgeNumber,
            contestantId: score.contestantId,
            segmentId: score.segmentId,
            scores: score.scores,
            totalScore: clampedTotal,
            submittedAt: score.submittedAt,
            status: safeStatus,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          };
          if (score.remarks) createPayload.remarks = score.remarks.slice(0, 1000);
          if (cleanSig) createPayload.digitalSignature = cleanSig;
          if (score.signatureTimestamp) createPayload.signatureTimestamp = score.signatureTimestamp;
          await setDoc(scoreRef, createPayload);
        } else {
          const updatePayload: Record<string, unknown> = {
            scores: score.scores,
            totalScore: clampedTotal,
            submittedAt: score.submittedAt,
            status: safeStatus,
            updatedAt: serverTimestamp()
          };
          if (score.remarks !== undefined) updatePayload.remarks = score.remarks.slice(0, 1000);
          if (cleanSig) updatePayload.digitalSignature = cleanSig;
          if (score.signatureTimestamp) updatePayload.signatureTimestamp = score.signatureTimestamp;
          await updateDoc(scoreRef, updatePayload);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, scorePath);
      }
    },
    [authUser, cloudPageantExists]
  );

  // Submit Judge Score with Offline Queueing
  const submitJudgeScore = useCallback(
    async (entryData: Omit<ScoreEntry, 'id' | 'submittedAt' | 'status'>, signature?: string) => {
      const id = `score_${entryData.segmentId}_${entryData.contestantId}_${entryData.judgeId}`;
      const now = new Date().toISOString();

      const newScore: ScoreEntry = {
        ...entryData,
        id,
        submittedAt: now,
        status: isOnline ? 'submitted' : 'draft',
        digitalSignature:
          sanitizeSignature(signature) || `SIG_${entryData.judgeId.slice(0, 6).toUpperCase()}_${Date.now()}`,
        signatureTimestamp: now,
        isOfflineQueued: !isOnline
      };

      if (!isOnline) {
        setOfflineQueue((prev) => {
          const filtered = prev.filter((item) => item.id !== id);
          return [...filtered, newScore];
        });
        sounds.playTap();
        return { success: true, isOffline: true };
      }

      setScores((prev) => {
        const filtered = prev.filter((item) => item.id !== id);
        return [...filtered, newScore];
      });

      broadcastEvent('SCORE_UPDATE', newScore);

      if (cloudPageantExists) {
        await persistScoreToCloud(newScore);
      }

      const contestant = contestants.find((c) => c.id === entryData.contestantId);
      const segment = segments.find((s) => s.id === entryData.segmentId);
      const divLabel = contestant ? (normalizeDivision(contestant.division) === 'male' ? 'Male' : 'Female') : '';
      addAuditLog(
        'SCORE_SUBMITTED',
        `Ballot submitted for ${divLabel} Candidate #${contestant?.number} (${contestant?.name}) in ${segment?.name} with total ${entryData.totalScore.toFixed(2)} pts.`
      );

      sounds.playSubmitChime();
      return { success: true, isOffline: false };
    },
    [isOnline, cloudPageantExists, contestants, segments, addAuditLog, broadcastEvent, persistScoreToCloud]
  );

  // Sync Offline Queue
  const syncOfflineQueue = useCallback(async () => {
    if (offlineQueue.length === 0) return 0;

    const count = offlineQueue.length;
    const syncedScores = offlineQueue.map((s) => ({
      ...s,
      status: 'submitted' as const,
      isOfflineQueued: false,
      submittedAt: new Date().toISOString()
    }));

    setScores((prev) => {
      const map = new Map(prev.map((s) => [s.id, s]));
      syncedScores.forEach((s) => map.set(s.id, s));
      return Array.from(map.values());
    });

    if (cloudPageantExists && isOnline) {
      for (const s of syncedScores) {
        await persistScoreToCloud(s);
      }
    }

    setOfflineQueue([]);

    syncedScores.forEach((s) => broadcastEvent('SCORE_UPDATE', s));

    addAuditLog(
      'OFFLINE_SYNC_EXECUTED',
      `Synchronized ${count} pending judge score ballot(s) from local offline queue.`
    );

    sounds.playSubmitChime();
    return count;
  }, [offlineQueue, cloudPageantExists, isOnline, addAuditLog, broadcastEvent, persistScoreToCloud]);

  // Lock / Unlock Segment
  const toggleSegmentLock = useCallback(
    (segmentId: string) => {
      let targetLocked = false;
      setSegments((prev) => {
        const next = prev.map((seg) => {
          if (seg.id === segmentId) {
            const nextLocked = !seg.isLocked;
            targetLocked = nextLocked;
            addAuditLog(
              nextLocked ? 'SEGMENT_LOCKED' : 'SEGMENT_UNLOCKED',
              `${seg.name} was ${nextLocked ? 'LOCKED' : 'UNLOCKED'} by ${currentUser.name}.`
            );
            return { ...seg, isLocked: nextLocked };
          }
          return seg;
        });
        broadcastEvent('SEGMENTS_UPDATE', next);
        return next;
      });

      if (authUser && isOnline) {
        const segPath = `pageants/${DEFAULT_PAGEANT_ID}/segments/${segmentId}`;
        void updateDoc(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'segments', segmentId), {
          isLocked: targetLocked,
          updatedAt: serverTimestamp()
        }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, segPath));
      }

      sounds.playAuditStamp();
    },
    [currentUser.name, authUser, isOnline, addAuditLog, broadcastEvent]
  );

  // Set Active Segment
  const setActiveSegment = useCallback(
    (segmentId: string) => {
      setEventConfig((prev) => {
        const next = { ...prev, activeSegmentId: segmentId };
        broadcastEvent('CONFIG_UPDATE', next);
        return next;
      });
      void persistPageantPatch({ activeSegmentId: segmentId });
      sounds.playTap();
    },
    [broadcastEvent, persistPageantPatch]
  );

  // Set Ranking System
  const setRankingSystem = useCallback(
    (system: RankingSystem) => {
      setEventConfig((prev) => {
        const next = { ...prev, rankingSystem: system };
        broadcastEvent('CONFIG_UPDATE', next);
        return next;
      });
      void persistPageantPatch({ rankingSystem: system });
      addAuditLog('RANKING_SYSTEM_CHANGED', `Ranking tabulation algorithm set to: ${system.toUpperCase()}`);
      sounds.playTap();
    },
    [addAuditLog, broadcastEvent, persistPageantPatch]
  );

  // Advance Competition Phase
  const advanceCompetitionPhase = useCallback(
    (phase: CompetitionPhase) => {
      setEventConfig((prev) => {
        const next = { ...prev, currentPhase: phase };
        broadcastEvent('CONFIG_UPDATE', next);
        return next;
      });
      void persistPageantPatch({ currentPhase: phase });

      if (phase === 'top5') {
        setContestants((prev) => {
          let femaleIdx = 0;
          let maleIdx = 0;
          const next = prev.map((c) => {
            const div = normalizeDivision(c.division);
            const rankSlot = div === 'male' ? maleIdx++ : femaleIdx++;
            return {
              ...c,
              division: div,
              status: (rankSlot < 5 ? 'finalist' : 'semi_finalist') as Contestant['status']
            };
          });
          if (authUser && isOnline) {
            next.forEach((c) => {
              const path = `pageants/${DEFAULT_PAGEANT_ID}/contestants/${c.id}`;
              void updateDoc(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'contestants', c.id), {
                status: c.status,
                updatedAt: serverTimestamp()
              }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, path));
            });
          }
          return next;
        });
      }

      addAuditLog('PHASE_ADVANCED', `Competition advanced to phase: ${phase.toUpperCase()}`);
      sounds.playFanfare();
    },
    [authUser, isOnline, addAuditLog, broadcastEvent, persistPageantPatch]
  );

  // Certify by Auditor
  const certifyAuditorResults = useCallback(
    (auditorName: string, signature: string) => {
      const now = new Date().toISOString();
      const safeSig = sanitizeSignature(signature) || 'AUDITOR_CERTIFIED';
      setEventConfig((prev) => {
        const next = {
          ...prev,
          auditorCertified: true,
          auditorSignature: safeSig,
          auditorCertifiedAt: now
        };
        broadcastEvent('CONFIG_UPDATE', next);
        return next;
      });
      void persistPageantPatch({
        auditorCertified: true,
        auditorSignature: safeSig,
        auditorCertifiedAt: now
      });
      addAuditLog(
        'AUDITOR_CERTIFIED',
        `Official Tabulation Results certified and sealed by External Auditor ${auditorName}. Signature: ${safeSig.slice(0, 14)}...`
      );
      sounds.playAuditStamp();
    },
    [addAuditLog, broadcastEvent, persistPageantPatch]
  );

  // Auditor Score Override
  const overrideScoreByAuditor = useCallback(
    (scoreId: string, newTotalScore: number, reason: string) => {
      const clampedTotal = Math.min(100, Math.max(0, newTotalScore));
      let updatedScoreObj: ScoreEntry | null = null;
      setScores((prev) => {
        const existing = prev.find((s) => s.id === scoreId);
        if (!existing) return prev;
        const updated: ScoreEntry = {
          ...existing,
          totalScore: clampedTotal,
          status: 'verified',
          remarks: `[AUDITOR OVERRIDE: ${reason}] ${existing.remarks || ''}`.slice(0, 1000)
        };
        updatedScoreObj = updated;
        const next = prev.map((s) => (s.id === scoreId ? updated : s));
        broadcastEvent('SCORE_UPDATE', updated);
        return next;
      });

      if (authUser && isOnline && updatedScoreObj) {
        const target = updatedScoreObj as ScoreEntry;
        const scorePath = `pageants/${DEFAULT_PAGEANT_ID}/scores/${scoreId}`;
        void updateDoc(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'scores', scoreId), {
          totalScore: target.totalScore,
          status: 'verified',
          remarks: target.remarks || '',
          updatedAt: serverTimestamp()
        }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, scorePath));
      }

      addAuditLog(
        'AUDITOR_OVERRIDE',
        `Auditor ${currentUser.name} executed score adjustment on ballot (${scoreId}) to ${clampedTotal.toFixed(2)}. Justification: ${reason}`
      );
      sounds.playAuditStamp();
    },
    [currentUser.name, authUser, isOnline, addAuditLog, broadcastEvent]
  );

  // Pageant Event Customization
  const updateEventConfig = useCallback(
    (updates: Partial<EventConfig>) => {
      const sanitizedUpdates: Record<string, unknown> = { ...updates };
      if (updates.organizerSignature !== undefined) {
        sanitizedUpdates.organizerSignature = sanitizeSignature(updates.organizerSignature);
      }
      if (updates.auditorSignature !== undefined) {
        sanitizedUpdates.auditorSignature = sanitizeSignature(updates.auditorSignature);
      }
      setEventConfig((prev) => {
        const next = { ...prev, ...updates };
        broadcastEvent('CONFIG_UPDATE', next);
        return next;
      });
      void persistPageantPatch(sanitizedUpdates);
      addAuditLog('PAGEANT_CONFIG_UPDATED', `Updated pageant configuration: ${Object.keys(updates).join(', ')}`);
      sounds.playTap();
    },
    [addAuditLog, broadcastEvent, persistPageantPatch]
  );

  const setJudgeCount = useCallback(
    (count: number) => {
      const clamped = Math.max(0, Math.min(100, count));
      setEventConfig((prev) => {
        const next = { ...prev, judgeCount: clamped };
        broadcastEvent('CONFIG_UPDATE', next);
        return next;
      });
      void persistPageantPatch({ judgeCount: clamped });
      addAuditLog('JUDGES_CONFIG_UPDATED', `Active judge count updated to ${clamped}.`);
      sounds.playTap();
    },
    [addAuditLog, broadcastEvent, persistPageantPatch]
  );

  const addJudge = useCallback(
    async (input: { name: string; title?: string; eventStage: EventStage; pin?: string }): Promise<User> => {
      const cleanName = input.name.trim().slice(0, 120) || 'Guest Judge';
      const stage = normalizeEventStage(input.eventStage);
      const stageExisting = users.filter(
        (u) => u.role === 'judge' && normalizeEventStage(u.eventStage) === stage
      );
      const maxNum = stageExisting.reduce((max, j) => Math.max(max, j.judgeNumber || 0), 0);
      const nextNum = Math.min(50, maxNum + 1);
      const stageLabel = stage === 'pre_pageant' ? 'Pre-Pageant' : 'Coronation';
      const judgeId = `judge_${stage === 'pre_pageant' ? 'pre' : 'coro'}_${Date.now()}`;
      const pin = (input.pin || String(1000 + Math.floor(Math.random() * 8999))).slice(0, 16);

      const newJudge: User = {
        id: judgeId,
        name: cleanName,
        role: 'judge',
        title: (input.title?.trim() || `${stageLabel} Judge ${nextNum}`).slice(0, 120),
        pin,
        avatar: makeInitials(cleanName),
        judgeNumber: nextNum,
        eventStage: stage
      };

      const updatedUsers = [...users, newJudge];
      setUsers(updatedUsers);
      try {
        localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(updatedUsers));
      } catch {}
      broadcastEvent('USERS_UPDATE', updatedUsers);

      const totalJudges = updatedUsers.filter((u) => u.role === 'judge').length;
      if (authUser) {
        setEventConfig((prev) => ({ ...prev, judgeCount: totalJudges }));
        void persistPageantPatch({ judgeCount: totalJudges });
      }

      if (cloudPageantExists && isOnline) {
        const ownerId = ownerIdRef.current || authUser?.uid;
        if (ownerId) {
          const judgePath = `pageants/${DEFAULT_PAGEANT_ID}/judges/${judgeId}`;
          try {
            await setDoc(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'judges', judgeId), {
              id: judgeId,
              pageantId: DEFAULT_PAGEANT_ID,
              ownerId,
              name: newJudge.name,
              title: newJudge.title,
              judgeNumber: nextNum,
              eventStage: stage,
              avatar: newJudge.avatar,
              pin: newJudge.pin,
              isPublished: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            });

            // Log self check-in cleanly to audit trail
            if (!authUser) {
              const logId = `log_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
              await setDoc(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'auditLogs', logId), {
                id: logId,
                pageantId: DEFAULT_PAGEANT_ID,
                ownerId,
                authorUid: `guest_${judgeId}`,
                timestamp: new Date().toISOString(),
                userId: judgeId,
                userName: newJudge.name,
                userRole: 'judge',
                action: 'JUDGE_LOGIN',
                details: `${newJudge.name} checked in as ${stageLabel} Judge #${nextNum}.`,
                hash: `0x${Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, '0')}`,
                createdAt: serverTimestamp()
              }).catch(() => {
                // Non-fatal if audit log write is offline/blocked
              });
            }
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, judgePath);
          }
        }
      }

      if (authUser) {
        addAuditLog(
          'JUDGES_CONFIG_UPDATED',
          `Added ${stageLabel} Judge #${nextNum}: ${newJudge.name}.`
        );
      }
      sounds.playTap();
      return newJudge;
    },
    [users, authUser, cloudPageantExists, isOnline, persistPageantPatch, addAuditLog, broadcastEvent]
  );

  const updateJudge = useCallback(
    (judgeId: string, updates: Partial<User>) => {
      setUsers((prev) => {
        const next = prev.map((u) => (u.id === judgeId ? { ...u, ...updates } : u));
        try {
          localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(next));
        } catch {}
        broadcastEvent('USERS_UPDATE', next);
        return next;
      });

      if (authUser && isOnline) {
        const judgePath = `pageants/${DEFAULT_PAGEANT_ID}/judges/${judgeId}`;
        const allowedPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (updates.name !== undefined) {
          allowedPatch.name = updates.name.slice(0, 120);
          allowedPatch.avatar = makeInitials(updates.name);
        }
        if (updates.title !== undefined) allowedPatch.title = updates.title.slice(0, 120);
        if (updates.judgeNumber !== undefined) allowedPatch.judgeNumber = updates.judgeNumber;
        if (updates.eventStage !== undefined) allowedPatch.eventStage = normalizeEventStage(updates.eventStage);
        if (updates.avatar !== undefined) allowedPatch.avatar = updates.avatar.slice(0, 10);
        if (updates.pin !== undefined) allowedPatch.pin = updates.pin.slice(0, 16);

        void updateDoc(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'judges', judgeId), allowedPatch).catch((err) =>
          handleFirestoreError(err, OperationType.UPDATE, judgePath)
        );
      }

      addAuditLog('JUDGES_CONFIG_UPDATED', `Updated credentials for ${updates.name || judgeId}`);
      sounds.playTap();
    },
    [authUser, isOnline, addAuditLog, broadcastEvent]
  );

  const deleteJudge = useCallback(
    (judgeId: string) => {
      const target = users.find((u) => u.id === judgeId);
      const nextUsers = users.filter((u) => u.id !== judgeId);
      setUsers(nextUsers);
      try {
        localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(nextUsers));
      } catch {}
      broadcastEvent('USERS_UPDATE', nextUsers);

      const totalJudges = nextUsers.filter((u) => u.role === 'judge').length;
      if (authUser) {
        setEventConfig((prev) => ({ ...prev, judgeCount: totalJudges }));
        void persistPageantPatch({ judgeCount: totalJudges });
      }

      if (currentUser.id === judgeId) {
        const fallback = nextUsers.find((u) => u.role === 'judge') || nextUsers[0];
        if (fallback) setCurrentUser(fallback);
      }

      if (authUser && isOnline) {
        const judgePath = `pageants/${DEFAULT_PAGEANT_ID}/judges/${judgeId}`;
        void deleteDoc(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'judges', judgeId)).catch((err) =>
          handleFirestoreError(err, OperationType.DELETE, judgePath)
        );
      }

      addAuditLog('JUDGES_CONFIG_UPDATED', `Removed judge ${target?.name || judgeId}.`);
      sounds.playTap();
    },
    [users, authUser, isOnline, currentUser.id, persistPageantPatch, addAuditLog, broadcastEvent]
  );

  // Contestant CRUD
  const addContestant = useCallback(
    (data: Omit<Contestant, 'id'>) => {
      const newContestant: Contestant = {
        ...data,
        division: normalizeDivision(data.division),
        age: Math.min(99, Math.max(15, Number(data.age) || 20)),
        photoUrl: sanitizePhotoUrl(data.photoUrl),
        id: `c_${Date.now()}`
      };
      setContestants((prev) => [...prev, newContestant]);

      if (authUser && isOnline) {
        const cPath = `pageants/${DEFAULT_PAGEANT_ID}/contestants/${newContestant.id}`;
        const ownerId = ownerIdRef.current || authUser.uid;
        void setDoc(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'contestants', newContestant.id), {
          id: newContestant.id,
          pageantId: DEFAULT_PAGEANT_ID,
          ownerId,
          number: newContestant.number,
          name: newContestant.name.slice(0, 120),
          representing: newContestant.representing.slice(0, 120),
          age: newContestant.age,
          height: (newContestant.height || '').slice(0, 20),
          hometown: (newContestant.hometown || '').slice(0, 120),
          advocacy: (newContestant.advocacy || '').slice(0, 500),
          photoUrl: newContestant.photoUrl,
          status: newContestant.status,
          division: newContestant.division,
          specialAwards: Array.isArray(newContestant.specialAwards)
            ? newContestant.specialAwards.slice(0, 10)
            : [],
          isPublished: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        }).catch((err) => handleFirestoreError(err, OperationType.CREATE, cPath));
      }

      addAuditLog(
        'CONTESTANT_ADDED',
        `Added ${newContestant.division === 'male' ? 'Male' : 'Female'} candidate #${newContestant.number} - ${newContestant.name} (${newContestant.representing})`
      );
      sounds.playTap();
    },
    [authUser, isOnline, addAuditLog]
  );

  const updateContestant = useCallback(
    (id: string, updates: Partial<Contestant>) => {
      const sanitized: Partial<Contestant> = { ...updates };
      if (updates.age !== undefined) {
        sanitized.age = Math.min(99, Math.max(15, Number(updates.age) || 20));
      }
      if (updates.photoUrl !== undefined) {
        sanitized.photoUrl = sanitizePhotoUrl(updates.photoUrl);
      }

      setContestants((prev) => prev.map((c) => (c.id === id ? { ...c, ...sanitized } : c)));

      if (authUser && isOnline) {
        const cPath = `pageants/${DEFAULT_PAGEANT_ID}/contestants/${id}`;
        const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (sanitized.number !== undefined) patch.number = sanitized.number;
        if (sanitized.name !== undefined) patch.name = sanitized.name.slice(0, 120);
        if (sanitized.representing !== undefined) patch.representing = sanitized.representing.slice(0, 120);
        if (sanitized.age !== undefined) patch.age = sanitized.age;
        if (sanitized.height !== undefined) patch.height = sanitized.height.slice(0, 20);
        if (sanitized.hometown !== undefined) patch.hometown = sanitized.hometown.slice(0, 120);
        if (sanitized.advocacy !== undefined) patch.advocacy = sanitized.advocacy.slice(0, 500);
        if (sanitized.photoUrl !== undefined) patch.photoUrl = sanitized.photoUrl;
        if (sanitized.status !== undefined) patch.status = sanitized.status;
        if (sanitized.division !== undefined) patch.division = normalizeDivision(sanitized.division);
        if (sanitized.specialAwards !== undefined) patch.specialAwards = sanitized.specialAwards.slice(0, 10);

        void updateDoc(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'contestants', id), patch).catch((err) =>
          handleFirestoreError(err, OperationType.UPDATE, cPath)
        );
      }

      addAuditLog('CONTESTANT_UPDATED', `Updated candidate details for ${updates.name || id}`);
      sounds.playTap();
    },
    [authUser, isOnline, addAuditLog]
  );

  const deleteContestant = useCallback(
    (id: string) => {
      const found = contestants.find((c) => c.id === id);
      const relatedScores = scores.filter((s) => s.contestantId === id);

      setContestants((prev) => prev.filter((c) => c.id !== id));
      setScores((prev) => prev.filter((s) => s.contestantId !== id));

      if (authUser && isOnline) {
        const cPath = `pageants/${DEFAULT_PAGEANT_ID}/contestants/${id}`;
        void deleteDoc(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'contestants', id)).catch((err) =>
          handleFirestoreError(err, OperationType.DELETE, cPath)
        );
        relatedScores.forEach((s) => {
          const sPath = `pageants/${DEFAULT_PAGEANT_ID}/scores/${s.id}`;
          void deleteDoc(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'scores', s.id)).catch((err) =>
            handleFirestoreError(err, OperationType.DELETE, sPath)
          );
        });
      }

      addAuditLog('CONTESTANT_DELETED', `Removed candidate #${found?.number} (${found?.name})`);
      sounds.playTap();
    },
    [contestants, scores, authUser, isOnline, addAuditLog]
  );

  const addSegment = useCallback(
    (input: {
      name: string;
      subtitle?: string;
      eventStage: EventStage;
      weight: number;
      phase?: CompetitionPhase;
      criteria?: Criterion[];
    }): Segment => {
      const stage = normalizeEventStage(input.eventStage);
      const id = `seg_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const trimmedName = (input.name.trim() || 'New Competition Category').slice(0, 100);
      const trimmedSubtitle = (
        input.subtitle?.trim() ||
        `${stage === 'pre_pageant' ? 'Pre-Pageant' : 'Coronation'} · Custom Scoring Category`
      ).slice(0, 200);
      const safeWeight = Math.min(100, Math.max(0, Number.isFinite(input.weight) ? input.weight : 0));
      const safePhase: CompetitionPhase = input.phase || 'preliminaries';
      const defaultCriteria: Criterion[] = [
        {
          id: `crit_${id}_1`,
          name: 'Stage Presence & Poise',
          description: 'Confidence, posture, grace, and overall command of the stage',
          weight: 40,
          minScore: 60,
          maxScore: 100,
          step: 0.5
        },
        {
          id: `crit_${id}_2`,
          name: 'Execution & Confidence',
          description: 'Preparation, presentation quality, and composure',
          weight: 35,
          minScore: 60,
          maxScore: 100,
          step: 0.5
        },
        {
          id: `crit_${id}_3`,
          name: 'Overall Impact',
          description: 'Audience engagement, charm, and lasting impression',
          weight: 25,
          minScore: 60,
          maxScore: 100,
          step: 0.5
        }
      ];
      const safeCriteria =
        Array.isArray(input.criteria) && input.criteria.length > 0
          ? input.criteria.slice(0, 10).map((c, idx) => ({
              ...c,
              id: c.id || `crit_${id}_${idx + 1}`,
              name: c.name.trim() || `Criterion ${idx + 1}`,
              description: c.description || '',
              weight: Math.min(100, Math.max(0, Number(c.weight) || 0)),
              minScore: Number.isFinite(c.minScore) ? c.minScore : 60,
              maxScore: Number.isFinite(c.maxScore) ? c.maxScore : 100,
              step: Number.isFinite(c.step) && c.step > 0 ? c.step : 0.5
            }))
          : defaultCriteria;

      const newSegment: Segment = {
        id,
        name: trimmedName,
        subtitle: trimmedSubtitle,
        weight: safeWeight,
        isLocked: false,
        phase: safePhase,
        eventStage: stage,
        criteria: safeCriteria
      };

      const nextOrder = segments.length;
      setSegments((prev) => {
        const next = [...prev, newSegment];
        broadcastEvent('SEGMENTS_UPDATE', next);
        return next;
      });

      if (authUser && isOnline && (isBootstrappedAdmin || ownerIdRef.current === authUser.uid)) {
        const targetOwnerId = ownerIdRef.current || authUser.uid;
        const segPath = `pageants/${DEFAULT_PAGEANT_ID}/segments/${id}`;
        void setDoc(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'segments', id), {
          id: newSegment.id,
          pageantId: DEFAULT_PAGEANT_ID,
          ownerId: targetOwnerId,
          name: newSegment.name,
          subtitle: newSegment.subtitle,
          weight: newSegment.weight,
          isLocked: false,
          phase: newSegment.phase,
          eventStage: stage,
          order: nextOrder,
          criteria: newSegment.criteria,
          isPublished: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        }).catch((err) => handleFirestoreError(err, OperationType.CREATE, segPath));
      }

      addAuditLog(
        'PAGEANT_CONFIG_UPDATED',
        `Added ${stage === 'pre_pageant' ? 'Pre-Pageant' : 'Coronation'} segment: ${newSegment.name} (${newSegment.weight}%).`
      );
      sounds.playTap();
      return newSegment;
    },
    [segments.length, authUser, isOnline, isBootstrappedAdmin, broadcastEvent, addAuditLog]
  );

  const updateSegment = useCallback(
    (segmentId: string, updates: Partial<Segment>) => {
      setSegments((prev) => {
        const next = prev.map((s) => (s.id === segmentId ? { ...s, ...updates } : s));
        broadcastEvent('SEGMENTS_UPDATE', next);
        return next;
      });

      if (authUser && isOnline) {
        const segPath = `pageants/${DEFAULT_PAGEANT_ID}/segments/${segmentId}`;
        const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (updates.name !== undefined) patch.name = updates.name.slice(0, 100);
        if (updates.subtitle !== undefined) patch.subtitle = updates.subtitle.slice(0, 200);
        if (updates.weight !== undefined) patch.weight = Math.min(100, Math.max(0, updates.weight));
        if (updates.isLocked !== undefined) patch.isLocked = updates.isLocked;
        if (updates.phase !== undefined) patch.phase = updates.phase;
        if (updates.eventStage !== undefined) patch.eventStage = normalizeEventStage(updates.eventStage);
        if (updates.criteria !== undefined) patch.criteria = updates.criteria.slice(0, 10);
        if (updates.applicableContestantCount !== undefined) {
          patch.applicableContestantCount = updates.applicableContestantCount;
        }
        void updateDoc(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'segments', segmentId), patch).catch((err) =>
          handleFirestoreError(err, OperationType.UPDATE, segPath)
        );
      }

      sounds.playTap();
    },
    [authUser, isOnline, broadcastEvent]
  );

  const deleteSegment = useCallback(
    (segmentId: string) => {
      if (segments.length <= 1) return;
      const target = segments.find((s) => s.id === segmentId);
      const remaining = segments.filter((s) => s.id !== segmentId);
      if (remaining.length === 0) return;

      const needsActiveSwitch = eventConfig.activeSegmentId === segmentId;
      const fallbackActiveId = remaining[0].id;

      setSegments(remaining);
      setScores((prev) => prev.filter((sc) => sc.segmentId !== segmentId));
      broadcastEvent('SEGMENTS_UPDATE', remaining);

      if (needsActiveSwitch) {
        setEventConfig((prev) => {
          const next = { ...prev, activeSegmentId: fallbackActiveId };
          broadcastEvent('CONFIG_UPDATE', next);
          return next;
        });
      }

      if (authUser && isOnline && (isBootstrappedAdmin || ownerIdRef.current === authUser.uid)) {
        const segPath = `pageants/${DEFAULT_PAGEANT_ID}/segments/${segmentId}`;
        void (async () => {
          try {
            const scoresQuery = query(
              collection(db, 'pageants', DEFAULT_PAGEANT_ID, 'scores'),
              where('segmentId', '==', segmentId)
            );
            const scoresSnap = await getDocs(scoresQuery);
            const refsToDelete = [
              doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'segments', segmentId),
              ...scoresSnap.docs.map((d) => d.ref)
            ];
            const CHUNK_SIZE = 400;
            for (let i = 0; i < refsToDelete.length; i += CHUNK_SIZE) {
              const batch = writeBatch(db);
              refsToDelete.slice(i, i + CHUNK_SIZE).forEach((ref) => batch.delete(ref));
              await batch.commit();
            }
            if (needsActiveSwitch) {
              await updateDoc(doc(db, 'pageants', DEFAULT_PAGEANT_ID), {
                activeSegmentId: fallbackActiveId,
                updatedAt: serverTimestamp()
              });
            }
          } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, segPath);
          }
        })();
      }

      addAuditLog(
        'PAGEANT_CONFIG_UPDATED',
        `Deleted segment: ${target?.name || segmentId}.`
      );
      sounds.playTap();
    },
    [segments, eventConfig.activeSegmentId, authUser, isOnline, isBootstrappedAdmin, broadcastEvent, addAuditLog]
  );

  // One-click preset loader for the official Pre-Pageant (35%) & Coronation (65%) 9-category structure
  const applyPrePageantCoronationTemplate = useCallback(async () => {
    const freshSegments = initialSegments.map((s) => ({
      ...s,
      isLocked: false
    }));
    const firstActiveId = freshSegments[0].id;

    setSegments(freshSegments);
    setScores([]);
    setEventConfig((prev) => {
      const next = { ...prev, activeSegmentId: firstActiveId };
      broadcastEvent('CONFIG_UPDATE', next);
      return next;
    });
    broadcastEvent('SEGMENTS_UPDATE', freshSegments);

    if (authUser && isOnline && (isBootstrappedAdmin || ownerIdRef.current === authUser.uid)) {
      const targetOwnerId = ownerIdRef.current || authUser.uid;
      try {
        const [scoresSnap, segmentsSnap] = await Promise.all([
          getDocs(collection(db, 'pageants', DEFAULT_PAGEANT_ID, 'scores')),
          getDocs(collection(db, 'pageants', DEFAULT_PAGEANT_ID, 'segments'))
        ]);

        const CHUNK_SIZE = 400;
        const refsToDelete = [
          ...scoresSnap.docs.map((d) => d.ref),
          ...segmentsSnap.docs.map((d) => d.ref)
        ];
        for (let i = 0; i < refsToDelete.length; i += CHUNK_SIZE) {
          const delBatch = writeBatch(db);
          refsToDelete.slice(i, i + CHUNK_SIZE).forEach((ref) => delBatch.delete(ref));
          await delBatch.commit();
        }

        const segBatch = writeBatch(db);
        freshSegments.forEach((seg, idx) => {
          const segPayload: Record<string, unknown> = {
            id: seg.id,
            pageantId: DEFAULT_PAGEANT_ID,
            ownerId: targetOwnerId,
            name: seg.name,
            subtitle: seg.subtitle,
            weight: seg.weight,
            isLocked: false,
            phase: seg.phase,
            eventStage: normalizeEventStage(seg.eventStage),
            order: idx,
            criteria: seg.criteria,
            isPublished: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          };
          if (typeof seg.applicableContestantCount === 'number') {
            segPayload.applicableContestantCount = seg.applicableContestantCount;
          }
          segBatch.set(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'segments', seg.id), segPayload);
        });
        await segBatch.commit();

        await updateDoc(doc(db, 'pageants', DEFAULT_PAGEANT_ID), {
          activeSegmentId: firstActiveId,
          updatedAt: serverTimestamp()
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `pageants/${DEFAULT_PAGEANT_ID}/segments_template`);
      }
    }

    addAuditLog(
      'PAGEANT_CONFIG_UPDATED',
      'Applied official Pre-Pageant (35%) & Coronation (65%) 9-category template.'
    );
    sounds.playAuditStamp();
  }, [authUser, isOnline, isBootstrappedAdmin, addAuditLog, broadcastEvent]);

  // Reset demo data (local + Firestore when signed in as owner/admin)
  const resetDemoData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEYS.CONFIG);
    localStorage.removeItem(STORAGE_KEYS.CONTESTANTS);
    localStorage.removeItem(STORAGE_KEYS.SEGMENTS);
    localStorage.removeItem(STORAGE_KEYS.SCORES);
    localStorage.removeItem(STORAGE_KEYS.AUDIT);
    localStorage.removeItem(STORAGE_KEYS.OFFLINE);
    localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    localStorage.removeItem(STORAGE_KEYS.USERS);

    setEventConfig(initialConfig);
    setContestants(initialContestants);
    setSegments(initialSegments);
    setScores(generateInitialScores());
    setAuditLogs(initialAuditLogs);
    setOfflineQueue([]);
    setUsers(initialUsers);
    setCurrentUser(
      initialUsers.find((u) => u.role === 'judge' && u.eventStage !== 'pre_pageant') ||
        initialUsers.find((u) => u.role === 'judge') ||
        initialUsers[0]
    );

    if (authUser && isOnline && (isBootstrappedAdmin || ownerIdRef.current === authUser.uid)) {
      const targetOwnerId = ownerIdRef.current || authUser.uid;
      void (async () => {
        try {
          const [scoresSnap, contestantsSnap, judgesSnap, segmentsSnap] = await Promise.all([
            getDocs(collection(db, 'pageants', DEFAULT_PAGEANT_ID, 'scores')),
            getDocs(collection(db, 'pageants', DEFAULT_PAGEANT_ID, 'contestants')),
            getDocs(collection(db, 'pageants', DEFAULT_PAGEANT_ID, 'judges')),
            getDocs(collection(db, 'pageants', DEFAULT_PAGEANT_ID, 'segments'))
          ]);
          const CHUNK_SIZE = 400;
          const refsToDelete = [
            ...scoresSnap.docs.map((d) => d.ref),
            ...contestantsSnap.docs.map((d) => d.ref),
            ...judgesSnap.docs.map((d) => d.ref),
            ...segmentsSnap.docs.map((d) => d.ref)
          ];
          for (let i = 0; i < refsToDelete.length; i += CHUNK_SIZE) {
            const delBatch = writeBatch(db);
            refsToDelete.slice(i, i + CHUNK_SIZE).forEach((ref) => delBatch.delete(ref));
            await delBatch.commit();
          }

          await updateDoc(doc(db, 'pageants', DEFAULT_PAGEANT_ID), {
            eventName: initialConfig.eventName,
            edition: initialConfig.edition,
            venue: initialConfig.venue,
            date: initialConfig.date,
            hostCity: initialConfig.hostCity,
            sanctioningBody: initialConfig.sanctioningBody,
            activeSegmentId: initialConfig.activeSegmentId,
            currentPhase: initialConfig.currentPhase,
            rankingSystem: initialConfig.rankingSystem,
            allowSelfUnlocking: initialConfig.allowSelfUnlocking,
            auditorCertified: initialConfig.auditorCertified,
            judgeCount: initialConfig.judgeCount,
            isPublished: true,
            updatedAt: serverTimestamp()
          });

          const restoreBatch1 = writeBatch(db);
          initialUsers
            .filter((u) => u.role === 'judge')
            .forEach((j) => {
              restoreBatch1.set(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'judges', j.id), {
                id: j.id,
                pageantId: DEFAULT_PAGEANT_ID,
                ownerId: targetOwnerId,
                name: j.name,
                title: j.title || '',
                judgeNumber: j.judgeNumber || 1,
                eventStage: normalizeEventStage(j.eventStage),
                avatar: j.avatar || makeInitials(j.name),
                pin: j.pin || '1000',
                isPublished: true,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
              });
            });

          initialSegments.forEach((seg, idx) => {
            const segPayload: Record<string, unknown> = {
              id: seg.id,
              pageantId: DEFAULT_PAGEANT_ID,
              ownerId: targetOwnerId,
              name: seg.name,
              subtitle: seg.subtitle,
              weight: seg.weight,
              isLocked: seg.isLocked,
              phase: seg.phase,
              eventStage: normalizeEventStage(seg.eventStage),
              order: idx,
              criteria: seg.criteria,
              isPublished: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            };
            if (typeof seg.applicableContestantCount === 'number') {
              segPayload.applicableContestantCount = seg.applicableContestantCount;
            }
            restoreBatch1.set(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'segments', seg.id), segPayload);
          });

          initialContestants.forEach((c) => {
            restoreBatch1.set(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'contestants', c.id), {
              id: c.id,
              pageantId: DEFAULT_PAGEANT_ID,
              ownerId: targetOwnerId,
              number: c.number,
              name: c.name,
              representing: c.representing,
              age: Math.min(99, Math.max(15, c.age)),
              height: c.height || '',
              hometown: c.hometown || '',
              advocacy: c.advocacy || '',
              photoUrl: sanitizePhotoUrl(c.photoUrl),
              status: c.status,
              division: normalizeDivision(c.division),
              specialAwards: Array.isArray(c.specialAwards) ? c.specialAwards.slice(0, 10) : [],
              isPublished: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            });
          });

          const resetLogId = `log_reset_${Date.now()}`;
          restoreBatch1.set(doc(db, 'pageants', DEFAULT_PAGEANT_ID, 'auditLogs', resetLogId), {
            id: resetLogId,
            pageantId: DEFAULT_PAGEANT_ID,
            ownerId: targetOwnerId,
            authorUid: authUser.uid,
            timestamp: new Date().toISOString(),
            userId: currentUser.id,
            userName: currentUser.name,
            userRole: currentUser.role,
            action: 'PAGEANT_CONFIG_UPDATED',
            details: 'Factory reset executed on pageant roster, segments, and initial ballots.',
            hash: `0x${Math.floor(Math.random() * 0xffffffff).toString(16)}`,
            createdAt: serverTimestamp()
          });
          await restoreBatch1.commit();

          const restoreScores = generateInitialScores();
          await commitScoreBatches(restoreScores, targetOwnerId, authUser.uid);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `pageants/${DEFAULT_PAGEANT_ID}/reset`);
        }
      })();
    }

    sounds.playTap();
  }, [authUser, isOnline, isBootstrappedAdmin, currentUser, commitScoreBatches]);

  // Judges are dynamically determined by who has logged/registered for Pre-Pageant & Coronation
  const prePageantJudges = useMemo(
    () =>
      users
        .filter((u) => u.role === 'judge' && normalizeEventStage(u.eventStage) === 'pre_pageant')
        .sort((a, b) => (a.judgeNumber || 99) - (b.judgeNumber || 99)),
    [users]
  );

  const coronationJudges = useMemo(
    () =>
      users
        .filter((u) => u.role === 'judge' && normalizeEventStage(u.eventStage) === 'coronation')
        .sort((a, b) => (a.judgeNumber || 99) - (b.judgeNumber || 99)),
    [users]
  );

  const judges = useMemo(
    () => [...prePageantJudges, ...coronationJudges],
    [prePageantJudges, coronationJudges]
  );

  const activeSegment = useMemo(
    () => segments.find((s) => s.id === eventConfig.activeSegmentId) || segments[0],
    [segments, eventConfig.activeSegmentId]
  );

  // TABULATION ENGINE CALCULATION (Female & Male scored and ranked individually)
  const femaleRankings = useMemo<TabulationSummaryRow[]>(() => {
    const femaleContestants = contestants.filter((c) => normalizeDivision(c.division) === 'female');
    return computeDivisionRankings(
      femaleContestants,
      segments,
      scores,
      prePageantJudges,
      coronationJudges,
      eventConfig.rankingSystem
    );
  }, [contestants, segments, scores, prePageantJudges, coronationJudges, eventConfig.rankingSystem]);

  const maleRankings = useMemo<TabulationSummaryRow[]>(() => {
    const maleContestants = contestants.filter((c) => normalizeDivision(c.division) === 'male');
    return computeDivisionRankings(
      maleContestants,
      segments,
      scores,
      prePageantJudges,
      coronationJudges,
      eventConfig.rankingSystem
    );
  }, [contestants, segments, scores, prePageantJudges, coronationJudges, eventConfig.rankingSystem]);

  const tabulationRankings = useMemo<TabulationSummaryRow[]>(() => {
    if (activeDivision === 'male') return maleRankings;
    if (activeDivision === 'female') return femaleRankings;
    return [...femaleRankings, ...maleRankings].sort((a, b) => {
      const diff = b.totalWeightedScore - a.totalWeightedScore;
      if (Math.abs(diff) > 0.0001) return diff;
      return a.contestant.number - b.contestant.number;
    });
  }, [activeDivision, femaleRankings, maleRankings]);

  return (
    <PageantContext.Provider
      value={{
        authUser,
        authReady,
        authError,
        isBootstrappedAdmin,
        isOrganizerAuthenticated: Boolean(authUser),
        cloudSyncEnabled: cloudPageantExists,
        cloudPageantExists,
        isCloudLoading,
        demoBypass,
        setDemoBypass,
        signInWithGoogle,
        signOutUser,
        clearAuthError,
        currentUser,
        setCurrentUser: setCurrentUserSafe,
        users,
        contestants,
        segments,
        scores,
        eventConfig,
        auditLogs,
        offlineQueue,
        isOnline,
        isSimulatedOffline,
        setIsSimulatedOffline,
        soundMuted,
        setSoundMuted,
        activeView,
        setActiveView,
        updateEventConfig,
        setJudgeCount,
        addJudge,
        updateJudge,
        deleteJudge,
        deleteContestant,
        addSegment,
        updateSegment,
        deleteSegment,
        allUsers: users,
        submitJudgeScore,
        syncOfflineQueue,
        toggleSegmentLock,
        setActiveSegment,
        setRankingSystem,
        advanceCompetitionPhase,
        certifyAuditorResults,
        overrideScoreByAuditor,
        addContestant,
        updateContestant,
        applyPrePageantCoronationTemplate,
        resetDemoData,
        activeDivision,
        setActiveDivision,
        tabulationRankings,
        femaleRankings,
        maleRankings,
        activeSegment,
        judges,
        prePageantJudges,
        coronationJudges,
        hasPendingOfflineScores: offlineQueue.length > 0
      }}
    >
      {children}
    </PageantContext.Provider>
  );
};

export const usePageant = () => {
  const context = useContext(PageantContext);
  if (!context) {
    throw new Error('usePageant must be used within a PageantProvider');
  }
  return context;
};
