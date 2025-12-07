const { gql } = require('apollo-server-express');

const typeDefs = gql`
  type User {
    id: ID!
    name: String!
    email: String!
    createdAt: String!
    updatedAt: String!
  }

  type AuthPayload {
    token: String!
    user: User!
  }

  type RefRange {
    low: Float
    high: Float
  }

  type Test {
    id: ID!
    name: String!
    value: Float!
    unit: String!
    status: String!
    refRange: RefRange
  }

  type MedicalReport {
    id: ID!
    userId: String!
    filename: String!
    originalName: String!
    mimeType: String!
    size: Int!
    path: String
    cloudinaryUrl: String
    cloudinaryPublicId: String
    medicalText: String
    reportType: String!
    testsRaw: [String!]!
    ocrConfidence: Float!
    tests: [Test!]!
    normalizationConfidence: Float!
    summary: String!
    explanations: [String!]!
    status: String!
    errorReason: String
    processed: Boolean!
    createdAt: String!
    updatedAt: String!
  }

  type ServiceStatus {
    status: String!
    message: String!
    timestamp: String!
  }

  type DeleteResponse {
    success: Boolean!
    message: String!
  }

  type Query {
    getProfile: User!
    getAllReports: [MedicalReport!]!
    getReportById(id: ID!): MedicalReport!
    getServiceStatus: ServiceStatus!
  }

  type Mutation {
    register(name: String!, email: String!, password: String!): AuthPayload!
    login(email: String!, password: String!): AuthPayload!
    logout: String!

    uploadMedicalReport(
      filename: String!
      originalName: String!
      mimeType: String!
      size: Int!
      path: String!
    ): MedicalReport!

    submitMedicalText(
      medicalText: String!
      originalName: String!
    ): MedicalReport!

    extractTests(id: ID!): MedicalReport!
    extractTestsFromText(id: ID!): MedicalReport!
    normalizeTests(id: ID!): MedicalReport!
    generateSummary(id: ID!): MedicalReport!

    processFullReport(id: ID!): MedicalReport!
    processTextReport(id: ID!): MedicalReport!

    deleteReport(id: ID!): DeleteResponse!
  }

  type Subscription {
    reportProcessingProgress(id: ID!): MedicalReport!
  }
`;

module.exports = typeDefs;
