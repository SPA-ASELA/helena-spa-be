const express = require('express');
const authRoute = require('./auth.route');
const userRoute = require('./user.route');
const docsRoute = require('./docs.route');
const config = require('../../config/config');
const contact = require('./contact.route');
const bookings = require('./booking.route');
const store = require('./store.route');
const orders = require('./orders.route');
const menuItem = require('./menuItem.route');
const priceItem = require('./priceItem.route');
const blog = require('./blog.route');

const router = express.Router();

const defaultRoutes = [
  {
    path: '/auth',
    route: authRoute,
  },
  {
    path: '/users',
    route: userRoute,
  },
  {
    path: '/contacts',
    route: contact,
  },
  {
    path: '/bookings',
    route: bookings,
  },
  {
    path: '/store',
    route: store,
  },
  {
    path: '/orders',
    route: orders,
  },
  {
    path: '/menu',
    route: menuItem,
  },
  {
    path: '/price',
    route: priceItem,
  },
  {
    path: '/blogs',
    route: blog,
  },
];

const devRoutes = [
  // routes available only in development mode
  {
    path: '/docs',
    route: docsRoute,
  },
];

defaultRoutes.forEach((route) => {
  router.use(route.path, route.route);
});

/* istanbul ignore next */
if (config.env === 'development') {
  devRoutes.forEach((route) => {
    router.use(route.path, route.route);
  });
}

module.exports = router;
