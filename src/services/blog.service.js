const httpStatus = require('http-status');
const { Blog, BlogRevision } = require('../models');
const ApiError = require('../utils/ApiError');
const cloudinary = require('../config/cloudinary');
const logger = require('../config/logger');
const { sanitizeBlogHtml, stripHtmlToText } = require('../utils/sanitizeBlogHtml');
const emailService = require('./email.service');

const LIVE_STATUSES = ['approved', 'published'];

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

const formatDisplayDate = (date = new Date()) => {
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'Asia/Colombo',
  });
};

const generateSlug = (title) => {
  return String(title)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 120);
};

const generateUniqueSlug = async (title, excludeId = null) => {
  const base = generateSlug(title) || `post-${Date.now()}`;
  let candidate = base;
  let counter = 2;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const query = excludeId ? { slug: candidate, _id: { $ne: excludeId } } : { slug: candidate };
    // eslint-disable-next-line no-await-in-loop
    const existing = await Blog.findOne(query).select('_id').lean();
    if (!existing) return candidate;
    candidate = `${base}-${counter}`;
    counter += 1;
  }
};

const buildExcerpt = (rawExcerpt, sanitizedHtml) => {
  const trimmed = String(rawExcerpt || '').trim();
  if (trimmed) return trimmed.slice(0, 300);
  const plain = stripHtmlToText(sanitizedHtml);
  return plain.length > 180 ? `${plain.slice(0, 177).trim()}...` : plain;
};

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Public APIs
const getCategories = () => Blog.CATEGORIES;

const getPublicBlogs = async ({ page = 1, limit = 9, category = '', search = '' } = {}) => {
  const filter = { status: { $in: LIVE_STATUSES } };
  if (category && category !== 'All' && Blog.CATEGORIES.includes(category)) {
    filter.category = category;
  }
  if (search && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ title: regex }, { excerpt: regex }];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(50, Math.max(1, Number(limit) || 9));
  const skip = (pageNum - 1) * limitNum;

  const [docs, totalResults] = await Promise.all([
    Blog.find(filter)
      .select('slug title excerpt category date publishedAt image imageAlt authorName authorAvatar isUserGenerated')
      .sort({ publishedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Blog.countDocuments(filter),
  ]);

  const results = docs.map((doc) => ({
    id: doc._id.toString(),
    slug: doc.slug,
    title: doc.title,
    excerpt: doc.excerpt,
    category: doc.category,
    date: doc.date,
    publishedAt: doc.publishedAt,
    image: doc.image,
    imageAlt: doc.imageAlt || doc.title,
    authorName: doc.authorName || 'Helena Spa Team',
    authorAvatar: doc.authorAvatar || '',
    isUserGenerated: !!doc.isUserGenerated,
  }));

  return {
    results,
    page: pageNum,
    limit: limitNum,
    totalPages: Math.max(1, Math.ceil(totalResults / limitNum)),
    totalResults,
    categories: Blog.CATEGORIES,
  };
};

// Backward-compatible public array endpoint
const getBlogs = async () => {
  const { results } = await getPublicBlogs({ page: 1, limit: 100 });
  return results;
};

const getPublicSitemapSlugs = async () => {
  const docs = await Blog.find({ status: { $in: LIVE_STATUSES } })
    .select('slug publishedAt updatedAt')
    .sort({ publishedAt: -1 })
    .lean();
  return docs.map((doc) => ({
    slug: doc.slug,
    lastmod: (doc.updatedAt || doc.publishedAt || new Date()).toISOString(),
  }));
};

const getBlogBySlug = async (slug) => {
  const blog = await Blog.findOne({ slug: String(slug).toLowerCase(), status: { $in: LIVE_STATUSES } })
    .populate('author', 'name avatar bio')
    .lean();
  if (!blog) throw new ApiError(httpStatus.NOT_FOUND, 'Blog post not found');

  return {
    id: blog._id.toString(),
    slug: blog.slug,
    title: blog.title,
    excerpt: blog.excerpt,
    category: blog.category,
    date: blog.date,
    publishedAt: blog.publishedAt,
    updatedAt: blog.updatedAt,
    image: blog.image,
    imageAlt: blog.imageAlt || blog.title,
    content: sanitizeBlogHtml(blog.content, { isUserPost: !!blog.isUserGenerated }),
    authorName: blog.author?.name || blog.authorName || 'Helena Spa Team',
    authorAvatar: blog.author?.avatar || blog.authorAvatar || '',
    authorBio: blog.author?.bio || '',
    isUserGenerated: !!blog.isUserGenerated,
  };
};

// Author (User) APIs
const getMyPosts = async (userId) => {
  const posts = await Blog.find({ author: userId }).sort({ updatedAt: -1 }).lean();
  const postIds = posts.map((p) => p._id);
  const revisions = await BlogRevision.find({ blog: { $in: postIds }, author: userId })
    .sort({ createdAt: -1 })
    .lean();

  const latestRevisionByPost = new Map();
  revisions.forEach((rev) => {
    const key = rev.blog.toString();
    if (!latestRevisionByPost.has(key)) {
      latestRevisionByPost.set(key, {
        id: rev._id.toString(),
        status: rev.status,
        title: rev.title,
        rejectionReason: rev.rejectionReason || '',
        updatedAt: rev.updatedAt,
      });
    }
  });

  return posts.map((p) => ({
    id: p._id.toString(),
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    category: p.category,
    date: p.date,
    publishedAt: p.publishedAt,
    updatedAt: p.updatedAt,
    image: p.image,
    imageAlt: p.imageAlt || p.title,
    status: p.status,
    rejectionReason: p.rejectionReason || '',
    hasPendingRevision: !!p.hasPendingRevision,
    latestRevision: latestRevisionByPost.get(p._id.toString()) || null,
  }));
};

const getMyPostById = async (user, id) => {
  const blog = await Blog.findById(id).lean();
  if (!blog) throw new ApiError(httpStatus.NOT_FOUND, 'Blog post not found');
  const isOwner = blog.author && blog.author.toString() === user.id.toString();
  if (!isOwner && user.role !== 'admin') {
    throw new ApiError(httpStatus.FORBIDDEN, 'You do not have permission to view this post.');
  }

  const pendingRevision = await BlogRevision.findOne({ blog: blog._id, status: 'pending' }).sort({ createdAt: -1 }).lean();

  return {
    id: blog._id.toString(),
    slug: blog.slug,
    title: pendingRevision ? pendingRevision.title : blog.title,
    excerpt: pendingRevision ? pendingRevision.excerpt : blog.excerpt,
    category: pendingRevision ? pendingRevision.category : blog.category,
    image: pendingRevision ? pendingRevision.image : blog.image,
    imageAlt: (pendingRevision ? pendingRevision.imageAlt : blog.imageAlt) || blog.title,
    content: pendingRevision ? pendingRevision.content : blog.content,
    status: blog.status,
    rejectionReason: blog.rejectionReason || '',
    hasPendingRevision: !!pendingRevision,
    pendingRevisionId: pendingRevision ? pendingRevision._id.toString() : null,
    isLive: LIVE_STATUSES.includes(blog.status),
  };
};

const createMyPost = async (user, imageFile, data) => {
  if (!imageFile || !imageFile.path) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Please upload a cover image (JPG, PNG, or WebP).');
  }

  const isSubmit = data.action === 'submit';
  const sanitizedContent = sanitizeBlogHtml(data.content, { isUserPost: user.role !== 'admin' });
  if (stripHtmlToText(sanitizedContent).length < 20) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Post content is too short.');
  }

  const now = new Date();
  const slug = await generateUniqueSlug(data.title);
  const status = isSubmit ? 'pending' : 'draft';

  const blog = await Blog.create({
    slug,
    title: data.title.trim(),
    excerpt: buildExcerpt(data.excerpt, sanitizedContent),
    category: data.category,
    date: formatDisplayDate(now),
    publishedAt: null,
    image: imageFile.path,
    imageAlt: (data.imageAlt || data.title).trim(),
    content: sanitizedContent,
    status,
    author: user.id,
    authorName: user.name,
    authorAvatar: user.avatar || '',
    isUserGenerated: user.role !== 'admin',
    rejectionReason: '',
    hasPendingRevision: false,
  });

  if (isSubmit) {
    emailService
      .sendAdminNewSubmissionEmail({
        postTitle: blog.title,
        authorName: user.name,
        authorEmail: user.email,
        isRevision: false,
      })
      .catch((err) => logger.warn(`Admin submission email failed: ${err.message}`));
  }

  return blog;
};

const updateMyPost = async (user, id, imageFile, data) => {
  const blog = await Blog.findById(id);
  if (!blog) throw new ApiError(httpStatus.NOT_FOUND, 'Blog post not found');

  const isOwner = blog.author && blog.author.toString() === user.id.toString();
  if (!isOwner && user.role !== 'admin') {
    throw new ApiError(httpStatus.FORBIDDEN, 'You do not have permission to edit this post.');
  }

  const isUserPost = user.role !== 'admin' && blog.isUserGenerated !== false;
  const nextTitle = data.title !== undefined ? data.title.trim() : blog.title;
  const nextCategory = data.category !== undefined ? data.category : blog.category;
  const nextContent = data.content !== undefined ? sanitizeBlogHtml(data.content, { isUserPost }) : blog.content;
  const nextExcerpt = buildExcerpt(data.excerpt !== undefined ? data.excerpt : blog.excerpt, nextContent);
  const nextImageAlt = data.imageAlt !== undefined ? data.imageAlt.trim() : blog.imageAlt || nextTitle;

  if (stripHtmlToText(nextContent).length < 20) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Post content is too short.');
  }

  // If editing an already-live (approved/published) post, create/update a pending revision
  // so the old version stays live until an admin approves the changes.
  if (LIVE_STATUSES.includes(blog.status)) {
    const existingRevision = await BlogRevision.findOne({ blog: blog._id, status: 'pending' });
    const nextImage = imageFile?.path || existingRevision?.image || blog.image;

    if (existingRevision) {
      if (imageFile?.path && existingRevision.image && existingRevision.image !== blog.image) {
        const oldId = getPublicId(existingRevision.image);
        if (oldId) await cloudinary.uploader.destroy(oldId).catch(() => {});
      }
      existingRevision.title = nextTitle;
      existingRevision.excerpt = nextExcerpt;
      existingRevision.category = nextCategory;
      existingRevision.image = nextImage;
      existingRevision.imageAlt = nextImageAlt;
      existingRevision.content = nextContent;
      await existingRevision.save();
    } else {
      await BlogRevision.create({
        blog: blog._id,
        author: user.id,
        title: nextTitle,
        excerpt: nextExcerpt,
        category: nextCategory,
        image: nextImage,
        imageAlt: nextImageAlt,
        content: nextContent,
        status: 'pending',
      });
    }

    blog.hasPendingRevision = true;
    await blog.save();

    emailService
      .sendAdminNewSubmissionEmail({
        postTitle: nextTitle,
        authorName: user.name,
        authorEmail: user.email,
        isRevision: true,
      })
      .catch((err) => logger.warn(`Admin revision email failed: ${err.message}`));

    return {
      mode: 'revision',
      message: 'Your changes have been submitted as a revision. The current version remains live until approved.',
      post: blog,
    };
  }

  // Otherwise (draft / rejected / unpublished / pending), update the post directly
  if (imageFile?.path) {
    const oldPublicId = getPublicId(blog.image);
    if (oldPublicId) await cloudinary.uploader.destroy(oldPublicId).catch(() => {});
    blog.image = imageFile.path;
  }

  if (data.title && nextTitle !== blog.title && blog.status === 'draft') {
    blog.slug = await generateUniqueSlug(nextTitle, blog._id);
  }

  blog.title = nextTitle;
  blog.excerpt = nextExcerpt;
  blog.category = nextCategory;
  blog.imageAlt = nextImageAlt;
  blog.content = nextContent;
  blog.authorName = user.name;
  blog.authorAvatar = user.avatar || blog.authorAvatar;

  const isSubmit = data.action === 'submit';
  if (isSubmit) {
    blog.status = 'pending';
    blog.rejectionReason = '';
  } else if (data.action === 'draft' && blog.status === 'rejected') {
    blog.status = 'draft';
  }

  await blog.save();

  if (isSubmit) {
    emailService
      .sendAdminNewSubmissionEmail({
        postTitle: blog.title,
        authorName: user.name,
        authorEmail: user.email,
        isRevision: false,
      })
      .catch((err) => logger.warn(`Admin submission email failed: ${err.message}`));
  }

  return {
    mode: 'post',
    message: isSubmit ? 'Your post has been submitted for admin approval.' : 'Draft saved.',
    post: blog,
  };
};

const deleteMyPost = async (user, id) => {
  const blog = await Blog.findById(id);
  if (!blog) throw new ApiError(httpStatus.NOT_FOUND, 'Blog post not found');

  const isOwner = blog.author && blog.author.toString() === user.id.toString();
  if (!isOwner && user.role !== 'admin') {
    throw new ApiError(httpStatus.FORBIDDEN, 'You do not have permission to delete this post.');
  }

  const revisions = await BlogRevision.find({ blog: blog._id }).lean();
  for (const rev of revisions) {
    if (rev.image && rev.image !== blog.image) {
      const revPubId = getPublicId(rev.image);
      // eslint-disable-next-line no-await-in-loop
      if (revPubId) await cloudinary.uploader.destroy(revPubId).catch(() => {});
    }
  }
  await BlogRevision.deleteMany({ blog: blog._id });

  const publicId = getPublicId(blog.image);
  if (publicId) await cloudinary.uploader.destroy(publicId).catch(() => {});
  await blog.deleteOne();
  return blog;
};

// Admin APIs
const getBlogsAdmin = async (filter, options) => {
  const pageNum = Math.max(1, Number(options.page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(options.limit) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [docs, totalResults] = await Promise.all([
    Blog.find(filter)
      .populate('author', 'name email avatar isBlocked')
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Blog.countDocuments(filter),
  ]);

  const results = docs.map((doc) => ({
    id: doc._id.toString(),
    slug: doc.slug,
    title: doc.title,
    excerpt: doc.excerpt,
    category: doc.category,
    date: doc.date,
    publishedAt: doc.publishedAt,
    updatedAt: doc.updatedAt,
    image: doc.image,
    imageAlt: doc.imageAlt || doc.title,
    content: sanitizeBlogHtml(doc.content, { isUserPost: !!doc.isUserGenerated }),
    status: doc.status,
    rejectionReason: doc.rejectionReason || '',
    hasPendingRevision: !!doc.hasPendingRevision,
    isUserGenerated: !!doc.isUserGenerated,
    authorName: doc.author?.name || doc.authorName || 'Helena Spa Team',
    authorEmail: doc.author?.email || '',
    authorAvatar: doc.author?.avatar || doc.authorAvatar || '',
    authorId: doc.author?._id?.toString() || null,
    authorIsBlocked: !!doc.author?.isBlocked,
  }));

  return {
    results,
    page: pageNum,
    limit: limitNum,
    totalPages: Math.max(1, Math.ceil(totalResults / limitNum)),
    totalResults,
  };
};

const getPendingRevisionsAdmin = async () => {
  const revisions = await BlogRevision.find({ status: 'pending' })
    .populate('author', 'name email avatar isBlocked')
    .populate('blog', 'slug title image category status content excerpt')
    .sort({ createdAt: -1 })
    .lean();

  return revisions
    .filter((rev) => rev.blog)
    .map((rev) => ({
      id: rev._id.toString(),
      blogId: rev.blog._id.toString(),
      blogSlug: rev.blog.slug,
      currentTitle: rev.blog.title,
      currentCategory: rev.blog.category,
      currentImage: rev.blog.image,
      currentExcerpt: rev.blog.excerpt,
      title: rev.title,
      excerpt: rev.excerpt,
      category: rev.category,
      image: rev.image,
      imageAlt: rev.imageAlt || rev.title,
      content: sanitizeBlogHtml(rev.content, { isUserPost: true }),
      status: rev.status,
      updatedAt: rev.updatedAt,
      authorName: rev.author?.name || 'Author',
      authorEmail: rev.author?.email || '',
      authorId: rev.author?._id?.toString() || null,
    }));
};

const approvePostAdmin = async (adminUser, id) => {
  const blog = await Blog.findById(id).populate('author', 'name email');
  if (!blog) throw new ApiError(httpStatus.NOT_FOUND, 'Blog post not found');

  const now = new Date();
  blog.status = 'approved';
  blog.rejectionReason = '';
  blog.reviewedBy = adminUser.id;
  blog.reviewedAt = now;
  if (!blog.publishedAt) {
    blog.publishedAt = now;
    blog.date = formatDisplayDate(now);
  }
  await blog.save();

  if (blog.author?.email) {
    emailService
      .sendAuthorDecisionEmail({
        to: blog.author.email,
        authorName: blog.author.name,
        postTitle: blog.title,
        slug: blog.slug,
        decision: 'approved',
        isRevision: false,
      })
      .catch((err) => logger.warn(`Author approval email failed: ${err.message}`));
  }

  return blog;
};

const rejectPostAdmin = async (adminUser, id, reason) => {
  const blog = await Blog.findById(id).populate('author', 'name email');
  if (!blog) throw new ApiError(httpStatus.NOT_FOUND, 'Blog post not found');

  blog.status = 'rejected';
  blog.rejectionReason = String(reason).trim();
  blog.reviewedBy = adminUser.id;
  blog.reviewedAt = new Date();
  await blog.save();

  if (blog.author?.email) {
    emailService
      .sendAuthorDecisionEmail({
        to: blog.author.email,
        authorName: blog.author.name,
        postTitle: blog.title,
        slug: blog.slug,
        decision: 'rejected',
        reason: blog.rejectionReason,
        isRevision: false,
      })
      .catch((err) => logger.warn(`Author rejection email failed: ${err.message}`));
  }

  return blog;
};

const unpublishPostAdmin = async (adminUser, id) => {
  const blog = await Blog.findById(id);
  if (!blog) throw new ApiError(httpStatus.NOT_FOUND, 'Blog post not found');

  blog.status = 'unpublished';
  blog.reviewedBy = adminUser.id;
  blog.reviewedAt = new Date();
  await blog.save();
  return blog;
};

const approveRevisionAdmin = async (adminUser, revisionId) => {
  const revision = await BlogRevision.findById(revisionId).populate('author', 'name email');
  if (!revision) throw new ApiError(httpStatus.NOT_FOUND, 'Revision not found');
  if (revision.status !== 'pending') {
    throw new ApiError(httpStatus.BAD_REQUEST, 'This revision has already been reviewed.');
  }

  const blog = await Blog.findById(revision.blog);
  if (!blog) throw new ApiError(httpStatus.NOT_FOUND, 'Original blog post not found');

  // If cover image changed, clean up old image from Cloudinary
  if (revision.image && revision.image !== blog.image) {
    const oldId = getPublicId(blog.image);
    if (oldId) await cloudinary.uploader.destroy(oldId).catch(() => {});
  }

  blog.title = revision.title;
  blog.excerpt = revision.excerpt;
  blog.category = revision.category;
  blog.image = revision.image;
  blog.imageAlt = revision.imageAlt || revision.title;
  blog.content = sanitizeBlogHtml(revision.content, { isUserPost: !!blog.isUserGenerated });
  blog.status = 'approved';
  blog.hasPendingRevision = false;
  blog.reviewedBy = adminUser.id;
  blog.reviewedAt = new Date();
  await blog.save();

  revision.status = 'approved';
  revision.reviewedBy = adminUser.id;
  revision.reviewedAt = new Date();
  await revision.save();

  if (revision.author?.email) {
    emailService
      .sendAuthorDecisionEmail({
        to: revision.author.email,
        authorName: revision.author.name,
        postTitle: blog.title,
        slug: blog.slug,
        decision: 'approved',
        isRevision: true,
      })
      .catch((err) => logger.warn(`Author revision approval email failed: ${err.message}`));
  }

  return blog;
};

const rejectRevisionAdmin = async (adminUser, revisionId, reason) => {
  const revision = await BlogRevision.findById(revisionId).populate('author', 'name email');
  if (!revision) throw new ApiError(httpStatus.NOT_FOUND, 'Revision not found');
  if (revision.status !== 'pending') {
    throw new ApiError(httpStatus.BAD_REQUEST, 'This revision has already been reviewed.');
  }

  revision.status = 'rejected';
  revision.rejectionReason = String(reason).trim();
  revision.reviewedBy = adminUser.id;
  revision.reviewedAt = new Date();
  await revision.save();

  const blog = await Blog.findById(revision.blog);
  if (blog) {
    const otherPending = await BlogRevision.countDocuments({ blog: blog._id, status: 'pending' });
    blog.hasPendingRevision = otherPending > 0;
    await blog.save();
  }

  if (revision.author?.email) {
    emailService
      .sendAuthorDecisionEmail({
        to: revision.author.email,
        authorName: revision.author.name,
        postTitle: revision.title,
        slug: blog?.slug || '',
        decision: 'rejected',
        reason: revision.rejectionReason,
        isRevision: true,
      })
      .catch((err) => logger.warn(`Author revision rejection email failed: ${err.message}`));
  }

  return revision;
};

// Legacy admin CRUD compatibility (used by helena-spa-admin)
const addBlog = async (image, data) => {
  const sanitizedContent = sanitizeBlogHtml(data.content, { isUserPost: false });
  const slug = data.slug ? generateSlug(data.slug) : await generateUniqueSlug(data.title);
  const now = new Date();
  const payload = {
    ...data,
    image: image?.path || data.image,
    slug,
    content: sanitizedContent,
    excerpt: buildExcerpt(data.excerpt, sanitizedContent),
    date: data.date || formatDisplayDate(now),
    publishedAt: data.status === 'draft' ? null : now,
    isUserGenerated: false,
  };
  return Blog.create(payload);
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

  if (data.content !== undefined) {
    blog.content = sanitizeBlogHtml(data.content, { isUserPost: !!blog.isUserGenerated });
  }
  if (data.title && !data.slug) {
    blog.slug = await generateUniqueSlug(data.title, blog._id);
  }
  ['title', 'excerpt', 'category', 'date', 'imageAlt', 'status', 'slug'].forEach((key) => {
    if (data[key] !== undefined) blog[key] = data[key];
  });
  await blog.save();
  return blog;
};

const changeStatus = async (id, status) => {
  const blog = await Blog.findById(id);
  if (!blog) throw new ApiError(httpStatus.NOT_FOUND, 'Blog post not found');
  blog.status = status;
  if (LIVE_STATUSES.includes(status) && !blog.publishedAt) {
    blog.publishedAt = new Date();
  }
  await blog.save();
  return blog;
};

const deleteBlog = async (id) => {
  const blog = await Blog.findById(id);
  if (!blog) throw new ApiError(httpStatus.NOT_FOUND, 'Blog post not found');
  await BlogRevision.deleteMany({ blog: blog._id });
  const publicId = getPublicId(blog.image);
  if (publicId) await cloudinary.uploader.destroy(publicId).catch(() => {});
  await blog.deleteOne();
  return blog;
};

module.exports = {
  getCategories,
  getPublicBlogs,
  getBlogs,
  getPublicSitemapSlugs,
  getBlogBySlug,
  getMyPosts,
  getMyPostById,
  createMyPost,
  updateMyPost,
  deleteMyPost,
  getBlogsAdmin,
  getPendingRevisionsAdmin,
  approvePostAdmin,
  rejectPostAdmin,
  unpublishPostAdmin,
  approveRevisionAdmin,
  rejectRevisionAdmin,
  addBlog,
  getBlogById,
  updateBlog,
  changeStatus,
  deleteBlog,
};
