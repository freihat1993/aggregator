CREATE TABLE "EmailSettings" (
    "id" INTEGER NOT NULL DEFAULT 1 PRIMARY KEY CHECK ("id" = 1),
    "adminEnabled" BOOLEAN NOT NULL,
    "adminEmail" TEXT NOT NULL,
    "adminSubject" TEXT NOT NULL,
    "customerEnabled" BOOLEAN NOT NULL,
    "customerSubject" TEXT NOT NULL,
    "customerMessage" TEXT NOT NULL
);
