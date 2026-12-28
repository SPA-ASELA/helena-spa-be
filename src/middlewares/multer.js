const multer = require('multer');
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const httpStatus = require('http-status');
const cloudinary = require('../config/cloudinary');
const ApiError = require('../utils/ApiError');

const imageFileFilter = (req, file, cb) => {
  const allowedExtensions = /\.(jpeg|jpg|png|webp)$/i;
  const allowedMimeTypes = /^image\/(jpeg|png|webp)$/i;
  const extname = allowedExtensions.test((file.originalname || '').toLowerCase());
  const mimetype = allowedMimeTypes.test(file.mimetype || '');
  if (extname && mimetype) {
    cb(null, true);
  } else {
    cb(new ApiError(httpStatus.BAD_REQUEST, 'Only JPG, PNG, and WebP images are allowed (no SVG).'));
  }
};

exports.setupMulter = (destinationFolder, options = {}) => {
  const maxFileSizeMB = options.maxFileSizeMB || 5;
  const transformation = options.transformation || [{ quality: 'auto', fetch_format: 'auto' }];

  const storage = new CloudinaryStorage({
    cloudinary,
    params: {
      folder: `helena-spa/${destinationFolder}`,
      allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
      transformation,
    },
  });

  const upload = multer({
    storage,
    fileFilter: imageFileFilter,
    limits: { fileSize: maxFileSizeMB * 1024 * 1024 },
  });
  return upload;
};
