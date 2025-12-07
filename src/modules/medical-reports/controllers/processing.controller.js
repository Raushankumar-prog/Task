const { ApiError, ApiResponse, asyncHandler } = require('../../../utils');
const MedicalReport = require('../../../models/MedicalReport');
const processingOrchestrator = require('../../processing/services/processing-orchestrator.service');

class ProcessingController {
  /**
   * Extract tests from uploaded medical report image (Step 1 - OCR)
   */
  extractTests = asyncHandler(async (req, res) => {
    const report = await MedicalReport.findOne({
      _id: req.params.id,
      userId: req.userId
    });

    if (!report) {
      console.log(`❌ [EXTRACT] Report not found for user ${req.userId}`);
      throw new ApiError(404, 'Medical report not found');
    }

    console.log(`🔍 [EXTRACT] Processing report ${report.filename} for user ${req.userId}`);
    
    report.status = 'processing';
    await report.save();

    // Extract tests using processing service
    let extractionResult;
    if (report.cloudinaryUrl) {
      console.log('📤 [EXTRACT] Using Cloudinary URL for OCR');
      extractionResult = await processingOrchestrator.extractTestsFromUrl(report.cloudinaryUrl, report.mimeType);
    } else if (report.path && require('fs').existsSync(report.path)) {
      console.log('📁 [EXTRACT] Using local file for OCR');
      extractionResult = await processingOrchestrator.extractTests(report.path, report.mimeType);
    } else {
      console.log('❌ [EXTRACT] No accessible file found for report');
      throw new ApiError(404, 'Medical report file not accessible. Please re-upload.');
    }

    // Update report with extraction data
    report.tests_raw = extractionResult.tests_raw;
    report.ocr_confidence = extractionResult.confidence;
    await report.save();

    console.log(`✅ [EXTRACT] Extracted ${extractionResult.tests_raw.length} tests from image`);

    return res.status(200).json(
      new ApiResponse(200, {
        reportId: report._id,
        tests_raw: extractionResult.tests_raw,
        confidence: extractionResult.confidence,
        reportType: report.reportType
      }, 'Tests extracted from image successfully')
    );
  });

  /**
   * Extract tests from submitted medical text (Step 1 - Text Processing)
   */
  extractTestsFromText = asyncHandler(async (req, res) => {
    const report = await MedicalReport.findOne({
      _id: req.params.id,
      userId: req.userId
    });

    if (!report) {
      console.log(`❌ [EXTRACT-TEXT] Report not found for user ${req.userId}`);
      throw new ApiError(404, 'Medical report not found');
    }

    if (report.reportType === 'image') {
      console.log('❌ [EXTRACT-TEXT] Cannot process image report as text');
      throw new ApiError(400, 'Cannot process image report as text. Use /extract endpoint instead.');
    }

    if (!report.medicalText) {
      console.log('❌ [EXTRACT-TEXT] No medical text found in report');
      throw new ApiError(400, 'No medical text found in this report.');
    }

    console.log(`📝 [EXTRACT-TEXT] Processing text report ${report.filename} for user ${req.userId}`);
    
    report.status = 'processing';
    await report.save();

    // Extract tests from text
    const extractionResult = await processingOrchestrator.extractTestsFromText(report.medicalText);

    // Update report with extraction data
    report.tests_raw = extractionResult.tests_raw;
    report.ocr_confidence = extractionResult.confidence;
    await report.save();

    console.log(`✅ [EXTRACT-TEXT] Extracted ${extractionResult.tests_raw.length} tests from text`);

    return res.status(200).json(
      new ApiResponse(200, {
        reportId: report._id,
        tests_raw: extractionResult.tests_raw,
        confidence: extractionResult.confidence,
        reportType: report.reportType
      }, 'Tests extracted from text successfully')
    );
  });

  /**
   * Normalize extracted test data (Step 2)
   */
  normalizeTests = asyncHandler(async (req, res) => {
    const report = await MedicalReport.findOne({
      _id: req.params.id,
      userId: req.userId
    });

    if (!report) {
      console.log(`❌ [NORMALIZE] Report not found for user ${req.userId}`);
      throw new ApiError(404, 'Medical report not found');
    }

    if (!report.tests_raw || report.tests_raw.length === 0) {
      console.log('❌ [NORMALIZE] No raw tests found for normalization');
      throw new ApiError(400, 'No raw tests found. Please extract tests first (Step 1).');
    }

    console.log(`🔄 [NORMALIZE] Normalizing tests for report ${report.filename}`);

    // Normalize tests using processing service
    const normalizationResult = await processingOrchestrator.normalizeTests(report.tests_raw);

    // Prevent AI hallucination
    if (normalizationResult.tests.length > report.tests_raw.length) {
      report.status = 'unprocessed';
      report.error_reason = 'AI generated more tests than provided in input';
      await report.save();
      console.log('❌ [NORMALIZE] Hallucination detected - more output than input tests');
      throw new ApiError(400, 'AI generated more tests than provided in input');
    }

    // Update report with normalized data
    report.tests = normalizationResult.tests;
    report.normalization_confidence = normalizationResult.normalization_confidence;
    await report.save();

    console.log(`✅ [NORMALIZE] Normalized ${normalizationResult.tests.length} tests`);

    return res.status(200).json(
      new ApiResponse(200, {
        reportId: report._id,
        tests: normalizationResult.tests,
        normalization_confidence: normalizationResult.normalization_confidence
      }, 'Tests normalized successfully')
    );
  });

  /**
   * Generate patient-friendly summary (Step 3)
   */
  generateSummary = asyncHandler(async (req, res) => {
    const report = await MedicalReport.findOne({
      _id: req.params.id,
      userId: req.userId
    });

    if (!report) {
      console.log(`❌ [SUMMARY] Report not found for user ${req.userId}`);
      throw new ApiError(404, 'Medical report not found');
    }

    if (!report.tests || report.tests.length === 0) {
      console.log('❌ [SUMMARY] No normalized tests found for summary');
      throw new ApiError(400, 'No normalized tests found. Please normalize tests first (Step 2).');
    }

    console.log(`📋 [SUMMARY] Generating summary for report ${report.filename}`);

    // Generate summary using processing service
    const summaryResult = await processingOrchestrator.generateSummary(report.tests);

    // Update report with summary
    report.summary = summaryResult.summary;
    report.explanations = summaryResult.explanations;
    await report.save();

    console.log('✅ [SUMMARY] Patient-friendly summary generated');

    return res.status(200).json(
      new ApiResponse(200, {
        reportId: report._id,
        summary: summaryResult.summary,
        explanations: summaryResult.explanations
      }, 'Summary generated successfully')
    );
  });
}

module.exports = new ProcessingController();