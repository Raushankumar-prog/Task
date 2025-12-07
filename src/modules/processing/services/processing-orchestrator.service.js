const extractionService = require('./extraction.service');
const normalizationService = require('./normalization.service');
const summarizationService = require('./summarization.service');

class ProcessingOrchestrator {
  constructor() {
    this.extractionService = extractionService;
    this.normalizationService = normalizationService;
    this.summarizationService = summarizationService;
  }

  /**
   * Process complete medical report from image file
   */
  async processImageReport(filePath, mimeType) {
    try {
      console.log('🔄 Starting complete image report processing...');

      // Step 1: Extract tests from image
      const extractionResult = await this.extractionService.extractFromImage(filePath, mimeType);
      console.log(`✅ Extracted ${extractionResult.tests_raw.length} raw tests`);

      return await this._processExtractedData(extractionResult);
    } catch (error) {
      console.error('Image processing error:', error);
      return this._createErrorResponse('Image processing failed', error.message);
    }
  }

  /**
   * Process complete medical report from image URL
   */
  async processImageUrlReport(imageUrl, mimeType) {
    try {
      console.log('🔄 Starting complete image URL report processing...');

      // Step 1: Extract tests from image URL
      const extractionResult = await this.extractionService.extractFromImageUrl(imageUrl, mimeType);
      console.log(`✅ Extracted ${extractionResult.tests_raw.length} raw tests`);

      return await this._processExtractedData(extractionResult);
    } catch (error) {
      console.error('Image URL processing error:', error);
      return this._createErrorResponse('Image URL processing failed', error.message);
    }
  }

  /**
   * Process complete medical report from text
   */
  async processTextReport(medicalText) {
    try {
      console.log('🔄 Starting complete text report processing...');

      // Step 1: Extract tests from text
      const extractionResult = await this.extractionService.extractFromText(medicalText);
      console.log(`✅ Extracted ${extractionResult.tests_raw.length} raw tests`);

      return await this._processExtractedData(extractionResult);
    } catch (error) {
      console.error('Text processing error:', error);
      return this._createErrorResponse('Text processing failed', error.message);
    }
  }

  /**
   * Process extracted data through normalization and summarization
   */
  async _processExtractedData(extractionResult) {
    try {
      const { tests_raw, confidence } = extractionResult;

      if (!tests_raw || tests_raw.length === 0) {
        return this._createErrorResponse('No tests found', 'No medical test data could be extracted from the input');
      }

      // Step 2: Normalize tests
      console.log('🔄 Normalizing test data...');
      const normalizationResult = await this.normalizationService.normalizeTests(tests_raw);
      console.log(`✅ Normalized ${normalizationResult.tests.length} tests`);

      // Validate normalization didn't hallucinate tests
      if (normalizationResult.tests.length > tests_raw.length) {
        return this._createErrorResponse('hallucination_detected', 'AI generated more tests than provided in input');
      }

      // Step 3: Generate summary
      console.log('🔄 Generating patient summary...');
      const summaryResult = await this.summarizationService.generateSummary(normalizationResult.tests);
      console.log('✅ Generated patient-friendly summary');

      // Validate summary result before returning
      const validatedSummary = this._validateSummaryResult(summaryResult);

      // Return complete processed result
      return {
        tests: normalizationResult.tests,
        summary: validatedSummary.summary,
        explanations: validatedSummary.explanations,
        status: 'ok',
        _metadata: {
          tests_raw: tests_raw,
          extraction_confidence: confidence,
          normalization_confidence: normalizationResult.normalization_confidence,
          total_tests: normalizationResult.tests.length
        }
      };
    } catch (error) {
      console.error('Processing pipeline error:', error);
      return this._createErrorResponse('processing_failed', error.message);
    }
  }

  /**
   * Validate and clean summary result to prevent MongoDB validation errors
   */
  _validateSummaryResult(summaryResult) {
    try {
      // Ensure summary is a string
      let summary = summaryResult.summary || '';
      if (typeof summary !== 'string') {
        summary = String(summary);
      }

      // Ensure explanations is an array of strings
      let explanations = summaryResult.explanations || [];
      
      if (!Array.isArray(explanations)) {
        explanations = [String(explanations)];
      }

      // Convert all items to strings and filter out invalid entries
      explanations = explanations
        .map(exp => {
          if (typeof exp === 'string') {
            return exp.trim();
          } else if (typeof exp === 'object') {
            // Handle object responses by extracting meaningful text
            if (exp.explanation) return String(exp.explanation).trim();
            if (exp.text) return String(exp.text).trim();
            return JSON.stringify(exp); // Last resort
          }
          return String(exp).trim();
        })
        .filter(exp => exp.length > 0 && exp.length < 500) // Filter out empty and overly long strings
        .slice(0, 5); // Limit to 5 explanations max

      console.log(`📝 [VALIDATION] Summary: ${summary.substring(0, 100)}...`);
      console.log(`📝 [VALIDATION] Explanations count: ${explanations.length}`);

      return {
        summary: summary,
        explanations: explanations
      };
    } catch (error) {
      console.error('❌ [VALIDATION] Summary validation error:', error);
      
      // Return safe fallback
      return {
        summary: 'Your medical report has been processed successfully. Please consult your healthcare provider for detailed interpretation.',
        explanations: [
          'Test results have been analyzed',
          'Please discuss results with your doctor'
        ]
      };
    }
  }

  /**
   * Create standardized error response
   */
  _createErrorResponse(status, reason) {
    return {
      tests: [],
      summary: '',
      explanations: [],
      status: status,
      reason: reason,
      _metadata: {
        tests_raw: [],
        extraction_confidence: 0.0,
        normalization_confidence: 0.0,
        total_tests: 0
      }
    };
  }

  /**
   * Get processing service status
   */
  getStatus() {
    return {
      orchestrator: 'ProcessingOrchestrator',
      status: 'operational',
      services: {
        extraction: this.extractionService.getStatus(),
        normalization: this.normalizationService.getStatus(),
        summarization: this.summarizationService.getStatus()
      }
    };
  }

  /**
   * Individual step methods for step-by-step processing
   */
  async extractTests(filePath, mimeType) {
    return await this.extractionService.extractFromImage(filePath, mimeType);
  }

  async extractTestsFromUrl(imageUrl, mimeType) {
    return await this.extractionService.extractFromImageUrl(imageUrl, mimeType);
  }

  async extractTestsFromText(medicalText) {
    return await this.extractionService.extractFromText(medicalText);
  }

  async normalizeTests(testsRaw) {
    return await this.normalizationService.normalizeTests(testsRaw);
  }

  async generateSummary(tests) {
    return await this.summarizationService.generateSummary(tests);
  }
}

module.exports = new ProcessingOrchestrator();