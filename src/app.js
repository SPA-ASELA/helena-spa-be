const express = require('express');
const helmet = require('helmet');
const xss = require('xss-clean');
const mongoSanitize = require('express-mongo-sanitize');
const compression = require('compression');
const cors = require('cors');
const passport = require('passport');
const httpStatus = require('http-status');
const config = require('./config/config');
const morgan = require('./config/morgan');
const { jwtStrategy } = require('./config/passport');
const { authLimiter, publicFormLimiter } = require('./middlewares/rateLimiter');
const routes = require('./routes/v1');
const { errorConverter, errorHandler } = require('./middlewares/error');
const ApiError = require('./utils/ApiError');

const app = express();

app.set('trust proxy', 1);

app.use('/uploads', express.static('uploads'));

if (config.env !== 'test') {
  app.use(morgan.successHandler);
  app.use(morgan.errorHandler);
}

// set security HTTP headers
app.use(helmet());

// parse json request body (with sane size limit)
app.use(express.json({ limit: '2mb' }));

// parse urlencoded request body
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Apply xss-clean everywhere EXCEPT /v1/blogs (rich HTML is strictly sanitized via sanitize-html)
const xssMiddleware = xss();
app.use((req, res, next) => {
  if (req.path.startsWith('/v1/blogs')) {
    return next();
  }
  return xssMiddleware(req, res, next);
});
app.use(mongoSanitize());

// gzip compression
app.use(compression());

// enable CORS with explicit allowlist
const corsOptions = {
  origin(origin, callback) {
    // Allow non-browser requests (SSR, curl, health checks) with no Origin header
    if (!origin) return callback(null, true);
    if (config.allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    if (config.env !== 'production' && /^http:\/\/localhost:\d+$/.test(origin)) {
      return callback(null, true);
    }
    return callback(new ApiError(httpStatus.FORBIDDEN, 'Origin not allowed by CORS'));
  },
  credentials: true,
};
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// jwt authentication
app.use(passport.initialize());
passport.use('jwt', jwtStrategy);

// rate limiting
app.use('/v1/auth', authLimiter);
app.use('/v1/contacts', publicFormLimiter);
app.use('/v1/bookings', publicFormLimiter);

// v1 api routes
app.use('/v1', routes);

// send back a 404 error for any unknown api request
app.use((req, res, next) => {
  next(new ApiError(httpStatus.NOT_FOUND, 'Not found'));
});

// convert error to ApiError, if needed
app.use(errorConverter);

// handle error
app.use(errorHandler);

module.exports = app;
