import {
  PaymentsLk,
  ApiError,
  ValidationError,
  WebhookSignatureError,
  type Subscription as GatewaySubscription,
  type Invoice as GatewayInvoice,
  type Payment as GatewayPayment,
} from '@payments-lk/node';
import {
  computeProratedExtraSiteAddon,
  type ProratedExtraSiteCalculation,
  type SubscriptionPaymentCurrency,
  type Tenant,
  type TenantSubscription,
} from '../src/types';
import {
  firebaseRtdbFetch,
  getNodeRuntimeEnv,
  isProductionRuntime,
  type RuntimeEnv,
} from './firebaseWorkerAuth';

const PLATFORM_PRICING_PATH = 'tenantsData/tenant-apex-main/platformPricing';
const MASTER_CONFIG_PATH = 'tenantsData/tenant-apex-main/config';
const SAAS_TENANTS_PATH = 'saasTenants';

export type SupportedFxRatesMap = Record<SubscriptionPaymentCurrency, number>;

const DEFAULT_SERVER_FX_RATES: SupportedFxRatesMap = {
  USD: 1,
  LKR: 300.0,
  EUR: 0.92,
  GBP: 0.79,
  AUD: 1.53,
  SGD: 1.34,
};

interface RateCache {
  rate: number;
  rates: SupportedFxRatesMap;
  fetchedAt: number;
  updatedAtIso: string;
  isLive: boolean;
}

let cachedUsdRate: RateCache | null = null;
const RATE_CACHE_TTL_MS = 15 * 60 * 1000;

const processedEventIds = new Map<string, number>();
const inFlightEventIds = new Set<string>();
const MAX_TRACKED_EVENTS = 1000;

export function isSecretKeyConfigured(env: RuntimeEnv = getNodeRuntimeEnv()): boolean {
  return Boolean(String(env.PAYMENTS_LK_SECRET_KEY || '').trim());
}

export function isWebhookSecretConfigured(env: RuntimeEnv = getNodeRuntimeEnv()): boolean {
  return Boolean(String(env.PAYMENTS_LK_WEBHOOK_SECRET || '').trim());
}

export function getConfiguredMode(env: RuntimeEnv = getNodeRuntimeEnv()): 'test' | 'live' | 'unconfigured' {
  const key = String(env.PAYMENTS_LK_SECRET_KEY || '').trim();
  if (!key) return 'unconfigured';
  if (key.startsWith('sk_live_')) return 'live';
  return 'test';
}

export function createPaymentsLkClient(env: RuntimeEnv = getNodeRuntimeEnv()): PaymentsLk | null {
  const secretKey = String(env.PAYMENTS_LK_SECRET_KEY || '').trim();
  if (!secretKey) return null;
  return new PaymentsLk(secretKey, {
    timeoutMs: 25_000,
    maxRetries: 2,
  });
}

function stripUndefinedDeep<T>(val: T): T {
  if (Array.isArray(val)) {
    return val.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return val;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 4500): Promise<T | null> {
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export function normalizeServerPaymentCurrency(raw?: unknown): SubscriptionPaymentCurrency {
  const upper = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  if (
    upper === 'LKR' ||
    upper === 'USD' ||
    upper === 'EUR' ||
    upper === 'GBP' ||
    upper === 'AUD' ||
    upper === 'SGD'
  ) {
    return upper;
  }
  return 'LKR';
}

export async function getLiveMultiCurrencyRates(
  env: RuntimeEnv = getNodeRuntimeEnv()
): Promise<{
  usdToLkrRate: number;
  rates: SupportedFxRatesMap;
  isLive: boolean;
  updatedAt: string;
}> {
  if (cachedUsdRate && Date.now() - cachedUsdRate.fetchedAt < RATE_CACHE_TTL_MS) {
    return {
      usdToLkrRate: cachedUsdRate.rate,
      rates: cachedUsdRate.rates,
      isLive: cachedUsdRate.isLive,
      updatedAt: cachedUsdRate.updatedAtIso,
    };
  }

  // 1. Live FX feed
  const fx = await fetchJsonWithTimeout<{
    result?: string;
    time_last_update_utc?: string;
    rates?: Record<string, number>;
  }>('https://open.er-api.com/v6/latest/USD', 4500);

  const liveLkr = fx?.result === 'success' ? Number(fx?.rates?.LKR) : NaN;
  if (Number.isFinite(liveLkr) && liveLkr > 50 && liveLkr < 2000) {
    const roundedLkr = parseFloat(liveLkr.toFixed(2));
    const pick = (code: Exclude<SubscriptionPaymentCurrency, 'USD' | 'LKR'>) => {
      const val = Number(fx?.rates?.[code]);
      return Number.isFinite(val) && val > 0.01 && val < 1000
        ? parseFloat(val.toFixed(4))
        : DEFAULT_SERVER_FX_RATES[code];
    };
    const rates: SupportedFxRatesMap = {
      USD: 1,
      LKR: roundedLkr,
      EUR: pick('EUR'),
      GBP: pick('GBP'),
      AUD: pick('AUD'),
      SGD: pick('SGD'),
    };
    const updatedAtIso = fx?.time_last_update_utc || new Date().toISOString();
    cachedUsdRate = {
      rate: roundedLkr,
      rates,
      fetchedAt: Date.now(),
      updatedAtIso,
      isLive: true,
    };
    return { usdToLkrRate: roundedLkr, rates, isLive: true, updatedAt: updatedAtIso };
  }

  // 2. Fallback to stored master config LKR rate in Firebase RTDB (authenticated via Service Account OAuth2)
  const cfgRes = await firebaseRtdbFetch<{ usdToLkrRate?: number }>(env, MASTER_CONFIG_PATH, {
    timeoutMs: 3500,
  }).catch(() => ({ ok: false, status: 0, data: null }));
  const cfg = cfgRes.data;
  const cfgRate = Number(cfg?.usdToLkrRate);
  if (Number.isFinite(cfgRate) && cfgRate > 50 && cfgRate < 2000) {
    const roundedLkr = parseFloat(cfgRate.toFixed(2));
    return {
      usdToLkrRate: roundedLkr,
      rates: { ...DEFAULT_SERVER_FX_RATES, LKR: roundedLkr },
      isLive: false,
      updatedAt: new Date().toISOString(),
    };
  }

  // 3. Safe conservative fallback
  return {
    usdToLkrRate: DEFAULT_SERVER_FX_RATES.LKR,
    rates: { ...DEFAULT_SERVER_FX_RATES },
    isLive: false,
    updatedAt: new Date().toISOString(),
  };
}

export async function getLiveUsdToLkrRate(
  env: RuntimeEnv = getNodeRuntimeEnv()
): Promise<{ rate: number; isLive: boolean }> {
  const multi = await getLiveMultiCurrencyRates(env);
  return { rate: multi.usdToLkrRate, isLive: multi.isLive };
}

export async function getAuthoritativeUsdPricing(
  env: RuntimeEnv = getNodeRuntimeEnv()
): Promise<{
  monthlyPrice: number;
  annualPrice: number;
  includedSiteBranches: number;
  extraSiteMonthlyPrice: number;
}> {
  const remoteRes = await firebaseRtdbFetch<{
    monthlyPrice?: number;
    annualPrice?: number;
    includedSiteBranches?: number;
    extraSiteMonthlyPrice?: number;
  }>(env, PLATFORM_PRICING_PATH, { timeoutMs: 3500 }).catch(() => ({ ok: false, status: 0, data: null }));
  const remote = remoteRes.data;
  const monthly = Number(remote?.monthlyPrice);
  const annual = Number(remote?.annualPrice);
  const includedBranches = Number(remote?.includedSiteBranches);
  const extraSiteMonthly = Number(remote?.extraSiteMonthlyPrice);
  return {
    monthlyPrice: Number.isFinite(monthly) && monthly >= 1 ? monthly : 19.9,
    annualPrice: Number.isFinite(annual) && annual >= 10 ? annual : 189.0,
    includedSiteBranches:
      Number.isFinite(includedBranches) && includedBranches >= 1
        ? Math.min(500, Math.round(includedBranches))
        : 20,
    extraSiteMonthlyPrice:
      Number.isFinite(extraSiteMonthly) && extraSiteMonthly >= 0
        ? Number(extraSiteMonthly.toFixed(2))
        : 10.0,
  };
}

interface TenantRecordEntry {
  key: string;
  tenant: Tenant;
}

async function loadTenantEntriesAtPath(
  path: string,
  env: RuntimeEnv
): Promise<TenantRecordEntry[]> {
  const res = await firebaseRtdbFetch<Tenant[] | Record<string, Tenant>>(env, path, {
    timeoutMs: 5000,
  }).catch(() => ({ ok: false, status: 0, data: null }));
  const raw = res.data;
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw
      .map((t, idx) => (t && t.id ? { key: String(idx), tenant: t } : null))
      .filter((x): x is TenantRecordEntry => Boolean(x));
  }
  if (typeof raw === 'object') {
    return Object.entries(raw)
      .map(([key, t]) => (t && t.id ? { key, tenant: t } : null))
      .filter((x): x is TenantRecordEntry => Boolean(x));
  }
  return [];
}

async function loadFirebaseTenants(env: RuntimeEnv): Promise<TenantRecordEntry[]> {
  return loadTenantEntriesAtPath(SAAS_TENANTS_PATH, env);
}

async function findTenantEntry(
  opts: {
    tenantId?: string | null;
    subscriptionId?: string | null;
    customerId?: string | null;
  },
  env: RuntimeEnv
): Promise<TenantRecordEntry | null> {
  const entries = await loadFirebaseTenants(env);
  if (opts.tenantId) {
    const byId = entries.find((e) => e.tenant.id === opts.tenantId);
    if (byId) return byId;
  }
  if (opts.subscriptionId) {
    const bySub = entries.find(
      (e) => e.tenant.subscription?.paymentsLkSubscriptionId === opts.subscriptionId
    );
    if (bySub) return bySub;
  }
  if (opts.customerId) {
    const byCust = entries.find(
      (e) => e.tenant.subscription?.paymentsLkCustomerId === opts.customerId
    );
    if (byCust) return byCust;
  }
  return null;
}

function parseReference(reference: string | null | undefined): {
  tenantId?: string;
  billingCycle?: 'monthly' | 'annual';
  extraSiteSlots?: number;
} {
  if (!reference || typeof reference !== 'string') return {};
  const parts = reference.split(':');
  if (parts.length >= 2 && parts[0] === 'apex') {
    const cycle = parts[2] === 'monthly' || parts[2] === 'annual' ? parts[2] : undefined;
    let extraSiteSlots: number | undefined;
    if (parts[3] && parts[3].startsWith('xs-')) {
      const parsed = Number(parts[3].slice(3));
      if (Number.isFinite(parsed) && parsed >= 0) {
        extraSiteSlots = Math.min(500, Math.round(parsed));
      }
    }
    return { tenantId: parts[1], billingCycle: cycle, extraSiteSlots };
  }
  return {};
}

function parseAddonReference(reference: string | null | undefined): {
  tenantId?: string;
  billingCycle?: 'monthly' | 'annual';
  extraSiteSlots?: number;
} {
  if (!reference || typeof reference !== 'string') return {};
  const parts = reference.split(':');
  if (parts.length >= 2 && parts[0] === 'apex-addon') {
    const cycle = parts[2] === 'monthly' || parts[2] === 'annual' ? parts[2] : undefined;
    let extraSiteSlots: number | undefined;
    if (parts[3] && parts[3].startsWith('xs-')) {
      const parsed = Number(parts[3].slice(3));
      if (Number.isFinite(parsed) && parsed >= 0) {
        extraSiteSlots = Math.min(500, Math.round(parsed));
      }
    }
    return { tenantId: parts[1], billingCycle: cycle, extraSiteSlots };
  }
  return {};
}

async function patchTenantSubscriptionAtPath(
  basePath: string,
  lookup: {
    tenantId?: string | null;
    subscriptionId?: string | null;
    customerId?: string | null;
  },
  subPatch: Partial<TenantSubscription>,
  clearPendingBankPayment: boolean,
  env: RuntimeEnv,
  required: boolean
): Promise<{ tenantId: string; subscription: TenantSubscription } | null> {
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const entries = await loadTenantEntriesAtPath(basePath, env);
    let entry: TenantRecordEntry | null = null;
    if (lookup.tenantId) {
      entry = entries.find((e) => e.tenant.id === lookup.tenantId) || null;
    }
    if (!entry && lookup.subscriptionId) {
      entry =
        entries.find(
          (e) => e.tenant.subscription?.paymentsLkSubscriptionId === lookup.subscriptionId
        ) || null;
    }
    if (!entry && lookup.customerId) {
      entry =
        entries.find(
          (e) => e.tenant.subscription?.paymentsLkCustomerId === lookup.customerId
        ) || null;
    }
    if (!entry) return null;

    const safeKey = encodeURIComponent(entry.key);
    const liveRes = await firebaseRtdbFetch<Tenant>(env, `${basePath}/${safeKey}`, {
      timeoutMs: 4500,
      headers: { 'X-Firebase-ETag': 'true' },
    }).catch(() => ({ ok: false, status: 0, data: null, etag: null }));

    // If the record shifted or was deleted concurrently between scan and read, retry lookup
    if (!liveRes.ok || !liveRes.data || liveRes.data.id !== entry.tenant.id) {
      if (attempt < maxAttempts) continue;
      if (required) {
        throw new Error(
          `Concurrent tenant list change prevented verifying ${entry.tenant.id} at ${basePath}.`
        );
      }
      return null;
    }

    const liveTenant = liveRes.data;
    const existingSub: TenantSubscription = liveTenant.subscription || {
      plan: 'free_trial',
      status: 'trialing',
      trialStartedAt: new Date().toISOString(),
      trialEndsAt: new Date().toISOString(),
      monthlyPrice: 19.9,
      currency: 'USD',
    };

    const mergedRaw: TenantSubscription = {
      ...existingSub,
      ...subPatch,
    };
    if (clearPendingBankPayment) {
      delete mergedRaw.pendingBankPayment;
    }
    const cleanSub = stripUndefinedDeep(mergedRaw);
    const updatedTenant = stripUndefinedDeep({
      ...liveTenant,
      subscription: cleanSub,
    });

    const writeHeaders: Record<string, string> = {};
    if (liveRes.etag) {
      writeHeaders['If-Match'] = liveRes.etag;
    }

    const writeRes = await firebaseRtdbFetch(env, `${basePath}/${safeKey}`, {
      method: 'PUT',
      body: updatedTenant,
      timeoutMs: 5000,
      headers: writeHeaders,
    }).catch((err) => {
      console.warn(`[Payments.lk] Failed updating ${basePath}/${safeKey}:`, err);
      return { ok: false, status: 0, data: null, etag: null };
    });

    if (writeRes.status === 412 && attempt < maxAttempts) {
      // Precondition failed (concurrent write/index shift) — re-locate the exact tenant key and retry
      continue;
    }

    if (writeRes.ok) {
      return { tenantId: liveTenant.id, subscription: cleanSub };
    }

    if (attempt === maxAttempts && required) {
      throw new Error(
        `Failed persisting subscription update for tenant ${liveTenant.id} to ${basePath} (HTTP ${writeRes.status}).`
      );
    }
  }

  return null;
}

async function patchTenantSubscriptionInRtdb(
  tenantId: string,
  subPatch: Partial<TenantSubscription>,
  clearPendingBankPayment = false,
  env: RuntimeEnv = getNodeRuntimeEnv()
): Promise<TenantSubscription | null> {
  const primaryResult = await patchTenantSubscriptionAtPath(
    SAAS_TENANTS_PATH,
    {
      tenantId,
      subscriptionId: subPatch.paymentsLkSubscriptionId,
      customerId: subPatch.paymentsLkCustomerId,
    },
    subPatch,
    clearPendingBankPayment,
    env,
    true
  );
  if (!primaryResult) return null;

  // Independently locate and update the exact matching tenant in tenantsData/tenant-apex-main/tenants
  // even if its key/index differs from saasTenants.
  await patchTenantSubscriptionAtPath(
    'tenantsData/tenant-apex-main/tenants',
    { tenantId: primaryResult.tenantId },
    subPatch,
    clearPendingBankPayment,
    env,
    false
  ).catch((err) => {
    console.warn('[Payments.lk] Failed mirroring subscription to master tenants list:', err);
  });

  return primaryResult.subscription;
}

function normalizeSriLankanPhone(rawPhone?: string | null): string | undefined {
  if (!rawPhone || typeof rawPhone !== 'string') return undefined;
  const cleaned = rawPhone.trim().replace(/[^\d+]/g, '');
  if (!cleaned) return undefined;
  const normalized = cleaned.startsWith('00') ? `+${cleaned.slice(2)}` : cleaned;

  // Preserve Sri Lankan local/international mobile normalization
  if (/^\+947\d{8}$/.test(normalized)) return normalized;
  if (/^947\d{8}$/.test(normalized)) return `+${normalized}`;
  if (/^07\d{8}$/.test(normalized)) return normalized;

  // Accept valid E.164 international phone numbers (e.g. +44..., +1..., +971..., +65...)
  if (/^\+[1-9]\d{6,14}$/.test(normalized)) return normalized;

  return undefined;
}

async function findOrCreateRecurringPrice(
  lk: PaymentsLk,
  billingCycle: 'monthly' | 'annual',
  lkrAmountCents: number
) {
  const targetInterval = billingCycle === 'annual' ? 'year' : 'month';
  const clampedCents = Math.min(100_000_000, Math.max(1000, Math.round(lkrAmountCents)));

  try {
    const pricesPage = await lk.prices.list({ active: 'true', limit: 100 });
    const existing = pricesPage.data.find(
      (p) =>
        p.active &&
        p.interval === targetInterval &&
        p.intervalCount === 1 &&
        p.usageType === 'licensed' &&
        p.billingScheme === 'per_unit' &&
        p.unitAmountCents === clampedCents &&
        p.product?.name?.startsWith('Apex Stock')
    );
    if (existing) return existing;
  } catch {
    // Proceed to create price directly if listing fails
  }

  const labelCycle = billingCycle === 'annual' ? 'Annual' : 'Monthly';
  const lkrDisplay = Math.round(clampedCents / 100).toLocaleString('en-US');

  return lk.prices.create(
    {
      product: {
        name: 'Apex Stock Pro SaaS',
        description: 'Apex Stock & Site Management Enterprise Cloud Subscription',
      },
      unitAmountCents: clampedCents,
      interval: targetInterval,
      intervalCount: 1,
      nickname: `Apex Pro ${labelCycle} (LKR ${lkrDisplay})`,
      usageType: 'licensed',
    },
    {
      idempotencyKey: `price-apex-${targetInterval}-${clampedCents}`,
    }
  );
}

function mapGatewaySubscriptionToPatch(
  sub: GatewaySubscription,
  fallbackBillingCycle?: 'monthly' | 'annual',
  fxContext?: {
    usdToLkrRate?: number;
    lkrAmountCents?: number;
    extraSiteSlots?: number;
    selectedCurrency?: SubscriptionPaymentCurrency;
    selectedCurrencyAmount?: number;
    fxRateToSelectedCurrency?: number;
  }
): Partial<TenantSubscription> {
  const interval = sub.price?.interval || sub.items?.[0]?.price?.interval;
  const billingCycle: 'monthly' | 'annual' =
    interval === 'year'
      ? 'annual'
      : interval === 'month'
      ? 'monthly'
      : fallbackBillingCycle || 'annual';

  const plan = billingCycle === 'annual' ? 'pro_annual' : 'pro_monthly';
  const unitCents = sub.price?.unitAmountCents || sub.items?.[0]?.price?.unitAmountCents;

  let localStatus: TenantSubscription['status'] = 'trialing';
  if (sub.status === 'active' || sub.status === 'trialing') {
    localStatus = 'active';
  } else if (sub.status === 'past_due' || sub.status === 'unpaid') {
    localStatus = 'past_due';
  } else if (sub.status === 'canceled' || sub.status === 'incomplete_expired') {
    localStatus = 'canceled';
  }

  const isPaid = sub.status === 'active';

  const patch: Partial<TenantSubscription> = {
    paymentsLkSubscriptionId: sub.id,
    paymentsLkCustomerId: sub.customerId,
    paymentsLkPriceId: sub.price?.id || sub.items?.[0]?.price?.id,
    paymentsLkMode: sub.mode,
    paymentsLkStatus: sub.status,
    autoRenew: sub.status === 'active' && !sub.cancelAtPeriodEnd,
    cancelAtPeriodEnd: Boolean(sub.cancelAtPeriodEnd),
    lastInvoiceId: sub.latestInvoiceId || undefined,
  };

  if (fxContext?.usdToLkrRate) {
    patch.lastUsdToLkrRate = fxContext.usdToLkrRate;
  }
  if (fxContext?.selectedCurrency) {
    patch.preferredPaymentCurrency = fxContext.selectedCurrency;
    patch.lastPaymentCurrency = fxContext.selectedCurrency;
  }
  if (typeof fxContext?.selectedCurrencyAmount === 'number') {
    patch.lastPaymentCurrencyAmount = fxContext.selectedCurrencyAmount;
  }
  if (typeof fxContext?.fxRateToSelectedCurrency === 'number') {
    patch.lastPaymentFxRate = fxContext.fxRateToSelectedCurrency;
  }
  if (unitCents) {
    patch.lastLkrAmountCharged = Math.round(unitCents / 100);
  } else if (fxContext?.lkrAmountCents) {
    patch.lastLkrAmountCharged = Math.round(fxContext.lkrAmountCents / 100);
  }

  if (isPaid) {
    patch.plan = plan;
    patch.status = 'active';
    patch.billingCycle = billingCycle;
    patch.paymentMethodStatus = 'active';
    patch.lastBillingDate = sub.currentPeriodStart || new Date().toISOString();
    patch.nextBillingDate = sub.currentPeriodEnd;
    if (typeof fxContext?.extraSiteSlots === 'number' && fxContext.extraSiteSlots >= 0) {
      patch.extraSiteSlots = fxContext.extraSiteSlots;
    }
  } else if (localStatus === 'past_due') {
    patch.status = 'past_due';
  } else if (localStatus === 'canceled') {
    patch.status = 'canceled';
  }

  return patch;
}

export interface CreateSubscriptionResult {
  subscriptionId: string;
  customerId: string;
  status: string;
  mode: 'test' | 'live';
  checkoutUrl: string | null;
  lkrAmountCents: number;
  lkrAmount: number;
  usdAmount: number;
  usdToLkrRate: number;
  selectedCurrency: SubscriptionPaymentCurrency;
  selectedCurrencyAmount: number;
  fxRateToSelectedCurrency: number;
  fxRates: SupportedFxRatesMap;
  fxUpdatedAt: string;
  isLiveFxRate: boolean;
  billingCycle: 'monthly' | 'annual';
  extraSiteSlots: number;
  subscriptionPatch: Partial<TenantSubscription>;
  isProratedAddon?: boolean;
  checkoutId?: string;
  proration?: ProratedExtraSiteCalculation;
}

async function finalizeProratedAddonCheckout(
  lk: PaymentsLk,
  tenant: Tenant,
  opts: {
    checkoutId?: string;
    targetExtraSiteSlots: number;
    billingCycle: 'monthly' | 'annual';
    amountPaidCents?: number;
    webhookEventId?: string;
  },
  env: RuntimeEnv
): Promise<{
  alreadyProcessed: boolean;
  patch: Partial<TenantSubscription>;
  updatedSub: TenantSubscription | null;
}> {
  const existingSub = tenant.subscription;
  if (
    opts.checkoutId &&
    existingSub?.lastProcessedAddonCheckoutId &&
    existingSub.lastProcessedAddonCheckoutId === opts.checkoutId
  ) {
    return {
      alreadyProcessed: true,
      patch: {},
      updatedSub: existingSub,
    };
  }

  const pending = existingSub?.pendingProratedAddon;
  const resolvedExtraSlots = Math.max(
    Math.round(Number(existingSub?.extraSiteSlots || 0)),
    Math.min(500, Math.max(0, Math.round(opts.targetExtraSiteSlots)))
  );
  const resolvedCycle: 'monthly' | 'annual' =
    opts.billingCycle ||
    pending?.billingCycle ||
    (existingSub?.plan === 'pro_annual' || existingSub?.billingCycle === 'annual'
      ? 'annual'
      : 'monthly');

  const patch: Partial<TenantSubscription> = {
    extraSiteSlots: resolvedExtraSlots,
    pendingProratedAddon: undefined,
    ...(opts.checkoutId ? { lastProcessedAddonCheckoutId: opts.checkoutId } : {}),
    ...(opts.webhookEventId ? { lastWebhookEventId: opts.webhookEventId } : {}),
  };

  if (pending && (!opts.checkoutId || pending.checkoutId === opts.checkoutId)) {
    patch.lastUsdToLkrRate = pending.usdToLkrRate;
    patch.preferredPaymentCurrency = pending.selectedCurrency;
    patch.lastPaymentCurrency = pending.selectedCurrency;
    patch.lastPaymentCurrencyAmount = pending.selectedCurrencyAmount;
    patch.lastPaymentFxRate = pending.fxRateToSelectedCurrency;
    patch.lastLkrAmountCharged = pending.lkrAmount;
  } else if (typeof opts.amountPaidCents === 'number' && opts.amountPaidCents > 0) {
    patch.lastLkrAmountCharged = Math.round(opts.amountPaidCents / 100);
  }

  // Sync the active Payments.lk recurring subscription price for FUTURE renewals (no extra immediate invoice)
  const gatewaySubId = existingSub?.paymentsLkSubscriptionId;
  if (gatewaySubId) {
    try {
      const liveSub = await lk.subscriptions.retrieve(gatewaySubId);
      if (liveSub.status === 'active' || liveSub.status === 'trialing') {
        const [pricing, fxMulti] = await Promise.all([
          getAuthoritativeUsdPricing(env),
          getLiveMultiCurrencyRates(env),
        ]);
        const baseUsd = resolvedCycle === 'annual' ? pricing.annualPrice : pricing.monthlyPrice;
        const extraUsd =
          resolvedExtraSlots * pricing.extraSiteMonthlyPrice * (resolvedCycle === 'annual' ? 12 : 1);
        const newRenewalUsd = Number((baseUsd + extraUsd).toFixed(2));
        const newRenewalLkr = Math.max(10, Math.round(newRenewalUsd * fxMulti.usdToLkrRate));
        const newRenewalLkrCents = Math.min(100_000_000, Math.max(1000, newRenewalLkr * 100));

        const newPrice = await findOrCreateRecurringPrice(lk, resolvedCycle, newRenewalLkrCents);
        const updatedGatewaySub = await lk.subscriptions.update(liveSub.id, {
          priceId: newPrice.id,
          quantity: 1,
          prorationBehavior: 'none',
          reference: `apex:${tenant.id}:${resolvedCycle}:xs-${resolvedExtraSlots}`,
        });
        patch.paymentsLkPriceId = updatedGatewaySub.price?.id || newPrice.id;
      }
    } catch (err) {
      console.warn('[Payments.lk] Future renewal price sync after prorated addon failed:', err);
    }
  }

  const updatedSub = await patchTenantSubscriptionInRtdb(tenant.id, patch, false, env);
  return { alreadyProcessed: false, patch, updatedSub };
}

export async function createRecurringSubscriptionForTenant(
  params: {
    tenantId: string;
    billingCycle: 'monthly' | 'annual';
    extraSiteSlots?: number;
    selectedCurrency?: SubscriptionPaymentCurrency;
    baseReturnUrl: string;
    fallbackCustomerEmail?: string;
    fallbackCustomerName?: string;
  },
  env: RuntimeEnv = getNodeRuntimeEnv()
): Promise<CreateSubscriptionResult> {
  const lk = createPaymentsLkClient(env);
  if (!lk) {
    throw new Error('Payments.lk API key (PAYMENTS_LK_SECRET_KEY) is not configured on this server.');
  }

  const entry = await findTenantEntry({ tenantId: params.tenantId }, env);
  const tenant = entry?.tenant;
  const email = (tenant?.contactEmail || params.fallbackCustomerEmail || '').trim();
  if (!email || !email.includes('@')) {
    throw new Error('Valid company contact email is required before starting Payments.lk subscription.');
  }
  const name = (tenant?.companyName || params.fallbackCustomerName || 'Apex Client Workspace')
    .trim()
    .slice(0, 120);
  const phone = normalizeSriLankanPhone(tenant?.contactPhone);

  const [pricing, fxMulti] = await Promise.all([
    getAuthoritativeUsdPricing(env),
    getLiveMultiCurrencyRates(env),
  ]);

  const selectedCurrency = normalizeServerPaymentCurrency(
    params.selectedCurrency || tenant?.subscription?.preferredPaymentCurrency || 'LKR'
  );
  const fxRateToSelectedCurrency = fxMulti.rates[selectedCurrency] || 1;

  const rawExtraSlots =
    typeof params.extraSiteSlots === 'number' && !Number.isNaN(params.extraSiteSlots)
      ? params.extraSiteSlots
      : Number(tenant?.subscription?.extraSiteSlots || 0);
  const extraSiteSlots = Math.min(500, Math.max(0, Math.round(rawExtraSlots)));

  const cleanOrigin = params.baseReturnUrl.replace(/\/+$/, '');

  // Check if this active paid tenant is eligible for a mid-cycle prorated extra-branch add-on
  let effectiveSubForProration: TenantSubscription | undefined = tenant?.subscription;
  if (tenant?.subscription?.paymentsLkSubscriptionId) {
    try {
      const liveSub = await lk.subscriptions.retrieve(tenant.subscription.paymentsLkSubscriptionId);
      if (liveSub.status === 'active') {
        effectiveSubForProration = {
          ...tenant.subscription,
          status: 'active',
          lastBillingDate: liveSub.currentPeriodStart || tenant.subscription.lastBillingDate,
          nextBillingDate: liveSub.currentPeriodEnd || tenant.subscription.nextBillingDate,
        };
      }
    } catch {
      // Fallback to stored RTDB period dates
    }
  }

  const proration = computeProratedExtraSiteAddon(
    effectiveSubForProration,
    pricing,
    params.billingCycle,
    extraSiteSlots,
    Date.now()
  );

  if (proration.isEligible && tenant) {
    const usdAmount = proration.proratedTotalUsd;
    const lkrAmount = Math.max(10, Math.round(usdAmount * fxMulti.usdToLkrRate));
    const lkrAmountCents = Math.min(100_000_000, Math.max(1000, lkrAmount * 100));
    const selectedCurrencyAmount =
      selectedCurrency === 'LKR'
        ? lkrAmount
        : Number((usdAmount * fxRateToSelectedCurrency).toFixed(2));

    const successUrl = `${cleanOrigin}/?payments_lk=addon_success&billing_cycle=${params.billingCycle}`;
    const cancelUrl = `${cleanOrigin}/?payments_lk=cancel&billing_cycle=${params.billingCycle}`;
    const bucket = Math.floor(Date.now() / 30_000);
    const periodUnitLabel =
      proration.billingCycle === 'annual'
        ? `${proration.remainingDays}/${proration.totalPeriodDays} days (~${proration.remainingMonthsApprox} mos)`
        : `${proration.remainingDays}/${proration.totalPeriodDays} days`;

    const checkout = await lk.checkouts.create(
      {
        amountCents: lkrAmountCents,
        description: `ApexStox +${proration.addedSlots} Extra Site Branch(es) · Prorated (${periodUnitLabel})`,
        reference: `apex-addon:${params.tenantId}:${params.billingCycle}:xs-${extraSiteSlots}`,
        customer: {
          name,
          email,
          ...(phone ? { phone } : {}),
        },
        successUrl,
        cancelUrl,
        locale: 'en',
      },
      {
        idempotencyKey: `apex-addon-${params.tenantId}-${params.billingCycle}-xs${extraSiteSlots}-${lkrAmountCents}-${bucket}`,
      }
    );

    const pendingAddonRecord = {
      checkoutId: checkout.id,
      targetExtraSiteSlots: extraSiteSlots,
      addedExtraSiteSlots: proration.addedSlots,
      billingCycle: params.billingCycle,
      proratedDays: proration.remainingDays,
      totalPeriodDays: proration.totalPeriodDays,
      usdAmount,
      lkrAmount,
      selectedCurrency,
      selectedCurrencyAmount,
      fxRateToSelectedCurrency,
      usdToLkrRate: fxMulti.usdToLkrRate,
      checkoutUrl: checkout.url,
      createdAt: new Date().toISOString(),
    };

    const subscriptionPatch: Partial<TenantSubscription> = {
      preferredPaymentCurrency: selectedCurrency,
      pendingProratedAddon: pendingAddonRecord,
    };

    await patchTenantSubscriptionInRtdb(params.tenantId, subscriptionPatch, false, env);

    return {
      subscriptionId: tenant.subscription?.paymentsLkSubscriptionId || checkout.id,
      customerId: tenant.subscription?.paymentsLkCustomerId || '',
      status: checkout.status,
      mode: checkout.mode,
      checkoutUrl: checkout.url,
      lkrAmountCents,
      lkrAmount,
      usdAmount,
      usdToLkrRate: fxMulti.usdToLkrRate,
      selectedCurrency,
      selectedCurrencyAmount,
      fxRateToSelectedCurrency,
      fxRates: fxMulti.rates,
      fxUpdatedAt: fxMulti.updatedAt,
      isLiveFxRate: fxMulti.isLive,
      billingCycle: params.billingCycle,
      extraSiteSlots,
      subscriptionPatch,
      isProratedAddon: true,
      checkoutId: checkout.id,
      proration,
    };
  }

  const baseUsdAmount = params.billingCycle === 'annual' ? pricing.annualPrice : pricing.monthlyPrice;
  const extraUsdAmount =
    extraSiteSlots * pricing.extraSiteMonthlyPrice * (params.billingCycle === 'annual' ? 12 : 1);
  const usdAmount = Number((baseUsdAmount + extraUsdAmount).toFixed(2));
  const lkrAmount = Math.max(10, Math.round(usdAmount * fxMulti.usdToLkrRate));
  const lkrAmountCents = Math.min(100_000_000, Math.max(1000, lkrAmount * 100));
  const selectedCurrencyAmount =
    selectedCurrency === 'LKR'
      ? lkrAmount
      : Number((usdAmount * fxRateToSelectedCurrency).toFixed(2));

  const customer = await lk.customers.create({
    email,
    name,
    phone,
    locale: 'en',
  });

  const price = await findOrCreateRecurringPrice(lk, params.billingCycle, lkrAmountCents);

  const successUrl = `${cleanOrigin}/?payments_lk=success&billing_cycle=${params.billingCycle}`;
  const cancelUrl = `${cleanOrigin}/?payments_lk=cancel&billing_cycle=${params.billingCycle}`;

  // Allow fresh attempt every ~30s while keeping fast double-click idempotent
  const bucket = Math.floor(Date.now() / 30_000);
  const subscription = await lk.subscriptions.create(
    {
      customerId: customer.id,
      priceId: price.id,
      reference: `apex:${params.tenantId}:${params.billingCycle}:xs-${extraSiteSlots}`,
      successUrl,
      cancelUrl,
    },
    {
      idempotencyKey: `apex-sub-${params.tenantId}-${params.billingCycle}-xs${extraSiteSlots}-${lkrAmountCents}-${bucket}`,
    }
  );

  const hasActiveExistingSub =
    tenant?.subscription?.status === 'active' &&
    Boolean(tenant.subscription.paymentsLkSubscriptionId) &&
    tenant.subscription.paymentsLkSubscriptionId !== subscription.id;

  const subscriptionPatch: Partial<TenantSubscription> =
    hasActiveExistingSub && subscription.status !== 'active'
      ? {
          preferredPaymentCurrency: selectedCurrency,
          pendingProratedAddon: undefined,
        }
      : {
          ...mapGatewaySubscriptionToPatch(subscription, params.billingCycle, {
            usdToLkrRate: fxMulti.usdToLkrRate,
            lkrAmountCents,
            extraSiteSlots,
            selectedCurrency,
            selectedCurrencyAmount,
            fxRateToSelectedCurrency,
          }),
          pendingProratedAddon: undefined,
        };

  // Save pending/created gateway linkage in Firebase RTDB without clobbering an existing active plan
  await patchTenantSubscriptionInRtdb(
    params.tenantId,
    subscriptionPatch,
    subscription.status === 'active',
    env
  );

  return {
    subscriptionId: subscription.id,
    customerId: customer.id,
    status: subscription.status,
    mode: subscription.mode,
    checkoutUrl: subscription.checkoutUrl,
    lkrAmountCents,
    lkrAmount: Math.round(lkrAmountCents / 100),
    usdAmount,
    usdToLkrRate: fxMulti.usdToLkrRate,
    selectedCurrency,
    selectedCurrencyAmount,
    fxRateToSelectedCurrency,
    fxRates: fxMulti.rates,
    fxUpdatedAt: fxMulti.updatedAt,
    isLiveFxRate: fxMulti.isLive,
    billingCycle: params.billingCycle,
    extraSiteSlots,
    subscriptionPatch,
  };
}

export async function verifyAndSyncTenantSubscription(
  params: {
    tenantId: string;
    subscriptionId?: string;
  },
  env: RuntimeEnv = getNodeRuntimeEnv()
): Promise<{
  verified: boolean;
  status: string;
  subscriptionPatch?: Partial<TenantSubscription>;
  updatedSubscription?: TenantSubscription | null;
  checkoutUrl?: string | null;
  clearPendingProratedAddon?: boolean;
  isProratedAddon?: boolean;
  message: string;
}> {
  const lk = createPaymentsLkClient(env);
  if (!lk) {
    throw new Error('Payments.lk API key is not configured on the server.');
  }

  const entry = await findTenantEntry(
    {
      tenantId: params.tenantId,
      subscriptionId: params.subscriptionId,
    },
    env
  );

  // 1. Check pending mid-cycle prorated branch add-on checkout first if present
  const pendingAddon = entry?.tenant?.subscription?.pendingProratedAddon;
  if (entry?.tenant && pendingAddon?.checkoutId) {
    try {
      const checkout = await lk.checkouts.retrieve(pendingAddon.checkoutId);
      const isPaid = checkout.status === 'completed' || checkout.payment?.status === 'succeeded';
      if (isPaid) {
        const finalized = await finalizeProratedAddonCheckout(
          lk,
          entry.tenant,
          {
            checkoutId: checkout.id,
            targetExtraSiteSlots: pendingAddon.targetExtraSiteSlots,
            billingCycle: pendingAddon.billingCycle,
            amountPaidCents: checkout.payment?.amountCents,
          },
          env
        );
        return {
          verified: true,
          status: 'completed',
          isProratedAddon: true,
          clearPendingProratedAddon: true,
          subscriptionPatch: finalized.patch,
          updatedSubscription: finalized.updatedSub,
          message: `Prorated +${pendingAddon.addedExtraSiteSlots} Extra Site Branch(es) verified & unlocked! Renewal date preserved.`,
        };
      }

      if (checkout.status === 'expired' || checkout.status === 'canceled') {
        await patchTenantSubscriptionInRtdb(
          params.tenantId,
          { pendingProratedAddon: undefined },
          false,
          env
        );
        return {
          verified: false,
          status: checkout.status,
          isProratedAddon: true,
          clearPendingProratedAddon: true,
          message: `Prorated Extra Branch checkout ${checkout.status}. You can start a fresh checkout anytime.`,
        };
      }

      return {
        verified: false,
        status: checkout.status,
        isProratedAddon: true,
        checkoutUrl: checkout.url,
        message: `Prorated Extra Branch checkout is currently "${checkout.status}". Complete payment and click Verify Status.`,
      };
    } catch (err) {
      console.warn('[Payments.lk] Failed retrieving pending prorated addon checkout:', err);
    }
  }

  const subId = (
    params.subscriptionId ||
    entry?.tenant?.subscription?.paymentsLkSubscriptionId ||
    ''
  ).trim();

  if (!subId) {
    return {
      verified: false,
      status: 'not_found',
      message: 'No pending or active Payments.lk subscription ID found for this workspace.',
    };
  }

  const sub = await lk.subscriptions.retrieve(subId);
  const refParsed = parseReference(sub.reference);

  // Enforce workspace ownership
  if (refParsed.tenantId && refParsed.tenantId !== params.tenantId) {
    throw new Error('Subscription ownership mismatch.');
  }
  if (
    !refParsed.tenantId &&
    entry?.tenant?.subscription?.paymentsLkSubscriptionId &&
    entry.tenant.subscription.paymentsLkSubscriptionId !== sub.id
  ) {
    throw new Error('Subscription does not belong to this workspace.');
  }

  // If still incomplete, check if its latest invoice was paid already
  let effectiveSub = sub;
  if (sub.status === 'incomplete' && sub.latestInvoiceId) {
    try {
      const inv = await lk.invoices.retrieve(sub.latestInvoiceId);
      if (inv.status === 'paid') {
        effectiveSub = await lk.subscriptions.retrieve(subId);
      }
    } catch {
      // ignore invoice retrieve error
    }
  }

  const patch = mapGatewaySubscriptionToPatch(effectiveSub, refParsed.billingCycle, {
    extraSiteSlots: refParsed.extraSiteSlots,
  });
  const isNowActive = effectiveSub.status === 'active';
  const updatedSub = await patchTenantSubscriptionInRtdb(params.tenantId, patch, isNowActive, env);

  return {
    verified: isNowActive,
    status: effectiveSub.status,
    subscriptionPatch: patch,
    updatedSubscription: updatedSub,
    checkoutUrl: effectiveSub.checkoutUrl,
    message: isNowActive
      ? 'Payments.lk auto-renewing subscription verified and activated!'
      : `Subscription status is currently "${effectiveSub.status}". Payment confirmation pending.`,
  };
}

export async function createBillingPortalForTenant(
  params: {
    tenantId: string;
    returnUrl: string;
  },
  env: RuntimeEnv = getNodeRuntimeEnv()
): Promise<{ url: string }> {
  const lk = createPaymentsLkClient(env);
  if (!lk) {
    throw new Error('Payments.lk API key is not configured on the server.');
  }
  const entry = await findTenantEntry({ tenantId: params.tenantId }, env);
  const customerId = entry?.tenant?.subscription?.paymentsLkCustomerId;
  if (!customerId) {
    throw new Error('No Payments.lk billing customer linked to this workspace yet.');
  }

  const portal = await lk.billingPortal.sessions.create({
    customerId,
    returnUrl: params.returnUrl,
  });
  return { url: portal.url };
}

export async function updateAutoRenewForTenant(
  params: {
    tenantId: string;
    action: 'cancel' | 'resume';
  },
  env: RuntimeEnv = getNodeRuntimeEnv()
): Promise<{ status: string; autoRenew: boolean; cancelAtPeriodEnd: boolean; subscriptionPatch: Partial<TenantSubscription> }> {
  const lk = createPaymentsLkClient(env);
  if (!lk) {
    throw new Error('Payments.lk API key is not configured on the server.');
  }
  const entry = await findTenantEntry({ tenantId: params.tenantId }, env);
  const subId = entry?.tenant?.subscription?.paymentsLkSubscriptionId;
  if (!subId) {
    throw new Error('No Payments.lk subscription found for this workspace.');
  }

  const updated =
    params.action === 'cancel'
      ? await lk.subscriptions.cancel(subId, { atPeriodEnd: true })
      : await lk.subscriptions.resume(subId);

  const patch = mapGatewaySubscriptionToPatch(updated);
  await patchTenantSubscriptionInRtdb(params.tenantId, patch, false, env);

  return {
    status: updated.status,
    autoRenew: updated.status === 'active' && !updated.cancelAtPeriodEnd,
    cancelAtPeriodEnd: Boolean(updated.cancelAtPeriodEnd),
    subscriptionPatch: patch,
  };
}

async function isWebhookEventAlreadyProcessed(
  eventId: string,
  env: RuntimeEnv
): Promise<boolean> {
  if (processedEventIds.has(eventId) || inFlightEventIds.has(eventId)) return true;

  const safeId = encodeURIComponent(eventId.replace(/[.#$[\]/]/g, '_'));
  const rtdbRes = await firebaseRtdbFetch<{ processedAt?: string }>(
    env,
    `tenantsData/tenant-apex-main/paymentWebhookEvents/${safeId}`,
    { timeoutMs: 2500 }
  ).catch(() => ({ ok: false, status: 0, data: null }));
  if (rtdbRes.data?.processedAt) {
    processedEventIds.set(eventId, Date.now());
    return true;
  }

  return false;
}

async function recordWebhookEventProcessed(
  eventId: string,
  eventType: string,
  tenantId: string | undefined,
  env: RuntimeEnv
): Promise<void> {
  if (processedEventIds.size >= MAX_TRACKED_EVENTS) {
    const oldest = processedEventIds.keys().next().value;
    if (oldest) processedEventIds.delete(oldest);
  }
  processedEventIds.set(eventId, Date.now());

  const safeId = encodeURIComponent(eventId.replace(/[.#$[\]/]/g, '_'));
  await firebaseRtdbFetch(env, `tenantsData/tenant-apex-main/paymentWebhookEvents/${safeId}`, {
    method: 'PUT',
    body: {
      eventId,
      eventType,
      tenantId: tenantId || null,
      processedAt: new Date().toISOString(),
    },
    timeoutMs: 3000,
  }).catch(() => undefined);
}

export async function processPaymentsLkWebhook(
  rawBody: Buffer | string,
  signatureHeader: string | string[] | undefined,
  env: RuntimeEnv = getNodeRuntimeEnv()
): Promise<{ received: boolean; eventType: string; testPing?: boolean; duplicate?: boolean }> {
  const lk = createPaymentsLkClient(env);
  const webhookSecret = String(env.PAYMENTS_LK_WEBHOOK_SECRET || '').trim();
  if (!lk || !webhookSecret) {
    throw new Error('Payments.lk credentials or webhook secret are not configured.');
  }

  const event = lk.webhooks.constructEvent(rawBody, signatureHeader, webhookSecret);

  if (event.type === 'test.ping') {
    return { received: true, eventType: event.type, testPing: true };
  }

  if (await isWebhookEventAlreadyProcessed(event.id, env)) {
    return { received: true, eventType: event.type, duplicate: true };
  }

  inFlightEventIds.add(event.id);
  let resolvedTenantId: string | undefined;
  try {
    switch (event.type) {
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
    case 'customer.subscription.paused':
    case 'customer.subscription.resumed':
    case 'customer.subscription.trial_will_end': {
      const sub = event.data as GatewaySubscription;
      const refParsed = parseReference(sub.reference);
      const entry = await findTenantEntry(
        {
          tenantId: refParsed.tenantId,
          subscriptionId: sub.id,
          customerId: sub.customerId,
        },
        env
      );
      if (entry) {
        resolvedTenantId = entry.tenant.id;
        const patch = mapGatewaySubscriptionToPatch(sub, refParsed.billingCycle, {
          extraSiteSlots: refParsed.extraSiteSlots,
        });
        patch.lastWebhookEventId = event.id;
        await patchTenantSubscriptionInRtdb(
          entry.tenant.id,
          patch,
          sub.status === 'active',
          env
        );
      }
      break;
    }

    case 'invoice.paid': {
      const inv = event.data as GatewayInvoice;
      if (inv.subscriptionId) {
        const sub = await lk.subscriptions.retrieve(inv.subscriptionId);
        const refParsed = parseReference(sub.reference);
        const entry = await findTenantEntry(
          {
            tenantId: refParsed.tenantId,
            subscriptionId: sub.id,
            customerId: inv.customerId,
          },
          env
        );
        if (entry) {
          resolvedTenantId = entry.tenant.id;
          const patch = mapGatewaySubscriptionToPatch(sub, refParsed.billingCycle, {
            lkrAmountCents: inv.amountPaidCents || inv.totalCents,
            extraSiteSlots: refParsed.extraSiteSlots,
          });
          patch.lastBillingDate = inv.paidAt || sub.currentPeriodStart || new Date().toISOString();
          patch.lastInvoiceId = inv.id;
          patch.lastWebhookEventId = event.id;
          await patchTenantSubscriptionInRtdb(entry.tenant.id, patch, true, env);
        }
      }
      break;
    }

    case 'invoice.payment_failed': {
      const inv = event.data as GatewayInvoice;
      const entry = await findTenantEntry(
        {
          subscriptionId: inv.subscriptionId,
          customerId: inv.customerId,
        },
        env
      );
      if (entry) {
        resolvedTenantId = entry.tenant.id;
        await patchTenantSubscriptionInRtdb(
          entry.tenant.id,
          {
            paymentsLkStatus: 'past_due',
            status: 'past_due',
            lastInvoiceId: inv.id,
            lastWebhookEventId: event.id,
          },
          false,
          env
        );
      }
      break;
    }

    case 'payment.succeeded': {
      const payment = event.data as GatewayPayment;
      const addonRef = parseAddonReference(payment.reference);
      if (addonRef.tenantId && typeof addonRef.extraSiteSlots === 'number') {
        const entry = await findTenantEntry({ tenantId: addonRef.tenantId }, env);
        if (entry) {
          resolvedTenantId = entry.tenant.id;
          await finalizeProratedAddonCheckout(
            lk,
            entry.tenant,
            {
              checkoutId: payment.checkoutId || undefined,
              targetExtraSiteSlots: addonRef.extraSiteSlots,
              billingCycle:
                addonRef.billingCycle ||
                (entry.tenant.subscription?.plan === 'pro_annual' ||
                entry.tenant.subscription?.billingCycle === 'annual'
                  ? 'annual'
                  : 'monthly'),
              amountPaidCents: payment.amountCents,
              webhookEventId: event.id,
            },
            env
          );
        }
        break;
      }

      if (payment.invoiceId) {
        let inv: GatewayInvoice | null = null;
        try {
          inv = await lk.invoices.retrieve(payment.invoiceId);
        } catch (err: unknown) {
          const status =
            err && typeof err === 'object' && 'status' in err
              ? Number((err as { status?: unknown }).status)
              : 0;
          if (status !== 404) {
            // Propagate transient lookup errors so Payments.lk retries instead of marking the event processed
            throw err;
          }
        }
        if (inv?.subscriptionId) {
          const sub = await lk.subscriptions.retrieve(inv.subscriptionId);
          const refParsed = parseReference(sub.reference);
          const entry = await findTenantEntry(
            {
              tenantId: refParsed.tenantId,
              subscriptionId: sub.id,
              customerId: inv.customerId,
            },
            env
          );
          if (entry) {
            resolvedTenantId = entry.tenant.id;
            const patch = mapGatewaySubscriptionToPatch(sub, refParsed.billingCycle, {
              lkrAmountCents: payment.amountCents,
              extraSiteSlots: refParsed.extraSiteSlots,
            });
            patch.lastBillingDate = payment.succeededAt || new Date().toISOString();
            patch.lastInvoiceId = inv.id;
            patch.lastWebhookEventId = event.id;
            await patchTenantSubscriptionInRtdb(entry.tenant.id, patch, true, env);
          }
        }
      }
      break;
    }

      default:
        break;
    }

    await recordWebhookEventProcessed(event.id, event.type, resolvedTenantId, env);
    return { received: true, eventType: event.type };
  } finally {
    inFlightEventIds.delete(event.id);
  }
}

export interface SubmitBankTransferParams {
  tenantId: string;
  referenceNo: string;
  billingCycle: 'monthly' | 'annual';
  extraSiteSlotsRequested?: number;
  selectedCurrency?: SubscriptionPaymentCurrency;
  notes?: string;
  slipName?: string;
}

export async function submitBankTransferForTenant(
  params: SubmitBankTransferParams,
  env: RuntimeEnv = getNodeRuntimeEnv()
): Promise<{
  saved: boolean;
  persistedToRtdb: boolean;
  subscriptionPatch: Partial<TenantSubscription>;
  updatedSubscription: TenantSubscription | null;
}> {
  const cleanedRef = String(params.referenceNo || '').trim().slice(0, 120);
  if (cleanedRef.length < 3) {
    throw new Error('Bank transfer reference number must be at least 3 characters.');
  }

  const billingCycle: 'monthly' | 'annual' =
    params.billingCycle === 'monthly' ? 'monthly' : 'annual';
  const selectedCurrency = normalizeServerPaymentCurrency(params.selectedCurrency);

  const [entry, pricing, fx] = await Promise.all([
    findTenantEntry({ tenantId: params.tenantId }, env),
    getAuthoritativeUsdPricing(env),
    getLiveMultiCurrencyRates(env),
  ]);

  if (!entry && isProductionRuntime(env)) {
    throw new Error('Workspace record could not be located. Please refresh and try again.');
  }

  const existingSub = entry?.tenant.subscription;
  const requestedSlots =
    typeof params.extraSiteSlotsRequested === 'number' &&
    Number.isFinite(params.extraSiteSlotsRequested)
      ? Math.min(500, Math.max(0, Math.round(params.extraSiteSlotsRequested)))
      : Math.max(0, Math.round(existingSub?.extraSiteSlots || 0));

  const extraMonthlyPrice = pricing.extraSiteMonthlyPrice;
  const extraAnnualPrice = Number((extraMonthlyPrice * 12).toFixed(2));
  const fullUsdTotal = Number(
    (
      (billingCycle === 'annual' ? pricing.annualPrice : pricing.monthlyPrice) +
      requestedSlots * (billingCycle === 'annual' ? extraAnnualPrice : extraMonthlyPrice)
    ).toFixed(2)
  );

  let usdAmount = fullUsdTotal;
  let paymentType: 'full_plan' | 'extra_site_addon' = 'full_plan';
  let addedExtraSiteSlots: number | undefined;
  let proratedDays: number | undefined;
  let totalPeriodDays: number | undefined;

  if (existingSub) {
    const proration = computeProratedExtraSiteAddon(
      existingSub,
      {
        monthlyPrice: pricing.monthlyPrice,
        annualPrice: pricing.annualPrice,
        includedSiteBranches: pricing.includedSiteBranches,
        extraSiteMonthlyPrice: extraMonthlyPrice,
      },
      billingCycle,
      requestedSlots
    );
    if (proration.isEligible) {
      usdAmount = proration.proratedTotalUsd;
      paymentType = 'extra_site_addon';
      addedExtraSiteSlots = proration.addedSlots;
      proratedDays = proration.remainingDays;
      totalPeriodDays = proration.totalPeriodDays;
    }
  }

  const exchangeRateUsed = fx.rates[selectedCurrency] || 1;
  const paidAmount =
    selectedCurrency === 'LKR'
      ? Math.round(usdAmount * exchangeRateUsed)
      : Number((usdAmount * exchangeRateUsed).toFixed(2));

  const cleanedNotes = String(params.notes || '').trim().slice(0, 500);
  const cleanedSlipName =
    String(params.slipName || '').trim().slice(0, 140) || 'Bank_Transfer_Reference';

  const subscriptionPatch: Partial<TenantSubscription> = {
    preferredPaymentCurrency: selectedCurrency,
    pendingBankPayment: {
      submittedAt: new Date().toISOString(),
      referenceNo: cleanedRef,
      amount: usdAmount,
      currency: selectedCurrency,
      paidAmount,
      exchangeRateUsed,
      billingCycle,
      extraSiteSlotsRequested: requestedSlots,
      paymentType,
      ...(paymentType === 'extra_site_addon'
        ? {
            addedExtraSiteSlots,
            proratedDays,
            totalPeriodDays,
          }
        : {}),
      notes: cleanedNotes || undefined,
      slipName: cleanedSlipName,
      status: 'pending',
    },
  };

  if (!entry) {
    return {
      saved: true,
      persistedToRtdb: false,
      subscriptionPatch,
      updatedSubscription: null,
    };
  }

  const updatedSubscription = await patchTenantSubscriptionInRtdb(
    entry.tenant.id,
    subscriptionPatch,
    false,
    env
  );

  return {
    saved: true,
    persistedToRtdb: Boolean(updatedSubscription),
    subscriptionPatch,
    updatedSubscription,
  };
}

export function formatPaymentsLkApiError(err: unknown): {
  status: number;
  code: string;
  message: string;
} {
  if (err instanceof WebhookSignatureError) {
    return { status: 400, code: 'INVALID_SIGNATURE', message: 'Invalid webhook signature.' };
  }
  if (err instanceof ValidationError) {
    return { status: 400, code: err.code || 'VALIDATION_ERROR', message: err.apiMessage || err.message };
  }
  if (err instanceof ApiError) {
    return {
      status: err.status || 400,
      code: err.code || 'PAYMENTS_LK_API_ERROR',
      message: err.apiMessage || err.message,
    };
  }
  if (err instanceof Error) {
    return { status: 500, code: 'SERVER_ERROR', message: err.message };
  }
  return { status: 500, code: 'UNKNOWN_ERROR', message: 'Unexpected payment gateway error.' };
}
