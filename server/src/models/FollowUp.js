import mongoose from 'mongoose';
import { FOLLOW_UP_STATUSES } from '../utils/constants.js';
import { jsonOptions } from './shared.js';

/**
 * A reminder to contact a client, optionally about one of their projects.
 * Stored in its own collection because the dashboard and the Follow-ups page
 * query them by date across all clients and projects.
 */
const followUpSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: [true, 'Client is required'] },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
    // Date-only value stored as UTC midnight (see utils/dates.js).
    dueDate: { type: Date, required: [true, 'Due date is required'] },
    note: { type: String, required: [true, 'Note is required'], trim: true, maxlength: 500 },
    status: { type: String, enum: FOLLOW_UP_STATUSES, default: 'pending' },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true, toJSON: jsonOptions },
);

followUpSchema.index({ owner: 1, status: 1, dueDate: 1 }); // overdue / upcoming queries
followUpSchema.index({ owner: 1, client: 1 });
followUpSchema.index({ owner: 1, project: 1 });

export const FollowUp = mongoose.model('FollowUp', followUpSchema);
