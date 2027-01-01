const KEY = 'reports';

export function loadReports() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function saveReport(report) {
  try {
    localStorage.setItem(KEY, JSON.stringify([report, ...loadReports()]));
  } catch {
    throw new Error('Your browser storage is full. Delete an old report from History and try again.');
  }
}

export function deleteReport(id) {
  localStorage.setItem(KEY, JSON.stringify(loadReports().filter((report) => report.id !== id)));
}
