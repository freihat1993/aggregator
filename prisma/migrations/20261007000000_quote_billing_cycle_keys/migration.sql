-- Audit B-05: Quote.billingCycle used to store the checkout's display label.
-- It now stores the cycle key (monthly | annual | one-off); labels are derived
-- for display by cycleLabel() in lib/pricing.ts. Data-only migration — no
-- schema change.
UPDATE "Quote" SET "billingCycle" = 'annual'  WHERE "billingCycle" = 'Annual (billed yearly)';
UPDATE "Quote" SET "billingCycle" = 'monthly' WHERE "billingCycle" = 'Monthly';
UPDATE "Quote" SET "billingCycle" = 'one-off' WHERE "billingCycle" = 'One-Time';
