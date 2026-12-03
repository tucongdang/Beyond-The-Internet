import { Router } from 'express';
import crypto from 'node:crypto';
import type { CaptchaStore } from '../security';
import { BoundedTtlCache } from '../store';

export function createHealthAndSyncRouter(captchaStore: CaptchaStore): Router {
  const router = Router();
  const idempotencyCache = new BoundedTtlCache<{
    ok: boolean;
    reconciled: boolean;
    questionId: string | null;
    uid: string | null;
    choice: string | null;
    reconciledAt: number;
  }>(5000);

  // Health check endpoint for Cloud Run (public)
  router.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', uptime: Math.round(process.uptime()), timestamp: Date.now() });
  });

  // Audience response reconciliation endpoint for HTTP submission & SW Background Sync replay
  router.post(['/api/responses', '/api/responses/sync', '/api/audience/response'], (req, res) => {
    const body = req.body;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ ok: false, error: 'Invalid response payload' });
      return;
    }

    const questionId = typeof body.questionId === 'string' ? body.questionId.trim().slice(0, 120) : '';
    const uid =
      typeof body.uid === 'string'
        ? body.uid.trim().slice(0, 120)
        : typeof body.user_info?.uid === 'string'
        ? body.user_info.uid.trim().slice(0, 120)
        : '';
    const choice =
      typeof body.choice === 'string'
        ? body.choice.slice(0, 1000)
        : typeof body.response?.choice === 'string'
        ? body.response.choice.slice(0, 1000)
        : '';

    if (!uid && !questionId && !body.id) {
      res.status(400).json({ ok: false, error: 'Missing response identifier (questionId or uid)' });
      return;
    }

    const isReplay = req.get('X-BTI-Background-Sync-Replay') === '1';
    const rawDedupe = typeof body.dedupeKey === 'string' ? body.dedupeKey.trim() : '';
    const dedupeKey =
      rawDedupe ||
      crypto
        .createHash('sha1')
        .update(`${uid}|${questionId}|${body.id || ''}|${choice}`)
        .digest('hex');

    const cached = idempotencyCache.get(dedupeKey);
    if (cached) {
      res.json({
        ...cached,
        replayedBySw: isReplay,
        deduplicated: true,
      });
      return;
    }

    const record = {
      ok: true,
      reconciled: true,
      questionId: questionId || null,
      uid: uid || null,
      choice: choice || null,
      reconciledAt: Date.now(),
    };
    idempotencyCache.set(dedupeKey, record, 60_000);

    res.json({
      ...record,
      replayedBySw: isReplay,
      deduplicated: false,
    });
  });

  // Vietnamese Legal & Security Policy Compliance Status
  router.get('/api/compliance/status', (_req, res) => {
    res.json({
      status: 'COMPLIANT',
      framework: 'Vietnamese Digital Compliance Framework 2025-2026 (vn-law-check)',
      regulations: [
        {
          code: 'LAW_91_2025_PDPD_DECREE_356_2025',
          name: 'Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 & Nghị định 356/2025/NĐ-CP',
          version: '2.0-pdpd-2026',
          features: [
            'Explicit Opt-in Consent Form (Article 9 Law 91/2025/QH15 & Article 6 Decree 356/2025/ND-CP)',
            'Children & Minor Data Protection (Article 24 Law 91/2025/QH15)',
            'Transparent Privacy Policy with 8 statutory articles & cross-border transfer disclosure (Article 20)',
            'Data Subject Rights & Statutory Response Timelines (Article 4 Law 91/2025 & Article 5 Decree 356/2025)',
            '72-hour Data Breach Notification Protocol (Article 23 Law 91/2025 & Article 28 Decree 356/2025)',
          ],
        },
        {
          code: 'CYBER_SECURITY_LAW_116_2025',
          name: 'Luật An ninh mạng số 116/2025/QH15 & Nghị định 333/2026/NĐ-CP',
          features: [
            'Real-time Automated Content Moderation (Anti-evasion normalizer)',
            'Hate speech, profanity, and sensitive content filtering for Chat, Shouts, and Q&A',
            'Rate limiting on all authentication & API routes to prevent brute-force attacks',
            'Security Headers (nosniff, SAMEORIGIN, strict-origin-when-cross-origin)',
          ],
        },
        {
          code: 'AI_LAW_134_2025_DECREE_142_2026',
          name: 'Luật Trí tuệ nhân tạo số 134/2025/QH15 & Nghị định 142/2026/NĐ-CP',
          features: [
            'Explicit AI System & AI Voice/Chat Labeling (Article 11 Law 134/2025/QH15 & Article 18 Decree 142/2026/ND-CP)',
            'Advisory disclaimer & low-risk boundary for AI generated messages (Article 9 Law 134/2025/QH15)',
            'Exam anti-cheat protection during active question rounds',
          ],
        },
      ],
      timestamp: Date.now(),
    });
  });

  // Shared CAPTCHA challenge endpoint
  router.get(['/api/admin/captcha', '/api/audience/captcha', '/api/captcha'], (_req, res) => {
    res.json(captchaStore.generate());
  });

  return router;
}
