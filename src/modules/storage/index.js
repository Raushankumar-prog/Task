/**
 * Storage Module
 * 
 * This module handles all file storage operations:
 * - Cloudinary cloud storage integration
 * - File upload and deletion
 * - Image optimization and transformations
 */

module.exports = {
  services: {
    cloudinary: require('./services/cloudinary.service')
  }
};