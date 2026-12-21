import { Contestant, Segment, User, TabulationSummaryRow, EventConfig, EventStage } from '../types/pageant';

export function exportTabulationCSV(
  config: EventConfig,
  contestants: Contestant[],
  segments: Segment[],
  judges: User[],
  rankings: TabulationSummaryRow[],
  divisionLabel?: string,
  stageScope: 'all' | EventStage = 'all'
) {
  const prePageantWeight = segments
    .filter((s) => s.eventStage === 'pre_pageant')
    .reduce((sum, s) => sum + s.weight, 0);
  const coronationWeight = segments
    .filter((s) => s.eventStage !== 'pre_pageant')
    .reduce((sum, s) => sum + s.weight, 0);

  const subtotalHeaders =
    stageScope === 'pre_pageant'
      ? [`Pre-Pageant Weighted (${prePageantWeight}%)`, 'Pre-Pageant Average (100%)']
      : stageScope === 'coronation'
      ? [`Coronation Weighted (${coronationWeight}%)`, 'Coronation Average (100%)']
      : [
          `Pre-Pageant Subtotal (${prePageantWeight}%)`,
          `Coronation Subtotal (${coronationWeight}%)`,
          'Final Tabulated Score'
        ];

  const headers = [
    'Division',
    'Rank',
    'Candidate No.',
    'Candidate Name',
    'Representing',
    ...segments.map((s) => `${s.eventStage === 'pre_pageant' ? 'Pre-Pageant' : 'Coronation'}: ${s.name} (${s.weight}%)`),
    ...subtotalHeaders,
    'Ordinal Rank Points',
    'Status'
  ];

  const rows = rankings.map((r, idx) => {
    const segScores = segments.map((s) => {
      const seg = r.segmentScores[s.id];
      return seg ? seg.effectiveScore.toFixed(2) : '0.00';
    });

    const subtotalValues =
      stageScope === 'pre_pageant'
        ? [(r.prePageantWeightedScore ?? 0).toFixed(2), (r.prePageantAverage ?? 0).toFixed(2)]
        : stageScope === 'coronation'
        ? [(r.coronationWeightedScore ?? 0).toFixed(2), (r.coronationAverage ?? 0).toFixed(2)]
        : [
            (r.prePageantWeightedScore ?? 0).toFixed(2),
            (r.coronationWeightedScore ?? 0).toFixed(2),
            r.totalWeightedScore.toFixed(2)
          ];

    return [
      r.contestant.division === 'male' ? 'MALE' : 'FEMALE',
      stageScope === 'all' ? r.currentRank : idx + 1,
      r.contestant.number,
      `"${r.contestant.name.replace(/"/g, '""')}"`,
      `"${r.contestant.representing.replace(/"/g, '""')}"`,
      ...segScores,
      ...subtotalValues,
      r.rankPoints,
      r.contestant.status.toUpperCase()
    ];
  });

  // Judge breakdown section
  const judgeHeaders = [
    '',
    '',
    '',
    'DETAILED JUDGES BREAKDOWN',
    '',
    ...judges.map(
      (j) => `${j.eventStage === 'pre_pageant' ? 'Pre-Pageant' : 'Coronation'} Judge ${j.judgeNumber || ''}: ${j.name}`
    )
  ];

  const csvContent = [
    `"${config.eventName}${divisionLabel ? ` - ${divisionLabel}` : ''} - Official Tabulation Summary"`,
    `"Edition: ${config.edition} | Date: ${config.date} | Venue: ${config.venue}"`,
    `"Ranking System: ${config.rankingSystem.replace(/_/g, ' ').toUpperCase()}"`,
    `"Auditor Status: ${config.auditorCertified ? 'OFFICIALLY CERTIFIED' : 'PRELIMINARY / UNOFFICIAL'}"`,
    '',
    headers.join(','),
    ...rows.map((row) => row.join(',')),
    '',
    judgeHeaders.join(',')
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${config.eventName.toLowerCase().replace(/\s+/g, '_')}_tabulation_results.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function triggerPrintReport() {
  window.print();
}
