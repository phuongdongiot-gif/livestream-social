-- CreateEnum
CREATE TYPE "Platform" AS ENUM ('FACEBOOK', 'TIKTOK');

-- CreateEnum
CREATE TYPE "SubmissionStatus" AS ENUM ('PENDING_AI', 'APPROVED', 'NEEDS_REVIEW', 'REJECTED');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('CONTESTANT', 'ADMIN');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "employeeCode" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'CONTESTANT',
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveSubmission" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "platform" "Platform" NOT NULL,
    "channelUrl" TEXT NOT NULL,
    "inLiveImageUrl" TEXT NOT NULL,
    "summaryImageUrl" TEXT NOT NULL,
    "summaryImagePhash" TEXT NOT NULL,
    "aiExtractedData" JSONB NOT NULL,
    "aiConfidence" DOUBLE PRECISION NOT NULL,
    "tamperingScore" DOUBLE PRECISION NOT NULL,
    "hasProjectBranding" BOOLEAN NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "viewsCount" INTEGER NOT NULL,
    "interactionsCount" INTEGER NOT NULL,
    "liveEndedAt" TIMESTAMP(3) NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "SubmissionStatus" NOT NULL DEFAULT 'PENDING_AI',
    "rejectionReason" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "LiveSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "submissionId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "oldStatus" "SubmissionStatus" NOT NULL,
    "newStatus" "SubmissionStatus" NOT NULL,
    "changes" JSONB NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContestConfig" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "maxSessionsPerDay" INTEGER NOT NULL DEFAULT 3,
    "minDurationMinutes" INTEGER NOT NULL DEFAULT 90,
    "submitWindowHours" INTEGER NOT NULL DEFAULT 24,
    "projectKeywords" TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContestConfig_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE INDEX "LiveSubmission_summaryImagePhash_idx" ON "LiveSubmission"("summaryImagePhash");

-- CreateIndex
CREATE INDEX "LiveSubmission_userId_submittedAt_idx" ON "LiveSubmission"("userId", "submittedAt");

-- CreateIndex
CREATE INDEX "LiveSubmission_status_idx" ON "LiveSubmission"("status");

-- CreateIndex
CREATE INDEX "LiveSubmission_platform_idx" ON "LiveSubmission"("platform");

-- CreateIndex
CREATE INDEX "LiveSubmission_submittedAt_idx" ON "LiveSubmission"("submittedAt");

-- CreateIndex
CREATE INDEX "AuditLog_submissionId_idx" ON "AuditLog"("submissionId");

-- CreateIndex
CREATE INDEX "AuditLog_actorId_idx" ON "AuditLog"("actorId");

-- AddForeignKey
ALTER TABLE "LiveSubmission" ADD CONSTRAINT "LiveSubmission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveSubmission" ADD CONSTRAINT "LiveSubmission_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "LiveSubmission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
