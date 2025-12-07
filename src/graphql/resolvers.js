const {
  register,
  login,
  getUserById
} = require('../services/authService');

const {
  uploadMedicalReport,
  submitMedicalText,
  getAllReports,
  getReportById,
  extractTests,
  extractTestsFromText,
  normalizeTests,
  generateSummary,
  processFullReport,
  processTextReport,
  deleteReport,
  getServiceStatus
} = require('../services/medicalReportService');

const { ApiError } = require('../utils');

const resolvers = {
  Query: {
    getProfile: async (_, args, context) => {
      if (!context.userId) {
        throw new ApiError(401, 'Unauthorized. Please log in.');
      }
      return getUserById(context.userId);
    },

    getAllReports: async (_, args, context) => {
      if (!context.userId) {
        throw new ApiError(401, 'Unauthorized. Please log in.');
      }
      return getAllReports(context.userId);
    },

    getReportById: async (_, { id }, context) => {
      if (!context.userId) {
        throw new ApiError(401, 'Unauthorized. Please log in.');
      }
      return getReportById(id, context.userId);
    },

    getServiceStatus: async () => {
      return getServiceStatus();
    }
  },

  Mutation: {
    register: async (_, { name, email, password }) => {
      const result = await register(name, email, password);
      return result;
    },

    login: async (_, { email, password }) => {
      const result = await login(email, password);
      return result;
    },

    logout: async (_, args, context) => {
      if (!context.userId) {
        throw new ApiError(401, 'Unauthorized. Please log in.');
      }
      console.log(' User logged out');
      return 'Logout successful';
    },

    uploadMedicalReport: async (
      _,
      { filename, originalName, mimeType, size, path },
      context
    ) => {
      if (!context.userId) {
        throw new ApiError(401, 'Unauthorized. Please log in.');
      }
      return uploadMedicalReport(context.userId, filename, originalName, mimeType, size, path);
    },

    submitMedicalText: async (
      _,
      { medicalText, originalName },
      context
    ) => {
      if (!context.userId) {
        throw new ApiError(401, 'Unauthorized. Please log in.');
      }
      return submitMedicalText(context.userId, medicalText, originalName);
    },

    extractTests: async (_, { id }, context) => {
      if (!context.userId) {
        throw new ApiError(401, 'Unauthorized. Please log in.');
      }
      return extractTests(id, context.userId);
    },

    extractTestsFromText: async (_, { id }, context) => {
      if (!context.userId) {
        throw new ApiError(401, 'Unauthorized. Please log in.');
      }
      return extractTestsFromText(id, context.userId);
    },

    normalizeTests: async (_, { id }, context) => {
      if (!context.userId) {
        throw new ApiError(401, 'Unauthorized. Please log in.');
      }
      return normalizeTests(id, context.userId);
    },

    generateSummary: async (_, { id }, context) => {
      if (!context.userId) {
        throw new ApiError(401, 'Unauthorized. Please log in.');
      }
      return generateSummary(id, context.userId);
    },

    processFullReport: async (_, { id }, context) => {
      if (!context.userId) {
        throw new ApiError(401, 'Unauthorized. Please log in.');
      }
      return processFullReport(id, context.userId);
    },

    processTextReport: async (_, { id }, context) => {
      if (!context.userId) {
        throw new ApiError(401, 'Unauthorized. Please log in.');
      }
      return processTextReport(id, context.userId);
    },

    deleteReport: async (_, { id }, context) => {
      if (!context.userId) {
        throw new ApiError(401, 'Unauthorized. Please log in.');
      }
      return deleteReport(id, context.userId);
    }
  }
};

module.exports = resolvers;
