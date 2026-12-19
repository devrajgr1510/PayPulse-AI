import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { addAuditLog, loadDb, saveDb, toPublicUser, uid } from './db';
import {
  clearSessionCookie,
  createWebhookSignature,
  extractTokenFromRequest,
  hashPassword,
  maskAccountLast4,
  rateLimit,
  sanitizeText,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
  verifySameOriginForCookieMutation,
  verifySessionToken,
  verifyWebhookSignature,
} from './security';
import {
  buildAdminOverview,
  calculateCustomerSpendingSummary,
  calculateMerchantAcceptanceMetrics,
  computeRewardPointsForTransaction,
  resolveLoyaltyTier,
  validatePaymentInput,
} from './analytics';
import { generateCustomerAiResponse, generateMerchantAiResponse } from './ai';
import {
  buildRewardsAiReply,
  buildSplitPayAiReply,
  calculateCustomerMissions,
  calculateSplitPaySummary,
  computeExpenseShares,
  type SplitInputParticipant,
} from './splitpay';
import type {
  BillPaymentRecord,
  PaymentMethodCode,
  SplitMode,
  SplitPayExpense,
  SplitPayGroup,
  SplitPayPaymentRequest,
  SplitPayShare,
  SupportedLanguage,
  TransactionRecord,
  User,
  UserRole,
} from './types';

interface AuthedRequest extends Request {
  authUser?: User;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const { token } = extractTokenFromRequest(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  const db = loadDb();
  const user = db.users.find((u) => u.id === payload.sub);
  if (!user || user.status !== 'active') {
    res.status(403).json({ error: 'Account unavailable or suspended.' });
    return;
  }
  req.authUser = user;
  next();
}

function requireRole(...roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser || !roles.includes(req.authUser.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this resource.' });
      return;
    }
    next();
  };
}

function makeTxnRef(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomInt(1000, 9999);
  return `PP-TXN-${datePart}-${rand}`;
}

export function createApiRouter(): express.Router {
  const router = express.Router();
  router.use(express.json({ limit: '1mb' }));
  router.use(verifySameOriginForCookieMutation);

  // Health
  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'PayPulse AI API' });
  });

  // Public merchant directory for QR simulation selector (non-sensitive fields only)
  router.get('/public/merchants', (_req, res) => {
    const db = loadDb();
    const list = db.merchant_profiles.map((m) => {
      const qr = db.merchant_qr_codes.find((q) => q.merchant_id === m.id && q.is_active);
      return {
        id: m.id,
        merchant_code: m.merchant_code,
        store_name: m.store_name,
        business_category: m.business_category,
        business_address: m.business_address,
        upi_id: m.upi_id,
        verification_status: m.verification_status,
        store_image_url: m.store_image_url,
        qr_code_ref: qr?.qr_code_ref || '',
        upi_payload: qr?.upi_payload || '',
      };
    });
    res.json({ merchants: list });
  });

  // ---------------- AUTH ----------------
  router.post('/auth/login', rateLimit(30, 60_000), (req, res) => {
    const email = sanitizeText(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const db = loadDb();
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (user.status !== 'active') {
      res.status(403).json({ error: 'This account has been suspended by an administrator.' });
      return;
    }

    const token = signSessionToken({ sub: user.id, role: user.role, email: user.email });
    setSessionCookie(res, token);
    addAuditLog(db, {
      actor_user_id: user.id,
      actor_role: user.role,
      action: 'USER_LOGIN',
      entity_type: 'user',
      entity_id: user.id,
      details: `${user.full_name} signed into PayPulse AI (${user.role}).`,
    });
    saveDb(db);
    res.json({ token, user: toPublicUser(db, user) });
  });

  router.post('/auth/register', rateLimit(15, 60_000), (req, res) => {
    const fullName = sanitizeText(req.body?.full_name, 80);
    const email = sanitizeText(req.body?.email, 120).toLowerCase();
    const mobile = sanitizeText(req.body?.mobile, 20);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role: UserRole = req.body?.role === 'merchant' ? 'merchant' : 'customer';
    const location = sanitizeText(req.body?.location, 60) || 'Bengaluru';
    const storeName = sanitizeText(req.body?.store_name, 80);
    const businessCategory = sanitizeText(req.body?.business_category, 60) || 'Retail Store';
    const lang: SupportedLanguage =
      req.body?.preferred_language === 'hi' || req.body?.preferred_language === 'kn'
        ? req.body.preferred_language
        : 'en';

    if (!fullName || !email || !email.includes('@') || !mobile) {
      res.status(400).json({ error: 'Full name, valid email, and mobile number are required.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }
    if (role === 'merchant' && !storeName) {
      res.status(400).json({ error: 'Store name is required for merchant registration.' });
      return;
    }

    const db = loadDb();
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const userId = uid('usr');
    const newUser: User = {
      id: userId,
      email,
      mobile,
      password_hash: hashPassword(password),
      full_name: fullName,
      role,
      status: 'active',
      preferred_language: lang,
      location,
      created_at: now,
      updated_at: now,
    };
    db.users.push(newUser);

    const handle = fullName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'user';
    const initials = fullName
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() || '')
      .join('') || 'PP';

    if (role === 'customer') {
      db.customer_profiles.push({
        id: uid('cp'),
        user_id: userId,
        customer_code: `PP-CUST-${crypto.randomInt(2000, 9999)}`,
        upi_id: `${handle}${crypto.randomInt(10, 99)}@paypulse`,
        wallet_balance: 5000, // Starter demo wallet balance
        reward_points: 100,
        loyalty_tier: 'Bronze',
        consent_ai_offers: true,
        consent_notifications: true,
        biometric_lock_enabled: false,
        privacy_hide_balance: false,
        referral_code: `${handle.slice(0, 5).toUpperCase()}-PP26`,
        referred_count: 0,
        avatar_initials: initials,
      });
      db.notifications.unshift({
        id: uid('ntf'),
        user_id: userId,
        title: 'Welcome to PayPulse AI',
        message: 'Your sandbox wallet starts with ₹5,000 demo balance and 100 welcome reward points.',
        category: 'reward',
        is_read: false,
        created_at: now,
      });
    } else {
      const mId = uid('mrc');
      const qrRef = `PPQR-${handle.slice(0, 6).toUpperCase()}-${crypto.randomInt(100, 999)}`;
      const upiId = `${handle}.store@paypulse`;
      db.merchant_profiles.push({
        id: mId,
        user_id: userId,
        merchant_code: `PP-MRC-${crypto.randomInt(6000, 9999)}`,
        store_name: storeName,
        owner_name: fullName,
        business_category: businessCategory,
        business_address: `${location}, India`,
        upi_id: upiId,
        contact_email: email,
        contact_phone: mobile,
        verification_status: 'verified',
        wallet_settlement_balance: 0,
        store_image_url: '/src/assets/images/store_sri_lakshmi_1797662326636.jpg',
        notifications_enabled: true,
        auto_settlement_enabled: true,
        created_at: now,
      });
      db.merchant_qr_codes.push({
        id: uid('qr'),
        merchant_id: mId,
        qr_code_ref: qrRef,
        upi_payload: `upi://pay?pa=${upiId}&pn=${encodeURIComponent(storeName)}&cu=INR&tr=${qrRef}`,
        label: 'Primary Store QR',
        is_active: true,
        scans_count: 0,
        created_at: now,
      });
    }

    const token = signSessionToken({ sub: userId, role, email });
    setSessionCookie(res, token);
    addAuditLog(db, {
      actor_user_id: userId,
      actor_role: role,
      action: 'USER_REGISTERED',
      entity_type: 'user',
      entity_id: userId,
      details: `New ${role} account registered: ${email}`,
    });
    saveDb(db);
    res.status(201).json({ token, user: toPublicUser(db, newUser) });
  });

  router.post('/auth/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // Google Sign-In (verifies Google OAuth access token server-side before creating a PayPulse session)
  router.post('/auth/google', rateLimit(20, 60_000), async (req, res) => {
    const authHeader = req.headers.authorization;
    const googleToken =
      authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!googleToken) {
      res.status(400).json({ error: 'Missing Google sign-in token.' });
      return;
    }

    let expectedClientId = '';
    try {
      const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
      if (fs.existsSync(cfgPath)) {
        const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { oAuthClientId?: string };
        expectedClientId = cfg.oAuthClientId || '';
      }
    } catch {
      // ignore config read errors
    }

    if (!expectedClientId) {
      res.status(503).json({ error: 'Google Sign-In is not configured on this server.' });
      return;
    }

    let verifiedEmail = '';
    let verifiedName = '';
    try {
      const tokenInfoRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(googleToken)}`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (!tokenInfoRes.ok) {
        res.status(401).json({ error: 'Invalid or expired Google sign-in token.' });
        return;
      }
      const tokenInfo = (await tokenInfoRes.json()) as {
        aud?: string;
        azp?: string;
        expires_in?: string | number;
      };
      const audienceMatches =
        tokenInfo.aud === expectedClientId || tokenInfo.azp === expectedClientId;
      if (!audienceMatches || Number(tokenInfo.expires_in || 0) <= 0) {
        res.status(401).json({ error: 'Google sign-in token is not valid for this application.' });
        return;
      }

      const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${googleToken}` },
        signal: AbortSignal.timeout(8000),
      });
      if (!userInfoRes.ok) {
        res.status(401).json({ error: 'Unable to verify your Google account profile.' });
        return;
      }
      const profile = (await userInfoRes.json()) as {
        email?: string;
        email_verified?: boolean;
        name?: string;
      };
      if (!profile.email || profile.email_verified !== true) {
        res.status(401).json({ error: 'Your Google account email must be verified to sign in.' });
        return;
      }
      verifiedEmail = sanitizeText(profile.email, 120).toLowerCase();
      verifiedName = sanitizeText(profile.name, 80) || verifiedEmail.split('@')[0];
    } catch {
      res.status(500).json({ error: 'Could not reach Google to verify sign-in. Please try again.' });
      return;
    }

    const db = loadDb();
    let user = db.users.find((u) => u.email.toLowerCase() === verifiedEmail);

    if (user) {
      if (user.status !== 'active') {
        res.status(403).json({ error: 'This account has been suspended by an administrator.' });
        return;
      }
      const token = signSessionToken({ sub: user.id, role: user.role, email: user.email });
      setSessionCookie(res, token);
      addAuditLog(db, {
        actor_user_id: user.id,
        actor_role: user.role,
        action: 'USER_LOGIN_GOOGLE',
        entity_type: 'user',
        entity_id: user.id,
        details: `${user.full_name} signed in via Google (${user.role}).`,
      });
      saveDb(db);
      res.json({ token, user: toPublicUser(db, user) });
      return;
    }

    // Create a new sandbox account for first-time Google sign-in (never allow self-assigned admin).
    const requestedRole: UserRole = req.body?.role === 'merchant' ? 'merchant' : 'customer';
    const now = new Date().toISOString();
    const userId = uid('usr');
    user = {
      id: userId,
      email: verifiedEmail,
      mobile: 'Not provided',
      // Random unguessable secret hash for SSO-only accounts (user can't log in with blank password)
      password_hash: hashPassword(crypto.randomBytes(32).toString('hex')),
      full_name: verifiedName,
      role: requestedRole,
      status: 'active',
      preferred_language: 'en',
      location: 'Bengaluru',
      created_at: now,
      updated_at: now,
    };
    db.users.push(user);

    const handle = verifiedName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'user';
    const initials =
      verifiedName
        .split(/\s+/)
        .slice(0, 2)
        .map((s) => s[0]?.toUpperCase() || '')
        .join('') || 'PP';

    if (requestedRole === 'customer') {
      db.customer_profiles.push({
        id: uid('cp'),
        user_id: userId,
        customer_code: `PP-CUST-${crypto.randomInt(2000, 9999)}`,
        upi_id: `${handle}${crypto.randomInt(10, 99)}@paypulse`,
        wallet_balance: 5000,
        reward_points: 100,
        loyalty_tier: 'Bronze',
        consent_ai_offers: true,
        consent_notifications: true,
        biometric_lock_enabled: false,
        privacy_hide_balance: false,
        referral_code: `${handle.slice(0, 5).toUpperCase()}-PP26`,
        referred_count: 0,
        avatar_initials: initials,
      });
      db.notifications.unshift({
        id: uid('ntf'),
        user_id: userId,
        title: 'Welcome to PayPulse AI',
        message: 'Signed in with Google. Your sandbox wallet starts with ₹5,000 demo balance and 100 reward points.',
        category: 'reward',
        is_read: false,
        created_at: now,
      });
    } else {
      const mId = uid('mrc');
      const storeName = sanitizeText(req.body?.store_name, 80) || `${verifiedName}'s Store`;
      const qrRef = `PPQR-${handle.slice(0, 6).toUpperCase()}-${crypto.randomInt(100, 999)}`;
      const upiId = `${handle}.store@paypulse`;
      db.merchant_profiles.push({
        id: mId,
        user_id: userId,
        merchant_code: `PP-MRC-${crypto.randomInt(6000, 9999)}`,
        store_name: storeName,
        owner_name: verifiedName,
        business_category: 'Retail & Essentials',
        business_address: 'Bengaluru, India',
        upi_id: upiId,
        contact_email: verifiedEmail,
        contact_phone: 'Not provided',
        verification_status: 'verified',
        wallet_settlement_balance: 0,
        store_image_url: '/src/assets/images/store_sri_lakshmi_1797662326636.jpg',
        notifications_enabled: true,
        auto_settlement_enabled: true,
        created_at: now,
      });
      db.merchant_qr_codes.push({
        id: uid('qr'),
        merchant_id: mId,
        qr_code_ref: qrRef,
        upi_payload: `upi://pay?pa=${upiId}&pn=${encodeURIComponent(storeName)}&cu=INR&tr=${qrRef}`,
        label: 'Primary Store QR',
        is_active: true,
        scans_count: 0,
        created_at: now,
      });
    }

    const token = signSessionToken({ sub: user.id, role: user.role, email: user.email });
    setSessionCookie(res, token);
    addAuditLog(db, {
      actor_user_id: user.id,
      actor_role: user.role,
      action: 'USER_REGISTERED_GOOGLE',
      entity_type: 'user',
      entity_id: user.id,
      details: `New ${user.role} account created via Google Sign-In: ${verifiedEmail}`,
    });
    saveDb(db);
    res.status(201).json({ token, user: toPublicUser(db, user) });
  });

  router.get('/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    res.json({ user: toPublicUser(db, req.authUser!) });
  });

  router.get('/auth/session', (req, res) => {
    const { token } = extractTokenFromRequest(req);
    if (!token) {
      res.json({ authenticated: false, user: null });
      return;
    }
    const payload = verifySessionToken(token);
    if (!payload) {
      res.json({ authenticated: false, user: null });
      return;
    }
    const db = loadDb();
    const user = db.users.find((u) => u.id === payload.sub);
    if (!user || user.status !== 'active') {
      res.json({ authenticated: false, user: null });
      return;
    }
    res.json({ authenticated: true, user: toPublicUser(db, user) });
  });

  // ---------------- PROFILE & SETTINGS ----------------
  router.put('/profile', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const user = db.users.find((u) => u.id === req.authUser!.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const fullName = sanitizeText(req.body?.full_name, 80);
    const mobile = sanitizeText(req.body?.mobile, 20);
    const location = sanitizeText(req.body?.location, 60);
    const lang = req.body?.preferred_language;

    if (fullName) user.full_name = fullName;
    if (mobile) user.mobile = mobile;
    if (location) user.location = location;
    if (lang === 'en' || lang === 'hi' || lang === 'kn') user.preferred_language = lang;
    user.updated_at = new Date().toISOString();

    if (user.role === 'customer') {
      const cp = db.customer_profiles.find((c) => c.user_id === user.id);
      if (cp) {
        if (typeof req.body?.consent_ai_offers === 'boolean') cp.consent_ai_offers = req.body.consent_ai_offers;
        if (typeof req.body?.consent_notifications === 'boolean') cp.consent_notifications = req.body.consent_notifications;
        if (typeof req.body?.biometric_lock_enabled === 'boolean') cp.biometric_lock_enabled = req.body.biometric_lock_enabled;
        if (typeof req.body?.privacy_hide_balance === 'boolean') cp.privacy_hide_balance = req.body.privacy_hide_balance;
      }
    } else if (user.role === 'merchant') {
      const mp = db.merchant_profiles.find((m) => m.user_id === user.id);
      if (mp) {
        const storeName = sanitizeText(req.body?.store_name, 80);
        const category = sanitizeText(req.body?.business_category, 60);
        const address = sanitizeText(req.body?.business_address, 180);
        if (storeName) mp.store_name = storeName;
        if (category) mp.business_category = category;
        if (address) mp.business_address = address;
        if (typeof req.body?.notifications_enabled === 'boolean') mp.notifications_enabled = req.body.notifications_enabled;
        if (typeof req.body?.auto_settlement_enabled === 'boolean') mp.auto_settlement_enabled = req.body.auto_settlement_enabled;
        mp.owner_name = user.full_name;
      }
    }

    addAuditLog(db, {
      actor_user_id: user.id,
      actor_role: user.role,
      action: 'PROFILE_UPDATED',
      entity_type: 'user',
      entity_id: user.id,
      details: `Profile preferences updated for ${user.full_name}.`,
    });
    saveDb(db);
    res.json({ user: toPublicUser(db, user) });
  });

  // ---------------- CUSTOMER DASHBOARD ----------------
  router.get('/customer/dashboard', requireAuth, requireRole('customer', 'admin'), (req: AuthedRequest, res) => {
    const db = loadDb();
    const userId = req.authUser!.id;
    const profile = db.customer_profiles.find((c) => c.user_id === userId) || db.customer_profiles[0];
    const targetUserId = profile.user_id;

    const summary = calculateCustomerSpendingSummary(db.transactions, targetUserId);
    const recentTransactions = db.transactions
      .filter((t) => t.sender_user_id === targetUserId || t.receiver_user_id === targetUserId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 8);

    const beneficiaries = db.beneficiaries.filter((b) => b.customer_user_id === targetUserId);
    const activeCampaigns = db.campaigns.filter((c) => c.status === 'active' && c.approved_by_merchant);
    const recommendations = db.ai_recommendations.filter(
      (r) => r.user_id === targetUserId && r.audience === 'customer' && !r.dismissed
    );
    const bankAccounts = db.bank_accounts_masked.filter((b) => b.user_id === targetUserId);
    const rewards = db.rewards
      .filter((r) => r.customer_user_id === targetUserId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    const redemptions = db.reward_redemptions
      .filter((r) => r.customer_user_id === targetUserId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    const bills = db.bill_payment_records
      .filter((b) => b.customer_user_id === targetUserId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    const unreadNotifications = db.notifications.filter((n) => n.user_id === targetUserId && !n.is_read).length;

    const merchants = db.merchant_profiles.map((m) => {
      const qr = db.merchant_qr_codes.find((q) => q.merchant_id === m.id && q.is_active);
      return {
        id: m.id,
        store_name: m.store_name,
        business_category: m.business_category,
        upi_id: m.upi_id,
        qr_code_ref: qr?.qr_code_ref || '',
        upi_payload: qr?.upi_payload || '',
        verification_status: m.verification_status,
      };
    });

    const targetUser = db.users.find((u) => u.id === targetUserId) || req.authUser!;
    const myGroups = db.splitpay_groups.filter(
      (g) =>
        g.created_by_user_id === targetUserId ||
        g.members.some((m) => m.user_id === targetUserId)
    );
    const splitpaySummary = calculateSplitPaySummary({
      groups: myGroups,
      expenses: db.splitpay_expenses,
      shares: db.splitpay_shares,
      requests: db.splitpay_payment_requests,
      userId: targetUserId,
      userName: targetUser.full_name,
    });
    const missions = calculateCustomerMissions({
      transactions: db.transactions,
      redemptions: db.reward_redemptions,
      profile,
      claims: db.mission_claims,
      userId: targetUserId,
    });

    res.json({
      profile,
      summary,
      recentTransactions,
      beneficiaries,
      activeCampaigns,
      recommendations,
      bankAccounts,
      rewards,
      redemptions,
      bills,
      merchants,
      unreadNotifications,
      missions,
      splitpaySummary,
    });
  });

  // Top-up demo sandbox wallet
  router.post('/customer/wallet/topup', requireAuth, requireRole('customer'), (req: AuthedRequest, res) => {
    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 50000) {
      res.status(400).json({ error: 'Enter a demo top-up amount between ₹1 and ₹50,000.' });
      return;
    }
    const db = loadDb();
    const cp = db.customer_profiles.find((c) => c.user_id === req.authUser!.id);
    if (!cp) {
      res.status(404).json({ error: 'Customer profile not found.' });
      return;
    }
    cp.wallet_balance = Math.round(cp.wallet_balance + amount);
    addAuditLog(db, {
      actor_user_id: req.authUser!.id,
      actor_role: 'customer',
      action: 'DEMO_WALLET_TOPUP',
      entity_type: 'wallet',
      entity_id: cp.id,
      details: `Added ₹${Math.round(amount)} demo balance to sandbox wallet.`,
    });
    saveDb(db);
    res.json({ wallet_balance: cp.wallet_balance });
  });

  // Add beneficiary
  router.post('/customer/beneficiaries', requireAuth, requireRole('customer'), (req: AuthedRequest, res) => {
    const name = sanitizeText(req.body?.name, 60);
    const upiId = sanitizeText(req.body?.upi_id, 80);
    const mobile = sanitizeText(req.body?.mobile, 20) || '—';
    if (!name || !upiId || !upiId.includes('@')) {
      res.status(400).json({ error: 'Provide a valid contact name and UPI ID.' });
      return;
    }
    const db = loadDb();
    const ben = {
      id: uid('ben'),
      customer_user_id: req.authUser!.id,
      name,
      upi_id: upiId,
      mobile,
      bank_label: 'Saved UPI Handle',
      is_favorite: false,
      last_paid_at: new Date().toISOString(),
    };
    db.beneficiaries.unshift(ben);
    saveDb(db);
    res.status(201).json({ beneficiary: ben });
  });

  // ---------------- PAYMENTS (SHARED ATOMIC ENGINE) ----------------
  router.post('/payments/simulate', requireAuth, requireRole('customer'), rateLimit(30, 60_000), (req: AuthedRequest, res) => {
    const db = loadDb();
    const user = req.authUser!;
    const cp = db.customer_profiles.find((c) => c.user_id === user.id);
    if (!cp) {
      res.status(404).json({ error: 'Customer profile not found.' });
      return;
    }

    const idempotencyKey = sanitizeText(req.body?.idempotency_key, 80);
    if (idempotencyKey) {
      const existing = db.transactions.find(
        (t) => t.idempotency_key === idempotencyKey && t.sender_user_id === user.id
      );
      if (existing) {
        res.json({ transaction: existing, wallet_balance: cp.wallet_balance, reward_points: cp.reward_points, idempotent_replay: true });
        return;
      }
    }

    const amount = Number(req.body?.amount);
    const type = (req.body?.type as TransactionRecord['type']) || 'qr_pay';
    const paymentMethod = (req.body?.payment_method as PaymentMethodCode) || 'upi_qr';
    const note = sanitizeText(req.body?.note, 140);
    const simulateFailure = req.body?.simulate_failure === true;
    const demoPin = sanitizeText(req.body?.demo_pin, 6);

    if (!/^\d{4}$/.test(demoPin)) {
      res.status(400).json({ error: 'Please enter a 4-digit demo PIN (simulated only — never enter a real bank PIN).' });
      return;
    }

    const validation = validatePaymentInput(amount, cp.wallet_balance);
    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }

    let receiverUserId = 'usr_admin';
    let receiverName = sanitizeText(req.body?.recipient_name, 80) || 'PayPulse Recipient';
    let merchantId: string | undefined;
    let category = sanitizeText(req.body?.category, 40) || 'Transfer';

    if (req.body?.merchant_id) {
      const merchant = db.merchant_profiles.find((m) => m.id === req.body.merchant_id);
      if (!merchant) {
        res.status(404).json({ error: 'Selected merchant not found.' });
        return;
      }
      receiverUserId = merchant.user_id;
      receiverName = merchant.store_name;
      merchantId = merchant.id;
      category = merchant.business_category.includes('Grocery')
        ? 'Grocery'
        : merchant.business_category.includes('Restaurant')
          ? 'Dining'
          : merchant.business_category.includes('Pharmacy')
            ? 'Health'
            : 'Retail';
    } else if (req.body?.recipient_upi) {
      const targetUpi = sanitizeText(req.body.recipient_upi, 80).toLowerCase();
      const matchedMerchant = db.merchant_profiles.find((m) => m.upi_id.toLowerCase() === targetUpi);
      const matchedCustomer = db.customer_profiles.find((c) => c.upi_id.toLowerCase() === targetUpi);
      if (matchedMerchant) {
        receiverUserId = matchedMerchant.user_id;
        receiverName = matchedMerchant.store_name;
        merchantId = matchedMerchant.id;
        category = 'Grocery';
      } else if (matchedCustomer) {
        receiverUserId = matchedCustomer.user_id;
        const rcUser = db.users.find((u) => u.id === matchedCustomer.user_id);
        receiverName = rcUser?.full_name || targetUpi;
        category = 'Transfer';
      } else {
        receiverName = sanitizeText(req.body?.recipient_name, 80) || targetUpi;
        category = 'Transfer';
      }
    }

    const billCategory = req.body?.bill_category as BillPaymentRecord['category'] | undefined;
    const providerName = sanitizeText(req.body?.provider_name, 80);
    const accountIdentifier = sanitizeText(req.body?.account_identifier, 40);
    if (billCategory && providerName) {
      receiverName = providerName;
      category = billCategory === 'mobile' || billCategory === 'dth' || billCategory === 'fastag' ? 'Recharge' : 'Bills & Utilities';
    }

    const now = new Date().toISOString();
    const shouldFail =
      simulateFailure ||
      (db.platform_settings.demo_failure_rate_percent > 0 &&
        crypto.randomInt(1, 101) <= db.platform_settings.demo_failure_rate_percent);

    const txn: TransactionRecord = {
      id: uid('txn'),
      txn_ref: makeTxnRef(),
      idempotency_key: idempotencyKey || undefined,
      sender_user_id: user.id,
      sender_name: user.full_name,
      receiver_user_id: receiverUserId,
      receiver_name: receiverName,
      merchant_id: merchantId,
      amount: Math.round(amount),
      type,
      category,
      payment_method: paymentMethod,
      status: shouldFail ? 'failed' : 'successful',
      failure_reason: shouldFail ? 'Issuer bank timeout (simulated)' : undefined,
      note: note || undefined,
      is_simulated: true,
      created_at: now,
    };

    db.transactions.unshift(txn);

    let rewardEarned = 0;
    if (txn.status === 'successful') {
      cp.wallet_balance = Math.round(cp.wallet_balance - txn.amount);

      if (merchantId) {
        const merchant = db.merchant_profiles.find((m) => m.id === merchantId);
        if (merchant) {
          merchant.wallet_settlement_balance = Math.round(merchant.wallet_settlement_balance + txn.amount);
        }
        const qr = db.merchant_qr_codes.find((q) => q.merchant_id === merchantId);
        if (qr) qr.scans_count += 1;

        db.notifications.unshift({
          id: uid('ntf'),
          user_id: receiverUserId,
          title: `Payment received: ₹${txn.amount.toLocaleString('en-IN')}`,
          message: `${user.full_name} paid via simulated ${paymentMethod.toUpperCase()} (${txn.txn_ref}).`,
          category: 'payment',
          is_read: false,
          created_at: now,
        });
      } else {
        const recvCust = db.customer_profiles.find((c) => c.user_id === receiverUserId);
        if (recvCust && recvCust.user_id !== user.id) {
          recvCust.wallet_balance = Math.round(recvCust.wallet_balance + txn.amount);
          db.notifications.unshift({
            id: uid('ntf'),
            user_id: recvCust.user_id,
            title: `Received ₹${txn.amount.toLocaleString('en-IN')} (Demo)`,
            message: `${user.full_name} sent you a simulated payment (${txn.txn_ref}).`,
            category: 'payment',
            is_read: false,
            created_at: now,
          });
        }
      }

      // Grant loyalty points via transparent demo rules engine
      rewardEarned = computeRewardPointsForTransaction(txn.amount, db.platform_settings.points_per_100_inr);
      cp.reward_points += rewardEarned;
      cp.loyalty_tier = resolveLoyaltyTier(cp.reward_points);
      db.rewards.unshift({
        id: uid('rwd'),
        customer_user_id: user.id,
        transaction_id: txn.id,
        title: `${category} Loyalty Reward`,
        points: rewardEarned,
        cashback_amount: Math.min(25, Math.floor(txn.amount * 0.02)),
        reward_type: 'transaction_points',
        description: `Earned on ₹${txn.amount.toLocaleString('en-IN')} simulated payment to ${receiverName}.`,
        created_at: now,
      });

      db.notifications.unshift({
        id: uid('ntf'),
        user_id: user.id,
        title: `Paid ₹${txn.amount.toLocaleString('en-IN')} (Demo)`,
        message: `Paid ${receiverName}. You earned ${rewardEarned} loyalty points.`,
        category: 'payment',
        is_read: false,
        created_at: now,
      });
    } else if (merchantId) {
      db.notifications.unshift({
        id: uid('ntf'),
        user_id: receiverUserId,
        title: 'Failed checkout attempt logged',
        message: `₹${txn.amount.toLocaleString('en-IN')} attempt failed (${txn.failure_reason}). Added to AI Acceptance analysis.`,
        category: 'insight',
        is_read: false,
        created_at: now,
      });
    }

    if (billCategory && providerName) {
      db.bill_payment_records.unshift({
        id: uid('bill'),
        transaction_id: txn.id,
        customer_user_id: user.id,
        category: billCategory,
        provider_name: providerName,
        account_identifier_masked: accountIdentifier ? maskAccountLast4(accountIdentifier) : '•••• DEMO',
        amount: txn.amount,
        status: txn.status,
        created_at: now,
      });
    }

    addAuditLog(db, {
      actor_user_id: user.id,
      actor_role: 'customer',
      action: txn.status === 'successful' ? 'SIMULATED_PAYMENT_COMPLETED' : 'SIMULATED_PAYMENT_FAILED',
      entity_type: 'transaction',
      entity_id: txn.id,
      details: `${txn.txn_ref}: ₹${txn.amount} to ${receiverName} (${txn.status})`,
    });

    saveDb(db);
    res.status(txn.status === 'successful' ? 201 : 200).json({
      transaction: txn,
      wallet_balance: cp.wallet_balance,
      reward_points: cp.reward_points,
      loyalty_tier: cp.loyalty_tier,
      reward_earned: rewardEarned,
    });
  });

  // Payment webhook verification demo endpoint
  router.post('/webhooks/payment', (req, res) => {
    const rawBody = JSON.stringify(req.body || {});
    const signature = req.headers['x-paypulse-signature'] as string | undefined;
    if (!verifyWebhookSignature(rawBody, signature)) {
      res.status(401).json({ error: 'Invalid webhook HMAC signature.' });
      return;
    }
    const db = loadDb();
    addAuditLog(db, {
      action: 'WEBHOOK_VERIFIED',
      entity_type: 'webhook',
      entity_id: sanitizeText(req.body?.txn_ref, 60),
      details: 'Verified HMAC-signed simulated gateway callback.',
    });
    saveDb(db);
    res.json({ verified: true });
  });

  // Helper to verify HMAC flow during demos (admin-only)
  router.post('/webhooks/test-signature', requireAuth, requireRole('admin'), (req, res) => {
    const payload = JSON.stringify({ txn_ref: sanitizeText(req.body?.txn_ref, 60) || 'PP-TEST', status: 'successful' });
    res.json({ payload, signature_preview: createWebhookSignature(payload).slice(0, 16) + '…' });
  });

  // ---------------- TRANSACTIONS ----------------
  router.get('/transactions', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const user = req.authUser!;
    const statusFilter = sanitizeText(req.query.status, 20);
    const direction = sanitizeText(req.query.direction, 20);
    const search = sanitizeText(req.query.search, 80).toLowerCase();

    let txns = db.transactions.slice();
    if (user.role === 'customer') {
      txns = txns.filter((t) => t.sender_user_id === user.id || t.receiver_user_id === user.id);
    } else if (user.role === 'merchant') {
      const mp = db.merchant_profiles.find((m) => m.user_id === user.id);
      txns = txns.filter((t) => t.merchant_id === mp?.id || t.receiver_user_id === user.id);
    }

    if (statusFilter && statusFilter !== 'all') {
      txns = txns.filter((t) => t.status === statusFilter);
    }
    if (direction === 'sent') {
      txns = txns.filter((t) => t.sender_user_id === user.id);
    } else if (direction === 'received') {
      txns = txns.filter((t) => t.receiver_user_id === user.id);
    }
    if (search) {
      txns = txns.filter(
        (t) =>
          t.txn_ref.toLowerCase().includes(search) ||
          t.receiver_name.toLowerCase().includes(search) ||
          t.sender_name.toLowerCase().includes(search) ||
          t.category.toLowerCase().includes(search) ||
          (t.note || '').toLowerCase().includes(search)
      );
    }

    txns.sort((a, b) => b.created_at.localeCompare(a.created_at));
    res.json({ transactions: txns });
  });

  // ---------------- REWARDS & OFFERS ----------------
  router.post('/rewards/redeem', requireAuth, requireRole('customer'), (req: AuthedRequest, res) => {
    const db = loadDb();
    const user = req.authUser!;
    const cp = db.customer_profiles.find((c) => c.user_id === user.id);
    const campaignId = sanitizeText(req.body?.campaign_id, 60);
    const campaign = db.campaigns.find((c) => c.id === campaignId && c.status === 'active');

    if (!cp || !campaign) {
      res.status(404).json({ error: 'Selected offer is not available.' });
      return;
    }
    if (cp.reward_points < campaign.points_cost) {
      res.status(400).json({ error: `You need ${campaign.points_cost} points to claim this coupon.` });
      return;
    }

    const now = new Date().toISOString();
    const couponCode = `PP-${campaign.merchant_name.replace(/[^A-Z]/gi, '').slice(0, 4).toUpperCase()}-${crypto.randomInt(100, 999)}`;
    cp.reward_points -= campaign.points_cost;
    cp.loyalty_tier = resolveLoyaltyTier(cp.reward_points);
    campaign.redemptions += 1;
    campaign.revenue_attributed = Math.round(campaign.revenue_attributed + campaign.min_spend);

    const redemption = {
      id: uid('rdm'),
      customer_user_id: user.id,
      campaign_id: campaign.id,
      reward_label: campaign.title,
      points_spent: campaign.points_cost,
      coupon_code: couponCode,
      status: 'redeemed' as const,
      created_at: now,
    };
    db.reward_redemptions.unshift(redemption);
    db.campaign_interactions.unshift({
      id: uid('ci'),
      campaign_id: campaign.id,
      customer_user_id: user.id,
      interaction_type: 'redeemed',
      created_at: now,
    });
    db.notifications.unshift({
      id: uid('ntf'),
      user_id: user.id,
      title: `Coupon claimed: ${couponCode}`,
      message: `${campaign.title} at ${campaign.merchant_name} is ready in your Rewards wallet.`,
      category: 'reward',
      is_read: false,
      created_at: now,
    });
    addAuditLog(db, {
      actor_user_id: user.id,
      actor_role: 'customer',
      action: 'OFFER_REDEEMED',
      entity_type: 'campaign',
      entity_id: campaign.id,
      details: `${user.full_name} redeemed "${campaign.title}" (${couponCode}).`,
    });
    saveDb(db);
    res.status(201).json({ redemption, reward_points: cp.reward_points, loyalty_tier: cp.loyalty_tier });
  });

  // Claim completed PulseRewards weekly mission
  router.post('/rewards/missions/:code/claim', requireAuth, requireRole('customer'), (req: AuthedRequest, res) => {
    const db = loadDb();
    const user = req.authUser!;
    const cp = db.customer_profiles.find((c) => c.user_id === user.id);
    if (!cp) {
      res.status(404).json({ error: 'Customer profile not found.' });
      return;
    }
    const code = sanitizeText(req.params.code, 50);
    const missions = calculateCustomerMissions({
      transactions: db.transactions,
      redemptions: db.reward_redemptions,
      profile: cp,
      claims: db.mission_claims,
      userId: user.id,
    });
    const mission = missions.find((m) => m.code === code);
    if (!mission) {
      res.status(404).json({ error: 'Mission not found.' });
      return;
    }
    if (mission.claimed) {
      res.status(409).json({ error: 'This mission reward has already been claimed.' });
      return;
    }
    if (!mission.completed) {
      res.status(400).json({ error: `Complete ${mission.target - mission.current} more step(s) to unlock this reward.` });
      return;
    }

    const now = new Date().toISOString();
    cp.reward_points += mission.reward_points;
    cp.loyalty_tier = resolveLoyaltyTier(cp.reward_points);
    const claim = {
      id: uid('mscl'),
      customer_user_id: user.id,
      mission_code: mission.code,
      points_awarded: mission.reward_points,
      claimed_at: now,
    };
    db.mission_claims.unshift(claim);
    db.rewards.unshift({
      id: uid('rwd'),
      customer_user_id: user.id,
      title: `Mission: ${mission.title}`,
      points: mission.reward_points,
      cashback_amount: 0,
      reward_type: 'milestone',
      description: `Claimed weekly PulseRewards AI mission (+${mission.reward_points} pts).`,
      created_at: now,
    });
    db.notifications.unshift({
      id: uid('ntf'),
      user_id: user.id,
      title: `Mission claimed: +${mission.reward_points} pts`,
      message: `Completed "${mission.title}" in PulseRewards AI.`,
      category: 'reward',
      is_read: false,
      created_at: now,
    });
    addAuditLog(db, {
      actor_user_id: user.id,
      actor_role: 'customer',
      action: 'MISSION_REWARD_CLAIMED',
      entity_type: 'mission',
      entity_id: mission.code,
      details: `${user.full_name} claimed ${mission.reward_points} pts for "${mission.title}".`,
    });
    saveDb(db);
    res.status(201).json({ claim, reward_points: cp.reward_points, loyalty_tier: cp.loyalty_tier });
  });

  // ---------------- SMART SPLITPAY AI ----------------
  router.get('/splitpay/dashboard', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const user = req.authUser!;
    const groups =
      user.role === 'admin'
        ? db.splitpay_groups.slice()
        : db.splitpay_groups.filter(
            (g) => g.created_by_user_id === user.id || g.members.some((m) => m.user_id === user.id)
          );
    const groupIds = new Set(groups.map((g) => g.id));
    const expenses = db.splitpay_expenses
      .filter((e) => groupIds.has(e.group_id))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    const expenseIds = new Set(expenses.map((e) => e.id));
    const shares = db.splitpay_shares.filter((s) => expenseIds.has(s.expense_id));
    const requests = db.splitpay_payment_requests
      .filter((r) => groupIds.has(r.group_id))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));

    const summary = calculateSplitPaySummary({
      groups,
      expenses,
      shares,
      requests,
      userId: user.id,
      userName: user.full_name,
    });

    const beneficiaries = db.beneficiaries
      .filter((b) => b.customer_user_id === user.id)
      .map((b) => ({ name: b.name, handle: b.upi_id }));
    const defaultContacts = [
      { name: 'Priya Menon', handle: 'priya@paypulse' },
      { name: 'Kiran Rao', handle: 'kiran@paypulse' },
      { name: 'Ananya Verma', handle: 'ananya@paypulse' },
      { name: 'Arjun Nair', handle: 'arjun@paypulse' },
      { name: 'Meera Iyer', handle: 'meera@paypulse' },
    ];
    const seen = new Set<string>([user.full_name.toLowerCase()]);
    const contacts: Array<{ name: string; handle: string }> = [];
    for (const c of [...beneficiaries, ...defaultContacts]) {
      const key = c.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      contacts.push(c);
    }

    res.json({ groups, expenses, shares, requests, summary, contacts });
  });

  router.post('/splitpay/groups', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const user = req.authUser!;
    const name = sanitizeText(req.body?.name, 80);
    const category = sanitizeText(req.body?.category, 40) || 'Friends';
    const rawMembers = Array.isArray(req.body?.members) ? req.body.members : [];

    if (!name) {
      res.status(400).json({ error: 'Group name is required.' });
      return;
    }

    const myCustProfile = db.customer_profiles.find((c) => c.user_id === user.id);
    const normalizedMembers: SplitPayGroup['members'] = [
      {
        id: uid('spm'),
        name: user.full_name,
        handle: myCustProfile?.upi_id || `${user.email.split('@')[0]}@paypulse`,
        user_id: user.id,
      },
    ];
    const seenNames = new Set<string>([user.full_name.toLowerCase()]);

    for (const item of rawMembers) {
      const mName = sanitizeText(item?.name, 60);
      if (!mName || seenNames.has(mName.toLowerCase())) continue;
      seenNames.add(mName.toLowerCase());
      const mHandle =
        sanitizeText(item?.handle, 80) ||
        `${mName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'member'}@paypulse`;
      const matchedUser = db.users.find((u) => u.full_name.toLowerCase() === mName.toLowerCase());
      normalizedMembers.push({
        id: uid('spm'),
        name: mName,
        handle: mHandle,
        user_id: matchedUser?.id,
      });
    }

    if (normalizedMembers.length < 2) {
      res.status(400).json({ error: 'Add at least one other participant to create a SplitPay group.' });
      return;
    }

    const group: SplitPayGroup = {
      id: uid('spg'),
      name,
      category,
      created_by_user_id: user.id,
      members: normalizedMembers,
      created_at: new Date().toISOString(),
    };
    db.splitpay_groups.unshift(group);
    addAuditLog(db, {
      actor_user_id: user.id,
      actor_role: user.role,
      action: 'SPLITPAY_GROUP_CREATED',
      entity_type: 'splitpay_group',
      entity_id: group.id,
      details: `${user.full_name} created group "${name}" with ${normalizedMembers.length} members.`,
    });
    saveDb(db);
    res.status(201).json({ group });
  });

  router.post('/splitpay/expenses', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const user = req.authUser!;
    const groupId = sanitizeText(req.body?.group_id, 60);
    const title = sanitizeText(req.body?.title, 90);
    const totalAmount = Number(req.body?.total_amount);
    const payerMemberId = sanitizeText(req.body?.payer_member_id, 60);
    const splitMode: SplitMode =
      req.body?.split_mode === 'custom' || req.body?.split_mode === 'percent' ? req.body.split_mode : 'equal';
    const expenseDate = sanitizeText(req.body?.expense_date, 20) || new Date().toISOString().slice(0, 10);
    const note = sanitizeText(req.body?.note, 160);
    const rawParticipants = Array.isArray(req.body?.participants) ? req.body.participants : [];

    const group = db.splitpay_groups.find((g) => g.id === groupId);
    if (!group) {
      res.status(404).json({ error: 'Selected SplitPay group not found.' });
      return;
    }
    const isMember =
      user.role === 'admin' ||
      group.created_by_user_id === user.id ||
      group.members.some((m) => m.user_id === user.id);
    if (!isMember) {
      res.status(403).json({ error: 'You do not have access to this group.' });
      return;
    }
    if (!title) {
      res.status(400).json({ error: 'Expense title is required.' });
      return;
    }

    const payer = group.members.find((m) => m.id === payerMemberId);
    if (!payer) {
      res.status(400).json({ error: 'Select a valid member who paid the bill.' });
      return;
    }

    const participants: SplitInputParticipant[] = [];
    for (const p of rawParticipants) {
      const m = group.members.find((gm) => gm.id === p?.member_id);
      if (!m) continue;
      participants.push({
        member_id: m.id,
        member_name: m.name,
        custom_amount: p?.custom_amount !== undefined ? Number(p.custom_amount) : undefined,
        percent: p?.percent !== undefined ? Number(p.percent) : undefined,
      });
    }

    const computed = computeExpenseShares(totalAmount, splitMode, participants);
    if (!computed.valid) {
      res.status(400).json({ error: computed.error });
      return;
    }

    const now = new Date().toISOString();
    const expense: SplitPayExpense = {
      id: uid('spe'),
      group_id: group.id,
      title,
      total_amount: Math.round(totalAmount * 100) / 100,
      payer_member_id: payer.id,
      payer_name: payer.name,
      split_mode: splitMode,
      expense_date: expenseDate,
      note: note || undefined,
      created_by_user_id: user.id,
      created_at: now,
    };
    db.splitpay_expenses.unshift(expense);

    const createdShares: SplitPayShare[] = [];
    const createdRequests: SplitPayPaymentRequest[] = [];

    for (const sh of computed.shares) {
      const isPayer = sh.member_id === payer.id;
      const shareRec: SplitPayShare = {
        id: uid('sps'),
        expense_id: expense.id,
        member_id: sh.member_id,
        member_name: sh.member_name,
        amount: sh.amount,
        percentage: sh.percentage,
        status: isPayer || sh.amount <= 0 ? 'paid' : 'pending',
      };
      db.splitpay_shares.push(shareRec);
      createdShares.push(shareRec);

      if (!isPayer && sh.amount > 0) {
        const pr: SplitPayPaymentRequest = {
          id: uid('spr'),
          group_id: group.id,
          group_name: group.name,
          expense_id: expense.id,
          expense_title: title,
          from_member_id: sh.member_id,
          from_name: sh.member_name,
          to_member_id: payer.id,
          to_name: payer.name,
          amount: sh.amount,
          status: 'pending',
          reminder_count: 0,
          created_at: now,
        };
        db.splitpay_payment_requests.unshift(pr);
        createdRequests.push(pr);

        const memberInfo = group.members.find((gm) => gm.id === sh.member_id);
        if (memberInfo?.user_id) {
          db.notifications.unshift({
            id: uid('ntf'),
            user_id: memberInfo.user_id,
            title: `SplitPay request: ₹${sh.amount.toLocaleString('en-IN')}`,
            message: `${payer.name} split "${title}" in ${group.name}.`,
            category: 'payment',
            is_read: false,
            created_at: now,
          });
        }
      }
    }

    addAuditLog(db, {
      actor_user_id: user.id,
      actor_role: user.role,
      action: 'SPLITPAY_EXPENSE_ADDED',
      entity_type: 'splitpay_expense',
      entity_id: expense.id,
      details: `"${title}" (₹${expense.total_amount}, ${splitMode}) in ${group.name} — ${createdRequests.length} request(s) created.`,
    });
    saveDb(db);
    res.status(201).json({ expense, shares: createdShares, requests: createdRequests });
  });

  router.post('/splitpay/requests/:id/pay', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const user = req.authUser!;
    const request = db.splitpay_payment_requests.find((r) => r.id === req.params.id);
    if (!request) {
      res.status(404).json({ error: 'SplitPay payment request not found.' });
      return;
    }
    if (request.status === 'paid') {
      res.status(409).json({ error: 'This SplitPay share has already been settled.' });
      return;
    }

    const cp = db.customer_profiles.find((c) => c.user_id === user.id);
    if (!cp) {
      res.status(400).json({ error: 'Only customer sandbox wallets can settle SplitPay requests.' });
      return;
    }

    const group = db.splitpay_groups.find((g) => g.id === request.group_id);
    const fromMember = group?.members.find((m) => m.id === request.from_member_id);
    const toMember = group?.members.find((m) => m.id === request.to_member_id);

    // Confirm caller is authorized to settle this request (either the debtor or group creator demo settlement)
    const isDebtor =
      fromMember?.user_id === user.id ||
      request.from_name.toLowerCase() === user.full_name.toLowerCase();
    const isGroupOwner = group?.created_by_user_id === user.id;
    if (!isDebtor && !isGroupOwner) {
      res.status(403).json({ error: 'You are not authorized to settle this payment request.' });
      return;
    }

    const settleAmount = Math.round(request.amount);
    if (isDebtor) {
      const validation = validatePaymentInput(settleAmount, cp.wallet_balance);
      if (!validation.valid) {
        res.status(400).json({ error: validation.error });
        return;
      }
    }

    const now = new Date().toISOString();
    const txn: TransactionRecord = {
      id: uid('txn'),
      txn_ref: makeTxnRef(),
      sender_user_id: isDebtor ? user.id : fromMember?.user_id || user.id,
      sender_name: request.from_name,
      receiver_user_id: toMember?.user_id || 'usr_admin',
      receiver_name: request.to_name,
      amount: settleAmount,
      type: 'p2p_send',
      category: 'SplitPay',
      payment_method: 'wallet',
      status: 'successful',
      note: `SplitPay settlement: ${request.expense_title} (${request.group_name})`,
      is_simulated: true,
      created_at: now,
    };
    db.transactions.unshift(txn);

    let rewardEarned = 0;
    if (isDebtor) {
      cp.wallet_balance = Math.round(cp.wallet_balance - settleAmount);
      if (toMember?.user_id) {
        const recipCp = db.customer_profiles.find((c) => c.user_id === toMember.user_id);
        if (recipCp && recipCp.user_id !== user.id) {
          recipCp.wallet_balance = Math.round(recipCp.wallet_balance + settleAmount);
        }
      }
      rewardEarned = computeRewardPointsForTransaction(settleAmount, db.platform_settings.points_per_100_inr);
      cp.reward_points += rewardEarned;
      cp.loyalty_tier = resolveLoyaltyTier(cp.reward_points);
      db.rewards.unshift({
        id: uid('rwd'),
        customer_user_id: user.id,
        transaction_id: txn.id,
        title: 'SplitPay Settlement Bonus',
        points: rewardEarned,
        cashback_amount: 0,
        reward_type: 'transaction_points',
        description: `Earned on ₹${settleAmount.toLocaleString('en-IN')} SplitPay share paid to ${request.to_name}.`,
        created_at: now,
      });
    } else if (toMember?.user_id === user.id) {
      // Simulated mark-as-received credit for demo convenience when testing creditor side
      cp.wallet_balance = Math.round(cp.wallet_balance + settleAmount);
    }

    request.status = 'paid';
    request.paid_at = now;
    request.transaction_id = txn.id;

    const matchingShare = db.splitpay_shares.find(
      (s) => s.expense_id === request.expense_id && s.member_id === request.from_member_id
    );
    if (matchingShare) matchingShare.status = 'paid';

    db.notifications.unshift({
      id: uid('ntf'),
      user_id: user.id,
      title: `SplitPay settled: ₹${settleAmount.toLocaleString('en-IN')}`,
      message: `${request.from_name} → ${request.to_name} for "${request.expense_title}" (${txn.txn_ref}).`,
      category: 'payment',
      is_read: false,
      created_at: now,
    });
    if (toMember?.user_id && toMember.user_id !== user.id) {
      db.notifications.unshift({
        id: uid('ntf'),
        user_id: toMember.user_id,
        title: `SplitPay received: ₹${settleAmount.toLocaleString('en-IN')}`,
        message: `${request.from_name} settled "${request.expense_title}" in ${request.group_name}.`,
        category: 'payment',
        is_read: false,
        created_at: now,
      });
    }

    addAuditLog(db, {
      actor_user_id: user.id,
      actor_role: user.role,
      action: 'SPLITPAY_REQUEST_SETTLED',
      entity_type: 'splitpay_request',
      entity_id: request.id,
      details: `${request.from_name} paid ₹${settleAmount} to ${request.to_name} (${txn.txn_ref}).`,
    });
    saveDb(db);
    res.json({
      request,
      transaction: txn,
      wallet_balance: cp.wallet_balance,
      reward_points: cp.reward_points,
      reward_earned: rewardEarned,
    });
  });

  router.post('/splitpay/requests/:id/remind', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const user = req.authUser!;
    const request = db.splitpay_payment_requests.find((r) => r.id === req.params.id);
    if (!request) {
      res.status(404).json({ error: 'SplitPay payment request not found.' });
      return;
    }
    if (request.status === 'paid') {
      res.status(400).json({ error: 'This request is already paid.' });
      return;
    }
    const now = new Date().toISOString();
    request.reminder_count += 1;
    request.last_reminded_at = now;

    const group = db.splitpay_groups.find((g) => g.id === request.group_id);
    const fromMember = group?.members.find((m) => m.id === request.from_member_id);
    if (fromMember?.user_id) {
      db.notifications.unshift({
        id: uid('ntf'),
        user_id: fromMember.user_id,
        title: `Friendly reminder: ₹${Math.round(request.amount).toLocaleString('en-IN')}`,
        message: `${user.full_name} reminded you to settle "${request.expense_title}" in ${request.group_name}.`,
        category: 'payment',
        is_read: false,
        created_at: now,
      });
    }

    addAuditLog(db, {
      actor_user_id: user.id,
      actor_role: user.role,
      action: 'SPLITPAY_REMINDER_SENT',
      entity_type: 'splitpay_request',
      entity_id: request.id,
      details: `Reminder #${request.reminder_count} sent to ${request.from_name} for ₹${request.amount}.`,
    });
    saveDb(db);
    res.json({ request });
  });

  // ---------------- MERCHANT DASHBOARD & CAMPAIGNS ----------------
  router.get('/merchant/dashboard', requireAuth, requireRole('merchant', 'admin'), (req: AuthedRequest, res) => {
    const db = loadDb();
    const merchant =
      db.merchant_profiles.find((m) => m.user_id === req.authUser!.id) || db.merchant_profiles[0];
    const metrics = calculateMerchantAcceptanceMetrics(db.transactions, merchant.id);
    const qrCode = db.merchant_qr_codes.find((q) => q.merchant_id === merchant.id && q.is_active) || null;
    const recentTransactions = db.transactions
      .filter((t) => t.merchant_id === merchant.id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 12);
    const campaigns = db.campaigns
      .filter((c) => c.merchant_id === merchant.id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    const segments = db.customer_segments.filter((s) => s.merchant_id === merchant.id);
    const bankAccounts = db.bank_accounts_masked.filter((b) => b.user_id === merchant.user_id);
    const unreadNotifications = db.notifications.filter((n) => n.user_id === merchant.user_id && !n.is_read).length;

    // Customer returning list
    const customerStats = new Map<string, { name: string; visits: number; spend: number; lastVisit: string }>();
    for (const t of db.transactions) {
      if (t.merchant_id !== merchant.id || t.status !== 'successful') continue;
      const existing = customerStats.get(t.sender_user_id) || {
        name: t.sender_name,
        visits: 0,
        spend: 0,
        lastVisit: t.created_at,
      };
      existing.visits += 1;
      existing.spend += t.amount;
      if (t.created_at > existing.lastVisit) existing.lastVisit = t.created_at;
      customerStats.set(t.sender_user_id, existing);
    }
    const topCustomers = Array.from(customerStats.values()).sort((a, b) => b.spend - a.spend).slice(0, 6);

    res.json({
      merchant,
      qrCode,
      metrics,
      recentTransactions,
      campaigns,
      segments,
      bankAccounts,
      topCustomers,
      unreadNotifications,
    });
  });

  router.post('/merchant/campaigns', requireAuth, requireRole('merchant', 'admin'), (req: AuthedRequest, res) => {
    const db = loadDb();
    const merchant =
      db.merchant_profiles.find((m) => m.user_id === req.authUser!.id) || db.merchant_profiles[0];

    const title = sanitizeText(req.body?.title, 90);
    const description = sanitizeText(req.body?.description, 220);
    const discountType =
      req.body?.discount_type === 'percent' || req.body?.discount_type === 'bonus_points'
        ? req.body.discount_type
        : 'flat_cashback';
    const discountValue = Number(req.body?.discount_value) || 25;
    const minSpend = Math.max(0, Number(req.body?.min_spend) || 299);
    const pointsCost = Math.max(10, Number(req.body?.points_cost) || 50);
    const targetSegment = sanitizeText(req.body?.target_segment, 80) || 'Opt-in Repeat Customers';
    const approveNow = req.body?.approve_now === true;

    if (!title || !description) {
      res.status(400).json({ error: 'Campaign title and description are required.' });
      return;
    }

    const now = new Date();
    const validUntil = new Date(now.getTime() + 14 * 86_400_000).toISOString();
    const campaign = {
      id: uid('cmp'),
      merchant_id: merchant.id,
      merchant_name: merchant.store_name,
      title,
      description,
      discount_type: discountType as 'percent' | 'flat_cashback' | 'bonus_points',
      discount_value: discountValue,
      min_spend: Math.round(minSpend),
      points_cost: Math.round(pointsCost),
      target_segment: targetSegment,
      status: (approveNow ? 'active' : 'draft') as 'active' | 'draft',
      approved_by_merchant: approveNow,
      opt_in_only: true,
      valid_until: validUntil,
      impressions: approveNow ? 12 : 0,
      redemptions: 0,
      revenue_attributed: 0,
      created_at: now.toISOString(),
    };

    db.campaigns.unshift(campaign);

    if (approveNow) {
      const optedInCustomers = db.customer_profiles.filter((c) => c.consent_ai_offers);
      for (const cust of optedInCustomers) {
        db.notifications.unshift({
          id: uid('ntf'),
          user_id: cust.user_id,
          title: `New offer from ${merchant.store_name}`,
          message: `${title} — min spend ₹${Math.round(minSpend).toLocaleString('en-IN')}.`,
          category: 'campaign',
          is_read: false,
          created_at: now.toISOString(),
        });
      }
    }

    addAuditLog(db, {
      actor_user_id: req.authUser!.id,
      actor_role: req.authUser!.role,
      action: approveNow ? 'CAMPAIGN_LAUNCHED' : 'CAMPAIGN_DRAFT_CREATED',
      entity_type: 'campaign',
      entity_id: campaign.id,
      details: `${merchant.store_name}: "${title}" (${campaign.status}).`,
    });
    saveDb(db);
    res.status(201).json({ campaign });
  });

  router.patch('/merchant/campaigns/:id', requireAuth, requireRole('merchant', 'admin'), (req: AuthedRequest, res) => {
    const db = loadDb();
    const campaign = db.campaigns.find((c) => c.id === req.params.id);
    if (!campaign) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }
    const action = sanitizeText(req.body?.action, 20);
    if (action === 'approve' || action === 'activate') {
      campaign.approved_by_merchant = true;
      campaign.status = 'active';
      const optedIn = db.customer_profiles.filter((c) => c.consent_ai_offers);
      for (const cust of optedIn) {
        db.notifications.unshift({
          id: uid('ntf'),
          user_id: cust.user_id,
          title: `New offer from ${campaign.merchant_name}`,
          message: `${campaign.title} — claim in Rewards & Offers.`,
          category: 'campaign',
          is_read: false,
          created_at: new Date().toISOString(),
        });
      }
    } else if (action === 'pause') {
      campaign.status = 'paused';
    }
    addAuditLog(db, {
      actor_user_id: req.authUser!.id,
      actor_role: req.authUser!.role,
      action: 'CAMPAIGN_UPDATED',
      entity_type: 'campaign',
      entity_id: campaign.id,
      details: `Campaign status changed to ${campaign.status}.`,
    });
    saveDb(db);
    res.json({ campaign });
  });

  // ---------------- AI ASSISTANT ----------------
  router.get('/ai/conversations', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const conversations = db.ai_conversations
      .filter((c) => c.user_id === req.authUser!.id)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .slice(-30);
    res.json({ conversations });
  });

  router.post('/ai/chat', requireAuth, rateLimit(20, 60_000), async (req: AuthedRequest, res) => {
    const prompt = sanitizeText(req.body?.prompt, 400);
    const lang: SupportedLanguage =
      req.body?.language === 'hi' || req.body?.language === 'kn' ? req.body.language : 'en';
    if (!prompt) {
      res.status(400).json({ error: 'Please enter a question for PayPulse AI.' });
      return;
    }

    const db = loadDb();
    const user = req.authUser!;
    let result: { text: string; source: 'gemini' | 'rules_engine' };

    if (user.role === 'merchant') {
      const merchant = db.merchant_profiles.find((m) => m.user_id === user.id) || db.merchant_profiles[0];
      const metrics = calculateMerchantAcceptanceMetrics(db.transactions, merchant.id);
      const activeCampaigns = db.campaigns.filter((c) => c.merchant_id === merchant.id && c.status === 'active');
      result = await generateMerchantAiResponse({
        prompt,
        language: lang,
        merchant,
        metrics,
        activeCampaigns,
        allowLiveAi: db.platform_settings.ai_live_enabled,
      });
    } else {
      const cp = db.customer_profiles.find((c) => c.user_id === user.id);
      const summary = calculateCustomerSpendingSummary(db.transactions, user.id);
      const activeCampaigns = db.campaigns.filter((c) => c.status === 'active' && c.approved_by_merchant);

      const myGroups = db.splitpay_groups.filter(
        (g) => g.created_by_user_id === user.id || g.members.some((m) => m.user_id === user.id)
      );
      const myGroupIds = new Set(myGroups.map((g) => g.id));
      const myRequests = db.splitpay_payment_requests.filter((r) => myGroupIds.has(r.group_id));
      const splitSummary = calculateSplitPaySummary({
        groups: myGroups,
        expenses: db.splitpay_expenses,
        shares: db.splitpay_shares,
        requests: myRequests,
        userId: user.id,
        userName: user.full_name,
      });

      const splitReply = buildSplitPayAiReply({
        prompt,
        summary: splitSummary,
        requests: myRequests,
        userName: user.full_name,
      });

      const missions = cp
        ? calculateCustomerMissions({
            transactions: db.transactions,
            redemptions: db.reward_redemptions,
            profile: cp,
            claims: db.mission_claims,
            userId: user.id,
          })
        : [];
      const rewardsReply = buildRewardsAiReply({
        prompt,
        rewardPoints: cp?.reward_points ?? 0,
        missions,
        activeCampaigns,
      });

      if (splitReply) {
        result = { text: splitReply, source: 'rules_engine' };
      } else if (rewardsReply) {
        result = { text: rewardsReply, source: 'rules_engine' };
      } else {
        result = await generateCustomerAiResponse({
          prompt,
          language: lang,
          userName: user.full_name.split(' ')[0],
          summary,
          walletBalance: cp?.wallet_balance ?? 0,
          rewardPoints: cp?.reward_points ?? 0,
          activeCampaigns,
          allowLiveAi: db.platform_settings.ai_live_enabled,
        });
      }
    }

    const record = {
      id: uid('aic'),
      user_id: user.id,
      role_context: user.role,
      language: lang,
      prompt,
      response: result.text,
      source: result.source,
      created_at: new Date().toISOString(),
    };
    db.ai_conversations.push(record);
    saveDb(db);
    res.json({ conversation: record });
  });

  // Weekly report generator for customer or merchant
  router.get('/ai/weekly-report', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const user = req.authUser!;
    if (user.role === 'merchant') {
      const merchant = db.merchant_profiles.find((m) => m.user_id === user.id) || db.merchant_profiles[0];
      const metrics = calculateMerchantAcceptanceMetrics(db.transactions, merchant.id);
      res.json({
        title: `Weekly Growth Report — ${merchant.store_name}`,
        generated_at: new Date().toISOString(),
        highlights: [
          `Collected ₹${metrics.monthCollection.toLocaleString('en-IN')} over the last 30 days (${metrics.monthGrowthPercent >= 0 ? '+' : ''}${metrics.monthGrowthPercent}% vs prior cycle).`,
          `Payment acceptance stands at ${metrics.successRatePercent}% across ${metrics.totalTransactions} demo transactions.`,
          `Returning customers represent ${metrics.returningCustomerPercent}% of unique buyers, peaking around ${metrics.peakHourLabel}.`,
        ],
        next_action: metrics.acceptanceRecommendations[0]?.title || 'Launch an opt-in peak-hour loyalty coupon.',
      });
      return;
    }
    const summary = calculateCustomerSpendingSummary(db.transactions, user.id);
    const cp = db.customer_profiles.find((c) => c.user_id === user.id);
    res.json({
      title: `Weekly Engagement Report — ${user.full_name}`,
      generated_at: new Date().toISOString(),
      highlights: [
        `Total demo spending this week: ₹${summary.weekSpend.toLocaleString('en-IN')} (${summary.weekDeltaPercent >= 0 ? '+' : ''}${summary.weekDeltaPercent}% vs last week).`,
        `Top category: ${summary.topCategories[0]?.category || 'General'} (${summary.topCategories[0]?.sharePercent || 0}% share).`,
        `Current rewards: ${cp?.reward_points || 0} points (${cp?.loyalty_tier || 'Bronze'} tier).`,
      ],
      next_action: summary.savingsTip,
    });
  });

  // ---------------- NOTIFICATIONS ----------------
  router.get('/notifications', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const list = db.notifications
      .filter((n) => n.user_id === req.authUser!.id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 25);
    res.json({ notifications: list });
  });

  router.post('/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    for (const n of db.notifications) {
      if (n.user_id === req.authUser!.id) n.is_read = true;
    }
    saveDb(db);
    res.json({ ok: true });
  });

  // ---------------- ADMIN PANEL ----------------
  router.get('/admin/overview', requireAuth, requireRole('admin'), (_req, res) => {
    const db = loadDb();
    const overview = buildAdminOverview(db);
    const users = db.users.map((u) => toPublicUser(db, u));
    const merchants = db.merchant_profiles.map((m) => ({
      ...m,
      metrics: calculateMerchantAcceptanceMetrics(db.transactions, m.id),
    }));
    const transactions = [...db.transactions].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 40);
    const campaigns = [...db.campaigns].sort((a, b) => b.created_at.localeCompare(a.created_at));
    const auditLogs = db.audit_logs.slice(0, 60);

    // Daily platform volume
    const volMap = new Map<string, { label: string; volume: number; count: number; failed: number }>();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86_400_000);
      volMap.set(d.toISOString().slice(0, 10), {
        label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        volume: 0,
        count: 0,
        failed: 0,
      });
    }
    for (const t of db.transactions) {
      const key = t.created_at.slice(0, 10);
      const b = volMap.get(key);
      if (!b) continue;
      b.count += 1;
      if (t.status === 'successful') b.volume += t.amount;
      else if (t.status === 'failed') b.failed += 1;
    }

    const splitpayStats = {
      totalGroups: db.splitpay_groups.length,
      totalExpenses: db.splitpay_expenses.length,
      totalSharedVolume: Math.round(db.splitpay_expenses.reduce((s, e) => s + e.total_amount, 0)),
      pendingRequests: db.splitpay_payment_requests.filter((r) => r.status === 'pending').length,
      paidRequests: db.splitpay_payment_requests.filter((r) => r.status === 'paid').length,
    };
    const rewardsStats = {
      totalPointsCirculating: db.customer_profiles.reduce((s, c) => s + c.reward_points, 0),
      totalRewardRecords: db.rewards.length,
      totalRedemptions: db.reward_redemptions.length,
      totalMissionsClaimed: db.mission_claims.length,
    };

    res.json({
      overview,
      users,
      merchants,
      transactions,
      campaigns,
      auditLogs,
      volumeTrend: Array.from(volMap.values()),
      settings: db.platform_settings,
      splitpayStats,
      rewardsStats,
      tableCounts: {
        users: db.users.length,
        customer_profiles: db.customer_profiles.length,
        merchant_profiles: db.merchant_profiles.length,
        bank_accounts_masked: db.bank_accounts_masked.length,
        beneficiaries: db.beneficiaries.length,
        transactions: db.transactions.length,
        payment_methods: db.payment_methods.length,
        merchant_qr_codes: db.merchant_qr_codes.length,
        rewards: db.rewards.length,
        reward_redemptions: db.reward_redemptions.length,
        campaigns: db.campaigns.length,
        campaign_interactions: db.campaign_interactions.length,
        customer_segments: db.customer_segments.length,
        notifications: db.notifications.length,
        ai_conversations: db.ai_conversations.length,
        ai_recommendations: db.ai_recommendations.length,
        bill_payment_records: db.bill_payment_records.length,
        audit_logs: db.audit_logs.length,
        splitpay_groups: db.splitpay_groups.length,
        splitpay_expenses: db.splitpay_expenses.length,
        splitpay_shares: db.splitpay_shares.length,
        splitpay_payment_requests: db.splitpay_payment_requests.length,
        mission_claims: db.mission_claims.length,
      },
    });
  });

  router.patch('/admin/users/:id/status', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
    const db = loadDb();
    const user = db.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (user.id === req.authUser!.id) {
      res.status(400).json({ error: 'You cannot suspend your own admin account.' });
      return;
    }
    user.status = req.body?.status === 'suspended' ? 'suspended' : 'active';
    user.updated_at = new Date().toISOString();
    addAuditLog(db, {
      actor_user_id: req.authUser!.id,
      actor_role: 'admin',
      action: 'USER_STATUS_CHANGED',
      entity_type: 'user',
      entity_id: user.id,
      details: `Set ${user.email} status to ${user.status}.`,
    });
    saveDb(db);
    res.json({ user: toPublicUser(db, user) });
  });

  router.put('/admin/settings', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
    const db = loadDb();
    if (typeof req.body?.points_per_100_inr === 'number') {
      db.platform_settings.points_per_100_inr = Math.max(1, Math.min(20, Math.round(req.body.points_per_100_inr)));
    }
    if (typeof req.body?.demo_failure_rate_percent === 'number') {
      db.platform_settings.demo_failure_rate_percent = Math.max(0, Math.min(50, Math.round(req.body.demo_failure_rate_percent)));
    }
    if (typeof req.body?.ai_live_enabled === 'boolean') {
      db.platform_settings.ai_live_enabled = req.body.ai_live_enabled;
    }
    if (typeof req.body?.maintenance_mode === 'boolean') {
      db.platform_settings.maintenance_mode = req.body.maintenance_mode;
    }
    db.platform_settings.updated_at = new Date().toISOString();
    addAuditLog(db, {
      actor_user_id: req.authUser!.id,
      actor_role: 'admin',
      action: 'PLATFORM_SETTINGS_UPDATED',
      entity_type: 'settings',
      details: `Updated points/₹100=${db.platform_settings.points_per_100_inr}, demo failure rate=${db.platform_settings.demo_failure_rate_percent}%.`,
    });
    saveDb(db);
    res.json({ settings: db.platform_settings });
  });

  return router;
}
