/**
 * Medical Reports Module
 * 
 * This module handles all medical report related functionality including:
 * - File uploads (images and text)
 * - Step-by-step processing (extract, normalize, summarize)
 * - Complete processing workflows
 * - Report management (CRUD operations)
 */

module.exports = {
  controllers: {
    upload: require('./controllers/upload.controller'),
    processing: require('./controllers/processing.controller'),
    completeProcessing: require('./controllers/complete-processing.controller'),
    reportManagement: require('./controllers/report-management.controller')
  },
  services: {
    report: require('./services/report.service')
  }
};