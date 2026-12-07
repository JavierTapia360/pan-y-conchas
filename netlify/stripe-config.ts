export type StripeMode = 'test' | 'live';

// A live key alone cannot switch the store to real charges. Production requires
// an explicit mode, the expected account, and a live webhook signing secret.
export function stripeConfiguration() {
  const mode = process.env.STRIPE_MODE || 'test';
  const secretKey = process.env.STRIPE_SECRET_KEY || '';
  if (
    (mode !== 'test' && mode !== 'live') ||
    !new RegExp(`^(?:sk|rk)_${mode}_`).test(secretKey)
  )
    return null;
  if (
    mode === 'live' &&
    (!/^acct_[A-Za-z0-9]+$/.test(process.env.STRIPE_ACCOUNT_ID || '') ||
      !process.env.STRIPE_WEBHOOK_SECRET?.startsWith('whsec_'))
  )
    return null;
  return {
    mode: mode as StripeMode,
    secretKey,
    accountId: process.env.STRIPE_ACCOUNT_ID,
  };
}
