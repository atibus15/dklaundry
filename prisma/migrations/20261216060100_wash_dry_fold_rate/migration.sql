-- Business-supplied rate: Washing, Dry and Fold is PHP 210 per load, 1 load = 7 kg.
-- Applied only while no price has been configured, so admin changes are never overwritten.
-- (Separate migration: a new enum value cannot be used in the transaction that adds it.)
UPDATE "Service"
SET "pricingType" = 'PER_LOAD',
    "price" = 210,
    "kgPerLoad" = 7,
    "minimumKg" = NULL,
    "unitLabel" = 'load',
    "updatedAt" = NOW()
WHERE "slug" = 'wash-dry-fold' AND "price" IS NULL;
