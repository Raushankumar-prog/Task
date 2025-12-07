const { GoogleGenerativeAI } = require('@google/generative-ai');
const fs = require('fs');
const path = require('path');

class ExtractionService {
  constructor() {
    this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });
  }

  /**
   * Convert image URL to format required by Gemini AI
   */
  async urlToGenerativePart(imageUrl, mimeType) {
    try {
      const response = await fetch(imageUrl);
      if (!response.ok) {
        throw new Error(`Failed to fetch image: ${response.statusText}`);
      }
      
      const buffer = await response.arrayBuffer();
      return {
        inlineData: {
          data: Buffer.from(buffer).toString('base64'),
          mimeType: mimeType || 'image/jpeg'
        }
      };
    } catch (error) {
      console.error('Error converting URL to generative part:', error);
      throw error;
    }
  }

  /**
   * Extract medical tests from image file using OCR
   */
  async extractFromImage(filePath, mimeType) {
    try {
      if (!fs.existsSync(filePath)) {
        throw new Error('Medical report file not found');
      }

      const imageData = fs.readFileSync(filePath);
      const imagePart = {
        inlineData: {
          data: imageData.toString('base64'),
          mimeType: mimeType || 'image/jpeg'
        }
      };

      const prompt = `
        Extract all medical test results from this image. Focus on:
        - Test names and their values with units
        - Reference ranges if available
        - Status indicators (Normal, High, Low, etc.)
        
        Return ONLY the raw test data as an array of strings, each containing:
        "TestName Value Unit (Status)" format
        
        If this is not a medical document, return an empty array.
        
        Example format:
        ["Hemoglobin 12.5 g/dL (Normal)", "WBC 8500 /uL (Normal)"]
      `;

      const result = await this.model.generateContent([prompt, imagePart]);
      const response = result.response;
      const text = response.text();

      return this._parseExtractionResponse(text);
    } catch (error) {
      console.error('OCR extraction error:', error);
      throw new Error(`Failed to extract tests from image: ${error.message}`);
    }
  }

  /**
   * Extract medical tests from image URL using OCR
   */
  async extractFromImageUrl(imageUrl, mimeType) {
    try {
      const imagePart = await this.urlToGenerativePart(imageUrl, mimeType);
      
      const prompt = `
        Extract all medical test results from this image. Focus on:
        - Test names and their values with units
        - Reference ranges if available
        - Status indicators (Normal, High, Low, etc.)
        
        Return ONLY the raw test data as an array of strings, each containing:
        "TestName Value Unit (Status)" format
        
        If this is not a medical document, return an empty array.
        
        Example format:
        ["Hemoglobin 12.5 g/dL (Normal)", "WBC 8500 /uL (Normal)"]
      `;

      const result = await this.model.generateContent([prompt, imagePart]);
      const response = result.response;
      const text = response.text();

      return this._parseExtractionResponse(text);
    } catch (error) {
      console.error('URL OCR extraction error:', error);
      throw new Error(`Failed to extract tests from image URL: ${error.message}`);
    }
  }

  /**
   * Extract medical tests from text using AI parsing
   */
  async extractFromText(medicalText) {
    try {
      if (!medicalText || medicalText.trim().length === 0) {
        throw new Error('Medical text is required');
      }

      const prompt = `
        Parse this medical text and extract all test results. Focus on:
        - Test names and their values with units
        - Reference ranges if available  
        - Status indicators (Normal, High, Low, etc.)
        
        Medical Text:
        ${medicalText}
        
        Return ONLY the raw test data as an array of strings, each containing:
        "TestName Value Unit (Status)" format
        
        If this is not medical data, return an empty array.
        
        Example format:
        ["Hemoglobin 12.5 g/dL (Normal)", "WBC 8500 /uL (Normal)"]
      `;

      const result = await this.model.generateContent(prompt);
      const response = result.response;
      const text = response.text();

      return this._parseExtractionResponse(text);
    } catch (error) {
      console.error('Text extraction error:', error);
      throw new Error(`Failed to extract tests from text: ${error.message}`);
    }
  }

  /**
   * Parse AI response and extract test data
   */
  _parseExtractionResponse(responseText) {
    try {
      // Clean the response text
      let cleanText = responseText.trim();
      
      // Try to extract JSON array from response
      const jsonMatch = cleanText.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        const testsArray = JSON.parse(jsonMatch[0]);
        return {
          tests_raw: Array.isArray(testsArray) ? testsArray : [],
          confidence: 0.85
        };
      }

      // Fallback: parse line by line
      const lines = cleanText.split('\n')
        .map(line => line.trim())
        .filter(line => line.length > 0 && !line.startsWith('```'));
      
      return {
        tests_raw: lines,
        confidence: 0.75
      };
    } catch (error) {
      console.error('Error parsing extraction response:', error);
      return {
        tests_raw: [],
        confidence: 0.0
      };
    }
  }

  /**
   * Get service status
   */
  getStatus() {
    return {
      service: 'ExtractionService',
      status: 'operational',
      geminiApiConfigured: !!process.env.GEMINI_API_KEY
    };
  }
}

module.exports = new ExtractionService();