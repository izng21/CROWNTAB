import React, { useState, useMemo, useEffect } from 'react';
import { usePageant } from '../../context/PageantContext';
import { 
  CheckCircle, 
  Lock, 
  Award, 
  ChevronLeft, 
  ChevronRight, 
  User, 
  Trophy, 
  Send, 
  Minus, 
  Plus, 
  BookOpen, 
  Sparkles,
  Heart
} from 'lucide-react';
import { Contestant, Criterion, EventStage } from '../../types/pageant';
import { DigitalSignatureModal } from '../modals/DigitalSignatureModal';
import { JudgeCandidateProfile } from './JudgeCandidateProfile';
import { sounds } from '../../utils/soundEffects';

export const JudgePortal: React.FC = () => {
  const {
    currentUser,
    setCurrentUser,
    judges,
    prePageantJudges,
    coronationJudges,
    addJudge,
    contestants,
    segments,
    scores,
    activeSegment,
    setActiveSegment,
    submitJudgeScore,
    tabulationRankings,
    activeDivision,
    setActiveDivision,
    eventConfig
  } = usePageant();

  const judgeNumber = currentUser.judgeNumber || 1;

  // Internal judge view: 'scoring' | 'profile' | 'leaderboard'
  const [judgeView, setJudgeView] = useState<'scoring' | 'profile' | 'leaderboard'>('scoring');
  const [leaderboardStage, setLeaderboardStage] = useState<'all' | EventStage>('all');
  const [isCheckInOpen, setIsCheckInOpen] = useState(false);
  const [checkInName, setCheckInName] = useState('');
  const [checkInTitle, setCheckInTitle] = useState('');
  const [isCheckingIn, setIsCheckingIn] = useState(false);

  const prePageantSegments = useMemo(
    () => segments.filter((s) => s.eventStage === 'pre_pageant'),
    [segments]
  );
  const coronationSegments = useMemo(
    () => segments.filter((s) => s.eventStage !== 'pre_pageant'),
    [segments]
  );
  const activeEventStage: EventStage = activeSegment?.eventStage === 'pre_pageant' ? 'pre_pageant' : 'coronation';
  const stageSegments = activeEventStage === 'pre_pageant' ? prePageantSegments : coronationSegments;
  const prePageantWeight = useMemo(() => prePageantSegments.reduce((sum, s) => sum + s.weight, 0), [prePageantSegments]);
  const coronationWeight = useMemo(() => coronationSegments.reduce((sum, s) => sum + s.weight, 0), [coronationSegments]);

  const femaleContestants = useMemo(
    () => contestants.filter((c) => (c.division || 'female') === 'female'),
    [contestants]
  );
  const maleContestants = useMemo(
    () => contestants.filter((c) => c.division === 'male'),
    [contestants]
  );
  const divisionContestants =
    activeDivision === 'all'
      ? contestants
      : activeDivision === 'male'
      ? maleContestants
      : femaleContestants;

  const [selectedContestantId, setSelectedContestantId] = useState<string>(divisionContestants[0]?.id || '');
  const [isSigModalOpen, setIsSigModalOpen] = useState(false);
  const [submittedFeedback, setSubmittedFeedback] = useState<string | null>(null);

  // Criteria scores: criterionId -> number
  const [criterionScores, setCriterionScores] = useState<Record<string, number>>({});
  const [remarks, setRemarks] = useState('');

  // Keep selected contestant synced inside active division
  useEffect(() => {
    if (divisionContestants.length > 0 && !divisionContestants.some((c) => c.id === selectedContestantId)) {
      setSelectedContestantId(divisionContestants[0].id);
    } else if (divisionContestants.length === 0 && selectedContestantId) {
      setSelectedContestantId('');
    }
  }, [divisionContestants, selectedContestantId]);

  // Active Contestant
  const activeContestant = useMemo(
    () => divisionContestants.find((c) => c.id === selectedContestantId) || divisionContestants[0],
    [divisionContestants, selectedContestantId]
  );

  // Existing score if any
  const existingScore = useMemo(() => {
    return scores.find(
      (s) =>
        s.contestantId === activeContestant?.id &&
        s.segmentId === activeSegment?.id &&
        s.judgeId === currentUser.id
    );
  }, [scores, activeContestant?.id, activeSegment?.id, currentUser.id]);

  useEffect(() => {
    if (existingScore) {
      setCriterionScores(existingScore.scores || {});
      setRemarks(existingScore.remarks || '');
    } else {
      const defaults: Record<string, number> = {};
      activeSegment.criteria.forEach((crit) => {
        defaults[crit.id] = 90;
      });
      setCriterionScores(defaults);
      setRemarks('');
    }
  }, [existingScore, activeContestant?.id, activeSegment?.id]);

  const handleScoreChange = (criterionId: string, val: number, crit: Criterion) => {
    sounds.playTap();
    const clamped = Math.max(crit.minScore, Math.min(crit.maxScore, Math.round(val * 10) / 10));
    setCriterionScores((prev) => ({
      ...prev,
      [criterionId]: clamped
    }));
  };

  const handleStep = (criterionId: string, delta: number, crit: Criterion) => {
    const current = criterionScores[criterionId] ?? 90;
    handleScoreChange(criterionId, current + delta, crit);
  };

  const calculatedTotal = useMemo(() => {
    let total = 0;
    activeSegment.criteria.forEach((c) => {
      const val = criterionScores[c.id] || 0;
      total += (val * c.weight) / 100;
    });
    return Math.round(total * 100) / 100;
  }, [activeSegment, criterionScores]);

  const isContestantScored = (cId: string) => {
    return scores.some(
      (s) =>
        s.contestantId === cId &&
        s.segmentId === activeSegment.id &&
        s.judgeId === currentUser.id &&
        s.status !== 'draft'
    );
  };

  const femaleScoredCount = femaleContestants.filter((c) => isContestantScored(c.id)).length;
  const maleScoredCount = maleContestants.filter((c) => isContestantScored(c.id)).length;
  const totalScoredCount = femaleScoredCount + maleScoredCount;
  const divisionLabel =
    activeDivision === 'all'
      ? 'All Divisions'
      : activeDivision === 'male'
      ? 'Male Division'
      : 'Female Division';

  const handleSelectContestant = (c: Contestant) => {
    sounds.playTap();
    setSelectedContestantId(c.id);
  };

  const handlePrevContestant = () => {
    const currentIndex = divisionContestants.findIndex((c) => c.id === selectedContestantId);
    if (currentIndex > 0) {
      handleSelectContestant(divisionContestants[currentIndex - 1]);
    }
  };

  const handleNextContestant = () => {
    const currentIndex = divisionContestants.findIndex((c) => c.id === selectedContestantId);
    if (currentIndex < divisionContestants.length - 1) {
      handleSelectContestant(divisionContestants[currentIndex + 1]);
    }
  };

  const handleConfirmSignature = async (signatureData: string) => {
    if (!activeContestant) return;
    setIsSigModalOpen(false);
    const result = await submitJudgeScore(
      {
        judgeId: currentUser.id,
        judgeName: currentUser.name,
        judgeNumber,
        contestantId: activeContestant.id,
        segmentId: activeSegment.id,
        scores: criterionScores,
        totalScore: calculatedTotal,
        remarks: remarks.trim()
      },
      signatureData
    );

    if (result.isOffline) {
      setSubmittedFeedback(`Ballot for ${divisionLabel} #${activeContestant.number} saved in offline queue!`);
    } else {
      setSubmittedFeedback(`Ballot for ${divisionLabel} #${activeContestant.number} (${activeContestant.name}) officially certified!`);
    }

    setTimeout(() => setSubmittedFeedback(null), 3500);

    const nextUnscored = divisionContestants.find((c) => c.id !== activeContestant.id && !isContestantScored(c.id));
    if (nextUnscored) {
      setTimeout(() => setSelectedContestantId(nextUnscored.id), 1200);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-24 space-y-6">
      {/* Judge Page Top Bar & Sub-Navigation */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-amber-400 font-semibold uppercase tracking-wider mb-0.5">
            <span>Official Board of Judges Portal</span>
            <span aria-hidden="true">·</span>
            <label htmlFor="judge-seat-select" className="sr-only">Select Judge Seat</label>
            <select
              id="judge-seat-select"
              value={currentUser.id}
              onChange={(e) => {
                const chosen = judges.find((j) => j.id === e.target.value);
                if (chosen) {
                  sounds.playTap();
                  setCurrentUser(chosen);
                }
              }}
              className="bg-slate-950 border border-amber-500/30 rounded-lg px-2 py-0.5 text-xs font-semibold text-amber-300 normal-case tracking-normal focus:outline-none focus:border-amber-400 cursor-pointer"
            >
              {prePageantJudges.length > 0 && (
                <optgroup label={`Pre-Pageant Judges (${prePageantJudges.length})`} className="bg-slate-950 text-slate-300">
                  {prePageantJudges.map((j) => (
                    <option key={j.id} value={j.id} className="bg-slate-950 text-slate-100">
                      Pre #{j.judgeNumber}: {j.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {coronationJudges.length > 0 && (
                <optgroup label={`Coronation Judges (${coronationJudges.length})`} className="bg-slate-950 text-slate-300">
                  {coronationJudges.map((j) => (
                    <option key={j.id} value={j.id} className="bg-slate-950 text-slate-100">
                      Coro #{j.judgeNumber}: {j.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            <button
              type="button"
              onClick={() => setIsCheckInOpen((prev) => !prev)}
              className="px-2 py-0.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-500/40 text-amber-300 text-[11px] font-bold normal-case tracking-normal transition-colors"
            >
              {isCheckInOpen ? 'Close' : '+ Check In'}
            </button>
          </div>
          <h1 className="font-serif text-2xl font-bold text-slate-100">
            {eventConfig.eventName}
          </h1>
          <p className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
            <span
              className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${
                activeEventStage === 'pre_pageant'
                  ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                  : 'bg-blue-500/15 text-blue-400 border-blue-400/35'
              }`}
            >
              {activeEventStage === 'pre_pageant' ? 'Pre-Pageant' : 'Coronation'}
            </span>
            <span>
              <strong className="text-slate-200">{activeSegment.name}</strong> ({activeSegment.weight}%)
            </span>
            {activeSegment.isLocked && <span className="text-rose-400 font-semibold">[Round Locked]</span>}
          </p>
        </div>

        {/* Isolated Judge Navigation Tabs: Only Scoring & Profile and Leaderboard! */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => {
              sounds.playTap();
              setJudgeView('scoring');
            }}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 ${
              judgeView === 'scoring'
                ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-400/10'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Score Ballot</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playTap();
              setJudgeView('profile');
            }}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 ${
              judgeView === 'profile'
                ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-400/10'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Candidate Profile</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playTap();
              setJudgeView('leaderboard');
            }}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 ${
              judgeView === 'leaderboard'
                ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-400/10'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Leaderboard</span>
          </button>
        </div>
      </div>

      {/* Inline Judge Check-In Bar */}
      {isCheckInOpen && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!checkInName.trim() || isCheckingIn) return;
            setIsCheckingIn(true);
            try {
              const created = await addJudge({
                name: checkInName.trim(),
                title: checkInTitle.trim() || undefined,
                eventStage: activeEventStage
              });
              setCurrentUser(created);
              setCheckInName('');
              setCheckInTitle('');
              setIsCheckInOpen(false);
            } finally {
              setIsCheckingIn(false);
            }
          }}
          className="bg-slate-900 border border-amber-500/35 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-3 shadow-lg"
        >
          <div className="shrink-0">
            <div className="text-xs font-bold text-amber-400">
              Check In for {activeEventStage === 'pre_pageant' ? 'Pre-Pageant' : 'Coronation Night'}
            </div>
            <div className="text-[11px] text-slate-400">
              Count updates automatically ({activeEventStage === 'pre_pageant' ? prePageantJudges.length : coronationJudges.length} currently logged).
            </div>
          </div>
          <input
            type="text"
            value={checkInName}
            onChange={(e) => setCheckInName(e.target.value)}
            placeholder="Your full name *"
            className="flex-1 px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-amber-400"
            required
          />
          <input
            type="text"
            value={checkInTitle}
            onChange={(e) => setCheckInTitle(e.target.value)}
            placeholder="Title / Role (optional)"
            className="sm:w-48 px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-amber-400"
          />
          <button
            type="submit"
            disabled={isCheckingIn || !checkInName.trim()}
            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold shrink-0 disabled:opacity-50"
          >
            {isCheckingIn ? 'Joining...' : 'Join Panel'}
          </button>
        </form>
      )}

      {/* Gentle reminder if active judge belongs to the other event night */}
      {judgeView !== 'leaderboard' &&
        currentUser.role === 'judge' &&
        currentUser.eventStage &&
        currentUser.eventStage !== activeEventStage && (
          <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <span>
              You are signed in on the{' '}
              <strong className={currentUser.eventStage === 'pre_pageant' ? 'text-rose-400' : 'text-blue-400'}>
                {currentUser.eventStage === 'pre_pageant' ? 'Pre-Pageant' : 'Coronation Night'}
              </strong>{' '}
              panel, viewing{' '}
              <strong className={activeEventStage === 'pre_pageant' ? 'text-rose-400' : 'text-blue-400'}>
                {activeEventStage === 'pre_pageant' ? 'Pre-Pageant' : 'Coronation Night'}
              </strong>.
            </span>
            <div className="flex items-center gap-2">
              {(activeEventStage === 'pre_pageant' ? prePageantJudges : coronationJudges)[0] && (
                <button
                  type="button"
                  onClick={() => {
                    const target = (activeEventStage === 'pre_pageant' ? prePageantJudges : coronationJudges)[0];
                    if (target) setCurrentUser(target);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-750 text-amber-300 text-[11px] font-semibold"
                >
                  Switch to {activeEventStage === 'pre_pageant' ? 'Pre-Pageant' : 'Coronation'} Judge #1
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsCheckInOpen(true)}
                className="px-2.5 py-1 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-500/35 text-amber-300 text-[11px] font-bold"
              >
                + Check In Here
              </button>
            </div>
          </div>
        )}

      {/* Event Night & Category Switcher (Pre-Pageant vs Coronation) */}
      {judgeView !== 'leaderboard' && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5 space-y-3 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl w-fit">
              <button
                type="button"
                onClick={() => {
                  if (prePageantSegments.length > 0) {
                    setActiveSegment(prePageantSegments[0].id);
                  }
                }}
                disabled={prePageantSegments.length === 0}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 disabled:opacity-40 ${
                  activeEventStage === 'pre_pageant'
                    ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <span>Pre-Pageant</span>
                <span className="font-mono text-[10px] opacity-80">{prePageantWeight}%</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (coronationSegments.length > 0) {
                    setActiveSegment(coronationSegments[0].id);
                  }
                }}
                disabled={coronationSegments.length === 0}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 disabled:opacity-40 ${
                  activeEventStage === 'coronation'
                    ? 'bg-blue-500/20 text-blue-400 border border-blue-400/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <span>Coronation Night</span>
                <span className="font-mono text-[10px] opacity-80">{coronationWeight}%</span>
              </button>
            </div>
            <span className="text-[11px] text-slate-400">
              Switch night & category to view or score ballots
            </span>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            {stageSegments.map((seg) => {
              const isActive = seg.id === activeSegment.id;
              return (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => setActiveSegment(seg.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-all flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-amber-400 text-slate-950 border-amber-400 font-bold shadow-sm'
                      : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <span>{seg.name}</span>
                  <span className={`font-mono text-[10px] ${isActive ? 'text-slate-950/80' : 'text-amber-400'}`}>
                    {seg.weight}%
                  </span>
                  {seg.isLocked && <Lock className="w-3 h-3 opacity-70" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Division Switcher Bar (All, Female & Male Scoring) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1.5 p-1 bg-slate-900 border border-slate-800 rounded-xl w-fit shadow-sm">
          <button
            type="button"
            onClick={() => {
              sounds.playTap();
              setActiveDivision('all');
            }}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
              activeDivision === 'all'
                ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-400/15'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>All</span>
            <span
              className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                activeDivision === 'all'
                  ? 'bg-slate-950/15 text-slate-950'
                  : 'bg-amber-400/15 text-amber-400'
              }`}
            >
              {totalScoredCount}/{contestants.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playTap();
              setActiveDivision('female');
            }}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
              activeDivision === 'female'
                ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-400/15'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Female Division</span>
            <span
              className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                activeDivision === 'female'
                  ? 'bg-slate-950/15 text-slate-950'
                  : 'bg-rose-500/15 text-rose-400'
              }`}
            >
              {femaleScoredCount}/{femaleContestants.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playTap();
              setActiveDivision('male');
            }}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
              activeDivision === 'male'
                ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-400/15'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Male Division</span>
            <span
              className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                activeDivision === 'male'
                  ? 'bg-slate-950/15 text-slate-950'
                  : 'bg-blue-500/15 text-blue-400'
              }`}
            >
              {maleScoredCount}/{maleContestants.length}
            </span>
          </button>
        </div>

        <div className="text-xs text-slate-400">
          {activeDivision === 'all' ? 'Viewing ' : 'Scoring independently for '}
          <strong
            className={
              activeDivision === 'all'
                ? 'text-amber-400'
                : activeDivision === 'male'
                ? 'text-blue-400'
                : 'text-rose-400'
            }
          >
            {divisionLabel}
          </strong>
        </div>
      </div>

      {/* Empty Division State */}
      {divisionContestants.length === 0 && judgeView !== 'leaderboard' ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center space-y-2 shadow-xl">
          <div className="font-serif text-xl font-bold text-slate-100">
            No {divisionLabel} Candidates Yet
          </div>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            The organizer has not added any candidates to the {divisionLabel} yet. Switch to the other division or check back once the roster is published.
          </p>
        </div>
      ) : (
        <>
          {/* Contestant Reel (Horizontal Scroll with instant tap targets) */}
          {judgeView !== 'leaderboard' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400 px-1">
                <span>{divisionLabel} Reel ({divisionContestants.length} Candidates)</span>
                <span>Tap to inspect & score</span>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-2 pt-1 no-scrollbar">
                {divisionContestants.map((c) => {
              const isSelected = c.id === activeContestant?.id;
              const isScored = isContestantScored(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleSelectContestant(c)}
                  className={`min-w-[130px] sm:min-w-[150px] p-2.5 rounded-xl border text-left transition-all shrink-0 flex items-center gap-2.5 ${
                    isSelected
                      ? 'bg-amber-500/15 border-amber-500/50 shadow-lg shadow-amber-500/5'
                      : isScored
                      ? 'bg-slate-900 border-blue-400/40 hover:border-slate-700'
                      : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="w-10 h-10 rounded-lg bg-slate-800 overflow-hidden shrink-0 relative border border-slate-700/60">
                    {c.photoUrl ? (
                      <img
                        src={c.photoUrl}
                        alt={c.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-bold text-xs text-amber-400">
                        #{c.number}
                      </div>
                    )}
                    {isScored && (
                      <div className="absolute top-0 right-0 bg-blue-600 text-white p-0.5 rounded-bl">
                        <CheckCircle className="w-2.5 h-2.5" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-mono text-amber-400 font-bold">#{c.number}</span>
                      {activeDivision === 'all' && (
                        <span
                          className={`text-[9px] font-bold uppercase px-1 rounded ${
                            c.division === 'male'
                              ? 'bg-blue-500/15 text-blue-400'
                              : 'bg-rose-500/15 text-rose-400'
                          }`}
                        >
                          {c.division === 'male' ? 'M' : 'F'}
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-semibold text-slate-100 truncate">{c.name}</div>
                    <div className="text-[10px] text-slate-400 truncate">{c.representing}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW 1: CANDIDATE PROFILE & SCORING */}
      {judgeView === 'scoring' && activeContestant && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Candidate Profile Column (5 cols) */}
          <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="relative aspect-square max-h-[360px] bg-slate-950 overflow-hidden flex items-center justify-center">
              {activeContestant?.photoUrl ? (
                <img
                  src={activeContestant.photoUrl}
                  alt={activeContestant.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-slate-900 to-slate-950">
                  <div className="w-20 h-20 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 text-3xl font-serif font-bold mb-3">
                    #{activeContestant?.number}
                  </div>
                  <div className="font-serif text-lg font-semibold text-slate-200">{activeContestant?.name}</div>
                  <div className="text-xs text-slate-400 mt-1">{activeContestant?.representing}</div>
                </div>
              )}
              <div className="absolute top-3 left-3 px-3 py-1 bg-[#1c060c]/85 backdrop-blur-md rounded-lg border border-[#f7c61e]/40 font-mono font-bold text-[#f7c61e] text-sm">
                #{activeContestant?.number}
              </div>
              {existingScore && (
                <div className="absolute top-3 right-3 px-3 py-1 bg-[#172554]/90 backdrop-blur-md rounded-lg border border-[#60a5fa]/50 text-[#dbeafe] text-xs font-semibold flex items-center gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5" />
                  Scored: {existingScore.totalScore.toFixed(2)} pts
                </div>
              )}
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-serif text-2xl font-bold text-slate-100">{activeContestant?.name}</h2>
                  <div className="text-sm font-medium text-amber-400 mt-0.5">
                    Representing {activeContestant?.representing}
                  </div>
                </div>
                <div className="text-right text-xs text-slate-400">
                  <div>Age: <span className="text-slate-200">{activeContestant?.age}</span></div>
                  <div>Height: <span className="text-slate-200">{activeContestant?.height}</span></div>
                </div>
              </div>

              {activeContestant?.specialAwards && activeContestant.specialAwards.length > 0 && (
                <div className="flex items-center gap-1.5 text-xs text-amber-300">
                  <Award className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Awards: {activeContestant.specialAwards.join(' · ')}</span>
                </div>
              )}

              {/* Advocacy Box */}
              <div className="p-3.5 bg-slate-950/60 rounded-xl border border-slate-800 text-xs space-y-1">
                <span className="font-semibold text-slate-300 uppercase tracking-wider text-[10px]">
                  Platform & Advocacy
                </span>
                <p className="text-slate-300 italic font-serif">"{activeContestant?.advocacy}"</p>
                <div className="text-[11px] text-slate-500 mt-1">Hometown: {activeContestant?.hometown}</div>
              </div>

              {/* View Full Profile CTA */}
              <button
                type="button"
                onClick={() => setJudgeView('profile')}
                className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-slate-100 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>View Full Candidate Bio & History</span>
              </button>

              {/* Prev / Next Contestant Navigation Buttons */}
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={handlePrevContestant}
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-medium flex items-center gap-1.5 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Previous
                </button>
                <button
                  type="button"
                  onClick={handleNextContestant}
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-medium flex items-center gap-1.5 transition-colors"
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Scoring Rubric Column (7 cols) */}
          <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h3 className="font-semibold text-lg text-slate-100">Official Rubric Criteria</h3>
                <p className="text-xs text-slate-400">Score between 60.0 to 100.0 with 0.5 step accuracy</p>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                  Tabulated Total
                </div>
                <div className="font-mono text-3xl font-extrabold text-amber-400 tabular-nums">
                  {calculatedTotal.toFixed(2)}
                  <span className="text-xs text-slate-400 font-normal ml-1">/ 100</span>
                </div>
              </div>
            </div>

            {/* Criteria List */}
            <div className="space-y-5">
              {activeSegment.criteria.map((crit) => {
                const currentVal = criterionScores[crit.id] ?? 90;
                const presets = [85, 90, 93, 95, 98];

                return (
                  <div key={crit.id} className="p-4 bg-slate-950/60 rounded-xl border border-slate-800/80 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-medium text-sm text-slate-200">
                          {crit.name}
                        </div>
                        <p className="text-xs text-slate-400">{crit.description}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-amber-300 font-mono font-medium">
                          Weight: {crit.weight}%
                        </span>
                        <div className="font-mono text-xl font-bold text-slate-100 tabular-nums mt-1">
                          {currentVal.toFixed(1)}
                        </div>
                      </div>
                    </div>

                    {/* Touch Slider & Hitboxes */}
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        disabled={activeSegment.isLocked}
                        onClick={() => handleStep(crit.id, -crit.step, crit)}
                        className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 flex items-center justify-center shrink-0 transition-transform disabled:opacity-40"
                      >
                        <Minus className="w-4 h-4" />
                      </button>

                      <input
                        type="range"
                        min={crit.minScore}
                        max={crit.maxScore}
                        step={crit.step}
                        disabled={activeSegment.isLocked}
                        value={currentVal}
                        onChange={(e) => handleScoreChange(crit.id, parseFloat(e.target.value), crit)}
                        className="w-full h-2.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-400 disabled:opacity-40"
                      />

                      <button
                        type="button"
                        disabled={activeSegment.isLocked}
                        onClick={() => handleStep(crit.id, crit.step, crit)}
                        className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 flex items-center justify-center shrink-0 transition-transform disabled:opacity-40"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Preset buttons */}
                    <div className="flex items-center gap-1.5 pt-1 overflow-x-auto no-scrollbar">
                      <span className="text-[10px] text-slate-400 uppercase tracking-wide mr-1 shrink-0">
                        Presets:
                      </span>
                      {presets.map((p) => (
                        <button
                          key={p}
                          type="button"
                          disabled={activeSegment.isLocked}
                          onClick={() => handleScoreChange(crit.id, p, crit)}
                          className={`px-2.5 py-1 text-xs rounded-lg font-mono font-medium border transition-colors ${
                            currentVal === p
                              ? 'bg-amber-400 text-slate-950 border-amber-400 font-bold'
                              : 'bg-slate-900 text-slate-300 border-slate-750 hover:bg-slate-800'
                          } disabled:opacity-40`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Remarks */}
            <div className="space-y-1.5">
              <label htmlFor="judge-remarks" className="text-xs font-medium text-slate-300">
                Judge Remarks & Confidential Feedback
              </label>
              <textarea
                id="judge-remarks"
                rows={2}
                value={remarks}
                disabled={activeSegment.isLocked}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g. Poised delivery, exceptional advocacy relevance, commanding stage presence..."
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-amber-500 disabled:opacity-40"
              />
            </div>

            {/* Feedback notification */}
            {submittedFeedback && (
              <div className="p-3 bg-blue-500/15 border border-blue-400/35 rounded-xl text-xs text-blue-200 flex items-center gap-2 animate-in fade-in">
                <CheckCircle className="w-4 h-4 shrink-0 text-blue-400" />
                <span>{submittedFeedback}</span>
              </div>
            )}

            {/* Submit Ballot CTA */}
            <div className="pt-2">
              {activeSegment.isLocked ? (
                <div className="w-full py-3.5 rounded-xl bg-slate-800 text-slate-400 text-xs font-semibold flex items-center justify-center gap-2 border border-slate-700">
                  <Lock className="w-4 h-4" />
                  This segment has been locked by the Head Tabulator
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsSigModalOpen(true)}
                  className="w-full py-4 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.99] text-slate-950 font-semibold text-sm shadow-xl shadow-amber-400/20 flex items-center justify-center gap-2.5 transition-all"
                >
                  <Send className="w-4 h-4" />
                  {existingScore ? 'Update & Re-Certify Ballot' : 'Lock & Submit Official Ballot'}
                </button>
              )}
              <p className="text-[11px] text-slate-400 text-center mt-2">
                Ballots are timestamped and signed with auditor verification hash. Offline entries sync automatically.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: FULL CANDIDATE DOSSIER & PROFILE */}
      {judgeView === 'profile' && activeContestant && (
        <JudgeCandidateProfile
          contestant={activeContestant}
          segments={segments}
          scores={scores}
          currentJudgeId={currentUser.id}
          onOpenScoring={() => setJudgeView('scoring')}
        />
      )}
        </>
      )}

      {/* VIEW 3: LIVE LEADERBOARD (Clean view for Judges) */}
      {judgeView === 'leaderboard' && (() => {
        const visibleSegments =
          leaderboardStage === 'pre_pageant'
            ? prePageantSegments
            : leaderboardStage === 'coronation'
            ? coronationSegments
            : segments;

        const sortedRows = [...tabulationRankings]
          .sort((a, b) => {
            if (leaderboardStage === 'pre_pageant') return (b.prePageantAverage ?? 0) - (a.prePageantAverage ?? 0);
            if (leaderboardStage === 'coronation') return (b.coronationAverage ?? 0) - (a.coronationAverage ?? 0);
            return b.totalWeightedScore - a.totalWeightedScore;
          })
          .map((row, idx) => ({ ...row, displayRank: idx + 1 }));

        return (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl space-y-0">
            <div className="p-5 border-b border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-amber-400 uppercase tracking-wider mb-0.5">
                  Current Standings · {divisionLabel}
                </div>
                <h2 className="font-serif text-2xl font-bold text-slate-100">
                  {divisionLabel} · {leaderboardStage === 'pre_pageant' ? 'Pre-Pageant' : leaderboardStage === 'coronation' ? 'Coronation Night' : 'Overall'} Leaderboard
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {leaderboardStage === 'pre_pageant'
                    ? `Pre-Pageant categories (${prePageantWeight}% of overall total).`
                    : leaderboardStage === 'coronation'
                    ? `Coronation Night categories (${coronationWeight}% of overall total).`
                    : `Combined Pre-Pageant (${prePageantWeight}%) + Coronation (${coronationWeight}%).`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl">
                  {(
                    [
                      { key: 'all', label: 'Overall (100%)' },
                      { key: 'pre_pageant', label: `Pre-Pageant (${prePageantWeight}%)` },
                      { key: 'coronation', label: `Coronation (${coronationWeight}%)` }
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        sounds.playTap();
                        setLeaderboardStage(opt.key);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all whitespace-nowrap ${
                        leaderboardStage === opt.key
                          ? 'bg-amber-400 text-slate-950 shadow-sm'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setJudgeView('scoring')}
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold transition-all"
                >
                  Back to Scoring Pad
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950/80 text-slate-400 uppercase text-[11px] font-mono border-b border-slate-800">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Rank</th>
                    <th className="px-4 py-3 font-semibold">No.</th>
                    <th className="px-4 py-3 font-semibold">Candidate</th>
                    <th className="px-4 py-3 font-semibold">Representing</th>
                    {visibleSegments.map((s) => (
                      <th key={s.id} className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                        <div>{s.name.split(' ')[0]}</div>
                        <div className={`text-[9px] font-normal ${s.eventStage === 'pre_pageant' ? 'text-rose-400' : 'text-blue-400'}`}>
                          {s.weight}%
                        </div>
                      </th>
                    ))}
                    {leaderboardStage === 'all' && (
                      <>
                        <th className="px-3 py-3 text-right font-bold text-rose-400 whitespace-nowrap">Pre ({prePageantWeight}%)</th>
                        <th className="px-3 py-3 text-right font-bold text-blue-400 whitespace-nowrap">Coro ({coronationWeight}%)</th>
                      </>
                    )}
                    <th className="px-4 py-3 text-right font-bold text-amber-400 whitespace-nowrap">
                      {leaderboardStage === 'all' ? 'Total Score' : 'Stage Score'}
                    </th>
                    <th className="px-4 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 font-sans">
                  {sortedRows.length === 0 ? (
                    <tr>
                      <td colSpan={visibleSegments.length + (leaderboardStage === 'all' ? 8 : 6)} className="px-4 py-10 text-center text-slate-400 text-xs">
                        No candidates registered in the {divisionLabel} yet.
                      </td>
                    </tr>
                  ) : sortedRows.map((row) => (
                    <tr
                      key={row.contestant.id}
                      className="hover:bg-slate-850/60 transition-colors"
                    >
                      <td className="px-4 py-3 font-mono font-bold">
                        <span
                          className={`inline-flex items-center justify-center w-6 h-6 rounded-md text-xs ${
                            row.displayRank === 1
                              ? 'bg-amber-400 text-slate-950 font-extrabold'
                              : row.displayRank <= 3
                              ? 'bg-slate-800 text-amber-300'
                              : 'text-slate-400'
                          }`}
                        >
                          {row.displayRank}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-amber-400 text-sm">
                        #{row.contestant.number}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-100 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {row.contestant.photoUrl ? (
                            <img
                              src={row.contestant.photoUrl}
                              alt=""
                              className="w-7 h-7 rounded-full object-cover shrink-0"
                            />
                          ) : null}
                          <span>{row.contestant.name}</span>
                          {activeDivision === 'all' && (
                            <span
                              className={`text-[9px] uppercase font-bold px-1.5 py-0.5 rounded border ${
                                row.contestant.division === 'male'
                                  ? 'bg-blue-500/15 text-blue-400 border-blue-400/35'
                                  : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                              }`}
                            >
                              {row.contestant.division === 'male' ? 'Male' : 'Female'}
                            </span>
                          )}
                          {row.isTied && leaderboardStage === 'all' && (
                            <span className="text-[10px] text-amber-400 font-mono">Tied</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-400 whitespace-nowrap">
                        {row.contestant.representing}
                      </td>
                      {visibleSegments.map((seg) => {
                        const segScore = row.segmentScores[seg.id];
                        return (
                          <td key={seg.id} className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {segScore ? (
                              <span className="text-slate-300 font-medium">
                                {segScore.effectiveScore.toFixed(1)}
                              </span>
                            ) : (
                              <span className="text-slate-500">-</span>
                            )}
                          </td>
                        );
                      })}
                      {leaderboardStage === 'all' && (
                        <>
                          <td className="px-3 py-3 text-right font-mono font-semibold text-rose-400 tabular-nums whitespace-nowrap">
                            {(row.prePageantWeightedScore ?? 0).toFixed(2)}
                          </td>
                          <td className="px-3 py-3 text-right font-mono font-semibold text-blue-400 tabular-nums whitespace-nowrap">
                            {(row.coronationWeightedScore ?? 0).toFixed(2)}
                          </td>
                        </>
                      )}
                      <td className="px-4 py-3 text-right font-mono font-bold text-amber-400 text-sm tabular-nums">
                        {leaderboardStage === 'pre_pageant'
                          ? (row.prePageantAverage ?? 0).toFixed(2)
                          : leaderboardStage === 'coronation'
                          ? (row.coronationAverage ?? 0).toFixed(2)
                          : row.totalWeightedScore.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            sounds.playTap();
                            setSelectedContestantId(row.contestant.id);
                            setJudgeView('scoring');
                          }}
                          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-amber-400 hover:text-slate-950 text-slate-300 text-[11px] font-medium transition-colors"
                        >
                          Score / View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {/* Digital Signature Modal */}
      <DigitalSignatureModal
        isOpen={isSigModalOpen}
        onClose={() => setIsSigModalOpen(false)}
        onConfirm={handleConfirmSignature}
        title="Judge Ballot Official Certification"
        subtitle={`Candidate #${activeContestant?.number} - ${activeContestant?.name} (${activeSegment?.name})`}
        signeeName={currentUser.name}
        signeeRole={`${currentUser.eventStage === 'pre_pageant' ? 'Pre-Pageant' : 'Coronation'} Judge #${judgeNumber} · Official Board of Judges`}
      />
    </div>
  );
};
