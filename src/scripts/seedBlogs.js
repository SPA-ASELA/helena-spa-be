/* eslint-disable no-console */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const mongoose = require('mongoose');
const config = require('../config/config');
const { Blog } = require('../models');
const { sanitizeBlogHtml } = require('../utils/sanitizeBlogHtml');

const CATEGORY_MAP = {
  'benefits-of-regular-massage-therapy': 'Wellness & Massage',
  'ultimate-skincare-routine-for-glowing-skin': 'Skincare',
  'how-to-create-spa-experience-at-home': 'Self-Care',
  'top-10-things-to-do-in-ella-sri-lanka-2026-guide': 'Ella Travel Guide',
  'complete-guide-to-ayurvedic-massage-in-sri-lanka': 'Ayurveda',
  'benefits-of-shirodhara-therapy-for-mind-relaxation': 'Ayurveda',
  'best-time-to-visit-ella-sri-lanka-weather-guide': 'Ella Travel Guide',
  'top-wellness-experiences-in-ella-for-tourists': 'Wellness & Massage',
  'what-to-expect-during-your-first-spa-visit': 'Spa Tips',
  'natural-skin-care-tips-using-ayurvedic-methods': 'Skincare',
  'why-tourists-love-ella-sri-lanka': 'Ella Travel Guide',
  'stress-relief-techniques-for-modern-life': 'Self-Care',
  'best-places-to-relax-in-ela-after-hiking': 'Ella Travel Guide',
};

function loadBlogDataFromFrontend() {
  const filePath = path.resolve(__dirname, '../../../helena-spa-fe/utils/blogData.ts');
  const source = fs.readFileSync(filePath, 'utf8');
  const match = source.match(/export const blogPosts[^=]*=\s*(\[[\s\S]*\]);/);
  if (!match) {
    throw new Error(`Could not parse blogPosts array from ${filePath}`);
  }
  const posts = vm.runInNewContext(match[1], {}, { timeout: 1000 });
  if (!Array.isArray(posts) || posts.length === 0) {
    throw new Error('Parsed blogPosts array is empty');
  }
  return posts;
}

async function seedBlogs() {
  const posts = loadBlogDataFromFrontend();
  console.log(`Found ${posts.length} existing hard-coded blog posts.`);

  await mongoose.connect(config.mongoose.url, config.mongoose.options);
  console.log('Connected to MongoDB.');

  let inserted = 0;
  let skipped = 0;

  for (const post of posts) {
    // eslint-disable-next-line no-await-in-loop
    const existing = await Blog.findOne({ slug: post.slug }).select('_id').lean();
    if (existing) {
      skipped += 1;
      console.log(`  [skip] ${post.slug}`);
      // eslint-disable-next-line no-continue
      continue;
    }

    const parsedDate = new Date(post.date);
    const publishedAt = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

    // eslint-disable-next-line no-await-in-loop
    await Blog.create({
      slug: post.slug,
      title: post.title,
      excerpt: post.excerpt,
      category: CATEGORY_MAP[post.slug] || 'Wellness & Massage',
      date: post.date,
      publishedAt,
      image: post.image,
      imageAlt: post.title,
      content: sanitizeBlogHtml(post.content, { isUserPost: false }),
      status: 'approved',
      author: null,
      authorName: 'Helena Spa Team',
      authorAvatar: '',
      isUserGenerated: false,
      rejectionReason: '',
      hasPendingRevision: false,
    });
    inserted += 1;
    console.log(`  [inserted] ${post.slug}`);
  }

  console.log(`Done! Inserted: ${inserted}, Skipped (already existed): ${skipped}`);
  await mongoose.disconnect();
}

seedBlogs().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
