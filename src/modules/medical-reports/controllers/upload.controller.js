const { ApiError, ApiResponse, asyncHandler } = require('../../../utils');
const { uploadOnCloudinary } = require('../../../utils/cloudinary');
const MedicalReport = require('../../../models/MedicalReport');

class UploadController {
  /**
   * Upload medical report image to cloud storage
   */
  uploadMedicalReport = asyncHandler(async (req, res) => {
    console.log(`📤 [UPLOAD] User ${req.userId} uploading medical report image`);

    // Upload to Cloudinary
    const cloudinaryResponse = await uploadOnCloudinary(req.file.path);
    if (!cloudinaryResponse) {
      console.log('❌ [UPLOAD] Cloudinary upload failed');
      throw new ApiError(500, 'Failed to upload image to cloud storage');
    }

    console.log(`☁️ [UPLOAD] Cloudinary upload successful: ${cloudinaryResponse.secure_url}`);

    // Create database record
    const report = new MedicalReport({
      userId: req.userId,
      filename: req.file.filename,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
      path: req.file.path,
      cloudinaryUrl: cloudinaryResponse.secure_url,
      cloudinaryPublicId: cloudinaryResponse.public_id,
      status: 'pending',
      reportType: 'image'
    });

    await report.save();
    console.log(`✅ [UPLOAD] Medical report saved: ${report.filename}`);

    return res.status(201).json(
      new ApiResponse(201, {
        id: report._id,
        filename: report.filename,
        originalName: report.originalName,
        status: report.status,
        cloudinaryUrl: report.cloudinaryUrl,
        reportType: report.reportType,
        createdAt: report.createdAt
      }, 'Medical report image uploaded successfully')
    );
  });

  /**
   * Submit medical report text directly
   */
  submitMedicalText = asyncHandler(async (req, res) => {
    const { medicalText, reportName } = req.body;

    if (!medicalText || medicalText.trim().length === 0) {
      console.log(`❌ [TEXT-SUBMIT] Empty medical text from user ${req.userId}`);
      throw new ApiError(400, 'Medical text is required');
    }

    console.log(`📝 [TEXT-SUBMIT] User ${req.userId} submitting medical text`);

    // Create text-based report entry
    const report = new MedicalReport({
      userId: req.userId,
      filename: `text-report-${Date.now()}`,
      originalName: reportName || 'Medical Text Report',
      mimeType: 'text/plain',
      size: Buffer.byteLength(medicalText, 'utf8'),
      medicalText: medicalText,
      status: 'pending',
      reportType: 'text'
    });

    await report.save();
    console.log(`✅ [TEXT-SUBMIT] Medical text report created: ${report.filename}`);

    return res.status(201).json(
      new ApiResponse(201, {
        id: report._id,
        filename: report.filename,
        originalName: report.originalName,
        status: report.status,
        reportType: report.reportType,
        textLength: medicalText.length,
        createdAt: report.createdAt
      }, 'Medical text submitted successfully')
    );
  });
}

module.exports = new UploadController();