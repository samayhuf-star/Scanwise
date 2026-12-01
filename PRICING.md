# Scanwise pricing decision

Checked 2026-11-16 against US App Store listings (in-app purchase lists). Prices change, so re-check before changing ours.

## Competitor comparison

| App | Model | Weekly | Monthly | Yearly | Trial |
|---|---|---|---|---|---|
| QR Code Scanner: Fast Reader (id6670452249) | Subscription | $6.99 | $14.99 | $29.99 | Yes (weekly) |
| QR Code Scanner and Reader App (id6747435425) | Subscription | $6.99 | - | $29.99 | Yes (weekly) |
| QR Code Generator Pro (id6736859501) | Sub + lifetime | $4.99 | $12.99 | $39.99 | - (lifetime $59.99) |
| Air Apps QR Code Reader (id1226650677) | Subscription | $7.99 | $9.99 | $69.99 | - |
| Qr-Code Scanner & Creator (id1493503204) | Subscription | $7.99 | $9.99 | $19.99 or $39.99 | 3 days |
| QR Code Reader: QR Scanner (id1580877336) | Subscription | - | $5.99 | $24.99 | 3 days |
| QR Code Scanner - QR Reader (id1542555509) | Subscription | $7.99 | $19.99 | $35.99 | 3 days |
| QR Code Reader (TinyLab, id1200318119) | Mixed tiers | - | $7.99 to $14.99 | $29.99 to $51.99 | 3 days |

## Pattern

Weekly plans ($5 to $13) with trials dominate this category. Reviews of these apps repeatedly say users were charged unexpectedly, and some call the apps cash grabs. Yearly prices cluster at $20 to $40.

## Current plans

The paywall lists all four plans. Live localized prices come from the current RevenueCat offering (or the store product, if the offering does not include that package). The US prices below are display fallbacks only.

| Plan | Product id | Fallback price | Trial |
|---|---|---|---|
| Weekly | `com.samayhuf.scanwise.pro.weekly` | $2.99/week | 7 days |
| Monthly | `com.samayhuf.scanwise.pro.monthly` | $5.99/month | 7 days |
| Yearly | `com.samayhuf.scanwise.pro.yearly` | $29.99/year | 7 days |
| Lifetime | `com.samayhuf.scanwise.pro.lifetime` | $39.99 one-time | None |

RevenueCat package ids: `$rc_weekly`, `$rc_monthly`, `$rc_annual`, `$rc_lifetime`. Entitlement id: `premium`.

Trial copy follows the store product. Until StoreKit returns a product, subscriptions say "Try 7 days free, then <fallback price>". A loaded product with no free intro is not described as a free trial. Lifetime is always a one-time purchase and does not renew.

Non-Pro users see this paywall when onboarding finishes. It can be closed, and Restore Purchases, Terms of Use, and Privacy Policy stay on the screen.

Local pricing: after launch, lower prices in low-purchasing-power markets (India, Indonesia, Brazil, Turkey, Mexico, Egypt, Pakistan, Nigeria, Philippines, Vietnam) from RevenueCat chart data, not guesses. The paywall already shows whatever localized price the store returns.
