const { ApiError, ApiResponse, asyncHandler } = require('../../../utils');
const MedicalReport = require('../../../models/MedicalReport');
const cloudinaryService = require('../../storage/services/cloudinary.service');
const fs = require('fs');
const path = require('path');

class ReportManagementController {
  /**
   * Get all medical reports for authenticated user
   */
  getAllReports = asyncHandler(async (req, res) => {
    const reports = await MedicalReport.find({ userId: req.userId })
      .select('-path -medicalText') // Exclude sensitive file paths and large text data
      .sort({ createdAt: -1 });

    console.log(`📋 [GET-REPORTS] Retrieved ${reports.length} reports for user ${req.userId}`);
    
    return res.status(200).json(
      new ApiResponse(200, { 
        reports,
        count: reports.length 
      }, 'Reports retrieved successfully')
    );
  });

  /**
   * Get specific medical report by ID
   */
  getReportById = asyncHandler(async (req, res) => {
    const report = await MedicalReport.findOne({
      _id: req.params.id,
      userId: req.userId
    }).select('-path'); // Exclude file path for security

    if (!report) {
      throw new ApiError(404, 'Medical report not found');
    }

    console.log(`📄 [GET-REPORT] Retrieved report ${report.filename} for user ${req.userId}`);

    return res.status(200).json(
      new ApiResponse(200, { report }, 'Report retrieved successfully')
    );
  });

  /**
   * Serve medical report image
   */
  getReportImage = asyncHandler(async (req, res) => {
    const report = await MedicalReport.findOne({
      _id: req.params.id,
      userId: req.userId
    });

    if (!report) {
      throw new ApiError(404, 'Medical report not found');
    }

    // Redirect to Cloudinary URL if available (preferred)
    if (report.cloudinaryUrl) {
      console.log(`🖼️ [GET-IMAGE] Redirecting to Cloudinary for ${report.filename}`);
      return res.redirect(report.cloudinaryUrl);
    }

    // Fallback to local file if Cloudinary URL not available
    if (!report.path || !fs.existsSync(report.path)) {
      throw new ApiError(404, 'Medical report image not accessible');
    }

    console.log(`📁 [GET-IMAGE] Serving local file for ${report.filename}`);
    
    // Set appropriate headers
    res.setHeader('Content-Type', report.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${report.originalName}"`);

    // Send file
    res.sendFile(path.resolve(report.path));
  });

  /**
   * Delete medical report completely (database + cloud storage + local files)
   */
  deleteReport = asyncHandler(async (req, res) => {
    const report = await MedicalReport.findOne({
      _id: req.params.id,
      userId: req.userId
    });

    if (!report) {
      console.log(`❌ [DELETE] Report not found for user ${req.userId}`);
      throw new ApiError(404, 'Medical report not found');
    }

    console.log(`🗑️ [DELETE] User ${req.userId} deleting report: ${report.filename}`);

    // Delete from Cloudinary cloud storage
    if (report.cloudinaryPublicId) {
      try {
        await cloudinaryService.deleteImage(report.cloudinaryPublicId);
        console.log('✅ [DELETE] Removed from Cloudinary successfully');
      } catch (error) {
        console.log(`⚠️ [DELETE] Cloudinary deletion failed: ${error.message}`);
        // Continue with deletion even if Cloudinary fails
      }
    }

    // Delete local file if it exists
    if (report.path && fs.existsSync(report.path)) {
      try {
        fs.unlinkSync(report.path);
        console.log(`🗑️ [DELETE] Local file deleted: ${report.path}`);
      } catch (error) {
        console.log(`⚠️ [DELETE] Local file deletion failed: ${error.message}`);
      }
    }

    // Delete from MongoDB database
    await MedicalReport.findByIdAndDelete(report._id);
    console.log(`✅ [DELETE] Report removed from database: ${report.filename}`);

    return res.status(200).json(
      new ApiResponse(200, null, 'Medical report deleted successfully')
    );
  });

  /**
   * Get processing service status
   */
  getServiceStatus = asyncHandler(async (req, res) => {
    // Import here to avoid circular dependencies
    const processingOrchestrator = require('../../processing/services/processing-orchestrator.service');
    
    const status = processingOrchestrator.getStatus();
    
    return res.status(200).json(
      new ApiResponse(200, {
        status: 'OK',
        timestamp: new Date().toISOString(),
        ...status
      }, 'Service status retrieved successfully')
    );
  });
}

module.exports = new ReportManagementController();