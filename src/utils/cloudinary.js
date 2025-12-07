const cloudinary = require('cloudinary').v2;
const fs = require('fs');

// Configure Cloudinary using environment variable
cloudinary.config(process.env.CLOUDINARY_URL);

/**
 * Upload file to Cloudinary and remove local file
 */
const uploadOnCloudinary = async (localFilePath) => {
  try {
    if (!localFilePath) {
      return null;
    }

    const response = await cloudinary.uploader.upload(localFilePath, {
      resource_type: 'auto',
    });

    // Remove local file after successful upload
    fs.unlinkSync(localFilePath);

    return response;
  } catch (error) {
    // Clean up local file even if upload fails
    if (fs.existsSync(localFilePath)) {
      fs.unlinkSync(localFilePath);
    }
    return null;
  }
};

/**
 * Delete file from Cloudinary using public ID
 */
const deleteFromCloudinary = async (publicId) => {
  try {
    if (!publicId) {
      return null;
    }

    const response = await cloudinary.uploader.destroy(publicId);
    console.log(`🗑️ [CLOUDINARY] File deleted: ${publicId}`);

    return response;
  } catch (error) {
    console.log(`❌ [CLOUDINARY] Delete error for ${publicId}:`, error.message);
    return null;
  }
};

module.exports = { 
  uploadOnCloudinary, 
  deleteFromCloudinary 
};





