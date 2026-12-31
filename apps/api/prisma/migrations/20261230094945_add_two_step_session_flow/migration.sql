-- AlterEnum
ALTER TYPE "SubmissionStatus" ADD VALUE 'LINK_SUBMITTED';

-- AlterTable
ALTER TABLE "LiveSubmission" ADD COLUMN     "linkSubmittedAt" TIMESTAMP(3),
ADD COLUMN     "proofSubmittedAt" TIMESTAMP(3),
ADD COLUMN     "sessionSlot" INTEGER,
ALTER COLUMN "inLiveImageUrl" DROP NOT NULL,
ALTER COLUMN "summaryImageUrl" DROP NOT NULL,
ALTER COLUMN "summaryImagePhash" DROP NOT NULL,
ALTER COLUMN "aiExtractedData" DROP NOT NULL,
ALTER COLUMN "aiConfidence" SET DEFAULT 0,
ALTER COLUMN "tamperingScore" SET DEFAULT 0,
ALTER COLUMN "hasProjectBranding" SET DEFAULT false,
ALTER COLUMN "durationMinutes" SET DEFAULT 0,
ALTER COLUMN "viewsCount" SET DEFAULT 0,
ALTER COLUMN "interactionsCount" SET DEFAULT 0,
ALTER COLUMN "liveEndedAt" DROP NOT NULL;
