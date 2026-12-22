-- AlterTable
ALTER TABLE "Innings" ADD COLUMN     "bowlerOvers" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "lastOverBowler" TEXT,
ADD COLUMN     "nextBatterIndex" INTEGER NOT NULL DEFAULT 2;
