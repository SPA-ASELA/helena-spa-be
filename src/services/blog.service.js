const httpStatus = require('http-status');
const { Blog } = require('../models');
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

// Auto-generate slug from title
const generateSlug = (title) => {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
};

const addBlog = async (image, data) => {
  data.image = image.path;
  if (!data.slug) {
    data.slug = generateSlug(data.title);
  }
  const blog = await Blog.create(data);
  return blog;
};

const getBlogs = async () => {
  const blogs = await Blog.find({ status: 'published' }).sort({ createdAt: -1 });
  return blogs;
};

const getBlogsAdmin = async (filter, options) => {
  const blogs = await Blog.paginate(filter, options);
  return blogs;
};

const getBlogBySlug = async (slug) => {
  const blog = await Blog.findOne({ slug, status: 'published' });
  if (!blog) throw new ApiError(httpStatus.NOT_FOUND, 'Blog post not found');
  return blog;
};

const getBlogById = async (id) => {
  const blog = await Blog.findById(id);
  if (!blog) throw new ApiError(httpStatus.NOT_FOUND, 'Blog post not found');
  return blog;
};

const updateBlog = async (id, image, data) => {
  const blog = await Blog.findById(id);
  if (!blog) throw new ApiError(httpStatus.NOT_FOUND, 'Blog post not found');

  if (image) {
    const publicId = getPublicId(blog.image);
    if (publicId) await cloudinary.uploader.destroy(publicId).catch(() => {});
    blog.image = image.path;
  }

  // Regenerate slug if title changed and slug not manually set
  if (data.title && !data.slug) {
    data.slug = generateSlug(data.title);
  }

  Object.keys(data).forEach((key) => {
    if (key !== 'image' && data[key] !== undefined) {
      blog[key] = data[key];
    }
  });

  await blog.save();
  return blog;
};

const changeStatus = async (id, status) => {
  const blog = await Blog.findById(id);
  if (!blog) throw new ApiError(httpStatus.NOT_FOUND, 'Blog post not found');
  blog.status = status;
  await blog.save();
  return blog;
};

const deleteBlog = async (id) => {
  const blog = await Blog.findById(id);
  if (!blog) throw new ApiError(httpStatus.NOT_FOUND, 'Blog post not found');
  const publicId = getPublicId(blog.image);
  if (publicId) await cloudinary.uploader.destroy(publicId).catch(() => {});
  await blog.deleteOne();
  return blog;
};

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
