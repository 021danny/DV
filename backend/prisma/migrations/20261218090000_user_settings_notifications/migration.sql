CREATE TYPE "Currency" AS ENUM ('TOMAN', 'RIAL');
CREATE TYPE "CalendarType" AS ENUM ('JALALI', 'GREGORIAN');
CREATE TYPE "WeekStart" AS ENUM ('SATURDAY', 'SUNDAY', 'MONDAY');
CREATE TYPE "NumberFormat" AS ENUM ('PERSIAN', 'ENGLISH');
CREATE TYPE "NotificationSourceType" AS ENUM ('CHECK', 'INSTALLMENT', 'DEBT', 'RECEIVABLE');

CREATE TABLE "UserSettings" (
    "userId" TEXT NOT NULL,
    "currency" "Currency" NOT NULL DEFAULT 'TOMAN',
    "calendarType" "CalendarType" NOT NULL DEFAULT 'JALALI',
    "weekStartsOn" "WeekStart" NOT NULL DEFAULT 'SATURDAY',
    "numberFormat" "NumberFormat" NOT NULL DEFAULT 'PERSIAN',
    "checkRemindersEnabled" BOOLEAN NOT NULL DEFAULT true,
    "installmentRemindersEnabled" BOOLEAN NOT NULL DEFAULT true,
    "debtRemindersEnabled" BOOLEAN NOT NULL DEFAULT true,
    "receivableRemindersEnabled" BOOLEAN NOT NULL DEFAULT true,
    "checkReminderDays" INTEGER NOT NULL DEFAULT 1,
    "installmentReminderDays" INTEGER NOT NULL DEFAULT 1,
    "debtReminderDays" INTEGER NOT NULL DEFAULT 1,
    "receivableReminderDays" INTEGER NOT NULL DEFAULT 1,
    "avatarData" BYTEA,
    "avatarMimeType" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "UserSettings_pkey" PRIMARY KEY ("userId")
);

CREATE TABLE "InAppNotification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sourceType" "NotificationSourceType" NOT NULL,
    "sourceId" TEXT NOT NULL,
    "scheduledFor" TIMESTAMP(3) NOT NULL,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "InAppNotification_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "InAppNotification_userId_sourceType_sourceId_key"
    ON "InAppNotification"("userId", "sourceType", "sourceId");
CREATE INDEX "InAppNotification_userId_readAt_scheduledFor_idx"
    ON "InAppNotification"("userId", "readAt", "scheduledFor");

ALTER TABLE "UserSettings" ADD CONSTRAINT "UserSettings_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InAppNotification" ADD CONSTRAINT "InAppNotification_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
