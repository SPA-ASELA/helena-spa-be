const httpStatus = require('http-status');
const { User, Token } = require('../models');
const ApiError = require('../utils/ApiError');
const cloudinary = require('../config/cloudinary');

const getCloudinaryPublicId = (url) => {
  if (!url || !url.includes('cloudinary.com')) return null;
  const parts = url.split('/');
  const uploadIndex = parts.indexOf('upload');
  if (uploadIndex === -1) return null;
  const afterUpload = parts.slice(uploadIndex + 1);
  const startIndex = afterUpload[0]?.startsWith('v') ? 1 : 0;
  return afterUpload
    .slice(startIndex)
    .join('/')
    .replace(/\.[^/.]+$/, '');
};

/**
 * Self-registration user creation — ALWAYS forces role = 'user'
 */
const registerUser = async ({ name, email, password }) => {
  if (await User.isEmailTaken(email)) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Email already taken');
  }
  return User.create({
    name,
    email,
    password,
    role: 'user',
    authProvider: 'local',
    isEmailVerified: false,
    isBlocked: false,
  });
};

/**
 * Admin-only user creation
 */
const createUser = async (userBody) => {
  if (await User.isEmailTaken(userBody.email)) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Email already taken');
  }
  return User.create({
    name: userBody.name,
    email: userBody.email,
    password: userBody.password,
    role: userBody.role || 'user',
    authProvider: 'local',
  });
};

const queryUsers = async (filter, options) => {
  return User.paginate(filter, options);
};

const getUserById = async (id) => {
  return User.findById(id);
};

const getUserByEmail = async (email) => {
  return User.findOne({ email: String(email).toLowerCase().trim() });
};

const updateUserById = async (userId, updateBody) => {
  const user = await getUserById(userId);
  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, 'User not found');
  }
  if (updateBody.email && (await User.isEmailTaken(updateBody.email, userId))) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Email already taken');
  }
  const allowedFields = ['name', 'email', 'password', 'bio', 'avatar', 'isEmailVerified'];
  allowedFields.forEach((field) => {
    if (updateBody[field] !== undefined) {
      user[field] = updateBody[field];
    }
  });
  await user.save();
  return user;
};

/**
 * Self profile update — NEVER allows changing role, email, isBlocked, or isEmailVerified
 */
const updateOwnProfile = async (userId, updateBody, avatarFile) => {
  const user = await getUserById(userId);
  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, 'User not found');
  }

  if (updateBody.name !== undefined) {
    user.name = String(updateBody.name).trim();
  }
  if (updateBody.bio !== undefined) {
    user.bio = String(updateBody.bio).trim();
  }
  if (avatarFile && avatarFile.path) {
    const oldPublicId = getCloudinaryPublicId(user.avatar);
    if (oldPublicId) {
      await cloudinary.uploader.destroy(oldPublicId).catch(() => {});
    }
    user.avatar = avatarFile.path;
  }

  await user.save();
  return user;
};

const setUserBlocked = async (adminUserId, targetUserId, isBlocked) => {
  if (String(adminUserId) === String(targetUserId)) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'You cannot block your own admin account.');
  }
  const user = await getUserById(targetUserId);
  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, 'User not found');
  }
  user.isBlocked = !!isBlocked;
  await user.save();

  if (user.isBlocked) {
    await Token.deleteMany({ user: user.id });
  }
  return user;
};

const deleteUserById = async (userId) => {
  const user = await getUserById(userId);
  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, 'User not found');
  }
  await user.remove();
  return user;
};

module.exports = {
  registerUser,
  createUser,
  queryUsers,
  getUserById,
  getUserByEmail,
  updateUserById,
  updateOwnProfile,
  setUserBlocked,
  deleteUserById,
};
