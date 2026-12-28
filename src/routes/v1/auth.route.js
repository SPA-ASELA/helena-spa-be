const express = require('express');
const validate = require('../../middlewares/validate');
const authValidation = require('../../validations/auth.validation');
const authController = require('../../controllers/auth.controller');
const auth = require('../../middlewares/auth');
const { authLimiter, emailLimiter } = require('../../middlewares/rateLimiter');
const { verifyCaptcha } = require('../../utils/captcha');

const router = express.Router();

router.post('/register', authLimiter, validate(authValidation.register), verifyCaptcha, authController.register);
router.post('/login', authLimiter, validate(authValidation.login), verifyCaptcha, authController.login);
router.post('/google', authLimiter, validate(authValidation.googleLogin), authController.googleLogin);
router.post('/logout', validate(authValidation.logout), authController.logout);
router.post('/refresh-tokens', validate(authValidation.refreshTokens), authController.refreshTokens);
router.put('/change-password', auth(), validate(authValidation.changePassword), authController.changePassword);
router.post(
  '/forgot-password',
  emailLimiter,
  validate(authValidation.forgotPassword),
  verifyCaptcha,
  authController.forgotPassword
);
router.post('/reset-password', authLimiter, validate(authValidation.resetPassword), authController.resetPassword);
router.post('/send-verification-email', auth(), emailLimiter, authController.sendVerificationEmail);
router.post('/verify-email', validate(authValidation.verifyEmail), authController.verifyEmail);

module.exports = router;
