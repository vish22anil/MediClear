import { expect, it } from 'vitest';
import { filterReports, typeName } from '../src/utils/reportFilter';

const reports = [
  { id: '1', title: 'Medical Report Analysis', report_type: 'prescription', key_terms: [{ term: 'Tab Metformin 500 mg' }] },
  { id: '2', title: 'Medical Report Analysis', report_type: 'lab_results', simplified_summary: 'Your blood sugar is high.' },
  { id: '3', title: 'Medical Report Analysis', report_type: 'other' },
];
const ids = (options) => filterReports(reports, options).map((report) => report.id);

it('shows everything until something is chosen', () => {
  expect(ids()).toEqual(['1', '2', '3']);
});

it('filters by report type', () => {
  expect(ids({ type: 'lab_results' })).toEqual(['2']);
});

it('finds a report by a medicine or a word in its summary', () => {
  expect(ids({ search: 'metformin' })).toEqual(['1']);
  expect(ids({ search: ' SUGAR high ' })).toEqual(['2']);
  expect(ids({ search: 'metformin', type: 'lab_results' })).toEqual([]);
});

it('has a name for unknown types', () => {
  expect(typeName('other')).toBe('Report');
});
