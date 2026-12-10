import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';
import { buildSync } from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { apiRequest, getApiBaseUrl } from '../src/api/client.js';
import {
  fetchDashboardPreferences,
  resetDashboardPreferences,
  saveDashboardPreferences,
} from '../src/features/dashboard/dashboard.api.js';
import { getDefaultDashboardLayout } from '../src/features/dashboard/widgetCatalog.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientRoot = path.resolve(__dirname, '..');

async function loadJsxModule(relativePath) {
  const absPath = path.resolve(clientRoot, relativePath);
  const result = buildSync({
    entryPoints: [absPath],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    jsx: 'automatic',
    packages: 'external',
  });
  const tmpFile = path.resolve(clientRoot, `.test-bundle-${process.pid}-${Date.now()}.mjs`);
  fs.writeFileSync(tmpFile, result.outputFiles[0].text);
  try {
    return await import(pathToFileURL(tmpFile).href);
  } finally {
    fs.unlinkSync(tmpFile);
  }
}

test('shared API client defaults to relative /api/v1 without hardcoded localhost or localStorage', () => {
  assert.equal(getApiBaseUrl(), '/api/v1');
  const clientSource = fs.readFileSync(path.resolve(clientRoot, 'src/api/client.js'), 'utf8');
  assert.doesNotMatch(clientSource, /https?:\/\/localhost/i);
  assert.doesNotMatch(clientSource, /\blocalStorage\.(getItem|setItem|removeItem|clear)\b/);
});

test('dashboard API client loads, persists, resets, and surfaces API/auth failures', async () => {
  let storedWidgets = null;

  const mockFetch = async (url, init = {}) => {
    const method = init.method || 'GET';
    if (url === '/api/v1/dashboard/preferences' && method === 'GET') {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            widgets: storedWidgets ?? getDefaultDashboardLayout(),
            isDefault: storedWidgets === null,
            updatedAt: storedWidgets ? '2026-12-10T10:00:00.000Z' : null,
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }
    if (url === '/api/v1/dashboard/preferences' && method === 'PUT') {
      const body = JSON.parse(init.body);
      storedWidgets = body.widgets;
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            widgets: storedWidgets,
            isDefault: false,
            updatedAt: '2026-12-10T10:05:00.000Z',
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }
    if (url === '/api/v1/dashboard/preferences' && method === 'DELETE') {
      storedWidgets = null;
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            widgets: getDefaultDashboardLayout(),
            isDefault: true,
            updatedAt: null,
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }
    return new Response(JSON.stringify({ success: false, message: 'Not found' }), {
      status: 404,
      headers: { 'content-type': 'application/json' },
    });
  };

  // Save custom order & reload.
  const customOrder = [
    { id: 'upcoming-deadlines', config: { daysAhead: 7, limit: 3 } },
    { id: 'team-members', config: { limit: 4 } },
  ];
  await saveDashboardPreferences(customOrder, { fetchImpl: mockFetch });
  const reloaded = await fetchDashboardPreferences({ fetchImpl: mockFetch });
  assert.deepEqual(
    reloaded.widgets.map((w) => w.id),
    ['upcoming-deadlines', 'team-members']
  );
  assert.equal(reloaded.isDefault, false);

  // Reset restores defaults.
  const reset = await resetDashboardPreferences({ fetchImpl: mockFetch });
  assert.equal(reset.isDefault, true);
  assert.equal(reset.widgets.length, 4);

  // 401 authorization failure surfaces structured ApiError.
  await assert.rejects(
    () =>
      apiRequest('/dashboard/preferences', {
        fetchImpl: async () =>
          new Response(
            JSON.stringify({ success: false, code: 'UNAUTHENTICATED', message: 'Auth required' }),
            { status: 401, headers: { 'content-type': 'application/json' } }
          ),
      }),
    (err) => err.status === 401 && err.code === 'UNAUTHENTICATED'
  );
});

test('DashboardPage, CustomizationPanel, and UnsupportedWidgetFallback render expected UI states', async () => {
  const { default: DashboardPage } = await loadJsxModule('src/features/dashboard/DashboardPage.jsx');
  const { default: CustomizationPanel } = await loadJsxModule(
    'src/features/dashboard/CustomizationPanel.jsx'
  );
  const { default: UnsupportedWidgetFallback } = await loadJsxModule(
    'src/features/dashboard/widgets/UnsupportedWidgetFallback.jsx'
  );

  // Default dashboard initial render (loading skeleton before effect runs).
  const dashboardHtml = renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(DashboardPage))
  );
  assert.match(dashboardHtml, /Your team overview/);
  assert.match(dashboardHtml, /Customize dashboard/);
  assert.match(dashboardHtml, /Loading dashboard/);

  // Customization panel shows Added vs Add widget buttons and prevents duplicates.
  const panelHtml = renderToStaticMarkup(
    React.createElement(CustomizationPanel, {
      activeWidgets: getDefaultDashboardLayout(),
      hasUnsavedChanges: true,
      isSaving: false,
      onAddWidget: () => {},
      onSaveLayout: () => {},
      onResetDefaults: () => {},
      onClose: () => {},
    })
  );
  assert.match(panelHtml, /Project Overview/);
  assert.match(panelHtml, /Already added/);
  assert.match(panelHtml, /Add widget/);
  assert.match(panelHtml, /Save layout/);
  assert.match(panelHtml, /Reset defaults/);

  // Unsupported widget fallback renders safe alert and remove button.
  const fallbackHtml = renderToStaticMarkup(
    React.createElement(UnsupportedWidgetFallback, {
      widgetId: 'legacy-unknown',
      canRemove: true,
      onRemove: () => {},
    })
  );
  assert.match(fallbackHtml, /legacy-unknown/);
  assert.match(fallbackHtml, /not supported/i);
  assert.match(fallbackHtml, /Remove unsupported widget/);
});

test('dashboard CSS enforces responsive breakpoints and prevents horizontal overflow', () => {
  const css = fs.readFileSync(path.resolve(clientRoot, 'src/styles.css'), 'utf8');
  assert.match(css, /\.dashboard-grid\s*\{[^}]*minmax\(0,\s*1fr\)/s);
  assert.match(css, /\.widget-card\s*\{[^}]*min-width:\s*0/s);
  assert.match(css, /@media\s*\(max-width:\s*900px\)/);
  assert.match(css, /@media\s*\(max-width:\s*600px\)/);
  assert.match(css, /@media\s*\(max-width:\s*380px\)/);
});
