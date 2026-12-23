-- CreateEnum
CREATE TYPE "PredictionBucket" AS ENUM ('LOW_0_5', 'MID_6_10', 'HIGH_11_PLUS');

-- CreateTable
CREATE TABLE "Prediction" (
    "id" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "matchId" TEXT NOT NULL,
    "inningsNumber" INTEGER NOT NULL,
    "overNumber" INTEGER NOT NULL,
    "bucket" "PredictionBucket" NOT NULL,
    "points" INTEGER NOT NULL DEFAULT 0,
    "settledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Prediction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Prediction_matchId_inningsNumber_overNumber_idx" ON "Prediction"("matchId", "inningsNumber", "overNumber");

-- CreateIndex
CREATE INDEX "Prediction_userId_points_idx" ON "Prediction"("userId", "points");

-- CreateIndex
CREATE UNIQUE INDEX "Prediction_userId_matchId_inningsNumber_overNumber_key" ON "Prediction"("userId", "matchId", "inningsNumber", "overNumber");

-- AddForeignKey
ALTER TABLE "Prediction" ADD CONSTRAINT "Prediction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Prediction" ADD CONSTRAINT "Prediction_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;
