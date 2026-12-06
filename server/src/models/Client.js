import mongoose from 'mongoose';
import { EMAIL_REGEX } from '../utils/constants.js';
import { jsonOptions, optionalText } from './shared.js';

const clientSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 100 },
    company: optionalText(120),
    email: {
      ...optionalText(254),
      lowercase: true,
      validate: {
        validator: (value) => value === '' || EMAIL_REGEX.test(value),
        message: 'Enter a valid email address',
      },
    },
    phone: optionalText(30),
    notes: optionalText(1000),
  },
  { timestamps: true, toJSON: jsonOptions },
);

// Every query starts with `owner`, so every index does too.
clientSchema.index({ owner: 1, createdAt: -1 }); // default list order
clientSchema.index({ owner: 1, name: 1 }); // sort by name

export const Client = mongoose.model('Client', clientSchema);
