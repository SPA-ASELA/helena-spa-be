const multer = require('multer');
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const httpStatus = require('http-status');
const cloudinary = require('../config/cloudinary');
const ApiError = require('../utils/ApiError');

exports.setupMulter = (destinationFolder) => {
  // Allowed file types for validation
  const fileFilter = (req, file, cb) => {
    const allowedExtensions = /\.(jpeg|jpg|png|webp|svg)$/i;
    const allowedMimeTypes = /^image\/(jpeg|png|webp|svg\+xml)$/i;
    const extname = allowedExtensions.test(file.originalname.toLowerCase());
    const mimetype = allowedMimeTypes.test(file.mimetype);
    if (extname && mimetype) {
      cb(null, true);
    } else {
      cb(new ApiError(httpStatus.BAD_REQUEST, `"${file.fieldname}" is not an image file type`));
    }
  };

  const storage = new CloudinaryStorage({
    cloudinary,
    params: {
      folder: `helena-spa/${destinationFolder}`,
      allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
      transformation: [{ quality: 'auto', fetch_format: 'auto' }],
    },
  });

  const upload = multer({
    storage,
    fileFilter,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB file size limit
  });
  return upload;
};
