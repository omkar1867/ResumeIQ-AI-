import type { SavedReportRecord } from '../types/resume';

const HISTORY_KEY = 'resumeiq_local_reports_v1';
const THEME_KEY = 'resumeiq_theme_v1';
const MAX_SAVED_REPORTS = 12;

export function loadSavedReports(): SavedReportRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveReportToHistory(record: SavedReportRecord): SavedReportRecord[] {
  try {
    const existing = loadSavedReports().filter((r) => r.id !== record.id);
    const updated = [record, ...existing].slice(0, MAX_SAVED_REPORTS);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return [record];
  }
}

export function deleteSavedReport(id: string): SavedReportRecord[] {
  try {
    const updated = loadSavedReports().filter((r) => r.id !== id);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return [];
  }
}

export function clearAllSavedReports(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadThemePreference(): 'light' | 'dark' {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
  } catch {
    // Ignore storage errors
  }
  return 'light';
}

export function saveThemePreference(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}
