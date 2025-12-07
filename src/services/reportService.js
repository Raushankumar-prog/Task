const MedicalReport = require('../models/MedicalReport');
const { ApiError } = require('../utils');

class ReportService {
  /**
   * Create a new medical report record
   * @param {Object} reportData - Report data including file info and cloudinary details
   * @returns {Promise<Object>} Created report
   */
  async createReport(reportData) {
    const {
      userId,
      file,
      cloudinaryData
    } = reportData;

    const report = new MedicalReport({
      userId,
      filename: file.filename,
      originalName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      path: file.path,
      cloudinaryUrl: cloudinaryData.url,
      cloudinaryPublicId: cloudinaryData.publicId,
      status: 'pending'
    });

    await report.save();
    
    console.log('✅ Medical report created:', report.filename);
    
    return report;
  }

  /**
   * Get report by ID and user ID
   * @param {string} reportId - Report ID
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Report document
   */
  async getReportById(reportId, userId) {
    const report = await MedicalReport.findOne({
      _id: reportId,
      userId: userId
    });

    if (!report) {
      throw new ApiError(404, 'Medical report not found');
    }

    return report;
  }

  /**
   * Get all reports for a user
   * @param {string} userId - User ID
   * @returns {Promise<Array>} Array of reports
   */
  async getUserReports(userId) {
    const reports = await MedicalReport.find({ userId })
      .sort({ createdAt: -1 })
      .select('-tests_raw -explanations'); // Exclude large fields for list view

    return reports;
  }

  /**
   * Update report status
   * @param {string} reportId - Report ID
   * @param {string} status - New status
   * @returns {Promise<Object>} Updated report
   */
  async updateReportStatus(reportId, status) {
    const report = await MedicalReport.findByIdAndUpdate(
      reportId,
      { status, updatedAt: new Date() },
      { new: true }
    );

    if (!report) {
      throw new ApiError(404, 'Medical report not found');
    }

    return report;
  }

  /**
   * Update report with OCR data
   * @param {string} reportId - Report ID
   * @param {Object} ocrData - OCR extracted data
   * @returns {Promise<Object>} Updated report
   */
  async updateWithOCRData(reportId, ocrData) {
    const report = await MedicalReport.findByIdAndUpdate(
      reportId,
      {
        tests_raw: ocrData.tests_raw,
        ocr_confidence: ocrData.confidence,
        status: 'processing',
        updatedAt: new Date()
      },
      { new: true }
    );

    if (!report) {
      throw new ApiError(404, 'Medical report not found');
    }

    return report;
  }

  /**
   * Update report with normalized data
   * @param {string} reportId - Report ID
   * @param {Object} normalizedData - Normalized test data
   * @returns {Promise<Object>} Updated report
   */
  async updateWithNormalizedData(reportId, normalizedData) {
    const report = await MedicalReport.findByIdAndUpdate(
      reportId,
      {
        tests: normalizedData.tests,
        normalization_confidence: normalizedData.normalization_confidence,
        updatedAt: new Date()
      },
      { new: true }
    );

    if (!report) {
      throw new ApiError(404, 'Medical report not found');
    }

    return report;
  }

  /**
   * Update report with summary
   * @param {string} reportId - Report ID
   * @param {Object} summaryData - Summary and explanations
   * @returns {Promise<Object>} Updated report
   */
  async updateWithSummary(reportId, summaryData) {
    const report = await MedicalReport.findByIdAndUpdate(
      reportId,
      {
        summary: summaryData.summary,
        explanations: summaryData.explanations,
        status: 'ok',
        processed: true,
        updatedAt: new Date()
      },
      { new: true }
    );

    if (!report) {
      throw new ApiError(404, 'Medical report not found');
    }

    return report;
  }

  /**
   * Delete report
   * @param {string} reportId - Report ID
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Deletion result
   */
  async deleteReport(reportId, userId) {
    const report = await this.getReportById(reportId, userId);
    
    await MedicalReport.findByIdAndDelete(reportId);
    
    console.log('🗑️ Medical report deleted:', report.filename);
    
    return {
      message: 'Medical report deleted successfully',
      deletedReport: {
        id: report._id,
        filename: report.filename,
        cloudinaryPublicId: report.cloudinaryPublicId
      }
    };
  }

  /**
   * Get report processing status
   * @param {string} reportId - Report ID
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Processing status
   */
  async getProcessingStatus(reportId, userId) {
    const report = await this.getReportById(reportId, userId);
    
    return {
      status: report.status,
      processed: report.processed,
      hasOCRData: !!(report.tests_raw && report.tests_raw.length > 0),
      hasNormalizedData: !!(report.tests && report.tests.length > 0),
      hasSummary: !!report.summary,
      ocr_confidence: report.ocr_confidence,
      normalization_confidence: report.normalization_confidence
    };
  }
}

module.exports = new ReportService();