const httpStatus = require('http-status');
const catchAsync = require('../utils/catchAsync');
const pick = require('../utils/pick');
const { priceItemService } = require('../services');

const addItem = catchAsync(async (req, res) => {
  const image = req.file;
  const item = await priceItemService.addItem(image, req.body);
  res.status(httpStatus.CREATED).send(item);
});

const getItems = catchAsync(async (req, res) => {
  const items = await priceItemService.getItems();
  res.status(httpStatus.OK).send(items);
});

const getItemsAdmin = catchAsync(async (req, res) => {
  const filter = pick(req.query, ['status', 'isBgDivider']);
  const options = pick(req.query, ['sortBy', 'limit', 'page']);
  if (req.query.searchKey) {
    filter.title = { $regex: req.query.searchKey, $options: 'i' };
  }
  const items = await priceItemService.getItemsAdmin(filter, options);
  res.status(httpStatus.OK).send(items);
});

const getItem = catchAsync(async (req, res) => {
  const item = await priceItemService.getItem(req.params.id);
  res.status(httpStatus.OK).send(item);
});

const updateItem = catchAsync(async (req, res) => {
  const image = req.file;
  const item = await priceItemService.updateItem(req.params.id, image, req.body);
  res.status(httpStatus.OK).send(item);
});

const changeStatus = catchAsync(async (req, res) => {
  const item = await priceItemService.changeStatus(req.body.id, req.body.status);
  res.status(httpStatus.OK).send(item);
});

const deleteItem = catchAsync(async (req, res) => {
  await priceItemService.deleteItem(req.params.id);
  res.status(httpStatus.NO_CONTENT).send();
});

const reorderItems = catchAsync(async (req, res) => {
  await priceItemService.reorderItems(req.body.items);
  res.status(httpStatus.OK).send({ message: 'Order updated' });
});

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
