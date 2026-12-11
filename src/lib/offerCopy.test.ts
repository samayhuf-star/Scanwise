import assert from 'node:assert/strict';
import test from 'node:test';
import { ctaLabel, planCopy, planCopyLifetime, selectionDisclosure, trialLength, yearlySavingsPercent } from './offerCopy.ts';

test('a one-week free intro is described as 7 days', () => {
  assert.equal(trialLength({ price: 0, periodNumberOfUnits: 1, periodUnit: 'WEEK' }), '7 days');
  assert.equal(trialLength({ price: 0, periodNumberOfUnits: 7, periodUnit: 'DAY' }), '7 days');
});

test('a paid introductory price is not called a free trial', () => {
  assert.equal(trialLength({ price: 0.99, periodNumberOfUnits: 1, periodUnit: 'MONTH' }), null);
  assert.equal(trialLength(null), null);
});

test('only yearly uses a 7-day trial fallback before StoreKit answers', () => {
  const yearly = planCopy('yearly', null, '$29.99', '7 days');
  assert.equal(yearly.headline, 'Try 7 days free, then $29.99/year');
  assert.equal(yearly.trial, '7 days');
  assert.match(selectionDisclosure('yearly', yearly), /7 days free/);
  assert.equal(ctaLabel('yearly', yearly), 'Start 7 days free trial');

  const weekly = planCopy('weekly', null, '$2.99', null);
  assert.equal(weekly.headline, '$2.99 / week');
  const monthly = planCopy('monthly', null, '$5.99', null);
  assert.equal(monthly.headline, '$5.99 / month');
});

test('a loaded product with no intro offer does not invent a trial', () => {
  const monthly = planCopy('monthly', { priceString: '$5.99', price: 5.99, introPrice: null }, '$5.99', '7 days');
  assert.equal(monthly.trial, null);
  assert.equal(monthly.headline, '$5.99 / month');
  assert.equal(ctaLabel('monthly', monthly), 'Subscribe · $5.99');
  assert.doesNotMatch(selectionDisclosure('monthly', monthly), /free/);
});

test('yearly uses its own free-trial length from StoreKit', () => {
  const yearly = planCopy(
    'yearly',
    { priceString: '€29.99', price: 29.99, introPrice: { price: 0, periodNumberOfUnits: 1, periodUnit: 'WEEK' } },
    '$29.99',
    null,
  );
  assert.equal(yearly.headline, 'Try 7 days free, then €29.99/year');
  assert.equal(yearly.price, '€29.99');
});

test('lifetime uses a one-time price when the app trial was already used', () => {
  const life = planCopy('lifetime', { priceString: '$39.99', price: 39.99, introPrice: null }, '$39.99', null);
  assert.equal(life.headline, '$39.99 one-time');
  assert.equal(life.trial, null);
  assert.equal(ctaLabel('lifetime', life), 'Continue · $39.99 one-time');
});

test('lifetime app-side trial shows 7 days free then one-time price', () => {
  const life = planCopyLifetime('$39.99', true);
  assert.equal(life.headline, '7 days free, then $39.99 one-time');
  assert.equal(life.trial, '7 days');
  assert.equal(ctaLabel('lifetime', life), 'Start 7 days free trial');
  assert.match(selectionDisclosure('lifetime', life), /this device/);
});

test('yearly savings use the store prices', () => {
  assert.equal(yearlySavingsPercent(5.99, 29.99), 58);
  assert.equal(yearlySavingsPercent(undefined, 29.99), null);
  assert.equal(yearlySavingsPercent(5.99, 0), null);
});