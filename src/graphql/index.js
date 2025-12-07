const express = require('express');
const { ApolloServer } = require('apollo-server-express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const typeDefs = require('./typeDefs');
const resolvers = require('./resolvers');
const { buildContext } = require('../middleware/graphqlAuth');
const { ApiError } = require('../utils');

const formatError = (error) => {
  console.error('GraphQL Error:', error);

  if (error.originalError instanceof ApiError) {
    return {
      message: error.originalError.message,
      extensions: {
        code: error.originalError.statusCode,
        statusCode: error.originalError.statusCode
      }
    };
  }

  return {
    message: error.message,
    extensions: {
      code: error.extensions?.code || 'INTERNAL_SERVER_ERROR'
    }
  };
};

const startApolloServer = async (app) => {
  const server = new ApolloServer({
    typeDefs,
    resolvers,
    context: buildContext,
    formatError,
    introspection: process.env.NODE_ENV !== 'production',
    plugins: {
      didResolveOperation: (context) => {
        console.log(`GraphQL Operation: ${context.operationName}`);
      },
      didEncounterErrors: (context) => {
        console.error('GraphQL Errors:', context.errors);
      }
    }
  });

  await server.start();

  app.use(cors({
    origin: process.env.CLIENT_URL || 'http://localhost:3000',
    credentials: true
  }));

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  server.applyMiddleware({
    app,
    path: '/graphql',
    cors: false
  });

  return server;
};

module.exports = startApolloServer;
