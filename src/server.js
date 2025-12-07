require('dotenv').config();
const express = require('express');
const startApolloServer = require('./graphql');
const { authMiddleware } = require('./middleware/graphqlAuth');

const PORT = process.env.PORT || 4000;

const app = express();

app.use(authMiddleware);

const startServer = async () => {
  try {
    const server = await startApolloServer(app);

    app.get('/health', (req, res) => {
      res.json({ status: 'healthy', timestamp: new Date().toISOString() });
    });

    app.get('/api', (req, res) => {
      res.json({
        message: 'Medical Reports GraphQL API',
        graphql: '/graphql',
        playground: '/graphql',
        version: '1.0.0'
      });
    });

    await new Promise(resolve =>
      app.listen(PORT, () => {
        console.log(` Server running at http://localhost:${PORT}`);
        console.log(` GraphQL endpoint: http://localhost:${PORT}/graphql`);
        console.log(` GraphQL Playground: http://localhost:${PORT}/graphql`);
      })
    );
  } catch (error) {
    console.error('❌ Server startup failed:', error);
    process.exit(1);
  }
};

startServer();
