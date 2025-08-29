import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import compression from 'compression';
import cors from 'cors';
import morgan from 'morgan';
import AppError from '../utils/appError';

// CORS configuration
export const corsOptions = {
  origin: function (origin: string | undefined, callback: Function) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    const allowedOrigins = [
      'http://localhost:3000',
      'http://localhost:3001',
      'http://localhost:8080',
      'https://tournament-app.com', // Replace with your actual domains
    ];
    
    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  optionsSuccessStatus: 200,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
};

// Rate limiting
export const rateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: {
    status: 'error',
    message: 'Too many requests from this IP, please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Strict rate limiting for auth routes
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limit each IP to 5 auth requests per windowMs
  message: {
    status: 'error',
    message: 'Too many authentication attempts, please try again later.',
  },
  skipSuccessfulRequests: true,
});

// Request logging
export const requestLogger = morgan('combined', {
  skip: function (req: Request, res: Response) {
    // Skip logging for health checks and static files
    return req.url === '/health' || req.url.startsWith('/static');
  },
});

// Security headers
export const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
});

// Compression middleware
export const compressionMiddleware = compression({
  level: 6,
  threshold: 1024,
  filter: (req: Request, res: Response) => {
    if (req.headers['x-no-compression']) {
      return false;
    }
    return compression.filter(req, res);
  },
});

// Request size limiter
export const requestSizeLimiter = (req: Request, res: Response, next: NextFunction) => {
  const contentLength = parseInt(req.get('content-length') || '0');
  const maxSize = 10 * 1024 * 1024; // 10MB

  if (contentLength > maxSize) {
    return next(new AppError('Request entity too large', 413));
  }

  next();
};

// Request sanitization
export const sanitizeRequest = (req: Request, res: Response, next: NextFunction) => {
  // Remove undefined values from request body
  if (req.body && typeof req.body === 'object') {
    Object.keys(req.body).forEach(key => {
      if (req.body[key] === undefined) {
        delete req.body[key];
      }
      // Trim string values
      if (typeof req.body[key] === 'string') {
        req.body[key] = req.body[key].trim();
      }
    });
  }

  next();
};

// API version middleware
export const apiVersion = (version: string) => {
  return (req: Request, res: Response, next: NextFunction) => {
    req.headers['api-version'] = version;
    res.setHeader('API-Version', version);
    next();
  };
};

// Response time tracker
export const responseTime = (req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - start;
    res.setHeader('X-Response-Time', `${duration}ms`);
  });

  next();
};

// Request ID generator
export const requestId = (req: Request, res: Response, next: NextFunction) => {
  const id = Math.random().toString(36).substr(2, 9);
  req.headers['x-request-id'] = id;
  res.setHeader('X-Request-ID', id);
  next();
};

// Cache control headers
export const cacheControl = (maxAge: number = 0) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (maxAge > 0) {
      res.setHeader('Cache-Control', `public, max-age=${maxAge}`);
    } else {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
    next();
  };
};

// Database transaction middleware (if needed)
export const withTransaction = (req: Request, res: Response, next: NextFunction) => {
  // This would integrate with your database transaction logic
  // Example implementation would depend on your ORM
  next();
};

// Content-Type validation
export const validateContentType = (expectedType: string) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.is(expectedType)) {
      return next(new AppError(`Content-Type must be ${expectedType}`, 400));
    }
    next();
  };
};

// File upload size limiter
export const fileUploadLimiter = (maxSize: number) => {
  return (req: Request, res: Response, next: NextFunction) => {
    // This would integrate with your file upload logic (multer, etc.)
    next();
  };
};

// IP whitelist middleware (for admin operations)
export const ipWhitelist = (allowedIPs: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const clientIP = req.ip || req.connection.remoteAddress || req.socket.remoteAddress;
    
    if (allowedIPs.includes(clientIP as string)) {
      next();
    } else {
      next(new AppError('Access denied from this IP address', 403));
    }
  };
};

// Feature flag middleware
export const featureFlag = (flagName: string) => {
  return (req: Request, res: Response, next: NextFunction) => {
    // Check if feature is enabled (would integrate with feature flag service)
    const isEnabled = process.env[`FEATURE_${flagName.toUpperCase()}`] === 'true';
    
    if (!isEnabled) {
      return next(new AppError('Feature not available', 404));
    }
    
    next();
  };
};

// Export all middleware
export {
  helmet,
  cors,
  compression,
  morgan,
  rateLimit,
};