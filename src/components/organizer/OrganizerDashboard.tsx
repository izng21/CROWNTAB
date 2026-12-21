import React, { useState } from 'react';
import { usePageant } from '../../context/PageantContext';
import { 
  Lock, 
  Unlock, 
  Settings2, 
  CheckCircle2, 
  Clock, 
  Download, 
  Printer, 
  Users, 
  SlidersHorizontal,
  ChevronRight,
  TrendingUp,
  AlertCircle
} from 'lucide-react';
import { RankingSystem, CompetitionPhase, Contestant } from '../../types/pageant';
import { exportTabulationCSV } from '../../utils/exportUtils';
import { sounds } from '../../utils/soundEffects';
import { PageantConfigModal } from '../modals/PageantConfigModal';
import { ContestantFormModal } from '../modals/ContestantFormModal';

export const OrganizerDashboard: React.FC = () => {
  const {
    eventConfig,
    contestants,
    segments,
    scores,
    judges,
    prePageantJudges,
    coronationJudges,
    activeSegment,
    setActiveSegment,
    toggleSegmentLock,
    setRankingSystem,
    advanceCompetitionPhase,
    tabulationRankings,
    femaleRankings,
    maleRankings,
    activeDivision,
    setActiveDivision,
    setActiveView,
    addContestant,
    updateContestant,
    deleteContestant
  } = usePageant();

  const [selectedSegmentId, setSelectedSegmentId] = useState(activeSegment.id);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [isCandidateModalOpen, setIsCandidateModalOpen] = useState(false);
  const [editingCandidate, setEditingCandidate] = useState<Contestant | null>(null);
  const currentViewSegment = segments.find((s) => s.id === selectedSegmentId) || activeSegment;
  const prePageantSegments = segments.filter((s) => s.eventStage === 'pre_pageant');
  const coronationSegments = segments.filter((s) => s.eventStage !== 'pre_pageant');
  const prePageantWeight = prePageantSegments.reduce((sum, s) => sum + s.weight, 0);
  const coronationWeight = coronationSegments.reduce((sum, s) => sum + s.weight, 0);
  const isCurrentPrePageant = currentViewSegment.eventStage === 'pre_pageant';
  const stageJudges = isCurrentPrePageant ? prePageantJudges : coronationJudges;

  React.useEffect(() => {
    if (!segments.some((s) => s.id === selectedSegmentId) && activeSegment) {
      setSelectedSegmentId(activeSegment.id);
    }
  }, [segments, selectedSegmentId, activeSegment]);

  const divisionLabel =
    activeDivision === 'all'
      ? 'All Divisions'
      : activeDivision === 'male'
      ? 'Male Division'
      : 'Female Division';
  const divisionContestants =
    activeDivision === 'all'
      ? contestants
      : contestants.filter((c) => (c.division || 'female') === activeDivision);
  const femaleCount = femaleRankings.length;
  const maleCount = maleRankings.length;
  const totalCount = femaleCount + maleCount;

  // Calculate judge completion status for this segment & active division (using ONLY judges logged for this event night)
  const applicableContestants = divisionContestants.filter((c) => {
    if (currentViewSegment.phase === 'top5') return c.status === 'finalist';
    return true;
  });
  const applicableIds = new Set(applicableContestants.map((c) => c.id));

  const judgeProgress = stageJudges.map((j) => {
    const judgeScores = scores.filter(
      (s) =>
        s.judgeId === j.id &&
        s.segmentId === currentViewSegment.id &&
        s.status !== 'draft' &&
        applicableIds.has(s.contestantId)
    );
    const completedCount = judgeScores.length;
    const totalRequired = applicableContestants.length;
    const isFinished = completedCount >= totalRequired && totalRequired > 0;
    return {
      judge: j,
      completedCount,
      totalRequired,
      isFinished,
      percentage: totalRequired > 0 ? Math.round((completedCount / totalRequired) * 100) : 0
    };
  });

  const allJudgesFinished = judgeProgress.length > 0 && applicableContestants.length > 0 && judgeProgress.every((jp) => jp.isFinished);
  const judgeGridClass =
    stageJudges.length <= 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : stageJudges.length === 3
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
      : stageJudges.length === 4
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5';

  const handleExportCSV = () => {
    sounds.playTap();
    exportTabulationCSV(eventConfig, divisionContestants, segments, judges, tabulationRankings, divisionLabel);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 space-y-6">
      {/* Event Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-xl">
        <div>
          <div className="flex items-center gap-2 text-xs text-amber-400 font-semibold uppercase tracking-wider mb-1">
            <span>{eventConfig.sanctioningBody}</span>
            <span aria-hidden="true">·</span>
            <span>Live Tabulation Center</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-100 tracking-wide">
            {eventConfig.eventName}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {eventConfig.edition} · {eventConfig.venue} · {eventConfig.date}
          </p>
        </div>

        {/* Global Control CTAs */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsConfigModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-2 shadow-lg shadow-amber-400/20 transition-all"
          >
            <Settings2 className="w-4 h-4" />
            <span>Customize Pageant & Judges ({prePageantJudges.length} Pre · {coronationJudges.length} Coro)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingCandidate(null);
              setIsCandidateModalOpen(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-amber-300 text-xs font-semibold flex items-center gap-1.5 border border-amber-500/30 transition-colors"
          >
            <span>+ Enter Candidate</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView('judge_pad')}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-medium flex items-center gap-2 border border-slate-700 transition-colors"
          >
            <span>Open Judge Tablet</span>
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-medium flex items-center gap-2 border border-slate-700 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setActiveView('reports')}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-medium flex items-center gap-2 border border-slate-700 transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            Certificates & Print
          </button>
          <button
            type="button"
            onClick={() => setActiveView('emcee_stage')}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-medium flex items-center gap-2 border border-slate-700 transition-colors"
          >
            Stage Teleprompter
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Division Switcher Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-xl w-fit">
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
              {totalCount}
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
              {femaleCount}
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
              {maleCount}
            </span>
          </button>
        </div>

        <p className="text-xs text-slate-400">
          Viewing & exporting independent tabulation for{' '}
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
        </p>
      </div>

      {/* Control Panel Strip: Segment, Lock, Algorithm, Phase */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Active Segment & Lock Toggle */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Active Competition Segment
          </label>
          <div className="flex items-center gap-2">
            <select
              value={currentViewSegment.id}
              onChange={(e) => {
                setSelectedSegmentId(e.target.value);
                setActiveSegment(e.target.value);
              }}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs font-medium text-slate-200 focus:outline-none focus:border-amber-500 cursor-pointer"
            >
              {prePageantSegments.length > 0 && (
                <optgroup label={`Pre-Pageant (${prePageantWeight}%)`}>
                  {prePageantSegments.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.weight}%) {s.isLocked ? '🔒' : '✓'}
                    </option>
                  ))}
                </optgroup>
              )}
              {coronationSegments.length > 0 && (
                <optgroup label={`Coronation Night (${coronationWeight}%)`}>
                  {coronationSegments.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.weight}%) {s.isLocked ? '🔒' : '✓'}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            <button
              type="button"
              onClick={() => toggleSegmentLock(currentViewSegment.id)}
              title={currentViewSegment.isLocked ? 'Unlock segment for scoring' : 'Lock segment scores'}
              className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
                currentViewSegment.isLocked
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-400 hover:bg-rose-500/20'
                  : 'bg-blue-500/15 border-blue-400/35 text-blue-300 hover:bg-blue-500/25'
              }`}
            >
              {currentViewSegment.isLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* 2. Ranking Algorithm Selection */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Tabulation Algorithm
          </label>
          <select
            value={eventConfig.rankingSystem}
            onChange={(e) => setRankingSystem(e.target.value as RankingSystem)}
            className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs font-medium text-slate-200 focus:outline-none focus:border-amber-500 cursor-pointer"
          >
            <option value="weighted_average">Weighted Average (Standard)</option>
            <option value="olympic_drop_high_low">Olympic System (Drop High & Low)</option>
            <option value="rank_points">Olympic Ordinal Rank Points</option>
            <option value="raw_total">Raw Sum of Points</option>
          </select>
        </div>

        {/* 3. Phase Advancement */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Competition Phase Cut
          </label>
          <select
            value={eventConfig.currentPhase}
            onChange={(e) => advanceCompetitionPhase(e.target.value as CompetitionPhase)}
            className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs font-medium text-slate-200 focus:outline-none focus:border-amber-500 cursor-pointer"
          >
            <option value="preliminaries">Preliminaries (All {divisionContestants.length} in Division)</option>
            <option value="top10">Semi-Finals Cut</option>
            <option value="top5">Top 5 Finalists Cut (Per Division)</option>
            <option value="final_coronation">Coronation & Final Announcement</option>
          </select>
        </div>

        {/* 4. Auditor Certification Status */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Scrutineer Certification
          </label>
          <div className="flex items-center gap-2 h-10 px-3 bg-slate-950 border border-slate-800 rounded-xl text-xs">
            {eventConfig.auditorCertified ? (
              <span className="flex items-center gap-1.5 text-blue-300 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-400" />
                <span>Auditor Certified & Sealed</span>
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-amber-400 font-medium">
                <Clock className="w-3.5 h-3.5" />
                <span>Live Audit in Progress</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Live Judge Progress Grid */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                  isCurrentPrePageant
                    ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                    : 'bg-blue-500/15 text-blue-400 border-blue-400/35'
                }`}
              >
                {isCurrentPrePageant ? 'Pre-Pageant' : 'Coronation'}
              </span>
              <h3 className="font-semibold text-base text-slate-100">
                Live Judge Submission Status · {divisionLabel} · {currentViewSegment.name}
              </h3>
            </div>
            <p className="text-xs text-slate-400">
              {stageJudges.length === 0
                ? `No judges checked in for ${isCurrentPrePageant ? 'Pre-Pageant' : 'Coronation Night'} yet.`
                : applicableContestants.length === 0
                ? `Add candidates to the ${divisionLabel} to begin tracking ballots.`
                : allJudgesFinished
                ? `All ${stageJudges.length} ${isCurrentPrePageant ? 'Pre-Pageant' : 'Coronation'} ${stageJudges.length === 1 ? 'judge has' : 'judges have'} submitted certified ${divisionLabel} ballots for this round.`
                : `Tracking ${stageJudges.length} logged ${isCurrentPrePageant ? 'Pre-Pageant' : 'Coronation'} ${stageJudges.length === 1 ? 'judge' : 'judges'} before locking segment.`}
            </p>
          </div>
          <span className="text-xs font-mono px-2.5 py-1 rounded bg-slate-800 text-slate-300">
            {stageJudges.length} {isCurrentPrePageant ? 'Pre' : 'Coro'} {stageJudges.length === 1 ? 'Judge' : 'Judges'} · {applicableContestants.length} Candidates
          </span>
        </div>

        {judgeProgress.length === 0 ? (
          <div className="p-5 rounded-xl border border-dashed border-slate-700 text-center text-xs text-slate-400">
            No judges have logged in for {isCurrentPrePageant ? 'Pre-Pageant' : 'Coronation Night'} yet. Judges can check in directly from the Judge Tablet, or you can add them in{' '}
            <button type="button" onClick={() => setIsConfigModalOpen(true)} className="text-amber-400 underline font-semibold">
              Pageant Setup
            </button>.
          </div>
        ) : (
        <div className={`grid ${judgeGridClass} gap-3`}>
          {judgeProgress.map(({ judge, completedCount, totalRequired, isFinished, percentage }) => (
            <div
              key={judge.id}
              className={`p-3.5 rounded-xl border space-y-2.5 ${
                isFinished
                  ? 'bg-blue-950/30 border-blue-400/35'
                  : completedCount > 0
                  ? 'bg-amber-950/20 border-amber-500/30'
                  : 'bg-slate-950/50 border-slate-800'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-[11px] font-bold text-amber-400 font-mono">
                    Judge #{judge.judgeNumber}
                  </div>
                  <div className="text-xs font-semibold text-slate-200 truncate">{judge.name}</div>
                </div>
                {isFinished ? (
                  <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                ) : (
                  <Clock className="w-4 h-4 text-amber-400 shrink-0 animate-pulse" />
                )}
              </div>

              {/* Progress Bar */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>Ballots: {completedCount}/{totalRequired}</span>
                  <span>{percentage}%</span>
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${
                      isFinished ? 'bg-blue-500' : 'bg-amber-400'
                    }`}
                    style={{ width: `${percentage}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
        )}
      </div>

      {/* High-Density Tabulation Matrix Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="p-4 sm:p-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-lg text-slate-100">
              Detailed Tabulation Matrix · {divisionLabel} · {isCurrentPrePageant ? 'Pre-Pageant' : 'Coronation'} — {currentViewSegment.name}
            </h3>
            <p className="text-xs text-slate-400">
              System: <span className="font-medium text-amber-400 capitalize">{eventConfig.rankingSystem.replace(/_/g, ' ')}</span>
              {eventConfig.rankingSystem === 'olympic_drop_high_low' && (
                <span className="ml-2 text-slate-400">(Highest & lowest scores discarded to eliminate bias)</span>
              )}
            </p>
          </div>
          <div className="text-xs text-slate-400 flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-400 inline-block" />
            <span>Submitted</span>
            <span className="w-2.5 h-2.5 rounded-full bg-slate-700 inline-block ml-2" />
            <span>Pending</span>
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
                {stageJudges.map((j) => (
                  <th key={j.id} className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                    {isCurrentPrePageant ? 'P' : 'C'}{j.judgeNumber} <span className="text-[10px] text-slate-400 lowercase font-sans">({j.name.split(' ')[0]})</span>
                  </th>
                ))}
                <th className="px-4 py-3 text-right font-bold text-amber-400">Round Avg</th>
                <th className="px-4 py-3 text-right font-bold text-slate-200">Overall Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 font-sans">
              {tabulationRankings.length === 0 ? (
                <tr>
                  <td colSpan={stageJudges.length + 6} className="px-4 py-10 text-center text-slate-400 text-xs">
                    No candidates entered in the {divisionLabel} yet. Click{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCandidate(null);
                        setIsCandidateModalOpen(true);
                      }}
                      className="text-amber-400 underline font-semibold"
                    >
                      + Enter Candidate
                    </button>{' '}
                    to add one.
                  </td>
                </tr>
              ) : tabulationRankings.map((row) => {
                const segInfo = row.segmentScores[currentViewSegment.id];
                const scoresList = stageJudges
                  .map((j) => segInfo?.judgeScores[j.id])
                  .filter((v): v is number => typeof v === 'number');

                // Determine min & max for olympic highlight
                let minVal = -1;
                let maxVal = -1;
                if (eventConfig.rankingSystem === 'olympic_drop_high_low' && scoresList.length >= 4) {
                  minVal = Math.min(...scoresList);
                  maxVal = Math.max(...scoresList);
                }

                return (
                  <tr
                    key={row.contestant.id}
                    className="hover:bg-slate-850/60 transition-colors"
                  >
                    <td className="px-4 py-3 font-mono font-bold">
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 rounded-md text-xs ${
                          row.currentRank === 1
                            ? 'bg-amber-400 text-slate-950 font-extrabold'
                            : row.currentRank <= 3
                            ? 'bg-slate-800 text-amber-300'
                            : 'text-slate-400'
                        }`}
                      >
                        {row.currentRank}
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
                            className="w-6 h-6 rounded-full object-cover shrink-0"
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
                        {row.isTied && (
                          <span className="text-[10px] text-amber-400 bg-amber-950/40 border border-amber-800 px-1.5 py-0.2 rounded font-mono">
                            TIED
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-400 whitespace-nowrap">
                      {row.contestant.representing}
                    </td>

                    {/* Judge Individual Columns (Scoped to Active Event Stage Panel) */}
                    {stageJudges.map((j) => {
                      const val = segInfo?.judgeScores[j.id];
                      const isMin = val === minVal && minVal !== -1;
                      const isMax = val === maxVal && maxVal !== -1;
                      const isDropped = (isMin || isMax) && eventConfig.rankingSystem === 'olympic_drop_high_low';

                      return (
                        <td key={j.id} className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {typeof val === 'number' ? (
                            <span
                              className={`${
                                isDropped
                                  ? 'line-through text-slate-500'
                                  : 'text-slate-200 font-medium'
                              }`}
                              title={isDropped ? 'Dropped Olympic High/Low' : undefined}
                            >
                              {val.toFixed(1)}
                            </span>
                          ) : (
                            <span className="text-slate-500 font-mono">-</span>
                          )}
                        </td>
                      );
                    })}

                    {/* Round Tabulated Average */}
                    <td className="px-4 py-3 text-right font-mono font-bold text-amber-400 text-sm tabular-nums">
                      {segInfo ? segInfo.effectiveScore.toFixed(2) : '0.00'}
                    </td>

                    {/* Overall Cumulative Score */}
                    <td className="px-4 py-3 text-right font-mono font-bold text-slate-100 text-sm tabular-nums">
                      {row.totalWeightedScore.toFixed(2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pageant Configuration Modal */}
      <PageantConfigModal
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
      />

      {/* Contestant Entry & Editor Modal */}
      <ContestantFormModal
        isOpen={isCandidateModalOpen}
        onClose={() => setIsCandidateModalOpen(false)}
        onSave={(data) => {
          if (editingCandidate) {
            updateContestant(editingCandidate.id, data);
          } else {
            addContestant(data as Omit<Contestant, 'id'>);
          }
        }}
        contestantToEdit={editingCandidate}
        existingContestants={contestants}
        defaultDivision={activeDivision === 'male' ? 'male' : 'female'}
      />
    </div>
  );
};
