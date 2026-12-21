import { Contestant, Segment, User, EventConfig, ScoreEntry, AuditLogEntry } from '../types/pageant';
import elenaImg from '../assets/images/contestant_elena_solis_1794473278783.jpg';
import mayaImg from '../assets/images/contestant_maya_chen_1794473278965.jpg';
import amaraImg from '../assets/images/contestant_amara_okoro_1794473279566.jpg';
import sofiaImg from '../assets/images/contestant_sofia_martinez_1794473279479.jpg';

export const initialConfig: EventConfig = {
  eventName: 'Miss Celestial Global 2026',
  edition: '75th Diamond Anniversary Coronation',
  venue: 'Crown Grand Theatre, Venetian Palace',
  date: 'November 12, 2026',
  hostCity: 'Las Vegas, Nevada',
  sanctioningBody: 'International Pageant Standards & Tabulation Scrutiny Board',
  activeSegmentId: 'seg_final_qa',
  currentPhase: 'top5',
  rankingSystem: 'weighted_average',
  allowSelfUnlocking: false,
  auditorCertified: false,
  judgeCount: 7,
};

export const initialUsers: User[] = [
  {
    id: 'user_admin',
    name: 'Victoria Sterling',
    role: 'admin',
    title: 'Head Tabulator & Pageant Director',
    pin: '1234',
    avatar: 'VS'
  },
  {
    id: 'user_auditor',
    name: 'Arthur Pendelton, CPA',
    role: 'auditor',
    title: 'Head Scrutineer & External Auditor',
    pin: '7777',
    avatar: 'AP'
  },
  {
    id: 'user_pre_judge_1',
    name: 'Elena Rostova',
    role: 'judge',
    title: 'Pre-Pageant Judge 1 · Runway Director',
    pin: '1001',
    judgeNumber: 1,
    eventStage: 'pre_pageant',
    avatar: 'ER'
  },
  {
    id: 'user_pre_judge_2',
    name: 'Marcus Vance, Ph.D.',
    role: 'judge',
    title: 'Pre-Pageant Judge 2 · Communications Specialist',
    pin: '1002',
    judgeNumber: 2,
    eventStage: 'pre_pageant',
    avatar: 'MV'
  },
  {
    id: 'user_coro_judge_1',
    name: 'Sophia Laurent',
    role: 'judge',
    title: 'Coronation Judge 1 · Former Finalist',
    pin: '2001',
    judgeNumber: 1,
    eventStage: 'coronation',
    avatar: 'SL'
  },
  {
    id: 'user_coro_judge_2',
    name: 'David K. Sterling',
    role: 'judge',
    title: 'Coronation Judge 2 · Broadcast Journalist',
    pin: '2002',
    judgeNumber: 2,
    eventStage: 'coronation',
    avatar: 'DS'
  },
  {
    id: 'user_coro_judge_3',
    name: 'Alicia Morales',
    role: 'judge',
    title: 'Coronation Judge 3 · Performing Arts Executive',
    pin: '2003',
    judgeNumber: 3,
    eventStage: 'coronation',
    avatar: 'AM'
  },
  {
    id: 'user_coro_judge_4',
    name: 'Gabriel Reyes',
    role: 'judge',
    title: 'Coronation Judge 4 · Couture Designer',
    pin: '2004',
    judgeNumber: 4,
    eventStage: 'coronation',
    avatar: 'GR'
  },
  {
    id: 'user_coro_judge_5',
    name: 'Claire Beaumont',
    role: 'judge',
    title: 'Coronation Judge 5 · International Pageant Chair',
    pin: '2005',
    judgeNumber: 5,
    eventStage: 'coronation',
    avatar: 'CB'
  },
  {
    id: 'user_emcee',
    name: 'Jonathan Cross',
    role: 'emcee',
    title: 'Stage Host & Master of Ceremonies',
    pin: '9999',
    avatar: 'JC'
  }
];

export const initialContestants: Contestant[] = [
  {
    id: 'c_01',
    number: 1,
    name: 'Elena Solis',
    representing: 'Georgia',
    division: 'female',
    age: 24,
    height: "5'9\"",
    hometown: 'Atlanta, GA',
    advocacy: 'Pediatric Healthcare & Mental Wellness in Underfunded Communities',
    photoUrl: elenaImg,
    status: 'finalist',
    specialAwards: ['Best in Swimwear']
  },
  {
    id: 'c_02',
    number: 2,
    name: 'Maya Chen',
    representing: 'California',
    division: 'female',
    age: 23,
    height: "5'8\"",
    hometown: 'San Francisco, CA',
    advocacy: 'Empowering Young Women in STEM & Clean Ocean Technologies',
    photoUrl: mayaImg,
    status: 'finalist',
    specialAwards: ['Miss Photogenic']
  },
  {
    id: 'c_03',
    number: 3,
    name: 'Amara Okoro',
    representing: 'Texas',
    division: 'female',
    age: 25,
    height: "5'10\"",
    hometown: 'Houston, TX',
    advocacy: 'Sustainable Agriculture & Girls Education Infrastructure',
    photoUrl: amaraImg,
    status: 'finalist',
    specialAwards: ['Best in Evening Gown']
  },
  {
    id: 'c_04',
    number: 4,
    name: 'Sofia Martinez',
    representing: 'Florida',
    division: 'female',
    age: 26,
    height: "5'9\"",
    hometown: 'Miami, FL',
    advocacy: 'Cultural Heritage Preservation & Youth Arts Mentorship',
    photoUrl: sofiaImg,
    status: 'finalist',
    specialAwards: ['Miss Congeniality']
  },
  {
    id: 'c_05',
    number: 5,
    name: 'Chloe Vance',
    representing: 'New York',
    division: 'female',
    age: 24,
    height: "5'11\"",
    hometown: 'New York, NY',
    advocacy: 'Literacy for Incarcerated Youths & Restorative Justice',
    photoUrl: '',
    status: 'finalist'
  },
  {
    id: 'c_06',
    number: 6,
    name: 'Isabella Rossi',
    representing: 'Illinois',
    division: 'female',
    age: 22,
    height: "5'7\"",
    hometown: 'Chicago, IL',
    advocacy: 'Cardiovascular Health & Youth Athletic Subsidies',
    photoUrl: '',
    status: 'semi_finalist'
  },
  {
    id: 'c_07',
    number: 7,
    name: 'Nicole Sterling',
    representing: 'Washington',
    division: 'female',
    age: 25,
    height: "5'8\"",
    hometown: 'Seattle, WA',
    advocacy: 'Renewable Clean Energy Access for Rural Districts',
    photoUrl: '',
    status: 'semi_finalist'
  },
  {
    id: 'c_08',
    number: 8,
    name: 'Victoria Laurent',
    representing: 'Hawaii',
    division: 'female',
    age: 23,
    height: "5'9\"",
    hometown: 'Honolulu, HI',
    advocacy: 'Coral Reef Conservation & Indigenous Marine Knowledge',
    photoUrl: '',
    status: 'semi_finalist'
  },
  {
    id: 'm_01',
    number: 1,
    name: 'Mateo Alvarez',
    representing: 'California',
    division: 'male',
    age: 25,
    height: "6'1\"",
    hometown: 'San Diego, CA',
    advocacy: 'Youth Sports Accessibility & Mental Resilience Programs',
    photoUrl: '',
    status: 'finalist',
    specialAwards: ['Best in Formal Wear']
  },
  {
    id: 'm_02',
    number: 2,
    name: 'Liam Carter',
    representing: 'Texas',
    division: 'male',
    age: 26,
    height: "6'2\"",
    hometown: 'Austin, TX',
    advocacy: 'Clean Water Engineering & Rural Community Infrastructure',
    photoUrl: '',
    status: 'finalist',
    specialAwards: ['Mr. Photogenic']
  },
  {
    id: 'm_03',
    number: 3,
    name: 'Kenji Takahashi',
    representing: 'Washington',
    division: 'male',
    age: 24,
    height: "6'0\"",
    hometown: 'Seattle, WA',
    advocacy: 'Digital Literacy & Tech Scholarships for First-Gen Students',
    photoUrl: '',
    status: 'finalist',
    specialAwards: ['Mr. Congeniality']
  },
  {
    id: 'm_04',
    number: 4,
    name: 'Gabriel Santos',
    representing: 'New York',
    division: 'male',
    age: 25,
    height: "6'1\"",
    hometown: 'Brooklyn, NY',
    advocacy: 'Urban Music Education & Youth Creative Mentorship',
    photoUrl: '',
    status: 'finalist'
  }
];

export const initialSegments: Segment[] = [
  // PRE-PAGEANT (35% Total)
  {
    id: 'seg_casual_wear',
    name: 'Casual Wear Competition',
    subtitle: 'Pre-Pageant · Everyday Style, Confidence & Projection',
    weight: 10,
    isLocked: true,
    phase: 'preliminaries',
    eventStage: 'pre_pageant',
    criteria: [
      { id: 'crit_cw_1', name: 'Style & Outfit Suitability', description: 'Personal styling, appropriateness, and visual harmony', weight: 35, minScore: 60, maxScore: 100, step: 0.5 },
      { id: 'crit_cw_2', name: 'Poise & Runway Walk', description: 'Natural confidence, stride, posture, and pacing', weight: 35, minScore: 60, maxScore: 100, step: 0.5 },
      { id: 'crit_cw_3', name: 'Charisma & Audience Appeal', description: 'Warmth, smile, eye contact, and stage engagement', weight: 30, minScore: 60, maxScore: 100, step: 0.5 }
    ]
  },
  {
    id: 'seg_advocacy',
    name: 'Advocacy / Ambassador of Purpose',
    subtitle: 'Pre-Pageant · Social Impact, Conviction & Leadership',
    weight: 5,
    isLocked: true,
    phase: 'preliminaries',
    eventStage: 'pre_pageant',
    criteria: [
      { id: 'crit_ad_1', name: 'Substance & Relevance', description: 'Depth of cause and measurable community impact proposal', weight: 40, minScore: 60, maxScore: 100, step: 0.5 },
      { id: 'crit_ad_2', name: 'Articulation & Delivery', description: 'Vocal modulation, clarity, cadence, and conviction', weight: 35, minScore: 60, maxScore: 100, step: 0.5 },
      { id: 'crit_ad_3', name: 'Emotional Authenticity', description: 'Genuine personal connection and ambassador readiness', weight: 25, minScore: 60, maxScore: 100, step: 0.5 }
    ]
  },
  {
    id: 'seg_talent',
    name: 'Talent Competition',
    subtitle: 'Pre-Pageant · Skill Mastery, Creativity & Showmanship',
    weight: 10,
    isLocked: true,
    phase: 'preliminaries',
    eventStage: 'pre_pageant',
    criteria: [
      { id: 'crit_tl_1', name: 'Mastery & Technique', description: 'Proficiency, execution, and preparation of the chosen craft', weight: 40, minScore: 60, maxScore: 100, step: 0.5 },
      { id: 'crit_tl_2', name: 'Creativity & Originality', description: 'Concept, uniqueness, and artistic interpretation', weight: 30, minScore: 60, maxScore: 100, step: 0.5 },
      { id: 'crit_tl_3', name: 'Stage Impact & Entertainment', description: 'Audience connection, energy, and overall showmanship', weight: 30, minScore: 60, maxScore: 100, step: 0.5 }
    ]
  },
  {
    id: 'seg_sportswear',
    name: 'Sportswear Competition',
    subtitle: 'Pre-Pageant · Athletic Energy, Wellness & Styling',
    weight: 10,
    isLocked: true,
    phase: 'preliminaries',
    eventStage: 'pre_pageant',
    criteria: [
      { id: 'crit_sp_1', name: 'Physical Wellness & Tone', description: 'Active energy, athletic build, and vitality', weight: 40, minScore: 60, maxScore: 100, step: 0.5 },
      { id: 'crit_sp_2', name: 'Sportswear Styling & Fit', description: 'Look, comfort, movement, and athletic fashion appeal', weight: 30, minScore: 60, maxScore: 100, step: 0.5 },
      { id: 'crit_sp_3', name: 'Confidence & Projection', description: 'Dynamic runway walk, enthusiasm, and stage presence', weight: 30, minScore: 60, maxScore: 100, step: 0.5 }
    ]
  },
  // CORONATION NIGHT (65% Total)
  {
    id: 'seg_production',
    name: 'Production Number',
    subtitle: 'Coronation · Opening Choreography, Energy & Stage Presence',
    weight: 10,
    isLocked: true,
    phase: 'preliminaries',
    eventStage: 'coronation',
    criteria: [
      { id: 'crit_pr_1', name: 'Choreography & Synchronization', description: 'Precision, rhythm, timing, and musicality', weight: 40, minScore: 60, maxScore: 100, step: 0.5 },
      { id: 'crit_pr_2', name: 'Energy & Star Quality', description: 'Opening impact, radiance, and camera command', weight: 35, minScore: 60, maxScore: 100, step: 0.5 },
      { id: 'crit_pr_3', name: 'Introduction & Projection', description: 'Voice clarity, poise, and confident self-introduction', weight: 25, minScore: 60, maxScore: 100, step: 0.5 }
    ]
  },
  {
    id: 'seg_swimwear',
    name: 'Swimwear Competition',
    subtitle: 'Coronation · Physical Fitness, Poise & Stage Confidence',
    weight: 15,
    isLocked: true,
    phase: 'preliminaries',
    eventStage: 'coronation',
    criteria: [
      { id: 'crit_sw_1', name: 'Physical Fitness & Tone', description: 'Overall physical wellness, muscle tone, and athleticism', weight: 40, minScore: 60, maxScore: 100, step: 0.5 },
      { id: 'crit_sw_2', name: 'Stage Presence & Grace', description: 'Rhythm, stride, posture, and command of the runway', weight: 35, minScore: 60, maxScore: 100, step: 0.5 },
      { id: 'crit_sw_3', name: 'Charisma & Projection', description: 'Facial radiance, eye contact, and audience connection', weight: 25, minScore: 60, maxScore: 100, step: 0.5 }
    ]
  },
  {
    id: 'seg_theme_wear',
    name: 'Theme Wear (Futuristic)',
    subtitle: 'Coronation · Avant-Garde Concept, Craftsmanship & Attitude',
    weight: 15,
    isLocked: true,
    phase: 'preliminaries',
    eventStage: 'coronation',
    criteria: [
      { id: 'crit_tw_1', name: 'Theme Interpretation & Originality', description: 'Creative vision and alignment with the Futuristic theme', weight: 40, minScore: 60, maxScore: 100, step: 0.5 },
      { id: 'crit_tw_2', name: 'Craftsmanship & Visual Impact', description: 'Detailing, construction quality, and dramatic silhouette', weight: 30, minScore: 60, maxScore: 100, step: 0.5 },
      { id: 'crit_tw_3', name: 'Runway Attitude & Performance', description: 'Commanding presentation bringing the concept to life', weight: 30, minScore: 60, maxScore: 100, step: 0.5 }
    ]
  },
  {
    id: 'seg_formal_wear',
    name: 'Formal Wear Competition',
    subtitle: 'Coronation · Elegance, Carriage & Evening Presentation',
    weight: 15,
    isLocked: true,
    phase: 'preliminaries',
    eventStage: 'coronation',
    criteria: [
      { id: 'crit_eg_1', name: 'Elegance & Regal Carriage', description: 'Graceful glide, balance, dignified poise, and presence', weight: 40, minScore: 60, maxScore: 100, step: 0.5 },
      { id: 'crit_eg_2', name: 'Attire Aesthetics & Fit', description: 'Sophistication, tailoring/fit to silhouette, color harmony', weight: 30, minScore: 60, maxScore: 100, step: 0.5 },
      { id: 'crit_eg_3', name: 'Stage Impact & Aura', description: 'Commanding stage presence, quiet confidence, and warmth', weight: 30, minScore: 60, maxScore: 100, step: 0.5 }
    ]
  },
  {
    id: 'seg_final_qa',
    name: 'Q & A',
    subtitle: 'Coronation · Intellectual Depth & Composure Under Pressure',
    weight: 10,
    isLocked: false,
    phase: 'top5',
    eventStage: 'coronation',
    applicableContestantCount: 5,
    criteria: [
      { id: 'crit_qa_1', name: 'Substance & Direct Answer', description: 'Direct answer to question with intellectual depth and logic', weight: 50, minScore: 60, maxScore: 100, step: 0.5 },
      { id: 'crit_qa_2', name: 'Composure & Quick Wit', description: 'Poise under stage pressure and immediate delivery', weight: 30, minScore: 60, maxScore: 100, step: 0.5 },
      { id: 'crit_qa_3', name: 'Diction & Universal Appeal', description: 'Vocabulary, articulation, ambassador readiness', weight: 20, minScore: 60, maxScore: 100, step: 0.5 }
    ]
  }
];

// Helper to calculate weighted score
function calcWeighted(scores: Record<string, number>, criteria: { id: string; weight: number }[]): number {
  let total = 0;
  criteria.forEach((c) => {
    const val = scores[c.id] || 0;
    total += (val * c.weight) / 100;
  });
  return Math.round(total * 100) / 100;
}

// Seed initial realistic scores for completed Pre-Pageant & Coronation rounds
export function generateInitialScores(): ScoreEntry[] {
  const scores: ScoreEntry[] = [];
  const prePageantJudges = initialUsers.filter((u) => u.role === 'judge' && u.eventStage === 'pre_pageant');
  const coronationJudges = initialUsers.filter((u) => u.role === 'judge' && u.eventStage !== 'pre_pageant');
  const completedSegments = initialSegments.filter((s) => s.id !== 'seg_final_qa');

  // Base profile ratings per candidate for authentic variation across both events
  const baseRatings: Record<string, number> = {
    c_01: 95.0, // Elena Solis
    c_02: 94.5, // Maya Chen
    c_03: 94.8, // Amara Okoro
    c_04: 93.8, // Sofia Martinez
    c_05: 91.5, // Chloe Vance
    c_06: 89.2, // Isabella Rossi
    c_07: 88.4, // Nicole Sterling
    c_08: 87.6, // Victoria Laurent
    m_01: 95.2, // Mateo Alvarez
    m_02: 94.0, // Liam Carter
    m_03: 93.6, // Kenji Takahashi
    m_04: 91.0  // Gabriel Santos
  };

  completedSegments.forEach((segment, segIdx) => {
    const stageJudges = segment.eventStage === 'pre_pageant' ? prePageantJudges : coronationJudges;
    initialContestants.forEach((c) => {
      stageJudges.forEach((j) => {
        const baseScore = baseRatings[c.id] ?? 90;
        // subtle deterministic variation per judge & category
        const catDelta = ((segIdx + c.number) % 5) * 0.6 - 1.2;
        const judgeDelta = ((j.judgeNumber || 1) % 3) * 0.8 - 0.4;

        const scoreMap: Record<string, number> = {};
        segment.criteria.forEach((crit, idx) => {
          const critVar = idx === 0 ? 0.5 : idx === 1 ? -0.2 : 0.1;
          const score = Math.min(99.5, Math.max(75, Math.round((baseScore + catDelta + judgeDelta + critVar) * 2) / 2));
          scoreMap[crit.id] = score;
        });

        const totalScore = calcWeighted(scoreMap, segment.criteria);

        scores.push({
          id: `score_${segment.id}_${c.id}_${j.id}`,
          judgeId: j.id,
          judgeName: j.name,
          judgeNumber: j.judgeNumber || 1,
          contestantId: c.id,
          segmentId: segment.id,
          scores: scoreMap,
          totalScore,
          remarks: totalScore >= 95 ? 'Outstanding stage impact and flawless execution.' : 'Very strong performance.',
          submittedAt: new Date(Date.now() - 3600000 + (j.judgeNumber || 1) * 60000).toISOString(),
          status: 'verified',
          digitalSignature: `SIG_${j.id.slice(0, 6).toUpperCase()}_VERIFIED_OK`
        });
      });
    });
  });

  // For Coronation Q & A, seed Judge 1 ballots for the top two finalists so live scoring is in progress
  const finalSeg = initialSegments.find((s) => s.id === 'seg_final_qa')!;
  const top5 = initialContestants.filter((c) => c.status === 'finalist');

  [top5[0], top5[1]].forEach((c, idx) => {
    const j = coronationJudges[0];
    const scoreMap: Record<string, number> = {
      crit_qa_1: idx === 0 ? 96.5 : 95.0,
      crit_qa_2: idx === 0 ? 95.0 : 96.0,
      crit_qa_3: idx === 0 ? 97.0 : 94.5
    };
    scores.push({
      id: `score_${finalSeg.id}_${c.id}_${j.id}`,
      judgeId: j.id,
      judgeName: j.name,
      judgeNumber: j.judgeNumber || 1,
      contestantId: c.id,
      segmentId: finalSeg.id,
      scores: scoreMap,
      totalScore: calcWeighted(scoreMap, finalSeg.criteria),
      remarks: 'Articulate, timely, and deeply compelling answer.',
      submittedAt: new Date(Date.now() - 600000).toISOString(),
      status: 'submitted',
      digitalSignature: `SIG_${j.id.slice(0, 6).toUpperCase()}_BALLOT_OK`
    });
  });

  return scores;
}

export const initialAuditLogs: AuditLogEntry[] = [
  {
    id: 'log_01',
    timestamp: new Date(Date.now() - 14400000).toISOString(),
    userId: 'user_admin',
    userName: 'Victoria Sterling',
    userRole: 'admin',
    action: 'SEGMENT_LOCKED',
    details: 'Locked all 4 Pre-Pageant categories (35% total weight) after 2 Pre-Pageant judge ballots were verified.',
    hash: '0x8f2a93c7'
  },
  {
    id: 'log_02',
    timestamp: new Date(Date.now() - 10800000).toISOString(),
    userId: 'user_auditor',
    userName: 'Arthur Pendelton, CPA',
    userRole: 'auditor',
    action: 'AUDITOR_CERTIFIED',
    details: 'Certified Pre-Pageant results (Casual Wear, Advocacy, Talent, Sportswear). Zero discrepancies found.',
    hash: '0x3e1b74a1'
  },
  {
    id: 'log_03',
    timestamp: new Date(Date.now() - 7200000).toISOString(),
    userId: 'user_admin',
    userName: 'Victoria Sterling',
    userRole: 'admin',
    action: 'SEGMENT_LOCKED',
    details: 'Locked Coronation Production Number, Swimwear, Theme Wear (Futuristic), and Formal Wear segments.',
    hash: '0x99dc45b2'
  },
  {
    id: 'log_04',
    timestamp: new Date(Date.now() - 3600000).toISOString(),
    userId: 'user_admin',
    userName: 'Victoria Sterling',
    userRole: 'admin',
    action: 'PHASE_ADVANCED',
    details: 'Opened Coronation Night Q & A (10%) for live judging.',
    hash: '0x5c72e0fa'
  }
];
