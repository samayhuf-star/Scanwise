/** Paywall strings derived from a StoreKit product, with US fallbacks when the store has not answered yet. */

export type PlanId = 'weekly' | 'monthly' | 'yearly' | 'lifetime';

export type IntroLike = {
  price: number;
  periodNumberOfUnits: number;
  periodUnit: string;
} | null;

export type ProductLike = {
  priceString: string;
  price: number;
  introPrice: IntroLike;
} | null;

const PERIOD: Record<Exclude<PlanId, 'lifetime'>, { per: string; billed: string }> = {
  weekly: { per: 'week', billed: 'Billed once a week' },
  monthly: { per: 'month', billed: 'Billed once a month' },
  yearly: { per: 'year', billed: 'Billed once a year' },
};

/** Free-trial length, such as "7 days". A paid introductory price is not described as free. */
export function trialLength(intro: IntroLike): string | null {
  if (!intro || intro.price > 0 || intro.periodNumberOfUnits <= 0) return null;
  if (intro.periodUnit === 'WEEK' && intro.periodNumberOfUnits === 1) return '7 days';
  if (intro.periodUnit === 'DAY' && intro.periodNumberOfUnits === 7) return '7 days';
  const units: Record<string, [string, string]> = {
    DAY: ['day', 'days'],
    WEEK: ['week', 'weeks'],
    MONTH: ['month', 'months'],
    YEAR: ['year', 'years'],
  };
  const pair = units[intro.periodUnit] ?? ['day', 'days'];
  const n = intro.periodNumberOfUnits;
  return `${n} ${n === 1 ? pair[0] : pair[1]}`;
}

export type PlanCopy = {
  price: string;
  headline: string;
  note: string;
  trial: string | null;
};

/**
 * When `product` is missing, `fallbackTrial` is the introductory offer configured for that product.
 * Once StoreKit returns a product, only that product's own intro price is used.
 */
/** Lifetime uses an app-side 7-day trial (not a StoreKit intro offer). */
export function planCopyLifetime(price: string, appTrialAvailable: boolean): PlanCopy {
  if (appTrialAvailable) {
    return {
      price,
      headline: `7 days free, then ${price} one-time`,
      note: 'Full Pro access for 7 days on this device, then a one-time Apple purchase. Does not renew.',
      trial: '7 days',
    };
  }
  return {
    price,
    headline: `${price} one-time`,
    note: 'Pay once. Yours to keep. Does not renew.',
    trial: null,
  };
}

export function planCopy(id: PlanId, product: ProductLike, fallbackPrice: string, fallbackTrial: string | null): PlanCopy {
  const price = product?.priceString || fallbackPrice;
  if (id === 'lifetime') {
    return planCopyLifetime(price, false);
  }
  const trial = product ? trialLength(product.introPrice) : fallbackTrial;
  const { per, billed } = PERIOD[id];
  if (trial) {
    return {
      price,
      headline: `Try ${trial} free, then ${price}/${per}`,
      note: `${billed} after the trial`,
      trial,
    };
  }
  return {
    price,
    headline: `${price} / ${per}`,
    note: id === 'yearly' ? billed : 'Cancel any time',
    trial: null,
  };
}

/** Whole-percent savings of yearly versus 12 monthly payments. Null when it is not a real discount. */
export function yearlySavingsPercent(monthly: number | undefined, yearly: number | undefined): number | null {
  if (monthly == null || yearly == null || monthly <= 0 || yearly <= 0) return null;
  const pct = Math.round((1 - yearly / (monthly * 12)) * 100);
  if (pct < 5 || pct > 95) return null;
  return pct;
}

export function ctaLabel(id: PlanId, copy: PlanCopy): string {
  if (id === 'lifetime') {
    if (copy.trial) return `Start ${copy.trial} free trial`;
    return `Continue · ${copy.price} one-time`;
  }
  if (copy.trial) return `Start ${copy.trial} free trial`;
  return `Subscribe · ${copy.price}`;
}

/** Price, period, and renewal terms for the plan the button will buy. */
export function selectionDisclosure(id: PlanId, copy: PlanCopy): string {
  if (id === 'lifetime') {
    if (copy.trial) {
      return `${copy.trial} free Pro access on this device, then ${copy.price} one-time charged to your Apple ID. Does not renew.`;
    }
    return `${copy.price} one-time purchase. Charged to your Apple ID at confirmation. Does not renew.`;
  }
  const per = PERIOD[id].per;
  if (copy.trial) {
    return `${copy.trial} free for new subscribers, then ${copy.price} per ${per}. Renews automatically unless you cancel at least 24 hours before the trial ends.`;
  }
  return `${copy.price} per ${per}. Renews automatically unless you cancel at least 24 hours before the period ends.`;
}
