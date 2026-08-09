const mongoose = require('mongoose');
const { toJSON, paginate } = require('./plugins');

const menuItemSchema = mongoose.Schema(
  {
    category: {
      type: String,
      required: true,
      enum: ['Massages', 'Therapies', 'Skin Care', 'Hand & Foot'],
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    image: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
    },
    details: [
      {
        title: { type: String, required: true, trim: true },
        duration: { type: String, trim: true },
        price: { type: String, required: true, trim: true },
      },
    ],
    order: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
  },
  {
    timestamps: true,
  }
);

menuItemSchema.plugin(toJSON);
menuItemSchema.plugin(paginate);

const MenuItem = mongoose.model('MenuItem', menuItemSchema);

module.exports = MenuItem;
