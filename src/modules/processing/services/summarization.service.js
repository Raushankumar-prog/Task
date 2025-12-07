const { GoogleGenerativeAI } = require('@google/generative-ai');

class SummarizationService {
  constructor() {
    this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
  }

  /**
   * Generate patient-friendly summary from normalized test data
   */
  async generateSummary(tests) {
    try {
      if (!tests || tests.length === 0) {
        throw new Error('Normalized test data is required for summary generation');
      }

      const testsInfo = tests.map(test => 
        `${test.name}: ${test.value} ${test.unit} (${test.status})`
      ).join('\n');

      const prompt = `
        Create a patient-friendly summary of these medical test results:
        
        ${testsInfo}
        
        Return ONLY a JSON object with this EXACT structure:
        {
          "summary": "comprehensive but easy-to-understand overview in simple language",
          "explanations": [
            "Brief explanation about first important test",
            "Brief explanation about second important test",
            "Brief explanation about third important test"
          ]
        }
        
        IMPORTANT RULES:
        - explanations must be an array of simple strings only
        - Each string should be 1-2 sentences maximum
        - Use simple, non-medical language
        - Focus on what results mean for health
        - Do NOT include test names in explanations
        - Do NOT return objects or complex structures
        - Maximum 5 explanations
      `;

      const result = await this.model.generateContent(prompt);
      const response = result.response;
      const text = response.text();

      return this._parseSummaryResponse(text);
    } catch (error) {
      console.error('Summary generation error:', error);
      throw new Error(`Failed to generate summary: ${error.message}`);
    }
  }

  /**
   * Generate detailed explanations for specific test results
   */
  async generateTestExplanations(tests) {
    try {
      const explanations = [];
      
      for (const test of tests) {
        const explanation = await this._explainSingleTest(test);
        if (explanation) {
          explanations.push(explanation);
        }
      }

      return explanations;
    } catch (error) {
      console.error('Test explanations error:', error);
      throw new Error(`Failed to generate test explanations: ${error.message}`);
    }
  }

  /**
   * Parse AI response for summary data
   */
  _parseSummaryResponse(responseText) {
    try {
      const cleanText = responseText.trim();
      
      // Remove any markdown code blocks
      let jsonText = cleanText.replace(/```json/g, '').replace(/```/g, '').trim();
      
      // Extract JSON from response
      const jsonMatch = jsonText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        console.error('No JSON found in response:', cleanText);
        throw new Error('No valid JSON found in summary response');
      }

      const summaryData = JSON.parse(jsonMatch[0]);
      
      // Validate structure
      if (!summaryData.summary) {
        throw new Error('Missing summary in response');
      }
      
      if (!summaryData.explanations) {
        throw new Error('Missing explanations in response');
      }

      // Ensure explanations is an array of strings
      let explanations = summaryData.explanations;
      
      if (!Array.isArray(explanations)) {
        explanations = [String(explanations)];
      }
      
      // Convert all explanations to strings and filter out empty ones
      explanations = explanations
        .map(exp => String(exp).trim())
        .filter(exp => exp.length > 0);
      
      // Limit to maximum 5 explanations
      if (explanations.length > 5) {
        explanations = explanations.slice(0, 5);
      }

      return {
        summary: String(summaryData.summary).trim(),
        explanations: explanations
      };
    } catch (error) {
      console.error('Error parsing summary response:', error);
      console.error('Raw response text:', responseText);
      
      // Fallback response if parsing fails
      return {
        summary: 'Your test results have been processed. Please consult with your healthcare provider for detailed interpretation.',
        explanations: [
          'Some test values are within normal ranges',
          'Any abnormal values should be reviewed with your doctor'
        ]
      };
    }
  }

  /**
   * Generate explanation for a single test
   */
  async _explainSingleTest(test) {
    try {
      const prompt = `
        Explain this medical test result in simple terms:
        
        Test: ${test.name}
        Value: ${test.value} ${test.unit}
        Status: ${test.status}
        Reference Range: ${test.ref_range ? `${test.ref_range.low}-${test.ref_range.high}` : 'N/A'}
        
        Provide a brief, patient-friendly explanation (1-2 sentences) about:
        - What this test measures
        - What the result means for health
        - Any actions needed (if abnormal)
      `;

      const result = await this.model.generateContent(prompt);
      const response = result.response;
      return response.text().trim();
    } catch (error) {
      console.error(`Error explaining test ${test.name}:`, error);
      return `${test.name}: ${test.value} ${test.unit} - Status: ${test.status}`;
    }
  }

  /**
   * Generate health insights based on test patterns
   */
  generateHealthInsights(tests) {
    const insights = [];
    const normalTests = tests.filter(t => t.status.toLowerCase() === 'normal');
    const abnormalTests = tests.filter(t => t.status.toLowerCase() !== 'normal');

    if (normalTests.length === tests.length) {
      insights.push('All your test results are within normal ranges, indicating good health.');
    }

    if (abnormalTests.length > 0) {
      insights.push(`${abnormalTests.length} test(s) show values outside normal ranges and may need attention.`);
    }

    // Add specific insights based on test types
    const bloodTests = tests.filter(t => 
      ['hemoglobin', 'hematocrit', 'wbc', 'rbc'].some(type => 
        t.name.toLowerCase().includes(type)
      )
    );

    if (bloodTests.length > 0) {
      insights.push('Your blood work provides insights into your overall health and organ function.');
    }

    return insights;
  }

  /**
   * Get service status
   */
  getStatus() {
    return {
      service: 'SummarizationService',
      status: 'operational',
      geminiApiConfigured: !!process.env.GEMINI_API_KEY
    };
  }
}

module.exports = new SummarizationService();