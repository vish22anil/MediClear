import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteReport, loadReports, saveReport } from '../src/utils/reportStore';

let saved;
beforeEach(() => {
  saved = {};
  vi.stubGlobal('localStorage', {
    getItem: (key) => saved[key] ?? null,
    setItem: (key, value) => {
      saved[key] = value;
    },
  });
});

describe('report store', () => {
  it('saves the newest report first and deletes by id', () => {
    saveReport({ id: '1' });
    saveReport({ id: '2' });
    expect(loadReports().map((report) => report.id)).toEqual(['2', '1']);
    deleteReport('2');
    expect(loadReports()).toEqual([{ id: '1' }]);
  });

  it('starts empty when the saved data is damaged', () => {
    saved.reports = '{broken';
    expect(loadReports()).toEqual([]);
  });

  it('explains when the browser is full', () => {
    localStorage.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    expect(() => saveReport({ id: '1' })).toThrow(/storage is full/);
  });
});
