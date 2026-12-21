import React, { useMemo, useState } from 'react';
import { usePageant } from '../../context/PageantContext';
import { Crown } from 'lucide-react';
import { EventStage, TabulationSummaryRow } from '../../types/pageant';
import { sounds } from '../../utils/soundEffects';

interface DisplayRow extends TabulationSummaryRow {
  displayRank: number;
  displayScore: number;
  isDisplayTied: boolean;
}

export const RankingsTable: React.FC = () => {
  const {
    tabulationRankings,
    femaleRankings,
    maleRankings,
    activeDivision,
    setActiveDivision,
    segments,
    eventConfig
  } = usePageant();

  const [stageFilter, setStageFilter] = useState<'all' | EventStage>('all');

  const prePageantSegments = useMemo(
    () => segments.filter((s) => s.eventStage === 'pre_pageant'),
    [segments]
  );
  const coronationSegments = useMemo(
    () => segments.filter((s) => s.eventStage !== 'pre_pageant'),
    [segments]
  );

  const prePageantWeight = useMemo(
    () => prePageantSegments.reduce((sum, s) => sum + s.weight, 0),
    [prePageantSegments]
  );
  const coronationWeight = useMemo(
    () => coronationSegments.reduce((sum, s) => sum + s.weight, 0),
    [coronationSegments]
  );

  const visibleSegments = useMemo(() => {
    if (stageFilter === 'pre_pageant') return prePageantSegments;
    if (stageFilter === 'coronation') return coronationSegments;
    return segments;
  }, [stageFilter, prePageantSegments, coronationSegments, segments]);

  const displayRows: DisplayRow[] = useMemo(() => {
    const getScore = (row: TabulationSummaryRow) => {
      if (stageFilter === 'pre_pageant') return row.prePageantAverage ?? 0;
      if (stageFilter === 'coronation') return row.coronationAverage ?? 0;
      return row.totalWeightedScore;
    };

    const sorted = [...tabulationRankings].sort((a, b) => {
      const diff = getScore(b) - getScore(a);
      if (Math.abs(diff) > 0.0001) return diff;
      const totalDiff = b.totalWeightedScore - a.totalWeightedScore;
      if (Math.abs(totalDiff) > 0.0001) return totalDiff;
      return a.contestant.number - b.contestant.number;
    });

    const mapped = sorted.map((row, idx) => ({
      ...row,
      displayScore: getScore(row),
      displayRank: idx + 1,
      isDisplayTied: false
    }));

    for (let i = 0; i < mapped.length; i++) {
      if (i > 0 && Math.abs(mapped[i].displayScore - mapped[i - 1].displayScore) < 0.001) {
        mapped[i].displayRank = mapped[i - 1].displayRank;
        mapped[i].isDisplayTied = true;
        mapped[i - 1].isDisplayTied = true;
      }
    }

    return mapped;
  }, [tabulationRankings, stageFilter]);

  const divisionLabel =
    activeDivision === 'all'
      ? 'All Divisions'
      : activeDivision === 'male'
      ? 'Male Division'
      : 'Female Division';
  const stageLabel =
    stageFilter === 'pre_pageant'
      ? `Pre-Pageant (${prePageantWeight}%)`
      : stageFilter === 'coronation'
      ? `Coronation Night (${coronationWeight}%)`
      : 'Overall (100%)';
  const scoreUnitLabel =
    stageFilter === 'pre_pageant'
      ? 'Pre-Pageant Avg'
      : stageFilter === 'coronation'
      ? 'Coronation Avg'
      : 'Tabulated Points';
  const top3 = displayRows.slice(0, 3);

  const getWeightedSub = (row: DisplayRow) => {
    if (stageFilter === 'pre_pageant') {
      return `${(row.prePageantWeightedScore ?? 0).toFixed(2)} / ${prePageantWeight}% weighted`;
    }
    if (stageFilter === 'coronation') {
      return `${(row.coronationWeightedScore ?? 0).toFixed(2)} / ${coronationWeight}% weighted`;
    }
    return `Pre ${(row.prePageantWeightedScore ?? 0).toFixed(2)} · Coro ${(row.coronationWeightedScore ?? 0).toFixed(2)}`;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-amber-400 uppercase tracking-wider mb-1">
            Automated Tabulation Standings · {divisionLabel} · {stageLabel}
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-100 tracking-wide">
            {divisionLabel} Leaderboard
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Calculated via {eventConfig.rankingSystem.replace(/_/g, ' ').toUpperCase()} across {visibleSegments.length} competitive {visibleSegments.length === 1 ? 'category' : 'categories'}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Event Stage Switcher */}
          <div className="inline-flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                setStageFilter('all');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                stageFilter === 'all'
                  ? 'bg-amber-400 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Overall ({prePageantWeight + coronationWeight}%)
            </button>
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                setStageFilter('pre_pageant');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                stageFilter === 'pre_pageant'
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  : 'text-slate-400 hover:text-rose-300 border border-transparent'
              }`}
            >
              Pre-Pageant
              <span className="font-mono text-[10px] opacity-85">{prePageantWeight}%</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                setStageFilter('coronation');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                stageFilter === 'coronation'
                  ? 'bg-blue-500/20 text-blue-300 border border-blue-400/45'
                  : 'text-slate-400 hover:text-blue-300 border border-transparent'
              }`}
            >
              Coronation
              <span className="font-mono text-[10px] opacity-85">{coronationWeight}%</span>
            </button>
          </div>

          {/* Division Switcher */}
          <div className="inline-flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                setActiveDivision('all');
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeDivision === 'all'
                  ? 'bg-amber-400 text-slate-950 shadow-sm'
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
                {femaleRankings.length + maleRankings.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                setActiveDivision('female');
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeDivision === 'female'
                  ? 'bg-amber-400 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Female</span>
              <span
                className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                  activeDivision === 'female'
                    ? 'bg-slate-950/15 text-slate-950'
                    : 'bg-rose-500/15 text-rose-400'
                }`}
              >
                {femaleRankings.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                setActiveDivision('male');
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeDivision === 'male'
                  ? 'bg-amber-400 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>Male</span>
              <span
                className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                  activeDivision === 'male'
                    ? 'bg-slate-950/15 text-slate-950'
                    : 'bg-blue-500/15 text-blue-400'
                }`}
              >
                {maleRankings.length}
              </span>
            </button>
          </div>
        </div>
      </div>

      {displayRows.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center space-y-2 shadow-xl">
          <h2 className="font-serif text-xl font-bold text-slate-100">
            No {divisionLabel} Standings Yet
          </h2>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Add candidates to the {divisionLabel} in Pageant Setup to display live rankings and podium winners.
          </p>
        </div>
      ) : (
        <>
          {/* Podium Showcase for Top 3 */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
            {/* 2nd Place (Silver) */}
            {top3[1] && (
              <div className="md:order-1 bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between relative shadow-lg">
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-slate-700 text-slate-200 text-[11px] font-bold uppercase tracking-wider border border-slate-600">
                  2nd Place · 1st Runner Up
                </div>
                <div className="flex flex-col items-center text-center mt-3">
                  <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-slate-400/40 mb-3 bg-slate-950">
                    {top3[1].contestant.photoUrl ? (
                      <img src={top3[1].contestant.photoUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-bold text-slate-400">
                        #{top3[1].contestant.number}
                      </div>
                    )}
                  </div>
                  <div className="font-mono text-xs font-bold text-slate-400">#{top3[1].contestant.number}</div>
                  <h3 className="font-serif text-lg font-bold text-slate-100">{top3[1].contestant.name}</h3>
                  <p className="text-xs text-slate-400">{top3[1].contestant.representing}</p>
                </div>
                <div className="mt-4 pt-4 border-t border-slate-800 text-center">
                  <div className="font-mono text-2xl font-extrabold text-slate-200 tabular-nums">
                    {top3[1].displayScore.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">{scoreUnitLabel}</div>
                  <div className="text-[10px] font-mono text-slate-400 mt-0.5">{getWeightedSub(top3[1])}</div>
                </div>
              </div>
            )}

            {/* 1st Place (Gold / Crowned Leader) */}
            {top3[0] && (
              <div className="md:order-2 bg-gradient-to-b from-amber-950/30 to-slate-900 border-2 border-amber-500/50 rounded-2xl p-6 flex flex-col justify-between relative shadow-2xl shadow-amber-500/10">
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 shadow-md whitespace-nowrap">
                  <Crown className="w-3.5 h-3.5" />
                  1st Place · {activeDivision === 'all' ? 'Overall Leader' : activeDivision === 'male' ? 'Male Leader' : 'Female Leader'}
                </div>
                <div className="flex flex-col items-center text-center mt-2">
                  <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-amber-400 mb-3 bg-slate-950 shadow-lg shadow-amber-500/20">
                    {top3[0].contestant.photoUrl ? (
                      <img src={top3[0].contestant.photoUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-bold text-amber-400">
                        #{top3[0].contestant.number}
                      </div>
                    )}
                  </div>
                  <div className="font-mono text-xs font-bold text-amber-400">#{top3[0].contestant.number}</div>
                  <h3 className="font-serif text-xl font-bold text-slate-100">{top3[0].contestant.name}</h3>
                  <p className="text-xs text-amber-300 font-medium">{top3[0].contestant.representing}</p>
                </div>
                <div className="mt-4 pt-4 border-t border-amber-500/20 text-center">
                  <div className="font-mono text-3xl font-extrabold text-amber-400 tabular-nums">
                    {top3[0].displayScore.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-amber-400/80 uppercase font-semibold">{scoreUnitLabel}</div>
                  <div className="text-[10px] font-mono text-amber-300/80 mt-0.5">{getWeightedSub(top3[0])}</div>
                </div>
              </div>
            )}

            {/* 3rd Place (Bronze) */}
            {top3[2] && (
              <div className="md:order-3 bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between relative shadow-lg">
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-amber-800/80 text-amber-200 text-[11px] font-bold uppercase tracking-wider border border-amber-700/60">
                  3rd Place · 2nd Runner Up
                </div>
                <div className="flex flex-col items-center text-center mt-3">
                  <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-amber-700/40 mb-3 bg-slate-950">
                    {top3[2].contestant.photoUrl ? (
                      <img src={top3[2].contestant.photoUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-bold text-amber-600">
                        #{top3[2].contestant.number}
                      </div>
                    )}
                  </div>
                  <div className="font-mono text-xs font-bold text-amber-600">#{top3[2].contestant.number}</div>
                  <h3 className="font-serif text-lg font-bold text-slate-100">{top3[2].contestant.name}</h3>
                  <p className="text-xs text-slate-400">{top3[2].contestant.representing}</p>
                </div>
                <div className="mt-4 pt-4 border-t border-slate-800 text-center">
                  <div className="font-mono text-2xl font-extrabold text-slate-200 tabular-nums">
                    {top3[2].displayScore.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">{scoreUnitLabel}</div>
                  <div className="text-[10px] font-mono text-slate-400 mt-0.5">{getWeightedSub(top3[2])}</div>
                </div>
              </div>
            )}
          </div>

          {/* Complete Leaderboard Table */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="p-4 sm:p-5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <h3 className="font-semibold text-lg text-slate-100">
                  Full {divisionLabel} Standings
                </h3>
                <span
                  className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border ${
                    stageFilter === 'pre_pageant'
                      ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                      : stageFilter === 'coronation'
                      ? 'bg-blue-500/15 text-blue-400 border-blue-400/35'
                      : 'bg-amber-400/15 text-amber-400 border-amber-400/35'
                  }`}
                >
                  {stageLabel}
                </span>
              </div>
              <span className="text-xs text-slate-400">Ranks updated in real time</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950/80 text-slate-400 uppercase text-[11px] font-mono border-b border-slate-800">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Rank</th>
                    <th className="px-4 py-3 font-semibold">No.</th>
                    <th className="px-4 py-3 font-semibold">Candidate</th>
                    <th className="px-4 py-3 font-semibold">Representing</th>
                    {visibleSegments.map((seg) => {
                      const isPre = seg.eventStage === 'pre_pageant';
                      return (
                        <th key={seg.id} className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                          <div>{seg.name.split(' ')[0]}</div>
                          <div className={`text-[9px] font-bold ${isPre ? 'text-rose-400' : 'text-blue-400'}`}>
                            {isPre ? 'PRE' : 'CORO'} · {seg.weight}%
                          </div>
                        </th>
                      );
                    })}
                    {stageFilter === 'all' ? (
                      <>
                        <th className="px-3 py-3 text-right font-bold text-rose-400 whitespace-nowrap">
                          Pre ({prePageantWeight}%)
                        </th>
                        <th className="px-3 py-3 text-right font-bold text-blue-400 whitespace-nowrap">
                          Coro ({coronationWeight}%)
                        </th>
                        <th className="px-4 py-3 text-right font-bold text-amber-400 whitespace-nowrap">
                          Total Score
                        </th>
                      </>
                    ) : (
                      <>
                        <th className="px-3 py-3 text-right font-bold text-slate-300 whitespace-nowrap">
                          Weighted ({stageFilter === 'pre_pageant' ? prePageantWeight : coronationWeight}%)
                        </th>
                        <th className="px-4 py-3 text-right font-bold text-amber-400 whitespace-nowrap">
                          Stage Avg
                        </th>
                      </>
                    )}
                    <th className="px-4 py-3 text-right font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 font-sans">
                  {displayRows.map((row) => (
                    <tr key={row.contestant.id} className="hover:bg-slate-850/60 transition-colors">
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
                          <div>
                            <div className="font-semibold text-slate-100 flex items-center gap-1.5">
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
                            </div>
                            {row.isDisplayTied && (
                              <span className="text-[10px] text-amber-400 font-mono">Tied Rank</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-400 whitespace-nowrap">
                        {row.contestant.representing}
                      </td>

                      {/* Segment Breakdown Columns */}
                      {visibleSegments.map((seg) => {
                        const segScore = row.segmentScores[seg.id];
                        return (
                          <td key={seg.id} className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {segScore ? (
                              <span className="text-slate-300 font-medium">
                                {segScore.effectiveScore.toFixed(2)}
                              </span>
                            ) : (
                              <span className="text-slate-500">-</span>
                            )}
                          </td>
                        );
                      })}

                      {stageFilter === 'all' ? (
                        <>
                          <td className="px-3 py-3 text-right font-mono font-semibold text-rose-400 tabular-nums whitespace-nowrap">
                            {(row.prePageantWeightedScore ?? 0).toFixed(2)}
                          </td>
                          <td className="px-3 py-3 text-right font-mono font-semibold text-blue-400 tabular-nums whitespace-nowrap">
                            {(row.coronationWeightedScore ?? 0).toFixed(2)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-amber-400 text-sm tabular-nums whitespace-nowrap">
                            {row.totalWeightedScore.toFixed(2)}
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="px-3 py-3 text-right font-mono font-semibold text-slate-300 tabular-nums whitespace-nowrap">
                            {(stageFilter === 'pre_pageant'
                              ? row.prePageantWeightedScore ?? 0
                              : row.coronationWeightedScore ?? 0
                            ).toFixed(2)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-amber-400 text-sm tabular-nums whitespace-nowrap">
                            {row.displayScore.toFixed(2)}
                          </td>
                        </>
                      )}

                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                          {row.contestant.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
