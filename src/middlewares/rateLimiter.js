const rateLimit = require('express-rate-limit');

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  skipSuccessfulRequests: true,
  message: { code: 429, message: 'Too many authentication attempts. Please try again in 15 minutes.' },
});

const emailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { code: 429, message: 'Too many email requests. Please try again later.' },
});

const writeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: { code: 429, message: 'Too many submissions. Please slow down and try again shortly.' },
});

const publicFormLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { code: 429, message: 'Too many requests from this IP. Please try again later.' },
});

module.exports = {
  authLimiter,
  emailLimiter,
  writeLimiter,
  publicFormLimiter,
};
