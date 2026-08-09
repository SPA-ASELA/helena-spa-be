const httpStatus = require('http-status');
const { Store } = require('../models');
const ApiError = require('../utils/ApiError');
const cloudinary = require('../config/cloudinary');

const addItem = async (images, data) => {
  // Cloudinary returns the URL in file.path
  data.mainImage = images.mainImg[0].path;
  data.subImages = [];
  if (images.subImgs) {
    images.subImgs.forEach((img) => {
      data.subImages.push(img.path);
    });
  }
  const store = await Store.create(data);
  return store;
};

const getItemsUser = async (filter, options) => {
  filter.status = 'active';
  if (filter.category === 'All') {
    delete filter.category;
  }
  const stores = await Store.paginate(filter, options);
  return stores;
};

const getItemUser = async (id) => {
  const store = await Store.findOne({ _id: id, status: 'active' });
  if (!store) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Item not found');
  }
  return store;
};

const getUserCart = async (ids) => {
  const store = await Store.find({ _id: { $in: ids }, status: 'active' });
  return store;
};

const getItemsAdmin = async (filter, options) => {
  filter.category = filter.category === 'all' ? { $ne: 'deleted' } : filter.category;
  filter.status = filter.status === 'all' ? { $ne: 'deleted' } : filter.status;
  const stores = await Store.paginate(filter, options);
  return stores;
};

const getItemAdmin = async (id) => {
  const store = await Store.findOne({ _id: id });
  if (!store) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Item not found');
  }
  return store;
};

const changeItemStatus = async (id, status) => {
  const store = await Store.findOne({ _id: id });
  if (!store) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Item not found');
  }
  store.status = status;
  await store.save();
  return store;
};

// Extract Cloudinary public_id from URL for deletion
const getPublicId = (url) => {
  if (!url || !url.includes('cloudinary.com')) return null;
  const parts = url.split('/');
  const uploadIndex = parts.indexOf('upload');
  if (uploadIndex === -1) return null;
  // Skip version segment if present (e.g., v1234567)
  const afterUpload = parts.slice(uploadIndex + 1);
  const startIndex = afterUpload[0]?.startsWith('v') ? 1 : 0;
  const withExt = afterUpload.slice(startIndex).join('/');
  return withExt.replace(/\.[^/.]+$/, ''); // Remove extension
};

const updateItem = async (images, data) => {
  const item = await Store.findOne({ _id: data.id });
  if (!item) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Item not found');
  }
  if (images?.mainImg) {
    // Delete old image from Cloudinary
    const publicId = getPublicId(item.mainImage);
    if (publicId) await cloudinary.uploader.destroy(publicId).catch(() => {});
    item.mainImage = images.mainImg[0].path;
  }
  if (data.subImages) {
    data.subImages = JSON.parse(data.subImages);
    // Delete removed sub-images from Cloudinary
    for (const img of item.subImages) {
      if (!data.subImages.includes(img)) {
        const publicId = getPublicId(img);
        if (publicId) await cloudinary.uploader.destroy(publicId).catch(() => {});
      }
    }
    item.subImages = data.subImages;
  } else if (item.subImages.length > 0) {
    for (const img of item.subImages) {
      const publicId = getPublicId(img);
      if (publicId) await cloudinary.uploader.destroy(publicId).catch(() => {});
    }
    item.subImages = [];
  }
  if (images?.subImgs) {
    images.subImgs.forEach((img) => {
      item.subImages.push(img.path);
    });
  }

  Object.keys(data).forEach((key) => {
    if (key !== 'subImages' && key !== 'mainImage' && data[key] !== undefined) {
      item[key] = data[key];
    }
  });

  await item.save();
  return item;
};

module.exports = {
  addItem,
  getItemsUser,
  getItemUser,
  getUserCart,
  getItemsAdmin,
  getItemAdmin,
  changeItemStatus,
  updateItem,
};
