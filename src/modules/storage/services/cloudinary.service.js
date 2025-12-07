const { uploadOnCloudinary, deleteFromCloudinary } = require('../../../utils/cloudinary');
const { ApiError } = require('../../../utils');

class CloudinaryService {
  /**
   * Upload image to Cloudinary cloud storage
   */
  async uploadImage(localFilePath) {
    if (!localFilePath) {
      throw new ApiError(400, 'File path is required for upload');
    }

    console.log(`📤 [CLOUDINARY] Uploading to Cloudinary: ${localFilePath}`);
    
    const cloudinaryResponse = await uploadOnCloudinary(localFilePath);
    
    if (!cloudinaryResponse) {
      throw new ApiError(500, 'Failed to upload image to Cloudinary');
    }

    console.log(`☁️ [CLOUDINARY] Upload successful: ${cloudinaryResponse.secure_url}`);
    
    return {
      url: cloudinaryResponse.secure_url,
      publicId: cloudinaryResponse.public_id,
      format: cloudinaryResponse.format,
      width: cloudinaryResponse.width,
      height: cloudinaryResponse.height,
      bytes: cloudinaryResponse.bytes
    };
  }

  /**
   * Delete image from Cloudinary cloud storage
   */
  async deleteImage(publicId) {
    if (!publicId) {
      throw new ApiError(400, 'Public ID is required for deletion');
    }

    try {
      console.log(`🗑️ [CLOUDINARY] Deleting from Cloudinary: ${publicId}`);
      const result = await deleteFromCloudinary(publicId);
      
      if (!result || result.result !== 'ok') {
        throw new ApiError(500, 'Failed to delete image from Cloudinary');
      }
      
      console.log(`✅ [CLOUDINARY] Successfully deleted: ${publicId}`);
      return result;
    } catch (error) {
      console.error(`❌ [CLOUDINARY] Delete error for ${publicId}:`, error.message);
      throw new ApiError(500, 'Failed to delete image from Cloudinary');
    }
  }

  /**
   * Generate optimized image URL with transformations
   */
  getOptimizedUrl(publicId, options = {}) {
    const { 
      width = 800, 
      height = 600, 
      quality = 'auto', 
      format = 'auto' 
    } = options;
    
    const baseUrl = process.env.CLOUDINARY_BASE_URL || 'https://res.cloudinary.com/diyyoblyj/image/upload';
    
    return `${baseUrl}/w_${width},h_${height},q_${quality},f_${format}/${publicId}`;
  }

  /**
   * Get service health status
   */
  getStatus() {
    return {
      service: 'CloudinaryService',
      status: 'operational',
      cloudinaryConfigured: !!process.env.CLOUDINARY_URL
    };
  }
}

module.exports = new CloudinaryService();