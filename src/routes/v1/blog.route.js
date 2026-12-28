const express = require('express');
const auth = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const blogValidation = require('../../validations/blog.validation');
const blogController = require('../../controllers/blog.controller');
const { setupMulter } = require('../../middlewares/multer');
const { writeLimiter } = require('../../middlewares/rateLimiter');
const { verifyCaptcha } = require('../../utils/captcha');

const router = express.Router();
const imgUpload = setupMulter('blogs', { maxFileSizeMB: 3 });

// Public routes
router.get('/categories', blogController.getCategories);
router.get('/public', validate(blogValidation.listPublicBlogs), blogController.getPublicBlogs);
router.get('/sitemap-slugs', blogController.getSitemapSlugs);
router.get('/get-blogs', blogController.getBlogs);
router.get('/get-blog-by-slug/:slug', blogController.getBlogBySlug);

// Authenticated user routes (verified email required to create/edit/submit posts)
router.get('/my-posts', auth(), blogController.getMyPosts);
router.get('/my-posts/:id', auth(), validate(blogValidation.postIdParam), blogController.getMyPostById);
router.post(
  '/my-posts',
  auth(),
  auth.requireVerifiedEmail,
  writeLimiter,
  imgUpload.single('image'),
  validate(blogValidation.createMyPost),
  verifyCaptcha,
  blogController.createMyPost
);
router.patch(
  '/my-posts/:id',
  auth(),
  auth.requireVerifiedEmail,
  writeLimiter,
  imgUpload.single('image'),
  validate(blogValidation.updateMyPost),
  blogController.updateMyPost
);
router.delete('/my-posts/:id', auth(), validate(blogValidation.postIdParam), blogController.deleteMyPost);

// Admin moderation routes
router.get('/admin/posts', auth('manageStore'), blogController.getBlogsAdmin);
router.get('/admin/revisions', auth('manageStore'), blogController.getPendingRevisionsAdmin);
router.patch(
  '/admin/posts/:id/approve',
  auth('manageStore'),
  validate(blogValidation.postIdParam),
  blogController.approvePostAdmin
);
router.patch(
  '/admin/posts/:id/reject',
  auth('manageStore'),
  validate(blogValidation.rejectReason),
  blogController.rejectPostAdmin
);
router.patch(
  '/admin/posts/:id/unpublish',
  auth('manageStore'),
  validate(blogValidation.postIdParam),
  blogController.unpublishPostAdmin
);
router.patch(
  '/admin/revisions/:id/approve',
  auth('manageStore'),
  validate(blogValidation.postIdParam),
  blogController.approveRevisionAdmin
);
router.patch(
  '/admin/revisions/:id/reject',
  auth('manageStore'),
  validate(blogValidation.rejectReason),
  blogController.rejectRevisionAdmin
);

// Legacy admin CRUD routes (kept for helena-spa-admin compatibility)
router.post('/add-blog', auth('manageStore'), imgUpload.single('image'), blogController.addBlog);
router.get('/get-blogs-admin', auth('manageStore'), blogController.getBlogsAdmin);
router.get('/get-blog-admin/:id', auth('manageStore'), blogController.getBlogById);
router.patch('/update-blog/:id', auth('manageStore'), imgUpload.single('image'), blogController.updateBlog);
router.patch('/change-status', auth('manageStore'), blogController.changeStatus);
router.delete('/delete-blog/:id', auth('manageStore'), blogController.deleteBlog);

module.exports = router;
