import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { DashboardView } from './components/DashboardView';
import {
  createInitialResources,
  createInitialTimetable,
} from './data/initialData';

describe('ClassRescue React UI Render Verification', () => {
  it('renders App immediately on initial load without blocking on Supabase', () => {
    const html = renderToString(React.createElement(App));
    expect(html).toContain('ClassRescue');
    expect(html).toContain('Operations Dashboard');
    expect(html).toContain('10:00–11:00');
    expect(html).toContain('SY-A');
    expect(html).toContain('DBMS Lab');
    expect(html).toContain('Analyze &amp; Rescue');
  });

  it('renders DashboardView with repaired Before/After comparison cleanly', () => {
    const tt = createInitialTimetable();
    tt[2] = {
      ...tt[2],
      faculty: 'Deshmukh',
      originalFaculty: 'Patil',
      status: 'repaired',
      repairReason: 'Patil unavailable -> Assigned Deshmukh',
    };
    const html = renderToString(
      React.createElement(DashboardView, {
        timetable: tt,
        resources: createInitialResources(),
        disruptions: [],
        latestDisruption: null,
        onAnalyzeRescue: async () => {},
        onRunOneClickDemo: async () => {},
        onResetSchedule: async () => {},
        demoProgress: null,
        isProcessing: false,
        onNavigate: () => {},
      })
    );
    expect(html).toContain('Before vs. After Schedule Comparison');
    expect(html).toContain('Deshmukh');
    expect(html).toContain('Patil');
  });
});
