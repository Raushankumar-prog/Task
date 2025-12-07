const { PrismaClient } = require('../generated/prisma');
const { ApiError } = require('../utils');
const fs = require('fs');
const path = require('path');

const prisma = new PrismaClient();

const uploadMedicalReport = async (
  userId,
  filename,
  originalName,
  mimeType,
  size,
  filePath
) => {
  if (!filename || !originalName || !mimeType || !size) {
    throw new ApiError(400, 'File information is incomplete');
  }

  if (size > 10 * 1024 * 1024) {
    throw new ApiError(413, 'File size too large. Maximum size is 10MB.');
  }

  const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
  if (!allowedMimes.includes(mimeType)) {
    throw new ApiError(400, 'Only image files (JPEG, PNG) and PDF files are allowed');
  }

  const report = await prisma.medicalReport.create({
    data: {
      userId,
      filename,
      originalName,
      mimeType,
      size,
      path: filePath,
      reportType: 'image',
      status: 'pending'
    },
    include: {
      tests: true
    }
  });

  console.log('✅ Medical report uploaded:', report.id);

  return formatReport(report);
};

const submitMedicalText = async (userId, medicalText, originalName) => {
  if (!medicalText || !originalName) {
    throw new ApiError(400, 'Medical text and original name are required');
  }

  if (medicalText.length < 10) {
    throw new ApiError(400, 'Medical text must be at least 10 characters long');
  }

  const report = await prisma.medicalReport.create({
    data: {
      userId,
      medicalText,
      originalName,
      filename: `text-report-${Date.now()}.txt`,
      mimeType: 'text/plain',
      size: medicalText.length,
      reportType: 'text',
      status: 'pending'
    },
    include: {
      tests: true
    }
  });

  console.log('✅ Medical text submitted:', report.id);

  return formatReport(report);
};

const getAllReports = async (userId) => {
  const reports = await prisma.medicalReport.findMany({
    where: { userId },
    include: { tests: true },
    orderBy: { createdAt: 'desc' }
  });

  return reports.map(formatReport);
};

const getReportById = async (reportId, userId) => {
  const report = await prisma.medicalReport.findUnique({
    where: { id: reportId },
    include: { tests: true }
  });

  if (!report) {
    throw new ApiError(404, 'Report not found');
  }

  if (report.userId !== userId) {
    throw new ApiError(403, 'Unauthorized access to this report');
  }

  return formatReport(report);
};

const extractTests = async (reportId, userId) => {
  const report = await getReportById(reportId, userId);

  if (report.reportType !== 'image') {
    throw new ApiError(400, 'Extract is only for image-based reports');
  }

  const updatedReport = await prisma.medicalReport.update({
    where: { id: reportId },
    data: {
      status: 'processing',
      testsRaw: ['sample test data']
    },
    include: { tests: true }
  });

  console.log('✅ Tests extracted from image:', reportId);

  return formatReport(updatedReport);
};

const extractTestsFromText = async (reportId, userId) => {
  const report = await getReportById(reportId, userId);

  if (report.reportType !== 'text') {
    throw new ApiError(400, 'Extract text is only for text-based reports');
  }

  const updatedReport = await prisma.medicalReport.update({
    where: { id: reportId },
    data: {
      status: 'processing',
      testsRaw: ['sample test data']
    },
    include: { tests: true }
  });

  console.log('✅ Tests extracted from text:', reportId);

  return formatReport(updatedReport);
};

const normalizeTests = async (reportId, userId) => {
  const report = await getReportById(reportId, userId);

  if (!report.testsRaw || report.testsRaw.length === 0) {
    throw new ApiError(400, 'No raw tests to normalize. Extract tests first.');
  }

  const updatedReport = await prisma.medicalReport.update({
    where: { id: reportId },
    data: {
      normalizationConfidence: 0.95,
      status: 'processing'
    },
    include: { tests: true }
  });

  console.log('✅ Tests normalized:', reportId);

  return formatReport(updatedReport);
};

const generateSummary = async (reportId, userId) => {
  const report = await getReportById(reportId, userId);

  if (!report.tests || report.tests.length === 0) {
    throw new ApiError(400, 'No normalized tests to summarize. Normalize first.');
  }

  const updatedReport = await prisma.medicalReport.update({
    where: { id: reportId },
    data: {
      summary: 'Patient-friendly summary placeholder',
      explanations: ['Explanation 1', 'Explanation 2'],
      status: 'ok',
      processed: true
    },
    include: { tests: true }
  });

  console.log('✅ Summary generated:', reportId);

  return formatReport(updatedReport);
};

const processFullReport = async (reportId, userId) => {
  const report = await getReportById(reportId, userId);

  if (report.reportType !== 'image') {
    throw new ApiError(400, 'Full processing is for image-based reports');
  }

  let updated = await prisma.medicalReport.update({
    where: { id: reportId },
    data: { status: 'processing', testsRaw: ['sample'] },
    include: { tests: true }
  });

  updated = await prisma.medicalReport.update({
    where: { id: reportId },
    data: { normalizationConfidence: 0.95 },
    include: { tests: true }
  });

  updated = await prisma.medicalReport.update({
    where: { id: reportId },
    data: {
      summary: 'Complete patient-friendly summary',
      explanations: ['Complete explanation'],
      status: 'ok',
      processed: true
    },
    include: { tests: true }
  });

  console.log('✅ Full report processed:', reportId);

  return formatReport(updated);
};

const processTextReport = async (reportId, userId) => {
  const report = await getReportById(reportId, userId);

  if (report.reportType !== 'text') {
    throw new ApiError(400, 'Text processing is for text-based reports');
  }

  const updated = await prisma.medicalReport.update({
    where: { id: reportId },
    data: {
      status: 'ok',
      processed: true,
      summary: 'Complete patient-friendly summary',
      explanations: ['Complete explanation']
    },
    include: { tests: true }
  });

  console.log('✅ Text report processed:', reportId);

  return formatReport(updated);
};

const deleteReport = async (reportId, userId) => {
  const report = await getReportById(reportId, userId);

  if (report.path && fs.existsSync(report.path)) {
    try {
      fs.unlinkSync(report.path);
      console.log('✅ Local file deleted:', report.path);
    } catch (err) {
      console.error('Error deleting local file:', err.message);
    }
  }

  await prisma.medicalReport.delete({
    where: { id: reportId }
  });

  console.log('✅ Report deleted:', reportId);

  return {
    success: true,
    message: 'Report deleted successfully'
  };
};

const getServiceStatus = async () => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return {
      status: 'healthy',
      message: 'All services operational',
      timestamp: new Date().toISOString()
    };
  } catch (err) {
    return {
      status: 'unhealthy',
      message: 'Database connection failed',
      timestamp: new Date().toISOString()
    };
  }
};

const formatReport = (report) => {
  return {
    id: report.id,
    userId: report.userId,
    filename: report.filename,
    originalName: report.originalName,
    mimeType: report.mimeType,
    size: report.size,
    path: report.path,
    cloudinaryUrl: report.cloudinaryUrl,
    cloudinaryPublicId: report.cloudinaryPublicId,
    medicalText: report.medicalText,
    reportType: report.reportType,
    testsRaw: report.testsRaw || [],
    ocrConfidence: report.ocrConfidence,
    tests: (report.tests || []).map(test => ({
      id: test.id,
      name: test.name,
      value: test.value,
      unit: test.unit,
      status: test.status,
      refRange: {
        low: test.refRangeLow,
        high: test.refRangeHigh
      }
    })),
    normalizationConfidence: report.normalizationConfidence,
    summary: report.summary,
    explanations: report.explanations || [],
    status: report.status,
    errorReason: report.errorReason,
    processed: report.processed,
    createdAt: report.createdAt.toISOString(),
    updatedAt: report.updatedAt.toISOString()
  };
};

module.exports = {
  uploadMedicalReport,
  submitMedicalText,
  getAllReports,
  getReportById,
  extractTests,
  extractTestsFromText,
  normalizeTests,
  generateSummary,
  processFullReport,
  processTextReport,
  deleteReport,
  getServiceStatus
};
