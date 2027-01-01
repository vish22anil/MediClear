// The AI, older saved reports and the results page all used different words for
// the same thing. Everything goes through here so a serious result can never
// fall back to "Normal" just because the word was unexpected.

const ALIASES = {
  normal: 'normal',
  ok: 'normal',
  attention: 'attention',
  warning: 'attention',
  abnormal: 'attention',
  moderate: 'attention',
  urgent: 'urgent',
  critical: 'urgent',
  severe: 'urgent',
  emergency: 'urgent',
};

const RANK = { normal: 0, attention: 1, urgent: 2 };

export const SEVERITY_LABELS = {
  normal: 'Normal',
  attention: 'Needs attention',
  urgent: 'Urgent',
};

export const SEVERITY_BADGES = {
  normal: 'bg-accent/10 text-accent border-accent/20',
  attention: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20',
  urgent: 'bg-destructive/10 text-destructive border-destructive/20',
};

// Anything missing or unknown is shown as "Needs attention", not "Normal".
export function normalizeSeverity(value) {
  const key = String(value ?? '').trim().toLowerCase();
  return Object.hasOwn(ALIASES, key) ? ALIASES[key] : 'attention';
}

// A medicine we could not read is never "Normal".
export function termSeverity(term) {
  const level = normalizeSeverity(term.severity);
  return term.readable === false && level === 'normal' ? 'attention' : level;
}

export function overallSeverity(report) {
  const levels = [
    ...(report?.key_findings || []).map((item) => normalizeSeverity(item.status)),
    ...(report?.key_terms || []).map((item) => termSeverity(item)),
  ];
  // Nothing was found in the report, so there is nothing to call normal.
  if (levels.length === 0) return 'attention';
  return levels.reduce((worst, level) => (RANK[level] > RANK[worst] ? level : worst), 'normal');
}
