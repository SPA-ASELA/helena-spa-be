const mongoose = require('mongoose');
const { toJSON, paginate } = require('./plugins');

const BLOG_CATEGORIES = ['Wellness & Massage', 'Ayurveda', 'Skincare', 'Ella Travel Guide', 'Self-Care', 'Spa Tips'];

const BLOG_STATUSES = ['draft', 'pending', 'approved', 'rejected', 'unpublished', 'published'];

const blogSchema = mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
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
      enum: BLOG_CATEGORIES,
      default: 'Wellness & Massage',
    },
    date: {
      type: String,
      required: true,
      trim: true,
    },
    publishedAt: {
      type: Date,
      default: null,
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
      enum: BLOG_STATUSES,
      default: 'draft',
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    authorName: {
      type: String,
      default: 'Helena Spa Team',
      trim: true,
      maxlength: 80,
    },
    authorAvatar: {
      type: String,
      default: '',
      trim: true,
    },
    isUserGenerated: {
      type: Boolean,
      default: false,
    },
    rejectionReason: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },
    hasPendingRevision: {
      type: Boolean,
      default: false,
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

blogSchema.index({ status: 1, category: 1, publishedAt: -1 });
blogSchema.index({ author: 1, updatedAt: -1 });

blogSchema.plugin(toJSON);
blogSchema.plugin(paginate);

const Blog = mongoose.model('Blog', blogSchema);
Blog.CATEGORIES = BLOG_CATEGORIES;
Blog.STATUSES = BLOG_STATUSES;

module.exports = Blog;
