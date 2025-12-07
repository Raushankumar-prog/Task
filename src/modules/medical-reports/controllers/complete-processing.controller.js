const { ApiError, ApiResponse, asyncHandler } = require('../../../utils');
const MedicalReport = require('../../../models/MedicalReport');
const processingOrchestrator = require('../../processing/services/processing-orchestrator.service');
const fs = require('fs');

class CompleteProcessingController {
  /**
   * Process entire medical report (all steps at once) - IMAGE-BASED
   */
  processFullReport = asyncHandler(async (req, res) => {
    const report = await MedicalReport.findOne({
      _id: req.params.id,
      userId: req.userId
    });

    if (!report) {
      throw new ApiError(404, 'Medical report not found');
    }

    console.log(`🏥 [PROCESS-FULL] Processing complete report ${report.filename}`);

    report.status = 'processing';
    await report.save();

    let result;
    
    // Process using appropriate method based on available resources
    if (report.cloudinaryUrl) {
      console.log('☁️ [PROCESS-FULL] Processing via Cloudinary URL');
      result = await processingOrchestrator.processImageUrlReport(report.cloudinaryUrl, report.mimeType);
    } else if (report.path && fs.existsSync(report.path)) {
      console.log('📁 [PROCESS-FULL] Processing via local file');
      result = await processingOrchestrator.processImageReport(report.path, report.mimeType);
    } else {
      throw new ApiError(404, 'Medical report file not accessible. Please re-upload.');
    }

    // Handle processing failures
    if (result.status === 'unprocessed' || result.status === 'error') {
      report.status = result.status;
      report.error_reason = result.reason;
      await report.save();
      throw new ApiError(400, result.reason);
    }

    // Update report with complete processing results
    report.tests_raw = result._metadata.tests_raw;
    report.ocr_confidence = result._metadata.extraction_confidence;
    report.tests = result.tests;
    report.normalization_confidence = result._metadata.normalization_confidence;
    report.summary = result.summary;
    report.explanations = result.explanations;
    report.status = result.status;
    report.processed = true;
    await report.save();

    console.log('✅ [PROCESS-FULL] Complete image processing finished successfully');

    return res.status(200).json(
      new ApiResponse(200, {
        tests: result.tests,
        summary: result.summary,
        explanations: result.explanations,
        status: result.status
      }, 'Medical report processed successfully')
    );
  });

  /**
   * Process entire text-based medical report (all steps at once) - TEXT-BASED
   */
  processTextReport = asyncHandler(async (req, res) => {
    const report = await MedicalReport.findOne({
      _id: req.params.id,
      userId: req.userId
    });

    if (!report) {
      throw new ApiError(404, 'Medical report not found');
    }

    if (report.reportType === 'image') {
      throw new ApiError(400, 'Cannot process image report as text. Use /process endpoint instead.');
    }

    if (!report.medicalText) {
      throw new ApiError(400, 'No medical text found in this report.');
    }

    console.log(`📝 [PROCESS-TEXT] Processing complete text report ${report.filename}`);

    report.status = 'processing';
    await report.save();

    // Process complete text report
    const result = await processingOrchestrator.processTextReport(report.medicalText);

    // Handle processing failures
    if (result.status === 'unprocessed' || result.status === 'error') {
      report.status = result.status;
      report.error_reason = result.reason;
      await report.save();
      throw new ApiError(400, result.reason);
    }

    // Update report with complete processing results
    report.tests_raw = result._metadata.tests_raw;
    report.ocr_confidence = result._metadata.extraction_confidence;
    report.tests = result.tests;
    report.normalization_confidence = result._metadata.normalization_confidence;
    report.summary = result.summary;
    report.explanations = result.explanations;
    report.status = result.status;
    report.processed = true;
    await report.save();

    console.log('✅ [PROCESS-TEXT] Complete text processing finished successfully');

    return res.status(200).json(
      new ApiResponse(200, {
        tests: result.tests,
        summary: result.summary,
        explanations: result.explanations,
        status: result.status,
        reportType: report.reportType
      }, 'Text-based medical report processed successfully')
    );
  });
}

module.exports = new CompleteProcessingController();