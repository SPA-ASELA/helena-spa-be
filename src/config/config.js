const dotenv = require('dotenv');
const path = require('path');
const Joi = require('joi');

dotenv.config({ path: path.join(__dirname, '../../.env') });

const envVarsSchema = Joi.object()
  .keys({
    NODE_ENV: Joi.string().valid('production', 'development', 'test').required(),
    PORT: Joi.number().default(3000),
    MONGODB_URL: Joi.string().required().description('Mongo DB url'),
    JWT_SECRET: Joi.string().required().description('JWT secret key'),
    JWT_ACCESS_EXPIRATION_MINUTES: Joi.number().default(30).description('minutes after which access tokens expire'),
    JWT_REFRESH_EXPIRATION_DAYS: Joi.number().default(30).description('days after which refresh tokens expire'),
    JWT_RESET_PASSWORD_EXPIRATION_MINUTES: Joi.number()
      .default(10)
      .description('minutes after which reset password token expires'),
    JWT_VERIFY_EMAIL_EXPIRATION_MINUTES: Joi.number()
      .default(60)
      .description('minutes after which verify email token expires'),
    SMTP_HOST: Joi.string().allow('').description('server that will send the emails'),
    SMTP_PORT: Joi.number().description('port to connect to the email server'),
    SMTP_USERNAME: Joi.string().allow('').description('username for email server'),
    SMTP_PASSWORD: Joi.string().allow('').description('password for email server'),
    EMAIL_FROM: Joi.string().allow('').description('the from field in the emails sent by the app'),
    RESEND_API_KEY: Joi.string().allow('').description('Resend API key for transactional emails'),
    FRONTEND_URL: Joi.string().default('https://helenaspa.lk').description('Frontend base URL'),
    ADMIN_NOTIFICATION_EMAIL: Joi.string().allow('').description('Email to notify on new blog submissions'),
    GOOGLE_CLIENT_ID: Joi.string().allow('').description('Google OAuth Web Client ID'),
    TURNSTILE_SECRET_KEY: Joi.string().allow('').description('Cloudflare Turnstile secret key'),
    REQUIRE_EMAIL_VERIFICATION: Joi.string()
      .valid('true', 'false')
      .default('true')
      .description('Require verified email to write/submit posts'),
    ALLOWED_ORIGINS: Joi.string().allow('').description('Comma-separated CORS allowed origins'),
  })
  .unknown();

const { value: envVars, error } = envVarsSchema.prefs({ errors: { label: 'key' } }).validate(process.env);

if (error) {
  throw new Error(`Config validation error: ${error.message}`);
}

const defaultAllowedOrigins = [
  'https://helenaspa.lk',
  'https://www.helenaspa.lk',
  'https://admin.helenaspa.lk',
  'http://localhost:3000',
  'http://localhost:5173',
];

const allowedOrigins = envVars.ALLOWED_ORIGINS
  ? envVars.ALLOWED_ORIGINS.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
  : defaultAllowedOrigins;

module.exports = {
  env: envVars.NODE_ENV,
  port: envVars.PORT,
  frontendUrl: (envVars.FRONTEND_URL || 'https://helenaspa.lk').replace(/\/+$/, ''),
  allowedOrigins,
  adminNotificationEmail: envVars.ADMIN_NOTIFICATION_EMAIL || '',
  google: {
    clientId: envVars.GOOGLE_CLIENT_ID || '',
  },
  turnstile: {
    secretKey: envVars.TURNSTILE_SECRET_KEY || '',
  },
  requireEmailVerification: envVars.REQUIRE_EMAIL_VERIFICATION === 'true',
  mongoose: {
    url: envVars.MONGODB_URL + (envVars.NODE_ENV === 'test' ? '-test' : ''),
    options: {
      useCreateIndex: true,
      useNewUrlParser: true,
      useUnifiedTopology: true,
    },
  },
  jwt: {
    secret: envVars.JWT_SECRET,
    accessExpirationMinutes: envVars.JWT_ACCESS_EXPIRATION_MINUTES,
    refreshExpirationDays: envVars.JWT_REFRESH_EXPIRATION_DAYS,
    resetPasswordExpirationMinutes: envVars.JWT_RESET_PASSWORD_EXPIRATION_MINUTES,
    verifyEmailExpirationMinutes: envVars.JWT_VERIFY_EMAIL_EXPIRATION_MINUTES,
  },
  email: {
    resendApiKey: envVars.RESEND_API_KEY || '',
    smtp: {
      host: envVars.SMTP_HOST,
      port: Number(envVars.SMTP_PORT) || 587,
      secure: Number(envVars.SMTP_PORT) === 465,
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 8000,
      auth: {
        user: envVars.SMTP_USERNAME,
        pass: envVars.SMTP_PASSWORD,
      },
    },
    from: envVars.EMAIL_FROM || 'Helena Spa <noreply@helenaspa.lk>',
  },
};
