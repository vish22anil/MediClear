export const REPORT_TYPES = {
  prescription: 'Prescription',
  lab_results: 'Lab Results',
  discharge_summary: 'Discharge Summary',
  radiology: 'Radiology',
  pathology: 'Pathology',
};

export const typeName = (type) => REPORT_TYPES[type] || 'Report';

// Every report has the same title, so search looks inside the report too.
const searchableText = (report) =>
  [
    report.title,
    typeName(report.report_type),
    report.simplified_summary,
    ...(report.key_terms || []).map((item) => item.term),
    ...(report.key_findings || []).map((item) => item.finding),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

export function filterReports(reports, { type = 'all', search = '' } = {}) {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return reports.filter((report) => {
    if (type !== 'all' && report.report_type !== type) return false;
    const text = searchableText(report);
    return words.every((word) => text.includes(word));
  });
}
