import mongoose from 'mongoose';
import { MAX_MONEY, PROJECT_STATUSES } from '../utils/constants.js';
import { integerValidator, jsonOptions, optionalText } from './shared.js';

/**
 * Payments are embedded in their project rather than stored in a separate
 * collection: the list is small, it's always displayed with the project, and
 * adding one is a single atomic update. Each payment still gets its own `_id`
 * so it can be deleted individually.
 *
 * All money values are integers in minor units (₹1,250.50 → 125050) to avoid
 * floating-point rounding errors.
 */
const paymentSchema = new mongoose.Schema(
  {
    amount: { type: Number, required: true, min: 1, max: MAX_MONEY, validate: integerValidator },
    paidOn: { type: Date, required: true },
    note: optionalText(200),
  },
  { toJSON: jsonOptions },
);

const projectSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: [true, 'Client is required'] },
    title: { type: String, required: [true, 'Title is required'], trim: true, maxlength: 150 },
    description: optionalText(2000),
    status: { type: String, enum: PROJECT_STATUSES, default: 'lead' },
    budget: { type: Number, required: true, min: 0, max: MAX_MONEY, default: 0, validate: integerValidator },
    payments: { type: [paymentSchema], default: [] },
    startDate: { type: Date, default: null },
    dueDate: { type: Date, default: null },
  },
  { timestamps: true, toJSON: jsonOptions },
);

// Derived values are computed, not stored, so they can never go out of sync.
projectSchema.virtual('amountPaid').get(function amountPaid() {
  return (this.payments ?? []).reduce((sum, payment) => sum + payment.amount, 0);
});

projectSchema.virtual('balanceDue').get(function balanceDue() {
  return Math.max(this.budget - this.amountPaid, 0);
});

projectSchema.index({ owner: 1, status: 1, createdAt: -1 }); // list filtered by status
projectSchema.index({ owner: 1, client: 1 }); // projects of one client
projectSchema.index({ owner: 1, updatedAt: -1 }); // dashboard "recent projects"

/**
 * Business rules spanning several fields. Checked by the controller before
 * every save, after the update has been merged into the document, so it sees
 * the final state whatever combination of fields was changed.
 * Returns [{ field, message }], empty when everything is consistent.
 */
export function projectRuleViolations(project) {
  const problems = [];
  if (project.startDate && project.dueDate && project.dueDate < project.startDate) {
    problems.push({ field: 'dueDate', message: 'Due date must be on or after the start date' });
  }
  if (project.amountPaid > project.budget) {
    problems.push({ field: 'budget', message: "Budget can't be less than the amount already paid" });
  }
  return problems;
}

export const Project = mongoose.model('Project', projectSchema);
