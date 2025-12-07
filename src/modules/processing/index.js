/**
 * Processing Module
 * 
 * This module contains all AI-powered medical report processing services:
 * - Text extraction from images (OCR)
 * - Test data normalization 
 * - Patient-friendly summarization
 * - Complete processing orchestration
 */

module.exports = {
  services: {
    extraction: require('./services/extraction.service'),
    normalization: require('./services/normalization.service'),
    summarization: require('./services/summarization.service'),
    orchestrator: require('./services/processing-orchestrator.service')
  }
};