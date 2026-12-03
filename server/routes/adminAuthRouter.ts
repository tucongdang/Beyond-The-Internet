import crypto from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import {
  type AuthenticatedAdminRequest,
  type CaptchaStore,
  hashPassword,
  isMatchingAdminPasscode,
  requireAdminAuth,
  sanitizeAdminUser,
  signAdminToken,
  verifyPassword,
} from '../security';
import type { AsyncJsonUserStore } from '../store';
import type { AdminStatus, StoredAdminUser, TechnicalRole } from '../types';

const VALID_TECH_ROLES = new Set<TechnicalRole>(['SERVER_OPERATOR', 'LED_OPERATOR', 'STAGE_COORDINATOR']);
const VALID_STATUSES = new Set<AdminStatus>(['APPROVED', 'REJECTED', 'REVOKED']);

function findAdminByUsernameOrEmail(
  store: AsyncJsonUserStore<StoredAdminUser>,
  username?: string,
  email?: string,
  localOnly = false
): StoredAdminUser | undefined {
  const cleanEmail = email ? String(email).trim().toLowerCase() : '';
  const cleanUsername = username ? String(username).trim().toLowerCase() : '';
  const candidate =
    (cleanUsername ? store.findByIndex('username', cleanUsername) : undefined) ||
    (cleanEmail ? store.findByIndex('email', cleanEmail) : undefined);

  if (candidate && (!localOnly || candidate.authProvider === 'local')) {
    return candidate;
  }

  return store.list().find(
    (u) =>
      (!localOnly || u.authProvider === 'local') &&
      ((cleanEmail && u.email && u.email.toLowerCase() === cleanEmail) ||
        (cleanUsername && u.username.toLowerCase() === cleanUsername))
  );
}

export function createAdminAuthRouter(
  adminUsers: AsyncJsonUserStore<StoredAdminUser>,
  captchaStore: CaptchaStore,
  loginLimiter: RequestHandler
): Router {
  const router = Router();

  // 1. Register Technical Admin Account
  router.post('/api/admin/register', loginLimiter, (req, res) => {
    try {
      const { fullName, username, password, technicalRole, email, emailVerified, note, captchaId, captchaAnswer } =
        req.body;

      if (!captchaStore.verify(captchaId, captchaAnswer)) {
        return res
          .status(400)
          .json({ error: 'Mã bảo vệ CAPTCHA không chính xác hoặc đã hết hạn. Vui lòng bấm làm mới.' });
      }
      if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
        return res.status(400).json({ error: 'Vui lòng nhập họ và tên hợp lệ (ít nhất 2 ký tự).' });
      }
      const cleanUsername = String(username || '').toLowerCase().trim();
      if (!/^[a-z0-9_.-]{3,30}$/.test(cleanUsername)) {
        return res.status(400).json({
          error: 'Tên đăng nhập phải từ 3-30 ký tự, chỉ gồm chữ cái, số, gạch dưới hoặc gạch ngang.',
        });
      }
      if (!password || typeof password !== 'string' || password.length < 6) {
        return res.status(400).json({ error: 'Mật khẩu phải có độ dài tối thiểu 6 ký tự.' });
      }
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ error: 'Vui lòng nhập địa chỉ Email hợp lệ để nhận liên kết xác thực tài khoản.' });
      }
      if (!technicalRole || !VALID_TECH_ROLES.has(technicalRole)) {
        return res.status(400).json({ error: 'Vui lòng chọn vị trí chuyên trách hợp lệ thuộc Ban Kỹ Thuật.' });
      }

      if (adminUsers.findByIndex('username', cleanUsername)) {
        return res.status(409).json({ error: 'Tên đăng nhập này đã được sử dụng. Vui lòng chọn tên khác.' });
      }
      if (adminUsers.findByIndex('email', cleanEmail)) {
        return res.status(409).json({ error: 'Địa chỉ Email này đã được đăng ký cho một tài khoản kỹ thuật khác.' });
      }

      const salt = crypto.randomBytes(16).toString('hex');
      const passwordHash = hashPassword(password, salt);

      const newUser: StoredAdminUser = {
        id: `tech_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
        username: cleanUsername,
        fullName: fullName.trim(),
        technicalRole,
        role: 'OPERATOR',
        status: 'PENDING',
        authProvider: 'local',
        email: cleanEmail,
        emailVerified: Boolean(emailVerified),
        passwordHash,
        salt,
        createdAt: Date.now(),
        note: note ? String(note).trim().slice(0, 300) : '',
      };

      adminUsers.upsert(newUser);

      return res.status(201).json({
        success: true,
        message: 'Đăng ký thành công! Vui lòng kiểm tra email và bấm link xác nhận Firebase để hoàn tất xác thực.',
        requiresEmailVerification: !emailVerified,
        email: cleanEmail,
        user: sanitizeAdminUser(newUser),
      });
    } catch (err) {
      console.error('[Admin Register] Error:', err);
      return res.status(500).json({ error: 'Lỗi xử lý đăng ký tài khoản. Vui lòng thử lại.' });
    }
  });

  // 2. Email Verification Callback
  router.post('/api/admin/verify-email', loginLimiter, (req, res) => {
    try {
      const { email, username } = req.body;
      const user = findAdminByUsernameOrEmail(adminUsers, username, email, false);
      if (!user) {
        return res.status(404).json({ error: 'Không tìm thấy hồ sơ kỹ thuật viên để xác thực email.' });
      }
      user.emailVerified = true;
      adminUsers.markDirty();
      return res.json({
        success: true,
        message: 'Xác thực email kỹ thuật viên thành công!',
        user: sanitizeAdminUser(user),
      });
    } catch (err) {
      console.error('[Admin Verify Email] Error:', err);
      return res.status(500).json({ error: 'Lỗi xử lý xác thực email.' });
    }
  });

  // 3. Request Forgot Password
  router.post('/api/admin/forgot-password/request', loginLimiter, (req, res) => {
    try {
      const { email, username, captchaId, captchaAnswer } = req.body;
      if (!captchaStore.verify(captchaId, captchaAnswer)) {
        return res.status(400).json({ error: 'Mã bảo vệ CAPTCHA không chính xác hoặc đã hết hạn. Vui lòng thử lại.' });
      }
      if (!email && !username) {
        return res.status(400).json({ error: 'Vui lòng nhập Email hoặc Tên đăng nhập để khôi phục mật khẩu.' });
      }

      const user = findAdminByUsernameOrEmail(adminUsers, username, email, true);
      if (!user || !user.email) {
        return res.status(404).json({ error: 'Không tìm thấy hồ sơ kỹ thuật viên có email liên kết phù hợp.' });
      }

      return res.json({
        success: true,
        message: `Yêu cầu khôi phục mật khẩu hợp lệ cho Quản trị viên ${user.fullName}. Hệ thống sẽ gửi email đặt lại mật khẩu an toàn đến ${user.email}.`,
        email: user.email,
        username: user.username,
        fullName: user.fullName,
      });
    } catch (err) {
      console.error('[Admin Forgot Password Request] Error:', err);
      return res.status(500).json({ error: 'Lỗi xử lý yêu cầu quên mật khẩu.' });
    }
  });

  // 4. Sync Password After Firebase Email Reset
  router.post('/api/admin/sync-password', loginLimiter, (req, res) => {
    try {
      const { email, username, newPassword } = req.body;
      if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
        return res.status(400).json({ error: 'Mật khẩu mới phải có tối thiểu 6 ký tự.' });
      }

      const user = findAdminByUsernameOrEmail(adminUsers, username, email, true);
      if (!user) {
        return res.status(404).json({ error: 'Không tìm thấy hồ sơ kỹ thuật viên để đồng bộ mật khẩu.' });
      }

      const newSalt = crypto.randomBytes(16).toString('hex');
      user.salt = newSalt;
      user.passwordHash = hashPassword(newPassword, newSalt);
      user.emailVerified = true;
      delete user.resetCode;
      delete user.resetExpiresAt;
      adminUsers.markDirty();

      return res.json({
        success: true,
        message: 'Đồng bộ mật khẩu quản trị viên thành công.',
        user: sanitizeAdminUser(user),
      });
    } catch (err) {
      console.error('[Admin Sync Password] Error:', err);
      return res.status(500).json({ error: 'Lỗi đồng bộ mật khẩu.' });
    }
  });

  // 5. Reset Password with 6-Digit Code or Master Passcode
  router.post('/api/admin/forgot-password/reset', loginLimiter, (req, res) => {
    try {
      const { username, resetCode, masterPasscode, newPassword, captchaId, captchaAnswer } = req.body;
      if (!captchaStore.verify(captchaId, captchaAnswer)) {
        return res.status(400).json({ error: 'Mã bảo vệ CAPTCHA không chính xác hoặc đã hết hạn.' });
      }
      if (!username || !newPassword) {
        return res.status(400).json({ error: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu mới.' });
      }
      if (typeof newPassword !== 'string' || newPassword.length < 6) {
        return res.status(400).json({ error: 'Mật khẩu mới phải có tối thiểu 6 ký tự.' });
      }

      const cleanUsername = String(username).trim().toLowerCase();
      const codeClean = String(resetCode || '').trim();
      const user = findAdminByUsernameOrEmail(adminUsers, cleanUsername, undefined, true);
      if (!user) {
        return res.status(404).json({ error: 'Không tìm thấy hồ sơ kỹ thuật viên.' });
      }

      const isCodeValid =
        (user.resetCode && user.resetCode === codeClean && (user.resetExpiresAt || 0) > Date.now()) ||
        isMatchingAdminPasscode(codeClean) ||
        (masterPasscode && isMatchingAdminPasscode(String(masterPasscode)));

      if (!isCodeValid) {
        return res.status(400).json({ error: 'Mã xác thực khôi phục không chính xác hoặc đã hết hạn (15 phút).' });
      }

      const newSalt = crypto.randomBytes(16).toString('hex');
      user.passwordHash = hashPassword(newPassword, newSalt);
      user.salt = newSalt;
      user.resetCode = undefined;
      user.resetExpiresAt = undefined;
      adminUsers.markDirty();

      return res.json({
        success: true,
        message: 'Đặt lại mật khẩu Ban Kỹ Thuật thành công! Bạn có thể đăng nhập ngay.',
      });
    } catch (err) {
      console.error('[Admin Reset Password] Error:', err);
      return res.status(500).json({ error: 'Lỗi đặt lại mật khẩu kỹ thuật viên.' });
    }
  });

  // 6. Account Activation
  router.post('/api/admin/activate', loginLimiter, (req, res) => {
    try {
      const { username, activationCode, captchaId, captchaAnswer } = req.body;
      if (!captchaStore.verify(captchaId, captchaAnswer)) {
        return res.status(400).json({ error: 'Mã bảo vệ CAPTCHA không chính xác hoặc đã hết hạn.' });
      }
      if (!username || !activationCode) {
        return res.status(400).json({ error: 'Vui lòng nhập Tên đăng nhập và Mã kích hoạt.' });
      }

      const cleanUsername = String(username).trim().toLowerCase();
      const codeClean = String(activationCode).trim().toUpperCase();
      const user = adminUsers.findByIndex('username', cleanUsername);
      if (!user) {
        return res.status(404).json({ error: 'Không tìm thấy hồ sơ kỹ thuật viên.' });
      }

      const isValid = Boolean(user.activationCode && user.activationCode.toUpperCase() === codeClean);
      if (!isValid) {
        return res
          .status(400)
          .json({ error: 'Mã kích hoạt không hợp lệ. Vui lòng kiểm tra lại mã hoặc liên hệ Trưởng Ban Kỹ Thuật.' });
      }

      user.status = 'APPROVED';
      user.approvedAt = Date.now();
      user.approvedBy = 'Mã Kích Hoạt Kỹ Thuật (Tự Xác Thực)';
      user.lastLoginAt = Date.now();
      adminUsers.markDirty();

      const token = signAdminToken(user);
      return res.json({
        success: true,
        token,
        message: `Kích hoạt tài khoản thành công! Quyền truy cập Ban Kỹ Thuật đã được cấp cho ${user.fullName}.`,
        user: sanitizeAdminUser(user),
      });
    } catch (err) {
      console.error('[Admin Activate] Error:', err);
      return res.status(500).json({ error: 'Lỗi kích hoạt tài khoản kỹ thuật viên.' });
    }
  });

  // 7. Technical Admin Login
  router.post('/api/admin/login', loginLimiter, (req, res) => {
    try {
      const { username, password, captchaId, captchaAnswer } = req.body;
      if (!captchaStore.verify(captchaId, captchaAnswer)) {
        return res.status(400).json({ error: 'Mã bảo vệ CAPTCHA không chính xác hoặc đã hết hạn. Vui lòng thử lại.' });
      }

      const cleanUsername = String(username || '').toLowerCase().trim();
      const user = findAdminByUsernameOrEmail(adminUsers, cleanUsername, undefined, true);
      const pwdCheck =
        user && user.salt && user.passwordHash
          ? verifyPassword(password, user.salt, user.passwordHash)
          : { valid: false, needsRehash: false };

      if (!user || !pwdCheck.valid) {
        return res.status(401).json({ error: 'Tên đăng nhập hoặc mật khẩu không chính xác.' });
      }

      if (user.email && user.emailVerified === false) {
        return res.status(403).json({
          success: false,
          requiresEmailVerification: true,
          email: user.email,
          username: user.username,
          error:
            'Tài khoản kỹ thuật của bạn chưa được xác thực email. Vui lòng kiểm tra email và bấm liên kết xác thực do Firebase gửi.',
        });
      }

      if (user.status === 'PENDING') {
        return res.status(403).json({
          success: false,
          status: 'PENDING',
          error: 'Hồ sơ của bạn đang CHỜ PHÊ DUYỆT từ Trưởng Ban Kỹ Thuật. Vui lòng liên hệ quản trị viên cấp cao để được kích hoạt.',
        });
      }
      if (user.status === 'REJECTED') {
        return res.status(403).json({
          success: false,
          status: 'REJECTED',
          error: 'Hồ sơ của bạn đã bị từ chối cấp quyền truy cập Ban Kỹ Thuật.',
        });
      }
      if (user.status === 'REVOKED') {
        return res.status(403).json({
          success: false,
          status: 'REVOKED',
          error:
            'Tài khoản này đã được Trưởng Ban Kỹ Thuật tạm ngưng quyền truy cập theo quyết định điều phối nhân sự sự kiện. Nếu bạn cho rằng đây là nhầm lẫn, vui lòng liên hệ trực tiếp Trưởng Ban Kỹ Thuật để được hỗ trợ.',
        });
      }

      user.lastLoginAt = Date.now();
      adminUsers.markDirty();

      const token = signAdminToken(user);
      return res.json({
        success: true,
        token,
        user: sanitizeAdminUser(user),
      });
    } catch (err) {
      console.error('[Admin Login] Error:', err);
      return res.status(500).json({ error: 'Lỗi đăng nhập hệ thống.' });
    }
  });

  // 8. Google Sign-In for Technical Admin
  router.post('/api/admin/google-auth', loginLimiter, (req, res) => {
    try {
      const { uid, email, displayName, technicalRole, note, isRegistering } = req.body;
      if (!uid || !email) {
        return res.status(400).json({ error: 'Thiếu thông tin xác thực Google.' });
      }

      const emailLower = String(email).toLowerCase();
      let user =
        adminUsers.findByIndex('id', String(uid)) ||
        adminUsers.findByIndex('email', emailLower);

      if (!user) {
        if (!isRegistering) {
          return res.status(404).json({
            notFound: true,
            error: "Tài khoản Google này chưa đăng ký quyền Ban Kỹ Thuật. Vui lòng chọn 'Đăng ký' để gửi yêu cầu.",
          });
        }

        const chosenRole: TechnicalRole =
          technicalRole && VALID_TECH_ROLES.has(technicalRole) ? technicalRole : 'SERVER_OPERATOR';

        user = {
          id: String(uid),
          username: email.split('@')[0].toLowerCase().replace(/[^a-z0-9_.-]/g, ''),
          fullName: displayName || email.split('@')[0],
          technicalRole: chosenRole,
          role: 'OPERATOR',
          status: 'PENDING',
          authProvider: 'google',
          email: emailLower,
          createdAt: Date.now(),
          note: note ? String(note).trim().slice(0, 300) : '',
        };
        adminUsers.upsert(user);

        return res.status(201).json({
          success: true,
          status: 'PENDING',
          message: 'Đã gửi yêu cầu đăng ký qua Google! Vui lòng đợi Trưởng Ban Kỹ Thuật phê duyệt.',
          user: sanitizeAdminUser(user),
        });
      }

      if (user.status === 'PENDING') {
        return res.status(403).json({
          success: false,
          status: 'PENDING',
          error: 'Hồ sơ của bạn đang CHỜ PHÊ DUYỆT từ Trưởng Ban Kỹ Thuật.',
        });
      }
      if (user.status === 'REJECTED') {
        return res.status(403).json({
          success: false,
          status: 'REJECTED',
          error: 'Hồ sơ của bạn đã bị từ chối cấp quyền truy cập Ban Kỹ Thuật.',
        });
      }
      if (user.status === 'REVOKED') {
        return res.status(403).json({
          success: false,
          status: 'REVOKED',
          error:
            'Tài khoản này đã được Trưởng Ban Kỹ Thuật tạm ngưng quyền truy cập theo quyết định điều phối nhân sự sự kiện. Nếu bạn cho rằng đây là nhầm lẫn, vui lòng liên hệ trực tiếp Trưởng Ban Kỹ Thuật để được hỗ trợ.',
        });
      }

      user.lastLoginAt = Date.now();
      adminUsers.markDirty();

      const token = signAdminToken(user);
      return res.json({
        success: true,
        token,
        user: sanitizeAdminUser(user),
      });
    } catch (err) {
      console.error('[Admin Google Auth] Error:', err);
      return res.status(500).json({ error: 'Lỗi xác thực Google.' });
    }
  });

  // 9. Emergency Master Passcode Login (Root Super Admin)
  router.post('/api/admin-login', loginLimiter, (req, res) => {
    const { passcode } = req.body;
    if (!passcode || typeof passcode !== 'string' || !isMatchingAdminPasscode(passcode)) {
      return res.status(401).json({ error: 'Mật mã quản trị khẩn cấp không chính xác.' });
    }
    const masterUser = {
      id: 'root_master',
      username: 'master_admin',
      fullName: 'Trưởng Ban Kỹ Thuật (Master Key)',
      technicalRole: 'SERVER_OPERATOR' as const,
      role: 'SUPER_ADMIN' as const,
      status: 'APPROVED' as const,
      authProvider: 'local' as const,
      createdAt: Date.now(),
    };
    const token = signAdminToken(masterUser);
    return res.json({
      success: true,
      token,
      user: masterUser,
    });
  });

  // 10. Check approval status by username or email
  router.get('/api/admin/check-status/:identifier', (req, res) => {
    const id = String(req.params.identifier || '').toLowerCase().trim();
    const user =
      adminUsers.findByIndex('username', id) ||
      adminUsers.findByIndex('email', id);
    if (!user) {
      return res.json({ exists: false });
    }
    return res.json({
      exists: true,
      fullName: user.fullName,
      username: user.username,
      technicalRole: user.technicalRole,
      status: user.status,
      createdAt: user.createdAt,
      approvedAt: user.approvedAt,
      approvedBy: user.approvedBy,
    });
  });

  // 11. Get Technical Admin Users List (Requires signed Admin session token)
  router.get('/api/admin/users', requireAdminAuth('OPERATOR'), (_req, res) => {
    return res.json({ users: adminUsers.list().map(sanitizeAdminUser) });
  });

  // 12. Update User Status (Server-verified SUPER_ADMIN enforcement for REVOKED; never trust req.body.callerRole)
  router.post('/api/admin/update-status', requireAdminAuth('OPERATOR'), (req: AuthenticatedAdminRequest, res) => {
    const { userId, status, approvedBy } = req.body;
    if (!userId || !status || !VALID_STATUSES.has(status)) {
      return res.status(400).json({ error: 'Dữ liệu trạng thái không hợp lệ.' });
    }

    const sessionRole = req.adminSession?.role;
    if (status === 'REVOKED' && sessionRole !== 'SUPER_ADMIN') {
      return res.status(403).json({
        error:
          'Chức năng Thu Hồi Quyền chỉ dành cho Trưởng Ban Kỹ Thuật (Super Admin). Thao tác này được giới hạn để đảm bảo tính công bằng và minh bạch trong quản lý nhân sự.',
      });
    }

    const user = adminUsers.findByIndex('id', String(userId));
    if (!user) {
      return res.status(404).json({ error: 'Không tìm thấy hồ sơ kỹ thuật viên.' });
    }

    user.status = status;
    if (status === 'APPROVED') {
      user.approvedAt = Date.now();
      user.approvedBy = approvedBy || req.adminSession?.username || 'Trưởng Ban Kỹ Thuật';
    }
    if (status === 'REVOKED') {
      user.revokedAt = Date.now();
      user.revokedBy = approvedBy || req.adminSession?.username || 'Trưởng Ban Kỹ Thuật (Master Key)';
    }
    adminUsers.markDirty();

    return res.json({ success: true, user: sanitizeAdminUser(user) });
  });

  // 13. Delete User Profile (Server-verified SUPER_ADMIN only)
  router.post('/api/admin/delete-user', requireAdminAuth('SUPER_ADMIN'), (req, res) => {
    const { userId } = req.body;
    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'Thiếu userId.' });
    }

    const removed = adminUsers.deleteWhere((u) => u.id === userId);
    if (removed === 0) {
      return res.status(404).json({ error: 'Không tìm thấy người dùng cần xóa.' });
    }
    return res.json({ success: true, message: 'Đã xóa hồ sơ kỹ thuật viên thành công.' });
  });

  return router;
}
