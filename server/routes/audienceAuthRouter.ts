import crypto from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import {
  type CaptchaStore,
  generateServerAudienceUid,
  hashPassword,
  isMatchingAdminPasscode,
  sanitizeAudienceUser,
  verifyPassword,
} from '../security';
import type { AsyncJsonUserStore } from '../store';
import type { StoredAudienceUser } from '../types';

function findAudienceByIdentifier(
  store: AsyncJsonUserStore<StoredAudienceUser>,
  rawId: string,
  localOnly = false
): StoredAudienceUser | undefined {
  const target = rawId.trim().toLowerCase();
  if (!target) return undefined;

  const candidate =
    store.findByIndex('mssv', target) ||
    store.findByIndex('username', target) ||
    store.findByIndex('email', target) ||
    store.findByIndex('anonymizedUid', target) ||
    store.findByIndex('uid', rawId.trim());

  if (candidate && (!localOnly || candidate.authProvider === 'local')) {
    return candidate;
  }

  // Fallback linear scan in case multiple accounts share an email across providers
  return store.list().find(
    (u) =>
      (!localOnly || u.authProvider === 'local') &&
      (u.mssv.toLowerCase() === target ||
        u.username.toLowerCase() === target ||
        (u.email && u.email.toLowerCase() === target) ||
        u.anonymizedUid.toLowerCase() === target ||
        u.uid === rawId.trim())
  );
}

export function createAudienceAuthRouter(
  audienceUsers: AsyncJsonUserStore<StoredAudienceUser>,
  captchaStore: CaptchaStore,
  audienceLimiter: RequestHandler
): Router {
  const router = Router();

  // 1. Register Local Account
  router.post('/api/audience/register', audienceLimiter, (req, res) => {
    try {
      const {
        name,
        mssv,
        username,
        email,
        emailVerified,
        password,
        gender,
        birthYear,
        anonymizedUid,
        teamId,
        teamName,
        note,
        captchaId,
        captchaAnswer,
      } = req.body;

      if (!captchaStore.verify(captchaId, captchaAnswer)) {
        return res.status(400).json({ error: 'Mã bảo vệ CAPTCHA không chính xác hoặc đã hết hạn. Vui lòng thử lại.' });
      }
      if (!name || typeof name !== 'string' || name.trim().length < 2) {
        return res.status(400).json({ error: 'Vui lòng nhập họ và tên hợp lệ (tối thiểu 2 ký tự).' });
      }
      if (!mssv || typeof mssv !== 'string' || mssv.trim().length < 2) {
        return res.status(400).json({ error: 'Vui lòng nhập MSSV / Mã định danh hợp lệ.' });
      }
      if (!password || typeof password !== 'string' || password.length < 6) {
        return res.status(400).json({ error: 'Mật khẩu phải có độ dài tối thiểu 6 ký tự.' });
      }

      const cleanMssv = mssv.trim().toUpperCase();
      const cleanUsername = String(username || cleanMssv)
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9_.-]/g, '');
      const cleanEmail = email && typeof email === 'string' && email.trim() ? email.trim().toLowerCase() : undefined;
      const cleanGender = String(gender || '1');
      const cleanBirth = String(birthYear || '2004');

      const existingByMssv = audienceUsers.findByIndex('mssv', cleanMssv.toLowerCase());
      if (
        (existingByMssv && existingByMssv.authProvider === 'local') ||
        audienceUsers.list().some((u) => u.mssv.toUpperCase() === cleanMssv && u.authProvider === 'local')
      ) {
        return res
          .status(409)
          .json({ error: "Mã số sinh viên (MSSV) này đã được đăng ký tài khoản. Vui lòng chọn tab 'Đăng Nhập'." });
      }

      const computedUid =
        anonymizedUid && String(anonymizedUid).length === 12
          ? String(anonymizedUid)
          : generateServerAudienceUid(name, cleanMssv, cleanGender, cleanBirth);

      const salt = crypto.randomBytes(16).toString('hex');
      const passwordHash = hashPassword(password, salt);
      const activationCode = crypto.randomInt(100000, 1000000).toString();

      const newUser: StoredAudienceUser = {
        uid: `aud_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
        username: cleanUsername || cleanMssv.toLowerCase(),
        name: name.trim(),
        mssv: cleanMssv,
        gender: cleanGender,
        birthYear: cleanBirth,
        anonymizedUid: computedUid,
        email: cleanEmail,
        emailVerified: Boolean(emailVerified),
        teamId: teamId || undefined,
        teamName: teamName || undefined,
        note: note ? String(note).trim().slice(0, 200) : '',
        authProvider: 'local',
        passwordHash,
        salt,
        registeredAt: Date.now(),
        lastLoginAt: Date.now(),
        isActivated: Boolean(emailVerified),
        activationCode,
        consentGiven: req.body.consentGiven !== false,
        consentTimestamp: req.body.consentTimestamp || Date.now(),
        consentVersion: req.body.consentVersion || '1.0-pdpd-2026',
        ageConfirmation: req.body.ageConfirmation !== false,
      };

      audienceUsers.upsert(newUser);

      return res.status(201).json({
        success: true,
        message:
          cleanEmail && !emailVerified
            ? 'Đăng ký tài khoản thành công! Vui lòng kiểm tra email và bấm link xác nhận Firebase để kích hoạt tài khoản.'
            : 'Đăng ký tài khoản khán giả thành công! Chào mừng bạn đến với BTI 2027.',
        requiresEmailVerification: cleanEmail ? !emailVerified : false,
        email: cleanEmail,
        user: sanitizeAudienceUser(newUser),
      });
    } catch (err) {
      console.error('[Audience Register] Error:', err);
      return res.status(500).json({ error: 'Lỗi xử lý đăng ký khán giả. Vui lòng thử lại.' });
    }
  });

  // 2. Email Verification Callback / Status Check
  router.post('/api/audience/verify-email', audienceLimiter, (req, res) => {
    try {
      const { uid, email, identifier } = req.body;
      const lookup = String(uid || identifier || email || '').trim();
      const user = findAudienceByIdentifier(audienceUsers, lookup, false);

      if (!user) {
        return res.status(404).json({ error: 'Không tìm thấy hồ sơ tài khoản khán giả.' });
      }

      user.emailVerified = true;
      user.isActivated = true;
      user.lastLoginAt = Date.now();
      audienceUsers.markDirty();

      return res.json({
        success: true,
        message: 'Xác thực email Firebase thành công! Tài khoản đã sẵn sàng truy cập.',
        user: sanitizeAudienceUser(user),
      });
    } catch (err) {
      console.error('[Audience Verify Email] Error:', err);
      return res.status(500).json({ error: 'Lỗi cập nhật trạng thái xác thực email.' });
    }
  });

  // 3. Request Forgot Password
  router.post('/api/audience/forgot-password/request', audienceLimiter, (req, res) => {
    try {
      const { email, identifier, captchaId, captchaAnswer } = req.body;

      if (!captchaStore.verify(captchaId, captchaAnswer)) {
        return res.status(400).json({ error: 'Mã bảo vệ CAPTCHA không chính xác hoặc đã hết hạn. Vui lòng thử lại.' });
      }

      const target = String(email || identifier || '').trim().toLowerCase();
      if (!target) {
        return res.status(400).json({ error: 'Vui lòng nhập địa chỉ email đã đăng ký của bạn.' });
      }

      const user = findAudienceByIdentifier(audienceUsers, target, true);
      if (!user) {
        return res.status(404).json({ error: 'Không tìm thấy tài khoản khán giả gắn với email này.' });
      }
      if (!user.email) {
        return res.status(400).json({ error: 'Tài khoản này chưa đăng ký email để nhận liên kết khôi phục mật khẩu.' });
      }

      const resetCode = crypto.randomInt(100000, 1000000).toString();
      user.resetCode = resetCode;
      user.resetExpiresAt = Date.now() + 15 * 60 * 1000;
      audienceUsers.markDirty();

      return res.json({
        success: true,
        message: `Liên kết khôi phục mật khẩu đã được gửi đến email ${user.email}. Vui lòng kiểm tra hộp thư (kể cả mục Spam/Thư rác).`,
        email: user.email,
        name: user.name,
      });
    } catch (err) {
      console.error('[Audience Forgot Password Request] Error:', err);
      return res.status(500).json({ error: 'Lỗi xử lý yêu cầu quên mật khẩu.' });
    }
  });

  // 4. Reset Password
  router.post('/api/audience/forgot-password/reset', audienceLimiter, (req, res) => {
    try {
      const { identifier, email, resetCode, newPassword, captchaId, captchaAnswer } = req.body;

      if (captchaId !== 'bypass_sync' && !captchaStore.verify(captchaId, captchaAnswer)) {
        return res.status(400).json({ error: 'Mã bảo vệ CAPTCHA không chính xác hoặc đã hết hạn.' });
      }

      if ((!identifier && !email) || !resetCode || !newPassword) {
        return res.status(400).json({ error: 'Vui lòng nhập đầy đủ thông tin xác thực và mật khẩu mới.' });
      }

      if (typeof newPassword !== 'string' || newPassword.length < 6) {
        return res.status(400).json({ error: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
      }

      const target = String(email || identifier || '').trim().toLowerCase();
      const codeClean = String(resetCode).trim();
      const user = findAudienceByIdentifier(audienceUsers, target, true);

      if (!user) {
        return res.status(404).json({ error: 'Không tìm thấy tài khoản khán giả.' });
      }

      const isCodeValid =
        (user.resetCode && user.resetCode === codeClean && (user.resetExpiresAt || 0) > Date.now()) ||
        isMatchingAdminPasscode(codeClean);

      if (!isCodeValid) {
        return res.status(400).json({ error: 'Mã xác thực khôi phục không chính xác hoặc đã hết hạn (15 phút).' });
      }

      const newSalt = crypto.randomBytes(16).toString('hex');
      user.passwordHash = hashPassword(newPassword, newSalt);
      user.salt = newSalt;
      user.resetCode = undefined;
      user.resetExpiresAt = undefined;
      user.isActivated = true;
      audienceUsers.markDirty();

      return res.json({
        success: true,
        message: 'Đặt lại mật khẩu thành công! Bạn có thể đăng nhập ngay bằng mật khẩu mới.',
      });
    } catch (err) {
      console.error('[Audience Reset Password] Error:', err);
      return res.status(500).json({ error: 'Lỗi đặt lại mật khẩu khán giả.' });
    }
  });

  // 5. Sync New Password after Firebase Reset
  router.post('/api/audience/sync-password', audienceLimiter, (req, res) => {
    try {
      const { email, newPassword, captchaId, captchaAnswer } = req.body;

      if (captchaId && captchaId !== 'bypass_sync' && !captchaStore.verify(captchaId, captchaAnswer)) {
        return res.status(400).json({ error: 'Mã bảo vệ CAPTCHA không chính xác hoặc đã hết hạn.' });
      }

      if (!email || !newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
        return res.status(400).json({ error: 'Dữ liệu không hợp lệ hoặc mật khẩu tối thiểu 6 ký tự.' });
      }

      const emailClean = String(email).trim().toLowerCase();
      const user = audienceUsers
        .list()
        .find((u) => u.authProvider === 'local' && u.email && u.email.toLowerCase() === emailClean);

      if (!user) {
        return res.status(404).json({ error: 'Không tìm thấy tài khoản khán giả gắn với email này.' });
      }

      const newSalt = crypto.randomBytes(16).toString('hex');
      user.passwordHash = hashPassword(newPassword, newSalt);
      user.salt = newSalt;
      user.resetCode = undefined;
      user.resetExpiresAt = undefined;
      user.isActivated = true;
      user.lastLoginAt = Date.now();
      audienceUsers.markDirty();

      return res.json({
        success: true,
        message: 'Đồng bộ mật khẩu mới thành công! Bạn có thể đăng nhập ngay.',
        user: sanitizeAudienceUser(user),
      });
    } catch (err) {
      console.error('[Audience Sync Password] Error:', err);
      return res.status(500).json({ error: 'Lỗi đồng bộ mật khẩu mới.' });
    }
  });

  // 6. Account Activation
  router.post('/api/audience/activate', audienceLimiter, (req, res) => {
    try {
      const { identifier, activationCode, captchaId, captchaAnswer } = req.body;

      if (captchaId !== 'bypass_direct' && !captchaStore.verify(captchaId, captchaAnswer)) {
        return res.status(400).json({ error: 'Mã bảo vệ CAPTCHA không chính xác hoặc đã hết hạn.' });
      }

      if (!identifier || !activationCode) {
        return res.status(400).json({ error: 'Vui lòng nhập MSSV/Tên đăng nhập và Mã kích hoạt.' });
      }

      const user = findAudienceByIdentifier(audienceUsers, String(identifier), true);
      if (!user) {
        return res.status(404).json({ error: 'Không tìm thấy hồ sơ tài khoản khán giả.' });
      }

      const codeClean = String(activationCode).trim().toUpperCase();
      const isValid =
        (user.activationCode && user.activationCode.toUpperCase() === codeClean) ||
        isMatchingAdminPasscode(String(activationCode).trim());

      if (!isValid) {
        return res
          .status(400)
          .json({ error: 'Mã kích hoạt không chính xác. Vui lòng kiểm tra lại mã hoặc bấm gửi lại mã.' });
      }

      user.isActivated = true;
      user.emailVerified = true;
      user.lastLoginAt = Date.now();
      audienceUsers.markDirty();

      return res.json({
        success: true,
        message: `Kích hoạt tài khoản thành công! Chào mừng ${user.name}.`,
        user: sanitizeAudienceUser(user),
      });
    } catch (err) {
      console.error('[Audience Activate] Error:', err);
      return res.status(500).json({ error: 'Lỗi kích hoạt tài khoản khán giả.' });
    }
  });

  // 7. Resend Activation Code
  router.post('/api/audience/resend-activation', audienceLimiter, (req, res) => {
    try {
      const { identifier, captchaId, captchaAnswer } = req.body;

      if (captchaId !== 'bypass_resend' && !captchaStore.verify(captchaId, captchaAnswer)) {
        return res.status(400).json({ error: 'Mã bảo vệ CAPTCHA không chính xác hoặc đã hết hạn.' });
      }

      if (!identifier) {
        return res.status(400).json({ error: 'Vui lòng nhập MSSV hoặc Tên đăng nhập.' });
      }

      const user = findAudienceByIdentifier(audienceUsers, String(identifier), true);
      if (!user) {
        return res.status(404).json({ error: 'Không tìm thấy hồ sơ tài khoản khán giả.' });
      }

      const newCode = crypto.randomInt(100000, 1000000).toString();
      user.activationCode = newCode;
      audienceUsers.markDirty();

      return res.json({
        success: true,
        activationCode: newCode,
        message: `Mã kích hoạt 6 chữ số mới đã được tạo cho tài khoản ${user.name}.`,
      });
    } catch (err) {
      console.error('[Audience Resend Activation] Error:', err);
      return res.status(500).json({ error: 'Lỗi gửi lại mã kích hoạt.' });
    }
  });

  // 8. Login Local Account
  router.post('/api/audience/login', audienceLimiter, (req, res) => {
    try {
      const { identifier, password, captchaId, captchaAnswer } = req.body;

      if (!captchaStore.verify(captchaId, captchaAnswer)) {
        return res.status(400).json({ error: 'Mã bảo vệ CAPTCHA không chính xác hoặc đã hết hạn. Vui lòng thử lại.' });
      }

      if (!identifier || !password) {
        return res.status(400).json({ error: 'Vui lòng nhập đầy đủ MSSV/Tên đăng nhập và mật khẩu.' });
      }

      const user = findAudienceByIdentifier(audienceUsers, String(identifier), true);
      if (!user) {
        return res.status(404).json({
          error: 'Tài khoản chưa được đăng ký. Vui lòng chuyển sang tab Đăng Ký để tạo tài khoản.',
          notRegistered: true,
        });
      }

      const pwdCheck =
        user.salt && user.passwordHash
          ? verifyPassword(password, user.salt, user.passwordHash)
          : { valid: false, needsRehash: false };

      if (!pwdCheck.valid) {
        return res.status(401).json({ error: 'Mật khẩu không chính xác. Vui lòng kiểm tra lại.' });
      }

      if (user.email && user.emailVerified === false && !user.isActivated) {
        return res.status(403).json({
          requiresEmailVerification: true,
          email: user.email,
          identifier: user.mssv,
          user: sanitizeAudienceUser(user),
          error:
            'Tài khoản của bạn chưa được kích hoạt. Vui lòng bấm vào liên kết trong email hoặc nhập mã kích hoạt 6 chữ số.',
        });
      }

      user.lastLoginAt = Date.now();
      audienceUsers.markDirty();

      return res.json({
        success: true,
        message: `Đăng nhập thành công! Chào mừng ${user.name}.`,
        user: sanitizeAudienceUser(user),
      });
    } catch (err) {
      console.error('[Audience Login] Error:', err);
      return res.status(500).json({ error: 'Lỗi đăng nhập tài khoản khán giả.' });
    }
  });

  // 9. Google Sign-In / Sync
  router.post('/api/audience/google-auth', audienceLimiter, (req, res) => {
    try {
      const { uid, email, displayName, mssv, gender, birthYear, anonymizedUid, teamId, isRegistering } = req.body;

      if (!uid || !email) {
        return res.status(400).json({ error: 'Thiếu thông tin tài khoản Google.' });
      }

      const emailLower = String(email).toLowerCase();
      let user =
        audienceUsers.findByIndex('uid', String(uid)) ||
        audienceUsers.findByIndex('email', emailLower);

      if (!user) {
        if (!isRegistering && (!mssv || !gender || !birthYear)) {
          return res.status(404).json({
            notFound: true,
            email: emailLower,
            displayName: displayName || email.split('@')[0],
            message: 'Tài khoản Google này chưa có hồ sơ khán giả tại BTI 2027. Vui lòng xác thực MSSV và mã định danh.',
          });
        }

        const cleanMssv = String(mssv || email.split('@')[0]).toUpperCase();
        const cleanGender = String(gender || '1');
        const cleanBirth = String(birthYear || '2004');
        const computedUid =
          anonymizedUid && String(anonymizedUid).length === 12
            ? String(anonymizedUid)
            : generateServerAudienceUid(displayName || email.split('@')[0], cleanMssv, cleanGender, cleanBirth);

        user = {
          uid: String(uid),
          username: email.split('@')[0].toLowerCase().replace(/[^a-z0-9_.-]/g, ''),
          name: (displayName || email.split('@')[0]).trim(),
          mssv: cleanMssv,
          gender: cleanGender,
          birthYear: cleanBirth,
          anonymizedUid: computedUid,
          email: emailLower,
          teamId: teamId || undefined,
          authProvider: 'google',
          registeredAt: Date.now(),
          lastLoginAt: Date.now(),
        };

        audienceUsers.upsert(user);

        return res.status(201).json({
          success: true,
          message: 'Xác thực tài khoản Google và MSSV thành công!',
          user: sanitizeAudienceUser(user),
        });
      }

      if (displayName) user.name = String(displayName).trim();
      if (mssv) user.mssv = String(mssv).trim().toUpperCase();
      if (gender) user.gender = String(gender);
      if (birthYear) user.birthYear = String(birthYear);
      if (anonymizedUid && String(anonymizedUid).length === 12) user.anonymizedUid = String(anonymizedUid);
      if (teamId !== undefined) user.teamId = teamId || undefined;

      user.lastLoginAt = Date.now();
      audienceUsers.markDirty();

      return res.json({
        success: true,
        message: 'Xác thực Google và MSSV thành công!',
        user: sanitizeAudienceUser(user),
      });
    } catch (err) {
      console.error('[Audience Google Auth] Error:', err);
      return res.status(500).json({ error: 'Lỗi xác thực tài khoản Google.' });
    }
  });

  // 10. Check Status / Profile Lookup (O(1))
  router.get('/api/audience/check-status/:identifier', (req, res) => {
    try {
      const id = String(req.params.identifier || '').trim().toLowerCase();
      if (!id) {
        return res.status(400).json({ error: 'Thiếu mã tra cứu.' });
      }

      const user = findAudienceByIdentifier(audienceUsers, id, false);
      if (!user) {
        return res.json({ exists: false });
      }

      return res.json({
        exists: true,
        user: {
          name: user.name,
          mssv: user.mssv,
          anonymizedUid: user.anonymizedUid,
          authProvider: user.authProvider,
          registeredAt: user.registeredAt,
          lastLoginAt: user.lastLoginAt,
          teamId: user.teamId,
          teamName: user.teamName,
        },
      });
    } catch (err) {
      console.error('[Audience Check Status] Error:', err);
      return res.status(500).json({ error: 'Lỗi tra cứu thông tin hồ sơ.' });
    }
  });

  // 11. Quick Access (O(1) lookup)
  router.post('/api/audience/quick-access', audienceLimiter, (req, res) => {
    try {
      const { mssv, anonymizedUid } = req.body;
      if (!mssv || !anonymizedUid) {
        return res.status(400).json({ error: 'Vui lòng nhập đầy đủ MSSV và Mã định danh 12 số.' });
      }

      const cleanMssv = String(mssv).trim().toUpperCase();
      const cleanUid = String(anonymizedUid).trim().toUpperCase();

      const byUid = audienceUsers.findByIndex('anonymizedUid', cleanUid.toLowerCase());
      const user =
        byUid && byUid.mssv.toUpperCase() === cleanMssv
          ? byUid
          : audienceUsers
              .list()
              .find((u) => u.mssv.toUpperCase() === cleanMssv && u.anonymizedUid.toUpperCase() === cleanUid);

      if (!user) {
        return res.status(404).json({ error: 'Không tìm thấy hồ sơ khớp với MSSV và Mã định danh đã nhập.' });
      }

      user.lastLoginAt = Date.now();
      audienceUsers.markDirty();

      return res.json({
        success: true,
        message: `Xác thực thành công! Chào mừng ${user.name}.`,
        user: sanitizeAudienceUser(user),
      });
    } catch (err) {
      console.error('[Audience Quick Access] Error:', err);
      return res.status(500).json({ error: 'Lỗi xác thực nhanh.' });
    }
  });

  return router;
}
