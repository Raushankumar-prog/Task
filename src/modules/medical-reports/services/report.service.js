const MedicalReport = require('../../../models/MedicalReport');
const { ApiError } = require('../../../utils');

class ReportService {
  /**
   * Find report by ID and validate ownership
   */
  async findUserReport(reportId, userId) {
    const report = await MedicalReport.findOne({
      _id: reportId,
      userId: userId
    });

    if (!report) {
      throw new ApiError(404, 'Medical report not found or access denied');
    }

    return report;
  }

  /**
   * Create new medical report record
   */
  async createReport(reportData) {
    const report = new MedicalReport(reportData);
    await report.save();
    return report;
  }

  /**
   * Update report processing status
   */
  async updateReportStatus(reportId, status, additionalData = {}) {
    const updateData = { 
      status,
      updatedAt: new Date(),
      ...additionalData
    };

    const report = await MedicalReport.findByIdAndUpdate(
      reportId,
      updateData,
      { new: true }
    );

    if (!report) {
      throw new ApiError(404, 'Medical report not found');
    }

    return report;
  }

  /**
   * Get user's report statistics
   */
  async getUserReportStats(userId) {
    const stats = await MedicalReport.aggregate([
      { $match: { userId: userId } },
      {
        $group: {
          _id: null,
          totalReports: { $sum: 1 },
          processedReports: {
            $sum: { $cond: [{ $eq: ['$processed', true] }, 1, 0] }
          },
          pendingReports: {
            $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] }
          },
          imageReports: {
            $sum: { $cond: [{ $eq: ['$reportType', 'image'] }, 1, 0] }
          },
          textReports: {
            $sum: { $cond: [{ $eq: ['$reportType', 'text'] }, 1, 0] }
          }
        }
      }
    ]);

    return stats[0] || {
      totalReports: 0,
      processedReports: 0,
      pendingReports: 0,
      imageReports: 0,
      textReports: 0
    };
  }

  /**
   * Clean up old temporary files and unprocessed reports
   */
  async cleanupOldReports(daysOld = 30) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);

    const oldReports = await MedicalReport.find({
      createdAt: { $lt: cutoffDate },
      status: { $in: ['pending', 'unprocessed'] }
    });

    console.log(`🧹 [CLEANUP] Found ${oldReports.length} old reports to clean up`);

    // Note: In production, this should also clean up associated files
    const deleteResult = await MedicalReport.deleteMany({
      createdAt: { $lt: cutoffDate },
      status: { $in: ['pending', 'unprocessed'] }
    });

    return {
      reportsFound: oldReports.length,
      reportsDeleted: deleteResult.deletedCount
    };
  }

  /**
   * Validate report for processing
   */
  validateReportForProcessing(report) {
    const errors = [];

    if (!report) {
      errors.push('Report not found');
      return errors;
    }

    if (report.reportType === 'image') {
      if (!report.cloudinaryUrl && !report.path) {
        errors.push('No accessible image file found');
      }
    } else if (report.reportType === 'text') {
      if (!report.medicalText || report.medicalText.trim().length === 0) {
        errors.push('No medical text content found');
      }
    } else {
      errors.push('Invalid report type');
    }

    if (report.status === 'processing') {
      errors.push('Report is currently being processed');
    }

    return errors;
  }
}

module.exports = new ReportService();