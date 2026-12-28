const https = require('https');
const querystring = require('querystring');
const httpStatus = require('http-status');
const config = require('../config/config');
const logger = require('../config/logger');
const ApiError = require('./ApiError');

let warnedUnconfigured = false;

const verifyTurnstileToken = (token, remoteIp) => {
  return new Promise((resolve) => {
    const postData = querystring.stringify({
      secret: config.turnstile.secretKey,
      response: token,
      remoteip: remoteIp || undefined,
    });

    const req = https.request(
      {
        hostname: 'challenges.cloudflare.com',
        path: '/turnstile/v0/siteverify',
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': Buffer.byteLength(postData),
        },
        timeout: 5000,
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          try {
            const parsed = JSON.parse(body);
            resolve(!!parsed.success);
          } catch {
            resolve(false);
          }
        });
      }
    );

    req.on('error', (err) => {
      logger.error(`Turnstile verification error: ${err.message}`);
      resolve(false);
    });
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });

    req.write(postData);
    req.end();
  });
};

const verifyCaptcha = async (req, res, next) => {
  if (!config.turnstile.secretKey) {
    if (!warnedUnconfigured) {
      warnedUnconfigured = true;
      logger.warn('TURNSTILE_SECRET_KEY is not configured; CAPTCHA verification is skipped.');
    }
    return next();
  }

  const token = req.body?.captchaToken || req.headers['x-captcha-token'];
  if (!token || typeof token !== 'string') {
    return next(new ApiError(httpStatus.BAD_REQUEST, 'Please complete the CAPTCHA verification'));
  }

  const isValid = await verifyTurnstileToken(token, req.ip);
  if (!isValid) {
    return next(new ApiError(httpStatus.BAD_REQUEST, 'CAPTCHA verification failed. Please try again.'));
  }

  if (req.body && 'captchaToken' in req.body) {
    delete req.body.captchaToken;
  }

  return next();
};

module.exports = {
  verifyCaptcha,
  verifyTurnstileToken,
};
