-- AlterTable
ALTER TABLE "Quote" ADD COLUMN     "websiteId" TEXT;

-- CreateTable
CREATE TABLE "Website" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "url" TEXT,
    "showAll" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Website_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_ServiceToWebsite" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "_BundleToWebsite" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "Website_slug_key" ON "Website"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "_ServiceToWebsite_AB_unique" ON "_ServiceToWebsite"("A", "B");

-- CreateIndex
CREATE INDEX "_ServiceToWebsite_B_index" ON "_ServiceToWebsite"("B");

-- CreateIndex
CREATE UNIQUE INDEX "_BundleToWebsite_AB_unique" ON "_BundleToWebsite"("A", "B");

-- CreateIndex
CREATE INDEX "_BundleToWebsite_B_index" ON "_BundleToWebsite"("B");

-- CreateIndex
CREATE INDEX "Quote_websiteId_idx" ON "Quote"("websiteId");

-- AddForeignKey
ALTER TABLE "Quote" ADD CONSTRAINT "Quote_websiteId_fkey" FOREIGN KEY ("websiteId") REFERENCES "Website"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ServiceToWebsite" ADD CONSTRAINT "_ServiceToWebsite_A_fkey" FOREIGN KEY ("A") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ServiceToWebsite" ADD CONSTRAINT "_ServiceToWebsite_B_fkey" FOREIGN KEY ("B") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_BundleToWebsite" ADD CONSTRAINT "_BundleToWebsite_A_fkey" FOREIGN KEY ("A") REFERENCES "Bundle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_BundleToWebsite" ADD CONSTRAINT "_BundleToWebsite_B_fkey" FOREIGN KEY ("B") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE CASCADE;

