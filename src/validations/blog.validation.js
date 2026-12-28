const Joi = require('joi');
const Blog = require('../models/blog.model');
const { objectId } = require('./custom.validation');

const categoryField = Joi.string().valid(...Blog.CATEGORIES);

const listPublicBlogs = {
  query: Joi.object().keys({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(50).default(9),
    category: Joi.string().allow('').max(80),
    search: Joi.string().allow('').max(100),
  }),
};

const createMyPost = {
  body: Joi.object().keys({
    title: Joi.string().trim().min(5).max(180).required(),
    excerpt: Joi.string().trim().allow('').max(400),
    category: categoryField.required(),
    imageAlt: Joi.string().trim().allow('').max(200),
    content: Joi.string().min(20).max(100000).required(),
    action: Joi.string().valid('draft', 'submit').default('draft'),
    captchaToken: Joi.string().allow(''),
  }),
};

const updateMyPost = {
  params: Joi.object().keys({
    id: Joi.string().required().custom(objectId),
  }),
  body: Joi.object().keys({
    title: Joi.string().trim().min(5).max(180),
    excerpt: Joi.string().trim().allow('').max(400),
    category: categoryField,
    imageAlt: Joi.string().trim().allow('').max(200),
    content: Joi.string().min(20).max(100000),
    action: Joi.string().valid('draft', 'submit'),
  }),
};

const postIdParam = {
  params: Joi.object().keys({
    id: Joi.string().required().custom(objectId),
  }),
};

const rejectReason = {
  params: Joi.object().keys({
    id: Joi.string().required().custom(objectId),
  }),
  body: Joi.object().keys({
    reason: Joi.string().trim().min(3).max(1000).required(),
  }),
};

module.exports = {
  listPublicBlogs,
  createMyPost,
  updateMyPost,
  postIdParam,
  rejectReason,
};
