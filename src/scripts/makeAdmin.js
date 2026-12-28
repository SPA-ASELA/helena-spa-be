/* eslint-disable no-console */
const mongoose = require('mongoose');
const config = require('../config/config');
const { User } = require('../models');

async function makeAdmin() {
  const email = (process.argv[2] || '').trim().toLowerCase();
  if (!email) {
    console.error('Usage: npm run make:admin -- your-email@example.com');
    process.exit(1);
  }

  await mongoose.connect(config.mongoose.url, config.mongoose.options);

  const user = await User.findOne({ email });
  if (!user) {
    console.error(`No user found with email: ${email}`);
    console.error('Please sign up on the website first, then run this command again.');
    await mongoose.disconnect();
    process.exit(1);
  }

  user.role = 'admin';
  user.isEmailVerified = true;
  user.isBlocked = false;
  await user.save();

  console.log(`Success! ${user.email} is now an admin.`);
  await mongoose.disconnect();
}

makeAdmin().catch((err) => {
  console.error('Failed to promote user:', err.message);
  process.exit(1);
});
