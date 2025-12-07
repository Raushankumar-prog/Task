const { GoogleGenerativeAI } = require('@google/generative-ai');

class NormalizationService {
  constructor() {
    this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
  }

  /**
   * Normalize raw test data into structured format
   */
  async normalizeTests(testsRaw) {
    try {
      if (!testsRaw || testsRaw.length === 0) {
        throw new Error('Raw test data is required for normalization');
      }

      const prompt = `
        Normalize these medical test results into a structured format.
        
        Raw Tests:
        ${testsRaw.map((test, index) => `${index + 1}. ${test}`).join('\n')}
        
        Return a JSON object with this exact structure:
        {
          "tests": [
            {
              "name": "standardized test name",
              "value": numeric_value,
              "unit": "unit_of_measurement",
              "status": "normal|high|low|critical",
              "ref_range": {
                "low": numeric_low_value,
                "high": numeric_high_value
              },
              "interpretation": "brief explanation for patient"
            }
          ],
          "normalization_confidence": 0.95
        }
        
        Guidelines:
        - Extract only numeric values for "value" field
        - Use standard medical test names
        - Determine status based on reference ranges
        - Provide patient-friendly interpretations
        - Only include tests that have clear numeric values
        - Do NOT create new tests not present in input
      `;

      const result = await this.model.generateContent(prompt);
      const response = result.response;
      const text = response.text();

      return this._parseNormalizationResponse(text, testsRaw.length);
    } catch (error) {
      console.error('Normalization error:', error);
      throw new Error(`Failed to normalize tests: ${error.message}`);
    }
  }

  /**
   * Parse AI response for normalized test data
   */
  _parseNormalizationResponse(responseText, inputTestCount) {
    try {
      const cleanText = responseText.trim();
      
      // Extract JSON from response
      const jsonMatch = cleanText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No valid JSON found in normalization response');
      }

      const normalizedData = JSON.parse(jsonMatch[0]);
      
      // Validate structure
      if (!normalizedData.tests || !Array.isArray(normalizedData.tests)) {
        throw new Error('Invalid normalization response structure');
      }

      // Prevent hallucination by checking test count
      const outputTestCount = normalizedData.tests.length;
      if (outputTestCount > inputTestCount) {
        console.warn(`Possible hallucination detected: ${outputTestCount} output tests > ${inputTestCount} input tests`);
        throw new Error('AI generated more tests than provided in input');
      }

      // Validate each test object
      normalizedData.tests.forEach((test, index) => {
        if (!this._isValidTestObject(test)) {
          console.warn(`Invalid test object at index ${index}:`, test);
        }
      });

      return {
        tests: normalizedData.tests,
        normalization_confidence: normalizedData.normalization_confidence || 0.80
      };
    } catch (error) {
      console.error('Error parsing normalization response:', error);
      throw new Error(`Failed to parse normalization results: ${error.message}`);
    }
  }

  /**
   * Validate test object structure
   */
  _isValidTestObject(test) {
    const required = ['name', 'value', 'unit', 'status'];
    return required.every(field => test.hasOwnProperty(field)) &&
           typeof test.value === 'number' &&
           typeof test.name === 'string' &&
           typeof test.unit === 'string' &&
           ['normal', 'high', 'low', 'critical'].includes(test.status.toLowerCase());
  }

  /**
   * Get reference ranges for common medical tests
   */
  getStandardReferenceRanges() {
    return {
      'hemoglobin': { low: 12.0, high: 15.5, unit: 'g/dL' },
      'hematocrit': { low: 36.0, high: 46.0, unit: '%' },
      'wbc': { low: 4000, high: 11000, unit: '/uL' },
      'rbc': { low: 4.2, high: 5.4, unit: 'million/uL' },
      'platelets': { low: 150000, high: 450000, unit: '/uL' },
      'glucose': { low: 70, high: 100, unit: 'mg/dL' },
      'cholesterol': { low: 0, high: 200, unit: 'mg/dL' },
      'hdl': { low: 40, high: 100, unit: 'mg/dL' },
      'ldl': { low: 0, high: 100, unit: 'mg/dL' },
      'triglycerides': { low: 0, high: 150, unit: 'mg/dL' }
    };
  }

  /**
   * Get service status
   */
  getStatus() {
    return {
      service: 'NormalizationService',
      status: 'operational',
      geminiApiConfigured: !!process.env.GEMINI_API_KEY,
      standardReferenceRanges: Object.keys(this.getStandardReferenceRanges()).length
    };
  }
}

module.exports = new NormalizationService();