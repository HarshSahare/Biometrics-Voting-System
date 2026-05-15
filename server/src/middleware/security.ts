import rateLimit from "express-rate-limit";
import helmet from "helmet";
import cors from "cors";
import { Request, Response, NextFunction } from "express";

// General rate limiter
export const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'development' ? 1000 : 100, // Higher limit for development
  message: {
    success: false,
    message: "Too many requests from this IP, please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Strict rate limiter for authentication endpoints
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // limit each IP to 5 login attempts per windowMs
  message: {
    success: false,
    message:
      "Too many authentication attempts, please try again after 15 minutes.",
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
});

// Strict rate limiter for registration
export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // limit each IP to 3 registration attempts per hour
  message: {
    success: false,
    message:
      "Too many registration attempts from this IP, please try again after an hour.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limiter for verification attempts
export const verificationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'development' ? 100 : 10, // Higher limit for development
  message: {
    success: false,
    message: "Too many verification attempts, please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Very strict rate limiter for voting
export const votingLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: process.env.NODE_ENV === 'development' ? 100 : 10, // Higher limit for development
  message: {
    success: false,
    message: "Voting rate limit exceeded for security. Please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Admin operations rate limiter
export const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // limit each IP to 50 admin operations per 15 minutes
  message: {
    success: false,
    message: "Too many admin operations, please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// CORS configuration
export const corsOptions = {
  origin: function (
    origin: string | undefined,
    callback: (err: Error | null, allow?: boolean) => void
  ) {
    // Allow requests with no origin (mobile apps, curl, etc.)
    if (!origin) return callback(null, true);

    const allowedOrigins = (
      process.env.CORS_ORIGIN || "http://localhost:3000"
    ).split(",");

    if (
      allowedOrigins.includes(origin) ||
      process.env.NODE_ENV === "development"
    ) {
      callback(null, true);
    } else {
      callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: true,
  optionsSuccessStatus: 200,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
};

// Helmet configuration for security headers
export const helmetConfig = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false, // Needed for some API integrations
});

// Custom security headers middleware
export const customSecurityHeaders = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // Prevent clickjacking
  res.setHeader("X-Frame-Options", "DENY");

  // Prevent MIME type sniffing
  res.setHeader("X-Content-Type-Options", "nosniff");

  // Enable XSS protection
  res.setHeader("X-XSS-Protection", "1; mode=block");

  // Strict Transport Security (HTTPS only in production)
  if (process.env.NODE_ENV === "production") {
    res.setHeader(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains; preload"
    );
  }

  // Referrer Policy
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");

  // Permissions Policy (formerly Feature Policy)
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=()"
  );

  // Custom headers for voting system
  res.setHeader("X-Voting-System", "Secure-Government-Voting");
  res.setHeader("X-Security-Level", "Maximum");

  next();
};

// IP whitelist middleware (for admin operations)
export const ipWhitelist = (allowedIPs: string[] = []) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    // In development, allow all IPs
    if (process.env.NODE_ENV === "development") {
      return next();
    }

    const clientIP = req.ip || req.connection.remoteAddress;

    if (!clientIP || !allowedIPs.includes(clientIP)) {
      res.status(403).json({
        success: false,
        message: "Access denied: IP not whitelisted",
      });
      return;
    }

    next();
  };
};

// Request logging middleware for audit trails
export const auditLogger = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const startTime = Date.now();

  // Log sensitive operations
  const sensitiveEndpoints = ["/vote", "/register", "/login", "/verify"];
  const isSensitive = sensitiveEndpoints.some((endpoint) =>
    req.path.includes(endpoint)
  );

  // Audit logging would be handled by proper logging system in production
  if (isSensitive) {
    console.log(
      `[AUDIT] ${new Date().toISOString()} - ${req.method} ${req.path} - IP : ${
        req.ip
      } - User-Agent: ${req.headers["user-agent"]?.substring(0, 100)}`
    );
  }

  // Measure response time
  res.on("finish", () => {
    const duration = Date.now() - startTime;
    // Response audit logging would be handled by proper logging system in production
    if (isSensitive) {
      console.log(
        `[AUDIT] ${new Date().toISOString()} - ${req.method} ${
          req.path
        } - IP : ${req.ip} - Status : ${
          res.statusCode
        } - Duration : ${duration}ms -`
      );
    }
  });

  next();
};

// Request size limiter
export const requestSizeLimiter = (maxSize: number = 1024 * 1024) => {
  // 1MB default
  return (req: Request, res: Response, next: NextFunction): void => {
    const contentLength = parseInt(req.headers["content-length"] || "0");

    if (contentLength > maxSize) {
      res.status(413).json({
        success: false,
        message: "Request too large",
      });
      return;
    }

    next();
  };
};

// Validate request origin middleware
export const validateOrigin = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const origin = req.headers.origin;
  const referer = req.headers.referer;

  // Skip validation for development
  if (process.env.NODE_ENV === "development") {
    return next();
  }

  const allowedOrigins = (process.env.CORS_ORIGIN || "").split(",");

  // Check if origin or referer matches allowed origins
  const isValidOrigin =
    origin && allowedOrigins.some((allowed) => origin.includes(allowed));
  const isValidReferer =
    referer && allowedOrigins.some((allowed) => referer.includes(allowed));

  if (!isValidOrigin && !isValidReferer && req.method !== "GET") {
    res.status(403).json({
      success: false,
      message: "Invalid request origin",
    });
    return;
  }

  next();
};
