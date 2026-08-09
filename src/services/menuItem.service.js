const httpStatus = require('http-status');
const { MenuItem } = require('../models');
const ApiError = require('../utils/ApiError');
const cloudinary = require('../config/cloudinary');

const getPublicId = (url) => {
  if (!url || !url.includes('cloudinary.com')) return null;
  const parts = url.split('/');
  const uploadIndex = parts.indexOf('upload');
  if (uploadIndex === -1) return null;
  const afterUpload = parts.slice(uploadIndex + 1);
  const startIndex = afterUpload[0]?.startsWith('v') ? 1 : 0;
  const withExt = afterUpload.slice(startIndex).join('/');
  return withExt.replace(/\.[^/.]+$/, '');
};

const addItem = async (image, data) => {
  data.image = image.path;
  if (data.details) {
    data.details = JSON.parse(data.details);
  }
  const item = await MenuItem.create(data);
  return item;
};

const getItemsByCategory = async (category) => {
  const filter = { status: 'active' };
  if (category && category !== 'all') {
    filter.category = category;
  }
  const items = await MenuItem.find(filter).sort({ order: 1, createdAt: 1 });
  return items;
};

const getAllCategories = async () => {
  const items = await MenuItem.find({ status: 'active' }).sort({ order: 1 });
  return items;
};

const getItemsAdmin = async (filter, options) => {
  const items = await MenuItem.paginate(filter, options);
  return items;
};

const getItem = async (id) => {
  const item = await MenuItem.findById(id);
  if (!item) throw new ApiError(httpStatus.NOT_FOUND, 'Menu item not found');
  return item;
};

const updateItem = async (id, image, data) => {
  const item = await MenuItem.findById(id);
  if (!item) throw new ApiError(httpStatus.NOT_FOUND, 'Menu item not found');

  if (image) {
    const publicId = getPublicId(item.image);
    if (publicId) await cloudinary.uploader.destroy(publicId).catch(() => {});
    item.image = image.path;
  }

  if (data.details) {
    data.details = JSON.parse(data.details);
  }

  Object.keys(data).forEach((key) => {
    if (key !== 'image' && data[key] !== undefined) {
      item[key] = data[key];
    }
  });

  await item.save();
  return item;
};

const changeStatus = async (id, status) => {
  const item = await MenuItem.findById(id);
  if (!item) throw new ApiError(httpStatus.NOT_FOUND, 'Menu item not found');
  item.status = status;
  await item.save();
  return item;
};

const deleteItem = async (id) => {
  const item = await MenuItem.findById(id);
  if (!item) throw new ApiError(httpStatus.NOT_FOUND, 'Menu item not found');
  const publicId = getPublicId(item.image);
  if (publicId) await cloudinary.uploader.destroy(publicId).catch(() => {});
  await item.deleteOne();
  return item;
};

module.exports = {
  addItem,
  getItemsByCategory,
  getAllCategories,
  getItemsAdmin,
  getItem,
  updateItem,
  changeStatus,
  deleteItem,
};
