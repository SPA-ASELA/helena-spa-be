const httpStatus = require('http-status');
const catchAsync = require('../utils/catchAsync');
const pick = require('../utils/pick');
const { blogService } = require('../services');

const addBlog = catchAsync(async (req, res) => {
  const image = req.file;
  const blog = await blogService.addBlog(image, req.body);
  res.status(httpStatus.CREATED).send(blog);
});

const getBlogs = catchAsync(async (req, res) => {
  const blogs = await blogService.getBlogs();
  res.status(httpStatus.OK).send(blogs);
});

const getBlogsAdmin = catchAsync(async (req, res) => {
  const filter = pick(req.query, ['status']);
  const options = pick(req.query, ['sortBy', 'limit', 'page']);
  if (req.query.searchKey) {
    filter.title = { $regex: req.query.searchKey, $options: 'i' };
  }
  const blogs = await blogService.getBlogsAdmin(filter, options);
  res.status(httpStatus.OK).send(blogs);
});

const getBlogBySlug = catchAsync(async (req, res) => {
  const blog = await blogService.getBlogBySlug(req.params.slug);
  res.status(httpStatus.OK).send(blog);
});

const getBlogById = catchAsync(async (req, res) => {
  const blog = await blogService.getBlogById(req.params.id);
  res.status(httpStatus.OK).send(blog);
});

const updateBlog = catchAsync(async (req, res) => {
  const image = req.file;
  const blog = await blogService.updateBlog(req.params.id, image, req.body);
  res.status(httpStatus.OK).send(blog);
});

const changeStatus = catchAsync(async (req, res) => {
  const blog = await blogService.changeStatus(req.body.id, req.body.status);
  res.status(httpStatus.OK).send(blog);
});

const deleteBlog = catchAsync(async (req, res) => {
  await blogService.deleteBlog(req.params.id);
  res.status(httpStatus.NO_CONTENT).send();
});

module.exports = {
  addBlog,
  getBlogs,
  getBlogsAdmin,
  getBlogBySlug,
  getBlogById,
  updateBlog,
  changeStatus,
  deleteBlog,
};
