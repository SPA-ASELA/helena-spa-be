const mongoose = require('mongoose');
const { toJSON, paginate } = require('./plugins');

const priceItemSchema = mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    duration: {
      type: String,
      trim: true,
      default: '',
    },
    price: {
      type: String,
      trim: true,
      default: '',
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
    isBgDivider: {
      type: Boolean,
      default: false,
    },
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

priceItemSchema.plugin(toJSON);
priceItemSchema.plugin(paginate);

const PriceItem = mongoose.model('PriceItem', priceItemSchema);

module.exports = PriceItem;
