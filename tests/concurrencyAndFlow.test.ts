import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../server/app.ts';
import { signAdminToken } from '../server/security.ts';

function solveCaptcha(question: string): string {
  const [aStr, op, bStr] = question.split(' ');
  const a = Number(aStr);
  const b = Number(bStr);
  return String(op === '+' ? a + b : a - b);
}

describe('Express API Integration & 200-Client Auditorium Load Simulation', () => {
  let server: http.Server;
  let baseUrl = '';
  let stores: ReturnType<typeof createApp>['stores'];

  before(async () => {
    const built = createApp({ isDev: true, persistToDisk: false });
    stores = built.stores;
    await new Promise<void>((resolve) => {
      server = built.app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (typeof (server as any).closeAllConnections === 'function') {
      (server as any).closeAllConnections();
    }
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    setTimeout(() => process.exit(0), 100).unref();
  });

  async function fetchJson(route: string, init: RequestInit = {}) {
    const res = await fetch(`${baseUrl}${route}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  }

  async function getSolvedCaptcha() {
    const { data } = await fetchJson('/api/captcha');
    return { captchaId: data.captchaId as string, captchaAnswer: solveCaptcha(data.question as string) };
  }

  it('enforces Admin authentication, server-derived RBAC, and anti-spoofing on privileged routes', async () => {
    // Seed an operator account in the in-memory store
    stores.adminUsers.upsert({
      id: 'tech_op_1',
      username: 'op_stage',
      fullName: 'Stage Operator',
      technicalRole: 'STAGE_COORDINATOR',
      role: 'OPERATOR',
      status: 'APPROVED',
      authProvider: 'local',
      createdAt: Date.now(),
    });

    // Unauthenticated call must fail with 401
    const unauth = await fetchJson('/api/admin/users');
    assert.equal(unauth.status, 401);

    // Master passcode login mints SUPER_ADMIN token
    const masterLogin = await fetchJson('/api/admin-login', {
      method: 'POST',
      body: JSON.stringify({ passcode: 'BTI2027Admin' }),
    });
    assert.equal(masterLogin.status, 200);
    assert.ok(masterLogin.data.token);
    assert.equal(masterLogin.data.user.role, 'SUPER_ADMIN');

    // OPERATOR token attempting SUPER_ADMIN-only revocation must be rejected (403) even with forged callerRole
    const operatorToken = signAdminToken({ id: 'tech_op_1', username: 'op_stage', role: 'OPERATOR' });
    const spoofAttempt = await fetchJson('/api/admin/update-status', {
      method: 'POST',
      headers: { Authorization: `Bearer ${operatorToken}` },
      body: JSON.stringify({ userId: 'tech_op_1', status: 'REVOKED', callerRole: 'SUPER_ADMIN' }),
    });
    assert.equal(spoofAttempt.status, 403);

    // Master SUPER_ADMIN token can list and revoke
    const listRes = await fetchJson('/api/admin/users', {
      headers: { Authorization: `Bearer ${masterLogin.data.token}` },
    });
    assert.equal(listRes.status, 200);
    assert.equal(listRes.data.users.length, 1);

    const revokeRes = await fetchJson('/api/admin/update-status', {
      method: 'POST',
      headers: { Authorization: `Bearer ${masterLogin.data.token}` },
      body: JSON.stringify({ userId: 'tech_op_1', status: 'REVOKED' }),
    });
    assert.equal(revokeRes.status, 200);
    assert.equal(revokeRes.data.user.status, 'REVOKED');
  });

  it('completes Audience registration, duplicate MSSV guard, login, and SW Background Sync idempotency', async () => {
    const cap1 = await getSolvedCaptcha();
    const reg1 = await fetchJson('/api/audience/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Trần Minh Tuấn',
        mssv: 'B23DCAT099',
        password: 'Password123!',
        gender: '1',
        birthYear: '2005',
        ...cap1,
      }),
    });
    assert.equal(reg1.status, 201);
    assert.equal(reg1.data.user.mssv, 'B23DCAT099');

    // Duplicate local MSSV rejected with 409
    const cap2 = await getSolvedCaptcha();
    const dupReg = await fetchJson('/api/audience/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Duplicate User',
        mssv: 'B23DCAT099',
        password: 'Password123!',
        ...cap2,
      }),
    });
    assert.equal(dupReg.status, 409);

    // Local login succeeds with valid CAPTCHA
    const cap3 = await getSolvedCaptcha();
    const loginRes = await fetchJson('/api/audience/login', {
      method: 'POST',
      body: JSON.stringify({
        identifier: 'B23DCAT099',
        password: 'Password123!',
        ...cap3,
      }),
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.data.user.mssv, 'B23DCAT099');

    // SW Background Sync replay idempotency
    const syncPayload = {
      questionId: 'KD_01',
      uid: reg1.data.user.uid,
      choice: 'A',
      dedupeKey: 'sync_test_kd01_u1',
    };
    const firstSync = await fetchJson('/api/responses/sync', {
      method: 'POST',
      body: JSON.stringify(syncPayload),
    });
    assert.equal(firstSync.status, 200);
    assert.equal(firstSync.data.deduplicated, false);

    const replaySync = await fetchJson('/api/responses/sync', {
      method: 'POST',
      headers: { 'X-BTI-Background-Sync-Replay': '1' },
      body: JSON.stringify(syncPayload),
    });
    assert.equal(replaySync.status, 200);
    assert.equal(replaySync.data.replayedBySw, true);
    assert.equal(replaySync.data.deduplicated, true);
  });

  it('handles 200 concurrent audience quick-access + response sync requests without drops', async () => {
    const totalClients = 200;
    const seededClients: Array<{ mssv: string; anonymizedUid: string; uid: string }> = [];

    for (let i = 0; i < totalClients; i++) {
      const mssv = `B27SIM${String(i).padStart(4, '0')}`;
      const anonymizedUid = `051000${String(i).padStart(6, '0')}`;
      const uid = `aud_sim_${i}`;
      seededClients.push({ mssv, anonymizedUid, uid });
      stores.audienceUsers.upsert({
        uid,
        username: mssv.toLowerCase(),
        name: `Khán giả ${i}`,
        mssv,
        gender: '1',
        birthYear: '2005',
        anonymizedUid,
        authProvider: 'local',
        registeredAt: Date.now(),
      });
    }

    const startedAt = performance.now();
    const results = await Promise.all(
      seededClients.map(async (client, idx) => {
        const qa = await fetchJson('/api/audience/quick-access', {
          method: 'POST',
          body: JSON.stringify({ mssv: client.mssv, anonymizedUid: client.anonymizedUid }),
        });
        const sync = await fetchJson('/api/responses/sync', {
          method: 'POST',
          body: JSON.stringify({
            questionId: 'TT_01',
            uid: client.uid,
            choice: ['A', 'B', 'C', 'D'][idx % 4],
            dedupeKey: `sim_tt01_${client.uid}`,
          }),
        });
        return { qaStatus: qa.status, syncStatus: sync.status, syncOk: sync.data?.ok };
      })
    );
    const elapsedMs = performance.now() - startedAt;

    assert.equal(results.length, totalClients);
    for (const r of results) {
      assert.equal(r.qaStatus, 200);
      assert.equal(r.syncStatus, 200);
      assert.equal(r.syncOk, true);
    }
    assert.ok(elapsedMs < 15000, `200-client simulation took too long: ${elapsedMs.toFixed(1)}ms`);
  });
});
