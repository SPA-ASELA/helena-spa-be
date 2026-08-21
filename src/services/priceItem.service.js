const httpStatus = require('http-status');
const { PriceItem } = require('../models');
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
  data.isBgDivider = data.isBgDivider === 'true' || data.isBgDivider === true;
  const item = await PriceItem.create(data);
  return item;
};

const getItems = async () => {
  const items = await PriceItem.find({ status: 'active' }).sort({ order: 1, createdAt: 1 });
  return items;
};

const getItemsAdmin = async (filter, options) => {
  const items = await PriceItem.paginate(filter, options);
  return items;
};

const getItem = async (id) => {
  const item = await PriceItem.findById(id);
  if (!item) throw new ApiError(httpStatus.NOT_FOUND, 'Price item not found');
  return item;
};

const updateItem = async (id, image, data) => {
  const item = await PriceItem.findById(id);
  if (!item) throw new ApiError(httpStatus.NOT_FOUND, 'Price item not found');

  if (image) {
    const publicId = getPublicId(item.image);
    if (publicId) await cloudinary.uploader.destroy(publicId).catch(() => {});
    item.image = image.path;
  }

  data.isBgDivider = data.isBgDivider === 'true' || data.isBgDivider === true;

  Object.keys(data).forEach((key) => {
    if (key !== 'image' && data[key] !== undefined) {
      item[key] = data[key];
    }
  });

  await item.save();
  return item;
};

const changeStatus = async (id, status) => {
  const item = await PriceItem.findById(id);
  if (!item) throw new ApiError(httpStatus.NOT_FOUND, 'Price item not found');
  item.status = status;
  await item.save();
  return item;
};

const deleteItem = async (id) => {
  const item = await PriceItem.findById(id);
  if (!item) throw new ApiError(httpStatus.NOT_FOUND, 'Price item not found');
  const publicId = getPublicId(item.image);
  if (publicId) await cloudinary.uploader.destroy(publicId).catch(() => {});
  await item.deleteOne();
  return item;
};

const reorderItems = async (items) => {
  await Promise.all(items.map(({ id, order }) => PriceItem.findByIdAndUpdate(id, { order }, { new: true })));
};

module.exports = {
  addItem,
  getItems,
  getItemsAdmin,
  getItem,
  updateItem,
  changeStatus,
  deleteItem,
  reorderItems,
};
