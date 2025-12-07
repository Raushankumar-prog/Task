const medicalOCR = require('./medicalOCR');
const reportService = require('./reportService');
const cloudinaryService = require('./cloudinaryService');
const { ApiError } = require('../utils');

class ProcessingService {
  /**
   * Extract tests from medical report
   * @param {string} reportId - Report ID
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Extraction results
   */
  async extractTests(reportId, userId) {
    const report = await reportService.getReportById(reportId, userId);
    
    console.log(`🔍 Step 1: Extracting tests from report ${report.filename}`);
    
    await reportService.updateReportStatus(reportId, 'processing');

    // Extract tests using OCR - prefer cloudinary URL over local file
    let ocrData;
    if (report.cloudinaryUrl) {
      console.log('📤 Using Cloudinary URL for OCR');
      ocrData = await medicalOCR.extractTestsFromUrl(report.cloudinaryUrl, report.mimeType);
    } else if (require('fs').existsSync(report.path)) {
      console.log('📁 Using local file for OCR');
      ocrData = await medicalOCR.extractTests(report.path, report.mimeType);
    } else {
      throw new ApiError(404, 'Medical report file not found. Please re-upload.');
    }

    // Update report with OCR data
    await reportService.updateWithOCRData(reportId, ocrData);

    console.log('✅ Step 1 Complete - Tests extracted');

    return {
      extractedData: {
        tests_raw: ocrData.tests_raw,
        confidence: ocrData.confidence
      },
      status: 'processing'
    };
  }

  /**
   * Normalize extracted tests
   * @param {string} reportId - Report ID
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Normalization results
   */
  async normalizeTests(reportId, userId) {
    const report = await reportService.getReportById(reportId, userId);

    if (!report.tests_raw || report.tests_raw.length === 0) {
      throw new ApiError(400, 'No extracted tests found. Please run extraction first.');
    }

    console.log(`📊 Step 2: Normalizing tests for report ${report.filename}`);

    // Normalize tests
    const normalizedData = await medicalOCR.normalizeTests(report.tests_raw);

    // Update report with normalized data
    await reportService.updateWithNormalizedData(reportId, normalizedData);

    console.log('✅ Step 2 Complete - Tests normalized');

    return {
      normalizedData: {
        tests: normalizedData.tests,
        normalization_confidence: normalizedData.normalization_confidence
      }
    };
  }

  /**
   * Generate patient-friendly summary
   * @param {string} reportId - Report ID
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Summary results
   */
  async generateSummary(reportId, userId) {
    const report = await reportService.getReportById(reportId, userId);

    if (!report.tests || report.tests.length === 0) {
      throw new ApiError(400, 'No normalized tests found. Please run normalization first.');
    }

    console.log(`📝 Step 3: Generating summary for report ${report.filename}`);

    // Generate summary
    const summaryData = await medicalOCR.generateSummary(report.tests);

    // Update report with summary
    await reportService.updateWithSummary(reportId, summaryData);

    console.log('✅ Step 3 Complete - Summary generated');

    return {
      summary: summaryData.summary,
      explanations: summaryData.explanations
    };
  }

  /**
   * Process complete report (all steps)
   * @param {string} reportId - Report ID
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Complete processing results
   */
  async processCompleteReport(reportId, userId) {
    console.log(`🚀 Processing complete report: ${reportId}`);

    try {
      // Step 1: Extract tests
      const extractionResults = await this.extractTests(reportId, userId);

      // Step 2: Normalize tests
      const normalizationResults = await this.normalizeTests(reportId, userId);

      // Step 3: Generate summary
      const summaryResults = await this.generateSummary(reportId, userId);

      console.log('✅ Complete processing finished successfully');

      return {
        extractedData: extractionResults.extractedData,
        normalizedData: normalizationResults.normalizedData,
        summary: summaryResults.summary,
        explanations: summaryResults.explanations,
        status: 'ok'
      };

    } catch (error) {
      console.error('❌ Complete processing failed:', error.message);
      
      // Update report status to error
      await reportService.updateReportStatus(reportId, 'error');
      
      throw error;
    }
  }

  /**
   * Get final output of processed report
   * @param {string} reportId - Report ID
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Final output
   */
  async getFinalOutput(reportId, userId) {
    const report = await reportService.getReportById(reportId, userId);

    if (!report.processed) {
      throw new ApiError(400, 'Report has not been fully processed yet. Please run processing first.');
    }

    console.log(`📋 Getting final output for report ${report.filename}`);

    return {
      report: {
        _id: report._id,
        filename: report.filename,
        originalName: report.originalName,
        cloudinaryUrl: report.cloudinaryUrl,
        status: report.status,
        processed: report.processed,
        createdAt: report.createdAt,
        updatedAt: report.updatedAt
      },
      extractedData: {
        tests_raw: report.tests_raw,
        confidence: report.ocr_confidence
      },
      normalizedData: {
        tests: report.tests,
        normalization_confidence: report.normalization_confidence
      },
      summary: report.summary,
      explanations: report.explanations
    };
  }
}

module.exports = new ProcessingService();