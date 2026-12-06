# RWS CARS Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Global Deny**: Any path outside `/agencies`, `/agencyStatus`, `/cars`, `/reviews`, `/settings`, and `/admins` is strictly denied (`false`).
2. **Agency Profile Ownership & PII Isolation**: `/agencies/{agencyId}` contains PII (`ownerName`, `ownerEmail`, `address`, `whatsapp`) and can ONLY be read by its owner (`agencyId == request.auth.uid`) or the verified admin (`rayaneerraqui3@gmail.com` with `email_verified == true`). Public marketplace visibility reads ONLY from the zero-PII split collection `/agencyStatus/{agencyId}`.
3. **Zero Subscription Self-Escalation**: An agency can only register with `subscriptionStatus: 'trial'`, `isPremium: false`, `premiumEndsAt: null`, and `trialEndsAt` bounded to 20 days from `request.time`. Agencies cannot modify `subscriptionStatus`, `trialEndsAt`, `premiumEndsAt`, or `isPremium` on update. ONLY the verified admin (`rayaneerraqui3@gmail.com`) can activate Premium (`subscriptionStatus = 'active_premium'`, `premiumEndsAt = now + 30 days`).
4. **Master Gate & Automatic Expiry for Car Publishing**: A `/cars/{carId}` document cannot be created unless `/agencies/{request.auth.uid}` exists AND `agencyCanPublish()` evaluates true against `request.time`: either `(subscriptionStatus == 'trial' && request.time < trialEndsAt)` or `(subscriptionStatus == 'active_premium' && premiumEndsAt is timestamp && request.time < premiumEndsAt)`.
5. **Atomicity Guarantee**: Creating `/agencyStatus/{agencyId}` requires `existsAfter(/databases/$(database)/documents/agencies/$(agencyId))` so profile and public status are always created together in a batch.
6. **Temporal Integrity**: `trialStartAt`, `createdAt`, and `updatedAt` must equal `request.time` and remain immutable after creation.

## 2. Adversarial "Dirty Dozen" Payloads
1. Unauthenticated write to `/cars/car1` -> **PERMISSION_DENIED**.
2. Agency creation with `subscriptionStatus: 'active_premium'` or `isPremium: true` by a non-admin -> **PERMISSION_DENIED**.
3. Agency creation with forged `trialEndsAt` set 365 days in the future -> **PERMISSION_DENIED**.
4. Agency owner updating own doc to set `subscriptionStatus: 'active_premium'` or extending `premiumEndsAt` -> **PERMISSION_DENIED**.
5. Agency update adding ghost field `{ verifiedOverride: true }` -> **PERMISSION_DENIED**.
6. Non-owner reading `/agencies/otherUid` or listing all `/agencies` -> **PERMISSION_DENIED**.
7. Non-admin updating `/agencyStatus/otherUid` to fake active Premium status -> **PERMISSION_DENIED**.
8. Expired agency (`request.time >= trialEndsAt` and no active `premiumEndsAt`) creating `/cars/car1` -> **PERMISSION_DENIED**.
9. Creating `/cars/car1` with forged `ownerId: 'victimUid'` or backdated `createdAt != request.time` -> **PERMISSION_DENIED**.
10. Creating `/cars/car1` with invalid document ID `'../../bad'` -> **PERMISSION_DENIED**.
11. Creating `/reviews/rev1` with `rating: 99` or non-existent `carId` -> **PERMISSION_DENIED**.
12. Unverified-email user attempting admin access with `email: 'rayaneerraqui3@gmail.com'` and `email_verified: false` -> **PERMISSION_DENIED**.
