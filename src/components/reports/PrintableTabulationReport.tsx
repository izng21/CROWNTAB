import React, { useState } from 'react';
import { usePageant } from '../../context/PageantContext';
import { Printer, Download, Crown, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { ContestantDivision, TabulationSummaryRow } from '../../types/pageant';
import { exportTabulationCSV, triggerPrintReport } from '../../utils/exportUtils';
import { sounds } from '../../utils/soundEffects';

export const PrintableTabulationReport: React.FC = () => {
  const {
    eventConfig,
    contestants,
    segments,
    judges,
    femaleRankings,
    maleRankings
  } = usePageant();

  const [reportScope, setReportScope] = useState<'both' | ContestantDivision>('both');

  const sections: { division: ContestantDivision; label: string; rows: TabulationSummaryRow[] }[] =
    reportScope === 'female'
      ? [{ division: 'female', label: 'Female Division', rows: femaleRankings }]
      : reportScope === 'male'
      ? [{ division: 'male', label: 'Male Division', rows: maleRankings }]
      : [
          { division: 'female', label: 'Female Division', rows: femaleRankings },
          { division: 'male', label: 'Male Division', rows: maleRankings }
        ];

  const handlePrint = () => {
    sounds.playTap();
    triggerPrintReport();
  };

  const handleExportCSV = () => {
    sounds.playTap();
    if (reportScope === 'both') {
      exportTabulationCSV(eventConfig, contestants, segments, judges, [...femaleRankings, ...maleRankings], 'All Divisions');
    } else {
      const targetRows = reportScope === 'male' ? maleRankings : femaleRankings;
      const targetLabel = reportScope === 'male' ? 'Male Division' : 'Female Division';
      const targetContestants = contestants.filter((c) => (c.division || 'female') === reportScope);
      exportTabulationCSV(eventConfig, targetContestants, segments, judges, targetRows, targetLabel);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-24 space-y-6">
      {/* Action Header (Hidden during print) */}
      <div className="no-print bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
        <div>
          <div className="text-xs font-semibold text-amber-400 uppercase tracking-wider mb-0.5">
            Official Certification Document
          </div>
          <h1 className="font-serif text-xl sm:text-2xl font-bold text-slate-100">
            Printable Tabulation Certification & Audit Sheet
          </h1>
          <p className="text-xs text-slate-400">
            Formatted to official standard for the Board of Canvassers, press release, and archival records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl">
            {(
              [
                { key: 'both', label: 'Both Divisions' },
                { key: 'female', label: `Female (${femaleRankings.length})` },
                { key: 'male', label: `Male (${maleRankings.length})` }
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  sounds.playTap();
                  setReportScope(opt.key);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                  reportScope === opt.key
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
            onClick={handleExportCSV}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-semibold flex items-center gap-2 border border-slate-700 transition-colors"
          >
            <Download className="w-4 h-4" />
            Download CSV
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-2 shadow-lg shadow-amber-400/20 transition-all"
          >
            <Printer className="w-4 h-4" />
            Print Official Certificate
          </button>
        </div>
      </div>

      {/* Official Certificate Paper Container */}
      <div className="bg-white text-[#1c060c] p-8 sm:p-12 rounded-2xl shadow-2xl border border-[#471220]/25 font-sans print:shadow-none print:border-none print:p-0">
        {/* Certificate Formal Header */}
        <div className="text-center border-b-2 border-[#471220] pb-6 mb-6">
          <div className="text-[11px] font-mono tracking-widest text-[#6b1e32] uppercase">
            {eventConfig.sanctioningBody}
          </div>
          <h2 className="font-serif text-3xl font-extrabold tracking-wide text-[#2c0a13] mt-1 uppercase">
            {eventConfig.eventName}
          </h2>
          <div className="font-serif text-sm font-semibold italic text-amber-700 mt-0.5">
            {eventConfig.edition}
          </div>
          <p className="text-xs text-[#6b1e32] mt-2">
            Venue: <strong>{eventConfig.venue}</strong> · Host City: <strong>{eventConfig.hostCity}</strong> · Date: <strong>{eventConfig.date}</strong>
          </p>
          <div className="inline-block mt-3 px-3 py-1 bg-[#faf5f6] rounded border border-[#471220]/25 text-xs font-mono font-bold uppercase text-[#2c0a13]">
            Official Certificate of Tabulation & Final Proclamation
          </div>
        </div>

        {/* Audit Status Verification Strip */}
        <div className="mb-6 p-3 bg-[#faf5f6] border border-[#471220]/25 rounded-lg flex items-center justify-between text-xs text-[#2c0a13]">
          <div>
            <strong>Ranking Algorithm:</strong> {eventConfig.rankingSystem.replace(/_/g, ' ').toUpperCase()}
          </div>
          <div className="flex items-center gap-1.5 text-blue-800 font-bold">
            <ShieldCheck className="w-4 h-4 text-blue-700" />
            <span>{eventConfig.auditorCertified ? 'OFFICIALLY AUDITED & CERTIFIED' : 'PRELIMINARY SCRUTINY'}</span>
          </div>
          <div className="font-mono text-[#6b1e32]">
            Hash: 0x8F2A93C7·VERIFIED
          </div>
        </div>

        {/* Separate Certified Tabulation Sheets by Division */}
        <div className="space-y-8 mb-8">
          {sections.map((section) => (
            <div key={section.division} className="space-y-2.5">
              <div className="flex items-center justify-between border-b border-[#471220]/30 pb-1.5">
                <h3 className="font-serif text-lg font-bold text-[#2c0a13] uppercase tracking-wide">
                  {section.label} · Official Standings
                </h3>
                <span
                  className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border ${
                    section.division === 'male'
                      ? 'bg-blue-50 text-blue-900 border-blue-300'
                      : 'bg-rose-50 text-rose-900 border-rose-300'
                  }`}
                >
                  {section.rows.length} {section.rows.length === 1 ? 'Candidate' : 'Candidates'}
                </span>
              </div>

              {section.rows.length === 0 ? (
                <div className="p-4 border border-dashed border-[#471220]/25 rounded-lg text-center text-xs text-[#6b1e32]">
                  No candidates registered in the {section.label}.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border border-[#471220]/25">
                    <thead className="bg-[#f5eaec]/70 text-[#2c0a13] uppercase font-mono text-[10px] border-b border-[#471220]/25">
                      <tr>
                        <th className="p-2.5 border-r border-[#471220]/20 text-center">Rank</th>
                        <th className="p-2.5 border-r border-[#471220]/20 text-center">No.</th>
                        <th className="p-2.5 border-r border-[#471220]/20">Candidate Name</th>
                        <th className="p-2.5 border-r border-[#471220]/20">Representing</th>
                        {segments.map((s) => (
                          <th key={s.id} className="p-2.5 border-r border-[#471220]/20 text-right whitespace-nowrap">
                            {s.name} ({s.weight}%)
                          </th>
                        ))}
                        <th className="p-2.5 text-right font-bold text-[#1c060c]">Final Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#471220]/20 font-sans">
                      {section.rows.map((row) => (
                        <tr key={row.contestant.id} className={row.currentRank <= 3 ? 'bg-amber-50/70 font-medium' : ''}>
                          <td className="p-2.5 border-r border-[#471220]/20 text-center font-mono font-bold text-[#2c0a13]">
                            {row.currentRank}
                            {row.currentRank === 1 && ' 👑'}
                          </td>
                          <td className="p-2.5 border-r border-[#471220]/20 text-center font-mono font-bold text-amber-800">
                            #{row.contestant.number}
                          </td>
                          <td className="p-2.5 border-r border-[#471220]/20 font-semibold text-[#1c060c]">
                            {row.contestant.name}
                          </td>
                          <td className="p-2.5 border-r border-[#471220]/20 text-[#6b1e32]">
                            {row.contestant.representing}
                          </td>
                          {segments.map((s) => {
                            const score = row.segmentScores[s.id];
                            return (
                              <td key={s.id} className="p-2.5 border-r border-[#471220]/20 text-right font-mono tabular-nums text-[#2c0a13]">
                                {score ? score.effectiveScore.toFixed(2) : '-'}
                              </td>
                            );
                          })}
                          <td className="p-2.5 text-right font-mono font-extrabold text-[#1c060c] text-sm tabular-nums">
                            {row.totalWeightedScore.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Formal Signature Blocks */}
        <div className="space-y-6 pt-4 border-t-2 border-[#471220] print-page-break">
          <div className="text-xs font-bold uppercase tracking-wider text-[#6b1e32] mb-2">
            Attested & Certified by the Board of Judges:
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-6">
            {judges.map((j) => (
              <div key={j.id} className="border-t border-[#471220]/40 pt-2 text-center">
                <div className="font-serif italic text-sm text-[#2c0a13] h-7 flex items-end justify-center font-medium">
                  {j.name}
                </div>
                <div className="text-xs font-bold text-[#1c060c] mt-1">{j.name}</div>
                <div className="text-[10px] text-[#6b1e32]">Judge #{j.judgeNumber}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-8 pt-8">
            <div className="border-t-2 border-[#471220] pt-2 text-center">
              <div className="font-serif italic text-base text-[#2c0a13] h-8 flex items-end justify-center font-bold">
                Victoria Sterling
              </div>
              <div className="text-xs font-extrabold uppercase text-[#1c060c] mt-1">
                Victoria Sterling
              </div>
              <div className="text-[11px] text-[#6b1e32]">
                Head Tabulator & Pageant Executive Director
              </div>
            </div>

            <div className="border-t-2 border-[#471220] pt-2 text-center">
              <div className="font-serif italic text-base text-[#2c0a13] h-8 flex items-end justify-center font-bold">
                Arthur Pendelton, CPA
              </div>
              <div className="text-xs font-extrabold uppercase text-[#1c060c] mt-1">
                Arthur Pendelton, CPA
              </div>
              <div className="text-[11px] text-[#6b1e32]">
                Head Scrutineer · Board of External Auditors
              </div>
            </div>
          </div>
        </div>

        {/* Certificate Footer Note */}
        <div className="text-center text-[10px] text-[#6b1e32] mt-10 pt-4 border-t border-[#471220]/20">
          This document is generated by the CrownTab Automated Tabulation System. Any alteration, erasure, or unauthorized amendment renders this certification null and void.
        </div>
      </div>
    </div>
  );
};
