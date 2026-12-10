import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';
import { createRequireAuth } from '../src/middleware/require-auth.js';
import { errorHandler } from '../src/middleware/error-handler.js';
import { notFound } from '../src/middleware/not-found.js';
import { createDashboardRouter } from '../src/routes/dashboard.routes.js';

const JWT_SECRET = 'test-dashboard-jwt-secret-with-high-entropy-987654';

function createInMemoryDb() {
  const users = new Map([
    ['user-1', { id: 'user-1', name: 'Ankit', email: 'ankit@example.test', isActive: true }],
    ['user-2', { id: 'user-2', name: 'Meera', email: 'meera@example.test', isActive: true }],
    ['user-inactive', { id: 'user-inactive', name: 'Inactive', email: 'off@example.test', isActive: false }],
  ]);
  const preferences = new Map();

  return {
    preferences,
    user: {
      async findUnique({ where }) {
        return users.get(where.id) || null;
      },
    },
    dashboardPreference: {
      async findUnique({ where }) {
        return preferences.get(where.userId) || null;
      },
      async upsert({ where, create, update }) {
        const existing = preferences.get(where.userId);
        const now = new Date();
        const record = existing
          ? { ...existing, layout: update.layout, updatedAt: now }
          : { id: `pref-${where.userId}`, userId: create.userId, layout: create.layout, createdAt: now, updatedAt: now };
        preferences.set(where.userId, record);
        return record;
      },
      async deleteMany({ where }) {
        const existed = preferences.delete(where.userId);
        return { count: existed ? 1 : 0 };
      },
    },
  };
}

function signToken(sub) {
  return jwt.sign({}, JWT_SECRET, { algorithm: 'HS256', subject: sub, expiresIn: '15m' });
}

describe('Dashboard widget preferences API (/api/v1/dashboard)', () => {
  let server;
  let baseUrl;
  let db;

  before(async () => {
    db = createInMemoryDb();
    const app = express();
    app.use(express.json());
    const auth = createRequireAuth({ db, getSecret: () => JWT_SECRET });
    app.use('/api/v1/dashboard', createDashboardRouter({ db, authMiddleware: auth }));
    app.use(notFound);
    app.use(errorHandler);

    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  });

  it('returns the supported widget catalog from GET /api/v1/dashboard/widgets', async () => {
    const res = await fetch(`${baseUrl}/api/v1/dashboard/widgets`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data.widgets.length, 6);
  });

  it('enforces backend authentication on GET, PUT, and DELETE /api/v1/dashboard/preferences', async () => {
    for (const method of ['GET', 'PUT', 'DELETE']) {
      const res = await fetch(`${baseUrl}/api/v1/dashboard/preferences`, {
        method,
        headers: { 'content-type': 'application/json' },
        ...(method === 'PUT' ? { body: JSON.stringify({ widgets: [{ id: 'my-tasks' }] }) } : {}),
      });
      assert.equal(res.status, 401);
    }

    const inactiveRes = await fetch(`${baseUrl}/api/v1/dashboard/preferences`, {
      headers: { authorization: `Bearer ${signToken('user-inactive')}` },
    });
    assert.equal(inactiveRes.status, 401);
  });

  it('returns default layout for a new user and persists per-user layout across requests', async () => {
    const token1 = signToken('user-1');
    const token2 = signToken('user-2');

    const initialRes = await fetch(`${baseUrl}/api/v1/dashboard/preferences`, {
      headers: { authorization: `Bearer ${token1}` },
    });
    const initialBody = await initialRes.json();
    assert.equal(initialRes.status, 200);
    assert.equal(initialBody.data.isDefault, true);
    assert.equal(initialBody.data.widgets.length, 4);

    // Save custom layout for user-1 (spoofed userId in payload must be ignored).
    const saveRes = await fetch(`${baseUrl}/api/v1/dashboard/preferences`, {
      method: 'PUT',
      headers: {
        authorization: `Bearer ${token1}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        userId: 'user-2',
        widgets: [
          { id: 'recent-activities', config: { limit: 3 } },
          { id: 'my-tasks', config: { limit: 10, showCompleted: true } },
        ],
      }),
    });
    const saveBody = await saveRes.json();
    assert.equal(saveRes.status, 200);
    assert.equal(saveBody.data.isDefault, false);
    assert.deepEqual(
      saveBody.data.widgets.map((w) => w.id),
      ['recent-activities', 'my-tasks']
    );

    // Reload user-1 preferences.
    const reloadRes = await fetch(`${baseUrl}/api/v1/dashboard/preferences`, {
      headers: { authorization: `Bearer ${token1}` },
    });
    const reloadBody = await reloadRes.json();
    assert.equal(reloadBody.data.isDefault, false);
    assert.deepEqual(
      reloadBody.data.widgets.map((w) => w.id),
      ['recent-activities', 'my-tasks']
    );

    // User-2 remains isolated on defaults.
    const user2Res = await fetch(`${baseUrl}/api/v1/dashboard/preferences`, {
      headers: { authorization: `Bearer ${token2}` },
    });
    const user2Body = await user2Res.json();
    assert.equal(user2Body.data.isDefault, true);
  });

  it('rejects empty layouts, duplicate widget IDs, unsupported widgets, and invalid configs', async () => {
    const token1 = signToken('user-1');

    const invalidPayloads = [
      { widgets: [] },
      { widgets: [{ id: 'my-tasks' }, { id: 'my-tasks' }] },
      { widgets: [{ id: 'unsupported-widget' }] },
      { widgets: [{ id: 'my-tasks', config: { limit: 999 } }] },
    ];

    for (const payload of invalidPayloads) {
      const res = await fetch(`${baseUrl}/api/v1/dashboard/preferences`, {
        method: 'PUT',
        headers: {
          authorization: `Bearer ${token1}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      assert.equal(res.status, 400);
      assert.equal(body.success, false);
    }
  });

  it('restores defaults on DELETE /api/v1/dashboard/preferences', async () => {
    const token1 = signToken('user-1');
    const delRes = await fetch(`${baseUrl}/api/v1/dashboard/preferences`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${token1}` },
    });
    const delBody = await delRes.json();
    assert.equal(delRes.status, 200);
    assert.equal(delBody.data.isDefault, true);
    assert.equal(delBody.data.widgets.length, 4);
  });
});
