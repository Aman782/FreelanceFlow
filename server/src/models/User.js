import mongoose from 'mongoose';
import { CURRENCIES, EMAIL_REGEX } from '../utils/constants.js';
import { jsonOptions } from './shared.js';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, minlength: 2, maxlength: 60 },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true, // creates a unique index: the database itself rejects duplicates
      trim: true,
      lowercase: true, // so "Asha@Example.com" and "asha@example.com" are the same account
      maxlength: 254,
      match: [EMAIL_REGEX, 'Enter a valid email address'],
    },
    // select: false → never loaded unless a query explicitly asks for '+passwordHash'.
    passwordHash: { type: String, required: true, select: false },
    currency: { type: String, enum: CURRENCIES, default: 'INR' },
  },
  {
    timestamps: true,
    toJSON: {
      ...jsonOptions,
      transform(document, ret) {
        jsonOptions.transform(document, ret);
        delete ret.passwordHash; // second safety net, even if it was selected
        return ret;
      },
    },
  },
);

export const User = mongoose.model('User', userSchema);
