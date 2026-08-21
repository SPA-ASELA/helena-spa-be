const express = require('express');
const auth = require('../../middlewares/auth');
const priceController = require('../../controllers/priceItem.controller');
const { setupMulter } = require('../../middlewares/multer');

const router = express.Router();
const imgUpload = setupMulter('price');

// Public routes
router.get('/get-items', priceController.getItems);
router.get('/get-item/:id', priceController.getItem);

// Admin routes
router.post('/add-item', auth('manageStore'), imgUpload.single('image'), priceController.addItem);
router.get('/get-items-admin', auth('manageStore'), priceController.getItemsAdmin);
router.patch('/update-item/:id', auth('manageStore'), imgUpload.single('image'), priceController.updateItem);
router.patch('/change-status', auth('manageStore'), priceController.changeStatus);
router.patch('/reorder-items', auth('manageStore'), priceController.reorderItems);
router.delete('/delete-item/:id', auth('manageStore'), priceController.deleteItem);

module.exports = router;
