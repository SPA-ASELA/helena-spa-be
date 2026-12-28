const express = require('express');
const auth = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const { setupMulter } = require('../../middlewares/multer');
const { writeLimiter } = require('../../middlewares/rateLimiter');
const userValidation = require('../../validations/user.validation');
const userController = require('../../controllers/user.controller');

const router = express.Router();
const avatarUpload = setupMulter('avatars', {
  maxFileSizeMB: 2,
  transformation: [{ width: 400, height: 400, crop: 'fill', gravity: 'face', quality: 'auto', fetch_format: 'auto' }],
});

router
  .route('/me')
  .get(auth(), userController.getMe)
  .patch(auth(), writeLimiter, avatarUpload.single('avatar'), validate(userValidation.updateMe), userController.updateMe);

router
  .route('/')
  .post(auth('manageUsers'), validate(userValidation.createUser), userController.createUser)
  .get(auth('getUsers'), validate(userValidation.getUsers), userController.getUsers);

router
  .route('/:userId/block')
  .patch(auth('manageUsers'), validate(userValidation.setBlockStatus), userController.setBlockStatus);

router
  .route('/:userId')
  .get(auth('getUsers'), validate(userValidation.getUser), userController.getUser)
  .patch(auth('manageUsers'), validate(userValidation.updateUser), userController.updateUser)
  .delete(auth('manageUsers'), validate(userValidation.deleteUser), userController.deleteUser);

module.exports = router;
