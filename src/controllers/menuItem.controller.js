const httpStatus = require('http-status');
const catchAsync = require('../utils/catchAsync');
const pick = require('../utils/pick');
const { menuItemService } = require('../services');

const addItem = catchAsync(async (req, res) => {
  const image = req.file;
  const item = await menuItemService.addItem(image, req.body);
  res.status(httpStatus.CREATED).send(item);
});

const getItemsByCategory = catchAsync(async (req, res) => {
  const { category } = req.query;
  const items = await menuItemService.getItemsByCategory(category);
  res.status(httpStatus.OK).send(items);
});

const getAllCategories = catchAsync(async (req, res) => {
  const items = await menuItemService.getAllCategories();
  res.status(httpStatus.OK).send(items);
});

const getItemsAdmin = catchAsync(async (req, res) => {
  const filter = pick(req.query, ['status', 'category']);
  const options = pick(req.query, ['sortBy', 'limit', 'page']);
  if (req.query.searchKey) {
    filter.title = { $regex: req.query.searchKey, $options: 'i' };
  }
  const items = await menuItemService.getItemsAdmin(filter, options);
  res.status(httpStatus.OK).send(items);
});

const getItem = catchAsync(async (req, res) => {
  const item = await menuItemService.getItem(req.params.id);
  res.status(httpStatus.OK).send(item);
});

const updateItem = catchAsync(async (req, res) => {
  const image = req.file;
  const item = await menuItemService.updateItem(req.params.id, image, req.body);
  res.status(httpStatus.OK).send(item);
});

const changeStatus = catchAsync(async (req, res) => {
  const item = await menuItemService.changeStatus(req.body.id, req.body.status);
  res.status(httpStatus.OK).send(item);
});

const deleteItem = catchAsync(async (req, res) => {
  await menuItemService.deleteItem(req.params.id);
  res.status(httpStatus.NO_CONTENT).send();
});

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
