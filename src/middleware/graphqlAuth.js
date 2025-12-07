const jwt = require('jsonwebtoken');
const { ApiError } = require('../utils');

const buildContext = async ({ req, res }) => {
  try {
    let token = req.cookies?.token;

    if (!token) {
      const authHeader = req.header('Authorization');
      if (authHeader?.startsWith('Bearer ')) {
        token = authHeader.substring(7);
      }
    }

    if (!token) {
      return { userId: null, token: null };
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');

    console.log(' User authenticated:', decoded.userId);

    return {
      userId: decoded.userId,
      token,
      req,
      res
    };
  } catch (error) {
    console.log(' Token verification failed:', error.message);
    return { userId: null, token: null };
  }
};

const authMiddleware = (req, res, next) => {
  try {
    let token = req.cookies?.token;

    if (!token) {
      const authHeader = req.header('Authorization');
      if (authHeader?.startsWith('Bearer ')) {
        token = authHeader.substring(7);
      }
    }

    if (!token) {
      req.userId = null;
      return next();
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
    req.userId = decoded.userId;
    req.token = token;

    console.log(' User authenticated:', decoded.userId);

    next();
  } catch (error) {
    console.log(' Token verification failed:', error.message);
    req.userId = null;
    next();
  }
};

module.exports = {
  buildContext,
  authMiddleware
};
