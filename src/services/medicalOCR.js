const { GoogleGenerativeAI } = require('@google/generative-ai');
const fs = require('fs');
const path = require('path');
const axios = require('axios');

class MedicalOCRService {
  constructor() {
    // Initialize Gemini AI with API key from environment
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn('GEMINI_API_KEY not found in environment variables. OCR will use mock data.');
      this.genAI = null;
    } else {
      this.genAI = new GoogleGenerativeAI(apiKey);
    }
  }

  // Convert image file to base64 format for Gemini
  fileToGenerativePart(filePath, mimeType) {
    return {
      inlineData: {
        data: Buffer.from(fs.readFileSync(filePath)).toString('base64'),
        mimeType,
      },
    };
  }

  // Convert cloudinary URL to base64 format for Gemini
  async urlToGenerativePart(imageUrl, mimeType) {
    try {
      const response = await axios.get(imageUrl, {
        responseType: 'arraybuffer'
      });
      return {
        inlineData: {
          data: Buffer.from(response.data).toString('base64'),
          mimeType,
        },
      };
    } catch (error) {
      throw new Error(`Failed to fetch image from URL: ${error.message}`);
    }
  }

  // STEP 1: OCR/Text Extraction
  async extractTests(filePath, mimeType) {
    try {
      if (!this.genAI) {
        console.log(' Using mock OCR data (no API key configured)');
        return this.getMockOCRData();
      }

      if (!fs.existsSync(filePath)) {
        throw new Error('Medical report file not found');
      }

      console.log(' Step 1: Extracting tests from medical report...');

      const model = this.genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });

      const prompt = `
You are a medical OCR system. Extract test names, values, units, and status from this medical report.

CRITICAL INSTRUCTIONS:
1. Extract ONLY tests that are clearly visible in the image/text
2. Fix minor OCR typos (e.g., "Hemglobin" -> "Hemoglobin", "Hgh" -> "High")
3. Do NOT add any tests that are not present in the input
4. Format each test as: "TestName value unit (status)"
5. Make sure that if the input text is empty or u dont get any relavent data regarding a medical report 
      your output should be saying this is not a  medical document 
      you should provide this error in the final json respond keeping it balnk and proving this info in the validatiuon portion 

Return JSON in this exact format:
{
  "tests_raw": [
    
  ],
  "confidence": 0.80
}

Confidence should be between 0 and 1 based on image quality and clarity.
`;

      const imagePart = this.fileToGenerativePart(filePath, mimeType);
      const result = await model.generateContent([prompt, imagePart]);
      const response = await result.response;
      const text = response.text();

      console.log(' Gemini AI OCR Response:', text);

      const extractedData = this.parseOCRResponse(text);
      console.log(' Step 1 Complete - Extracted tests:', extractedData);

      return extractedData;

    } catch (error) {
      console.error(' OCR Extraction Error:', error.message);
      return this.getMockOCRData();
    }
  }

  // STEP 1: Extract tests from Cloudinary URL
  async extractTestsFromUrl(imageUrl, mimeType) {
    try {
      if (!this.genAI) {
        console.log(' Using mock OCR data (no API key configured)');
        return this.getMockOCRData();
      }

      console.log(' Step 1: Extracting tests from cloudinary URL...');

      const model = this.genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });

      const prompt = `
You are a medical OCR system. Extract test names, values, units, and status from this medical report.

CRITICAL INSTRUCTIONS:
1. Extract ONLY tests that are clearly visible in the image/text
2. Fix minor OCR typos (e.g., "Hemglobin" -> "Hemoglobin", "Hgh" -> "High")
3. Do NOT add any tests that are not present in the input
4. Format each test as: "TestName value unit (status)"
5. Make sure that if the input text is empty or u dont get any relavent data regarding a medical report 
      your output should be saying this is not a  medical document 
      you should provide this error in the final json respond keeping it balnk and proving this info in the validatiuon portion 

Return JSON in this exact format:
{
  "tests_raw": [
    
  ],
  "confidence": 0.80
}

Confidence should be between 0 and 1 based on image quality and clarity.
`;

      const imagePart = await this.urlToGenerativePart(imageUrl, mimeType);
      const result = await model.generateContent([prompt, imagePart]);
      const response = await result.response;
      const text = response.text();

      console.log(' Gemini AI OCR Response (from URL):', text);

      const extractedData = this.parseOCRResponse(text);
      console.log(' Step 1 Complete - Extracted tests from URL:', extractedData);

      return extractedData;

    } catch (error) {
      console.error('❌ OCR Extraction Error (URL):', error.message);
      return this.getMockOCRData();
    }
  }

  // STEP 1: Extract tests from direct text input (TEXT-BASED)
  async extractTestsFromText(medicalText) {
    try {
      if (!this.genAI) {
        console.log('📝 Using mock data for text processing (no API key configured)');
        return this.getMockOCRData();
      }

      console.log('📝 Step 1: Extracting tests from direct text input...');

      const model = this.genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });

      const prompt = `
You are a medical text processing system. Extract test names, values, units, and status from this medical report text.

Medical Text Input:
${medicalText}

CRITICAL INSTRUCTIONS:
1. Extract ONLY tests that are clearly present in the text
2. Fix minor typing errors (e.g., "Hemglobin" -> "Hemoglobin", "Hgh" -> "High")
3. Do NOT add any tests that are not present in the input
4. Format each test as: "TestName value unit (status)"
5. If the input text is empty or doesn't contain relevant medical report data:
   - Return empty tests_raw array
   - Set confidence to 0
   - This indicates it's not a valid medical document

Return JSON in this exact format:
{
  "tests_raw": [
    "Hemoglobin 12.5 g/dL (Normal)",
    "WBC 8500 /uL (Normal)"
  ],
  "confidence": 0.85
}

Confidence should be between 0 and 1 based on text clarity and medical relevance.
`;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      console.log('🎯 Gemini AI Text Processing Response:', text);

      const extractedData = this.parseOCRResponse(text);
      console.log('✅ Step 1 Complete - Extracted tests from text:', extractedData);

      return extractedData;

    } catch (error) {
      console.error('❌ Text Processing Error:', error.message);
      return this.getMockOCRData();
    }
  }

  // STEP 2: Normalize Tests JSON
  async normalizeTests(testsRaw) {
    try {
      if (!this.genAI) {
        console.log(' Using mock normalization (no API key configured)');
        return this.getMockNormalizedData(testsRaw);
      }

      console.log(' Step 2: Normalizing tests...');

      const model = this.genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });

      const prompt = `
You are a medical data normalization system. Standardize the following test data.

Input tests:
${JSON.stringify(testsRaw, null, 2)}

CRITICAL INSTRUCTIONS:
1. Use standard medical test names (e.g., "Hemoglobin", "WBC", "RBC")
2. Convert values to numbers
3. Standardize units (e.g., "g/dL", "/uL", "mg/dL")
4. Set status: "low", "normal", or "high"
5. Provide typical reference ranges
6. Do NOT add tests not present in the input
7. Do NOT hallucinate or invent data

Return JSON in this exact format:
{
  "tests": [
    {
      "name": "Hemoglobin",
      "value": 10.2,
      "unit": "g/dL",
      "status": "low",
      "ref_range": {
        "low": 12.0,
        "high": 15.0
      }
    },
    {
      "name": "WBC",
      "value": 11200,
      "unit": "/uL",
      "status": "high",
      "ref_range": {
        "low": 4000,
        "high": 11000
      }
    }
  ],
  "normalization_confidence": 0.84
}

Confidence should be between 0 and 1.
`;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      console.log('🎯 Gemini AI Normalization Response:', text);

      const normalizedData = this.parseNormalizationResponse(text, testsRaw);
      console.log('✅ Step 2 Complete - Normalized tests:', normalizedData);

      return normalizedData;

    } catch (error) {
      console.error('❌ Normalization Error:', error.message);
      return this.getMockNormalizedData(testsRaw);
    }
  }

  // STEP 3: Patient-Friendly Summary
  async generateSummary(tests) {
    try {
      if (!this.genAI) {
        console.log('🤖 Using mock summary (no API key configured)');
        return this.getMockSummary(tests);
      }

      console.log('🔍 Step 3: Generating patient-friendly summary...');

      const model = this.genAI.getGenerativeModel({ model: 'gemini-2.0-flash-latest' });


      const prompt = `
You are a medical communication expert. Generate a patient-friendly summary for these test results.

Tests:
${JSON.stringify(tests, null, 2)}

CRITICAL INSTRUCTIONS:
1. Write in simple, plain language
2. Do NOT diagnose or give medical advice
3. Explain what the abnormal values might indicate in general terms
4. Use phrases like "may relate to", "can occur with", "might indicate"
5. Keep explanations brief and non-alarming
6. Focus only on tests marked as "low" or "high"

Return JSON in this exact format:
{
  "summary": "Low hemoglobin and high white blood cell count.",
  "explanations": [
    "Low hemoglobin may relate to anemia.",
    "High WBC can occur with infections."
  ]
}
`;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      console.log('🎯 Gemini AI Summary Response:', text);

      const summaryData = this.parseSummaryResponse(text, tests);
      console.log('✅ Step 3 Complete - Patient-friendly summary:', summaryData);

      return summaryData;

    } catch (error) {
      console.error('❌ Summary Generation Error:', error.message);
      return this.getMockSummary(tests);
    }
  }

  // STEP 4: Process Complete Medical Report (all steps)
  async processMedicalReport(filePath, mimeType) {
    try {
      console.log('🏥 Processing Medical Report - Full Pipeline');

      // Step 1: OCR/Text Extraction
      const ocrData = await this.extractTests(filePath, mimeType);
      
      // Guardrail: Check if any tests were extracted
      if (!ocrData.tests_raw || ocrData.tests_raw.length === 0) {
        return {
          status: 'unprocessed',
          reason: 'No tests found in the medical report'
        };
      }

      // Step 2: Normalize Tests
      const normalizedData = await this.normalizeTests(ocrData.tests_raw);
      
      // Guardrail: Validate no hallucinated tests
      const inputTestCount = ocrData.tests_raw.length;
      const outputTestCount = normalizedData.tests.length;
      
      if (outputTestCount > inputTestCount) {
        return {
          status: 'unprocessed',
          reason: 'hallucinated tests not present in input'
        };
      }

      // Step 3: Generate Patient-Friendly Summary
      const summaryData = await this.generateSummary(normalizedData.tests);

      // Step 4: Final Output
      const finalOutput = {
        tests: normalizedData.tests,
        summary: summaryData.summary,
        explanations: summaryData.explanations,
        status: 'ok',
        // Include intermediate data for debugging
        _metadata: {
          tests_raw: ocrData.tests_raw,
          ocr_confidence: ocrData.confidence,
          normalization_confidence: normalizedData.normalization_confidence
        }
      };

      console.log('✅ Medical Report Processing Complete');
      return finalOutput;

    } catch (error) {
      console.error('❌ Medical Report Processing Error:', error.message);
      return {
        status: 'error',
        reason: error.message
      };
    }
  }

  // STEP 4: Process Complete Medical Report from Cloudinary URL (all steps)
  async processMedicalReportFromUrl(imageUrl, mimeType) {
    try {
      console.log('🏥 Processing Medical Report from URL - Full Pipeline');

      // Step 1: OCR/Text Extraction from URL
      const ocrData = await this.extractTestsFromUrl(imageUrl, mimeType);
      
      // Guardrail: Check if any tests were extracted
      if (!ocrData.tests_raw || ocrData.tests_raw.length === 0) {
        return {
          status: 'unprocessed',
          reason: 'No tests found in the medical report'
        };
      }

      // Step 2: Normalize Tests
      const normalizedData = await this.normalizeTests(ocrData.tests_raw);
      
      // Guardrail: Validate no hallucinated tests
      const inputTestCount = ocrData.tests_raw.length;
      const outputTestCount = normalizedData.tests.length;
      
      if (outputTestCount > inputTestCount) {
        return {
          status: 'unprocessed',
          reason: 'hallucinated tests not present in input'
        };
      }

      // Step 3: Generate Patient-Friendly Summary
      const summaryData = await this.generateSummary(normalizedData.tests);

      // Step 4: Final Output
      const finalOutput = {
        tests: normalizedData.tests,
        summary: summaryData.summary,
        explanations: summaryData.explanations,
        status: 'ok',
        // Include intermediate data for debugging
        _metadata: {
          tests_raw: ocrData.tests_raw,
          ocr_confidence: ocrData.confidence,
          normalization_confidence: normalizedData.normalization_confidence
        }
      };

      console.log('✅ Medical Report Processing from URL Complete');
      return finalOutput;

    } catch (error) {
      console.error('❌ Medical Report Processing from URL Error:', error.message);
      return {
        status: 'error',
        reason: error.message
      };
    }
  }

  // STEP 4: Process Medical Report from Text Input (TEXT-BASED - all steps)
  async processTextMedicalReport(medicalText) {
    try {
      console.log('📝 Processing Medical Report from Text Input - Full Pipeline');

      // Step 1: Extract tests from text (no OCR needed)
      const extractedData = await this.extractTestsFromText(medicalText);
      
      // Guardrail: Check if any tests were extracted
      if (!extractedData.tests_raw || extractedData.tests_raw.length === 0) {
        return {
          status: 'unprocessed',
          reason: 'No tests found in the medical text input'
        };
      }

      // Step 2: Normalize Tests
      const normalizedData = await this.normalizeTests(extractedData.tests_raw);
      
      // Guardrail: Validate no hallucinated tests
      const inputTestCount = extractedData.tests_raw.length;
      const outputTestCount = normalizedData.tests.length;
      
      if (outputTestCount > inputTestCount) {
        return {
          status: 'unprocessed',
          reason: 'hallucinated tests not present in input'
        };
      }

      // Step 3: Generate Patient-Friendly Summary
      const summaryData = await this.generateSummary(normalizedData.tests);

      // Step 4: Final Output
      const finalOutput = {
        tests: normalizedData.tests,
        summary: summaryData.summary,
        explanations: summaryData.explanations,
        status: 'ok',
        // Include intermediate data for debugging
        _metadata: {
          tests_raw: extractedData.tests_raw,
          text_confidence: extractedData.confidence,
          normalization_confidence: normalizedData.normalization_confidence
        }
      };

      console.log('✅ Text-based Medical Report Processing Complete');
      return finalOutput;

    } catch (error) {
      console.error('❌ Text-based Medical Report Processing Error:', error.message);
      return {
        status: 'error',
        reason: error.message
      };
    }
  }

  // Parse OCR response
  parseOCRResponse(responseText) {
    try {
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          tests_raw: Array.isArray(parsed.tests_raw) ? parsed.tests_raw : [],
          confidence: parsed.confidence || 0.5
        };
      }
    } catch (parseError) {
      console.error('❌ Error parsing OCR response:', parseError.message);
    }
    return this.getMockOCRData();
  }

  // Parse normalization response
  parseNormalizationResponse(responseText, originalTests) {
    try {
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        
        // Guardrail: Ensure we don't have more tests than input
        const tests = Array.isArray(parsed.tests) ? parsed.tests : [];
        if (tests.length > originalTests.length) {
          console.warn('⚠️ Detected hallucinated tests, trimming to input count');
          return {
            tests: tests.slice(0, originalTests.length),
            normalization_confidence: 0.5
          };
        }
        
        return {
          tests: tests,
          normalization_confidence: parsed.normalization_confidence || 0.5
        };
      }
    } catch (parseError) {
      console.error('❌ Error parsing normalization response:', parseError.message);
    }
    return this.getMockNormalizedData(originalTests);
  }

  // Parse summary response
  parseSummaryResponse(responseText, tests) {
    try {
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          summary: parsed.summary || 'Test results processed.',
          explanations: Array.isArray(parsed.explanations) ? parsed.explanations : []
        };
      }
    } catch (parseError) {
      console.error('❌ Error parsing summary response:', parseError.message);
    }
    return this.getMockSummary(tests);
  }

  // Mock data generators for testing without API key
  getMockOCRData() {
    return {
      tests_raw: [
        "Hemoglobin 10.2 g/dL (Low)",
        "WBC 11200 /uL (High)"
      ],
      confidence: 0.80
    };
  }

  getMockNormalizedData(testsRaw) {
    return {
      tests: [
        {
          name: "Hemoglobin",
          value: 10.2,
          unit: "g/dL",
          status: "low",
          ref_range: {
            low: 12.0,
            high: 15.0
          }
        },
        {
          name: "WBC",
          value: 11200,
          unit: "/uL",
          status: "high",
          ref_range: {
            low: 4000,
            high: 11000
          }
        }
      ],
      normalization_confidence: 0.84
    };
  }

  getMockSummary(tests) {
    const abnormalTests = tests.filter(t => t.status !== 'normal');
    const summaryParts = abnormalTests.map(t => `${t.status} ${t.name.toLowerCase()}`);
    
    return {
      summary: summaryParts.length > 0 
        ? `${summaryParts.join(' and ')}.`.replace(/^./, str => str.toUpperCase())
        : "All test results appear within normal ranges.",
      explanations: abnormalTests.map(t => {
        if (t.status === 'low') {
          return `Low ${t.name} may relate to various conditions and should be discussed with your doctor.`;
        } else if (t.status === 'high') {
          return `High ${t.name} can occur with various conditions and should be discussed with your doctor.`;
        }
        return '';
      }).filter(e => e)
    };
  }

  // Health check method
  isConfigured() {
    return this.genAI !== null;
  }

  // Get configuration status
  getStatus() {
    return {
      configured: this.isConfigured(),
      service: this.isConfigured() ? 'Gemini AI' : 'Mock OCR',
      model: this.isConfigured() ? 'gemini-2.0-flash-lite' : 'mock-data-generator'
    };
  }
}

module.exports = new MedicalOCRService();
