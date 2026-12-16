-- CreateIndex
CREATE INDEX "Service_categoryId_idx" ON "Service"("categoryId");

-- CreateIndex
CREATE INDEX "Tier_serviceId_idx" ON "Tier"("serviceId");

-- CreateIndex
CREATE INDEX "TierPricing_tierId_idx" ON "TierPricing"("tierId");

-- CreateIndex
CREATE INDEX "TierFeature_tierId_idx" ON "TierFeature"("tierId");

-- CreateIndex
CREATE INDEX "BundleItem_bundleId_idx" ON "BundleItem"("bundleId");

-- CreateIndex
CREATE INDEX "Quote_status_createdAt_idx" ON "Quote"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Quote_createdAt_idx" ON "Quote"("createdAt");

-- CreateIndex
CREATE INDEX "Quote_bundleId_idx" ON "Quote"("bundleId");

