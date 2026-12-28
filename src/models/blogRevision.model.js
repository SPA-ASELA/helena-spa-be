const mongoose = require('mongoose');
const { toJSON, paginate } = require('./plugins');
const Blog = require('./blog.model');

const blogRevisionSchema = mongoose.Schema(
  {
    blog: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Blog',
      required: true,
      index: true,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    excerpt: {
      type: String,
      required: true,
      trim: true,
      maxlength: 400,
    },
    category: {
      type: String,
      enum: Blog.CATEGORIES,
      default: 'Wellness & Massage',
    },
    image: {
      type: String,
      required: true,
      trim: true,
    },
    imageAlt: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200,
    },
    content: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    rejectionReason: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

blogRevisionSchema.plugin(toJSON);
blogRevisionSchema.plugin(paginate);

const BlogRevision = mongoose.model('BlogRevision', blogRevisionSchema);

module.exports = BlogRevision;
