const httpStatus = require('http-status');
const catchAsync = require('../utils/catchAsync');
const pick = require('../utils/pick');
const { blogService } = require('../services');

// Public controllers
const getCategories = catchAsync(async (req, res) => {
  res.status(httpStatus.OK).send({ categories: blogService.getCategories() });
});

const getPublicBlogs = catchAsync(async (req, res) => {
  const result = await blogService.getPublicBlogs(req.query);
  res.status(httpStatus.OK).send(result);
});

const getBlogs = catchAsync(async (req, res) => {
  const blogs = await blogService.getBlogs();
  res.status(httpStatus.OK).send(blogs);
});

const getSitemapSlugs = catchAsync(async (req, res) => {
  const slugs = await blogService.getPublicSitemapSlugs();
  res.status(httpStatus.OK).send({ slugs });
});

const getBlogBySlug = catchAsync(async (req, res) => {
  const blog = await blogService.getBlogBySlug(req.params.slug);
  res.status(httpStatus.OK).send(blog);
});

// Authenticated user controllers
const getMyPosts = catchAsync(async (req, res) => {
  const posts = await blogService.getMyPosts(req.user.id);
  res.status(httpStatus.OK).send({ results: posts });
});

const getMyPostById = catchAsync(async (req, res) => {
  const post = await blogService.getMyPostById(req.user, req.params.id);
  res.status(httpStatus.OK).send(post);
});

const createMyPost = catchAsync(async (req, res) => {
  const post = await blogService.createMyPost(req.user, req.file, req.body);
  res.status(httpStatus.CREATED).send(post);
});

const updateMyPost = catchAsync(async (req, res) => {
  const result = await blogService.updateMyPost(req.user, req.params.id, req.file, req.body);
  res.status(httpStatus.OK).send(result);
});

const deleteMyPost = catchAsync(async (req, res) => {
  await blogService.deleteMyPost(req.user, req.params.id);
  res.status(httpStatus.NO_CONTENT).send();
});

// Admin controllers
const addBlog = catchAsync(async (req, res) => {
  const blog = await blogService.addBlog(req.file, req.body);
  res.status(httpStatus.CREATED).send(blog);
});

const getBlogsAdmin = catchAsync(async (req, res) => {
  const filter = pick(req.query, ['status']);
  const options = pick(req.query, ['sortBy', 'limit', 'page']);
  if (req.query.searchKey) {
    const escaped = String(req.query.searchKey).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.title = { $regex: escaped, $options: 'i' };
  }
  const blogs = await blogService.getBlogsAdmin(filter, options);
  res.status(httpStatus.OK).send(blogs);
});

const getPendingRevisionsAdmin = catchAsync(async (req, res) => {
  const results = await blogService.getPendingRevisionsAdmin();
  res.status(httpStatus.OK).send({ results });
});

const approvePostAdmin = catchAsync(async (req, res) => {
  const blog = await blogService.approvePostAdmin(req.user, req.params.id);
  res.status(httpStatus.OK).send(blog);
});

const rejectPostAdmin = catchAsync(async (req, res) => {
  const blog = await blogService.rejectPostAdmin(req.user, req.params.id, req.body.reason);
  res.status(httpStatus.OK).send(blog);
});

const unpublishPostAdmin = catchAsync(async (req, res) => {
  const blog = await blogService.unpublishPostAdmin(req.user, req.params.id);
  res.status(httpStatus.OK).send(blog);
});

const approveRevisionAdmin = catchAsync(async (req, res) => {
  const blog = await blogService.approveRevisionAdmin(req.user, req.params.id);
  res.status(httpStatus.OK).send(blog);
});

const rejectRevisionAdmin = catchAsync(async (req, res) => {
  const revision = await blogService.rejectRevisionAdmin(req.user, req.params.id, req.body.reason);
  res.status(httpStatus.OK).send(revision);
});

const getBlogById = catchAsync(async (req, res) => {
  const blog = await blogService.getBlogById(req.params.id);
  res.status(httpStatus.OK).send(blog);
});

const updateBlog = catchAsync(async (req, res) => {
  const blog = await blogService.updateBlog(req.params.id, req.file, req.body);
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
  getCategories,
  getPublicBlogs,
  getBlogs,
  getSitemapSlugs,
  getBlogBySlug,
  getMyPosts,
  getMyPostById,
  createMyPost,
  updateMyPost,
  deleteMyPost,
  addBlog,
  getBlogsAdmin,
  getPendingRevisionsAdmin,
  approvePostAdmin,
  rejectPostAdmin,
  unpublishPostAdmin,
  approveRevisionAdmin,
  rejectRevisionAdmin,
  getBlogById,
  updateBlog,
  changeStatus,
  deleteBlog,
};
