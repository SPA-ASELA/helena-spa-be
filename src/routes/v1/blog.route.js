const express = require('express');
const auth = require('../../middlewares/auth');
const blogController = require('../../controllers/blog.controller');
const { setupMulter } = require('../../middlewares/multer');

const router = express.Router();
const imgUpload = setupMulter('blogs');

// Public routes
router.get('/get-blogs', blogController.getBlogs);
router.get('/get-blog-by-slug/:slug', blogController.getBlogBySlug);

// Admin routes
router.post('/add-blog', auth('manageStore'), imgUpload.single('image'), blogController.addBlog);
router.get('/get-blogs-admin', auth('manageStore'), blogController.getBlogsAdmin);
router.get('/get-blog-admin/:id', auth('manageStore'), blogController.getBlogById);
router.patch('/update-blog/:id', auth('manageStore'), imgUpload.single('image'), blogController.updateBlog);
router.patch('/change-status', auth('manageStore'), blogController.changeStatus);
router.delete('/delete-blog/:id', auth('manageStore'), blogController.deleteBlog);

module.exports = router;
