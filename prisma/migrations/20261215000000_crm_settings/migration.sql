CREATE TABLE "CrmSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "revision" TEXT NOT NULL,
    "settings" JSONB NOT NULL,
    "encryptedToken" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CrmSettings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CrmSettings_singleton" CHECK ("id" = 1)
);
