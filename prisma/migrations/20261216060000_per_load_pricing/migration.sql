-- Per-load pricing: price per machine load, loads = ceil(weight / kgPerLoad)
ALTER TYPE "PricingType" ADD VALUE IF NOT EXISTS 'PER_LOAD';

ALTER TABLE "Service" ADD COLUMN "kgPerLoad" DECIMAL(8,2);
ALTER TABLE "OrderItem" ADD COLUMN "kgPerLoad" DECIMAL(8,2);
