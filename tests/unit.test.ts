import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import {
  CaptchaStore,
  generateServerAudienceUid,
  hashPassword,
  requireAdminAuth,
  sanitizeAdminUser,
  sanitizeAudienceUser,
  signAdminToken,
  verifyAdminToken,
  verifyPassword,
} from '../server/security.ts';
import { AsyncJsonUserStore, AsyncSemaphore, BoundedTtlCache } from '../server/store.ts';
import {
  calculatePointsForRound,
  computeAudienceScoreFromResponses,
  evaluateUserChoice,
  normalizeRoundKey,
} from '../src/services/audienceScoringService.ts';
import {
  checkContentCompliance,
  normalizeAntiEvasionText,
  removeVietnameseAccents,
  validateUsernameCompliance,
} from '../src/utils/vnLawCompliance.ts';
import type { StoredAdminUser, StoredAudienceUser } from '../server/types.ts';

function solveCaptchaQuestion(question: string): string {
  const [aStr, op, bStr] = question.split(' ');
  const a = Number(aStr);
  const b = Number(bStr);
  return String(op === '+' ? a + b : a - b);
}

describe('server/security unit tests', () => {
  it('signs and verifies HMAC admin tokens, rejecting tampered or expired tokens', () => {
    const token = signAdminToken({ id: 'adm_1', username: 'host1', role: 'OPERATOR' });
    const parsed = verifyAdminToken(token);
    assert.ok(parsed);
    assert.equal(parsed.sub, 'adm_1');
    assert.equal(parsed.username, 'host1');
    assert.equal(parsed.role, 'OPERATOR');

    const parts = token.split('.');
    const tamperedSig = `${parts[0]}.${parts[1]}.${parts[2].slice(0, -1)}x`;
    assert.equal(verifyAdminToken(tamperedSig), null);

    const expiredToken = signAdminToken({ id: 'adm_2', username: 'host2', role: 'SUPER_ADMIN' }, -5000);
    assert.equal(verifyAdminToken(expiredToken), null);
  });

  it('hashes and verifies passwords via scrypt timing-safe comparison', () => {
    const salt = '0123456789abcdef0123456789abcdef';
    const digest = hashPassword('BtiStrongPass#2027', salt);
    assert.equal(verifyPassword('BtiStrongPass#2027', salt, digest).valid, true);
    assert.equal(verifyPassword('WrongPass', salt, digest).valid, false);
    assert.equal(verifyPassword('', salt, digest).valid, false);
  });

  it('enforces RBAC purely from verified token role regardless of callerRole body spoofing', () => {
    const operatorToken = signAdminToken({ id: 'op_1', username: 'op1', role: 'OPERATOR' });
    const middleware = requireAdminAuth('SUPER_ADMIN');

    let statusCode = 200;
    let bodyPayload: any = null;
    let nextCalled = false;

    const req: any = {
      headers: { authorization: `Bearer ${operatorToken}` },
      body: { callerRole: 'SUPER_ADMIN' },
    };
    const res: any = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(data: any) {
        bodyPayload = data;
        return this;
      },
    };

    middleware(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(statusCode, 403);
    assert.ok(bodyPayload?.error);

    const superToken = signAdminToken({ id: 'sup_1', username: 'master', role: 'SUPER_ADMIN' });
    const superReq: any = {
      headers: { authorization: `Bearer ${superToken}` },
      body: {},
    };
    let superNext = false;
    middleware(superReq, res, () => {
      superNext = true;
    });
    assert.equal(superNext, true);
    assert.equal(superReq.adminSession?.role, 'SUPER_ADMIN');
  });

  it('enforces single-use CAPTCHA challenges and sanitizes sensitive PII fields', () => {
    const store = new CaptchaStore(10);
    const { captchaId, question } = store.generate();
    const answer = solveCaptchaQuestion(question);

    assert.equal(store.verify(captchaId, '99999'), false);
    // Single-use: even a correct answer fails after first verification attempt consumed the challenge
    assert.equal(store.verify(captchaId, answer), false);

    const c2 = store.generate();
    assert.equal(store.verify(c2.captchaId, solveCaptchaQuestion(c2.question)), true);
    assert.equal(store.verify(c2.captchaId, solveCaptchaQuestion(c2.question)), false);

    const safeAdmin = sanitizeAdminUser({
      id: 'a1',
      username: 'tech1',
      fullName: 'Tech One',
      technicalRole: 'SERVER_OPERATOR',
      role: 'OPERATOR',
      status: 'APPROVED',
      authProvider: 'local',
      passwordHash: 'secret-hash',
      salt: 'secret-salt',
      activationCode: '123456',
      resetCode: '654321',
      createdAt: 1000,
    } satisfies StoredAdminUser);
    assert.equal('passwordHash' in safeAdmin, false);
    assert.equal('salt' in safeAdmin, false);
    assert.equal('activationCode' in safeAdmin, false);
    assert.equal('resetCode' in safeAdmin, false);

    const safeAudience = sanitizeAudienceUser({
      uid: 'u1',
      username: 'sv01',
      name: 'Nguyen Van A',
      mssv: 'B21DCCN001',
      gender: '1',
      birthYear: '2003',
      anonymizedUid: '031112345678',
      authProvider: 'local',
      passwordHash: 'secret-hash',
      salt: 'secret-salt',
      activationCode: '111222',
      resetCode: '333444',
      registeredAt: 1000,
    } satisfies StoredAudienceUser);
    assert.equal('passwordHash' in safeAudience, false);
    assert.equal('salt' in safeAudience, false);

    const uidA = generateServerAudienceUid('Nguyễn Văn A', 'B21DCCN001', '1', '2003');
    const uidB = generateServerAudienceUid('Nguyen Van A', 'B21DCCN001', '1', '2003');
    assert.equal(uidA.length, 12);
    assert.equal(uidA, uidB);
  });
});

describe('server/store AsyncJsonUserStore & concurrency primitives', () => {
  const tempDirs: string[] = [];

  after(() => {
    for (const dir of tempDirs) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('maintains O(1) indexes and flushes atomically to disk', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bti-store-test-'));
    tempDirs.push(tmpDir);
    const filePath = path.join(tmpDir, 'users.json');

    const store = new AsyncJsonUserStore<{ uid: string; mssv: string; email?: string }>(filePath, {
      uid: (u) => u.uid,
      mssv: (u) => u.mssv.toLowerCase(),
      email: (u) => u.email?.toLowerCase(),
    });

    store.upsert({ uid: 'u1', mssv: 'SV001', email: 'sv1@ptit.edu.vn' });
    store.upsert({ uid: 'u2', mssv: 'SV002', email: 'sv2@ptit.edu.vn' });

    assert.equal(store.findByIndex('mssv', 'sv001')?.uid, 'u1');
    assert.equal(store.findByIndex('email', 'sv2@ptit.edu.vn')?.uid, 'u2');

    const removed = store.deleteWhere((u) => u.uid === 'u1');
    assert.equal(removed, 1);
    assert.equal(store.findByIndex('mssv', 'sv001'), undefined);

    await store.flushNow();
    const persisted = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    assert.equal(persisted.length, 1);
    assert.equal(persisted[0].uid, 'u2');
  });

  it('bounds concurrency in AsyncSemaphore and expires entries in BoundedTtlCache', async () => {
    const sem = new AsyncSemaphore(3, 10);
    let currentActive = 0;
    let maxObserved = 0;

    await Promise.all(
      Array.from({ length: 12 }, (_, idx) =>
        sem.run(async () => {
          currentActive++;
          maxObserved = Math.max(maxObserved, currentActive);
          await new Promise((r) => setTimeout(r, 8));
          currentActive--;
          return idx;
        })
      )
    );
    assert.ok(maxObserved <= 3 && maxObserved >= 2);

    const cache = new BoundedTtlCache<string>(3);
    cache.set('k1', 'v1', 5000);
    assert.equal(cache.get('k1'), 'v1');
    cache.set('k-expired', 'old', -10);
    assert.equal(cache.get('k-expired'), undefined);
  });
});

describe('audienceScoringService & vnLawCompliance domain rules', () => {
  it('scores rounds accurately with speed bonuses, partial TF4, and confidence multipliers', () => {
    assert.equal(normalizeRoundKey('Vòng 1: Khởi động chung'), 'round1');
    assert.equal(normalizeRoundKey('VCNV_KEYWORD'), 'round2');
    assert.equal(normalizeRoundKey('TT_03'), 'round3');
    assert.equal(normalizeRoundKey('Vòng 4: Về đích'), 'round4');

    // Round 1 fast bonus (< 3s => 15đ)
    const r1Fast = calculatePointsForRound('round1', { isCorrect: true, latencySec: 1.8 });
    assert.equal(r1Fast.pointsEarned, 15);

    // Round 3 20s tiers & confidence multiplier
    const r3Top = calculatePointsForRound('round3', { isCorrect: true, latencySec: 4.2, timeLimit: 20 });
    assert.equal(r3Top.pointsEarned, 40);

    // Round 4 TRUE_FALSE_4 partial & All-In double-down
    const tf4Partial = evaluateUserChoice('a:Đ,b:S,c:Đ,d:S', 'a:Đ,b:S,c:S,d:Đ', 'TRUE_FALSE_4', 'VD_01');
    assert.equal(tf4Partial.isCorrect, false);
    assert.equal(tf4Partial.partialPoints, 20);

    const r4AllInSuccess = evaluateUserChoice('A', 'A', 'MULTIPLE_CHOICE', 'VD_02', 3.0, undefined, 30, 2.0, true);
    assert.equal(r4AllInSuccess.pointsEarned, 80);

    const r4AllInWrong = evaluateUserChoice('B', 'A', 'MULTIPLE_CHOICE', 'VD_02', 3.0, undefined, 30, 2.0, true);
    assert.equal(r4AllInWrong.pointsEarned, -40);

    const aggregated = computeAudienceScoreFromResponses(
      {
        KD_01: {
          u1: {
            uid: 'u1',
            question_id: 'KD_01',
            choice: 'A',
            latency_sec: 2.0,
            timestamp: 1000,
            user_info: { uid: 'u1', name: 'A', mssv: 'SV1', anonymizedUid: '111' },
          } as any,
        },
      },
      'u1',
      'SV1',
      [
        {
          id: 'KD_01',
          round_name: 'Vòng 1: Khởi động chung',
          round_type: 'MULTIPLE_CHOICE',
          question_text: 'Test?',
          options: { A: 'Yes', B: 'No' },
          correct_key: 'A',
          time_limit: 15,
        } as any,
      ]
    );
    assert.equal(aggregated.totalScore, 15);
    assert.equal(aggregated.scoreBreakdown.round1, 15);
  });

  it('normalizes Vietnamese accents, leetspeak, and moderates unsafe inputs', () => {
    assert.equal(removeVietnameseAccents('Đặng Minh Khôi'), 'Dang Minh Khoi');
    assert.ok(normalizeAntiEvasionText('L34k d3').includes('leak de'));

    const safe = checkContentCompliance('Chúc đội thi thật tự tin và bứt phá!', 'CHAT');
    assert.equal(safe.isSafe, true);
    assert.equal(safe.severity, 'SAFE');

    const blockedName = validateUsernameCompliance('oc cho 123');
    assert.equal(blockedName.isValid, false);

    const blockedCheat = checkContentCompliance('cho xin dap an cau 3 di', 'CHAT');
    assert.equal(blockedCheat.isSafe, false);
    assert.equal(blockedCheat.category, 'CHEATING_CONTEST');
  });
});
