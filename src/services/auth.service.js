const httpStatus = require('http-status');
const { OAuth2Client } = require('google-auth-library');
const config = require('../config/config');
const tokenService = require('./token.service');
const userService = require('./user.service');
const { Token, User } = require('../models');
const ApiError = require('../utils/ApiError');
const { tokenTypes } = require('../config/tokens');

const googleClient = config.google.clientId ? new OAuth2Client(config.google.clientId) : null;

const loginUserWithEmailAndPassword = async (email, password) => {
  const user = await userService.getUserByEmail(email);
  if (!user || !(await user.isPasswordMatch(password))) {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'Incorrect email or password');
  }
  if (user.isBlocked) {
    throw new ApiError(httpStatus.FORBIDDEN, 'Your account has been blocked. Please contact support.');
  }
  return user;
};

const loginWithGoogle = async (idToken) => {
  if (!config.google.clientId || !googleClient) {
    throw new ApiError(httpStatus.SERVICE_UNAVAILABLE, 'Google sign-in is not configured on this server.');
  }

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: config.google.clientId,
    });
    payload = ticket.getPayload();
  } catch {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'Invalid Google token');
  }

  if (!payload || !payload.email || !payload.email_verified) {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'Google account email must be verified');
  }

  const email = String(payload.email).toLowerCase().trim();
  let user = await User.findOne({ $or: [{ googleId: payload.sub }, { email }] });

  if (user) {
    if (user.isBlocked) {
      throw new ApiError(httpStatus.FORBIDDEN, 'Your account has been blocked. Please contact support.');
    }
    let changed = false;
    if (!user.googleId) {
      user.googleId = payload.sub;
      changed = true;
    }
    if (!user.isEmailVerified) {
      user.isEmailVerified = true;
      changed = true;
    }
    if (!user.avatar && payload.picture) {
      user.avatar = payload.picture;
      changed = true;
    }
    if (changed) await user.save();
  } else {
    user = await User.create({
      name: (payload.name || email.split('@')[0]).slice(0, 80),
      email,
      authProvider: 'google',
      googleId: payload.sub,
      avatar: payload.picture || '',
      role: 'user', // NEVER allow self-assigned admin
      isEmailVerified: true,
      isBlocked: false,
    });
  }

  return user;
};

const logout = async (refreshToken) => {
  const refreshTokenDoc = await Token.findOne({ token: refreshToken, type: tokenTypes.REFRESH, blacklisted: false });
  if (!refreshTokenDoc) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Not found');
  }
  await refreshTokenDoc.remove();
};

const refreshAuth = async (refreshToken) => {
  try {
    const refreshTokenDoc = await tokenService.verifyToken(refreshToken, tokenTypes.REFRESH);
    const user = await userService.getUserById(refreshTokenDoc.user);
    if (!user || user.isBlocked) {
      throw new Error();
    }
    await refreshTokenDoc.remove();
    return {
      user,
      tokens: await tokenService.generateAuthTokens(user),
    };
  } catch (error) {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'Please authenticate');
  }
};

const changePassword = async (userId, currentPassword, newPassword) => {
  const user = await userService.getUserById(userId);
  if (!user || !(await user.isPasswordMatch(currentPassword))) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Incorrect old password');
  }
  user.password = newPassword;
  await user.save();
};

const resetPassword = async (resetPasswordToken, newPassword) => {
  try {
    const resetPasswordTokenDoc = await tokenService.verifyToken(resetPasswordToken, tokenTypes.RESET_PASSWORD);
    const user = await userService.getUserById(resetPasswordTokenDoc.user);
    if (!user) {
      throw new Error();
    }
    await userService.updateUserById(user.id, { password: newPassword });
    await Token.deleteMany({ user: user.id, type: tokenTypes.RESET_PASSWORD });
  } catch (error) {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'Password reset failed');
  }
};

const verifyEmail = async (verifyEmailToken) => {
  try {
    const verifyEmailTokenDoc = await tokenService.verifyToken(verifyEmailToken, tokenTypes.VERIFY_EMAIL);
    const user = await userService.getUserById(verifyEmailTokenDoc.user);
    if (!user) {
      throw new Error();
    }
    await Token.deleteMany({ user: user.id, type: tokenTypes.VERIFY_EMAIL });
    await userService.updateUserById(user.id, { isEmailVerified: true });
    return user;
  } catch (error) {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'Email verification failed');
  }
};

module.exports = {
  loginUserWithEmailAndPassword,
  loginWithGoogle,
  logout,
  refreshAuth,
  changePassword,
  resetPassword,
  verifyEmail,
};
