/**
 * How every model is serialised to JSON in API responses:
 *  - `id` (a string) instead of Mongo's `_id`
 *  - no `__v` version key
 *  - no `owner`: the client already knows it's their own data
 *  - virtuals included (e.g. Project.amountPaid)
 */
export const jsonOptions = {
  virtuals: true,
  versionKey: false,
  transform(_document, ret) {
    delete ret._id;
    delete ret.owner;
    return ret;
  },
};

/** Optional free-text field: trimmed, length-capped, empty string when not provided. */
export function optionalText(maxLength) {
  return { type: String, trim: true, maxlength: maxLength, default: '' };
}

/** Mongoose validator for "whole number" money fields (minor units). */
export const integerValidator = {
  validator: Number.isInteger,
  message: '{PATH} must be a whole number',
};
