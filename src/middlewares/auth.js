const passport = require('passport');
const httpStatus = require('http-status');
const ApiError = require('../utils/ApiError');
const { roleRights } = require('../config/roles');

const verifyCallback = (req, resolve, reject, requiredRights) => async (err, user, info) => {
  if (err || info || !user) {
    return reject(new ApiError(httpStatus.UNAUTHORIZED, 'Please authenticate'));
  }
  if (user.isBlocked) {
    return reject(new ApiError(httpStatus.FORBIDDEN, 'Your account has been blocked. Please contact support.'));
  }
  req.user = user;

  if (requiredRights.length) {
    const userRights = roleRights.get(user.role) || [];
    const hasRequiredRights = requiredRights.every((requiredRight) => userRights.includes(requiredRight));
    if (!hasRequiredRights && req.params.userId !== user.id) {
      return reject(new ApiError(httpStatus.FORBIDDEN, 'Forbidden'));
    }
  }

  resolve();
};

const auth =
  (...requiredRights) =>
  async (req, res, next) => {
    return new Promise((resolve, reject) => {
      passport.authenticate('jwt', { session: false }, verifyCallback(req, resolve, reject, requiredRights))(req, res, next);
    })
      .then(() => next())
      .catch((err) => next(err));
  };

const config = require('../config/config');

const requireVerifiedEmail = (req, res, next) => {
  if (!req.user) {
    return next(new ApiError(httpStatus.UNAUTHORIZED, 'Please authenticate'));
  }
  if (!config.requireEmailVerification) {
    return next();
  }
  if (!req.user.isEmailVerified && req.user.role !== 'admin') {
    return next(new ApiError(httpStatus.FORBIDDEN, 'Please verify your email address before writing or submitting posts.'));
  }
  return next();
};

auth.requireVerifiedEmail = requireVerifiedEmail;

module.exports = auth;
