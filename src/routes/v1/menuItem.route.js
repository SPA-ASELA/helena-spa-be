const express = require('express');
const auth = require('../../middlewares/auth');
const menuController = require('../../controllers/menuItem.controller');
const { setupMulter } = require('../../middlewares/multer');

const router = express.Router();
const imgUpload = setupMulter('menu');

// Public routes
router.get('/get-items', menuController.getItemsByCategory);
router.get('/get-all', menuController.getAllCategories);
router.get('/get-item/:id', menuController.getItem);

// Admin routes
router.post('/add-item', auth('manageStore'), imgUpload.single('image'), menuController.addItem);
router.get('/get-items-admin', auth('manageStore'), menuController.getItemsAdmin);
router.patch('/update-item/:id', auth('manageStore'), imgUpload.single('image'), menuController.updateItem);
router.patch('/change-status', auth('manageStore'), menuController.changeStatus);
router.delete('/delete-item/:id', auth('manageStore'), menuController.deleteItem);

module.exports = router;
