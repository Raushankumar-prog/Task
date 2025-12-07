-- CreateUser table
CREATE TABLE "users" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL UNIQUE,
  "password" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

-- CreateMedicalReport table
CREATE TABLE "medical_reports" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "filename" TEXT NOT NULL,
  "originalName" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "size" INTEGER NOT NULL,
  "path" TEXT,
  "cloudinaryUrl" TEXT,
  "cloudinaryPublicId" TEXT,
  "medicalText" TEXT,
  "reportType" TEXT NOT NULL DEFAULT 'image',
  "testsRaw" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "ocrConfidence" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "normalizationConfidence" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "summary" TEXT NOT NULL DEFAULT '',
  "explanations" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "status" TEXT NOT NULL DEFAULT 'pending',
  "errorReason" TEXT,
  "processed" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "medical_reports_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTest table
CREATE TABLE "tests" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "medicalReportId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "value" DOUBLE PRECISION NOT NULL,
  "unit" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "refRangeLow" DOUBLE PRECISION,
  "refRangeHigh" DOUBLE PRECISION,
  CONSTRAINT "tests_medicalReportId_fkey" FOREIGN KEY ("medicalReportId") REFERENCES "medical_reports" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndexes
CREATE INDEX "medical_reports_userId_idx" ON "medical_reports"("userId");
CREATE INDEX "tests_medicalReportId_idx" ON "tests"("medicalReportId");
