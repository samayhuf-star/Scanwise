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

The paywall lists all four plans. Live localized prices come from StoreKit 2 via expo-iap. The US prices below are reference targets for App Store Connect, not hardcoded in the app UI.

| Plan | Product id | Fallback price | Trial |
|---|---|---|---|
| Weekly | `com.samayhuf.scanwise.pro.weekly` | $2.99/week | None |
| Monthly | `com.samayhuf.scanwise.pro.monthly` | $5.99/month | None |
| Yearly | `com.samayhuf.scanwise.pro.yearly` | $29.99/year | 7 days (eligible new subscribers only) |
| Lifetime | `com.samayhuf.scanwise.pro.lifetime` | $39.99 one-time | 7-day **app-side** trial (Keychain), then pay once |

Trial copy: **yearly** uses the StoreKit introductory offer when eligible (`isEligibleForIntroOfferIOS`). **Lifetime** uses an app-managed 7-day trial stored in the device Keychain (`expo-secure-store`), then prompts for the one-time purchase. Weekly/monthly have no trial. US fallbacks ($2.99 / $5.99 / $29.99 / $39.99) show until StoreKit returns localized prices.

Paywall timing: once immediately after onboarding, then at most once per session on the first app open of each calendar day **or** after every `PAYWALL_KEY_ACTIONS_THRESHOLD` (default 5) scans/code creates.

Non-Pro users see this paywall when onboarding finishes. It can be closed, and Restore Purchases, Terms of Use, and Privacy Policy stay on the screen.

Local pricing: configure price tiers in App Store Connect. The paywall shows whatever localized price the store returns.
