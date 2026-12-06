import { Client, FollowUp, Project } from '../models/index.js';
import { fieldError } from '../utils/ApiError.js';
import { todayUtc } from '../utils/dates.js';
import { findOwnedOrThrow } from '../utils/ownership.js';
import { buildPageMeta, pageToSkip } from '../utils/pagination.js';

export const FOLLOW_UP_POPULATE = [
  { path: 'client', select: 'name company' },
  { path: 'project', select: 'title status' },
];

/**
 * The client must be the user's own, and if a project is given it must be the
 * user's own AND belong to that client.
 */
async function assertLinks(ownerId, clientId, projectId) {
  const clientExists = await Client.exists({ _id: clientId, owner: ownerId });
  if (!clientExists) throw fieldError('client', 'Select one of your clients');

  if (projectId) {
    const project = await Project.findOne({ _id: projectId, owner: ownerId }).select('client');
    if (!project) throw fieldError('project', 'Select one of your projects');
    if (String(project.client) !== String(clientId)) {
      throw fieldError('project', 'This project belongs to a different client');
    }
  }
}

/** GET /api/follow-ups?range=all|upcoming|overdue&status=&client=&project=&today=&page=&limit= */
export async function listFollowUps(req, res) {
  const { range, status, client, project, today, page, limit } = req.valid.query;
  const day = today ?? todayUtc();
  const filter = { owner: req.user._id };
  if (client) filter.client = client;
  if (project) filter.project = project;

  if (range === 'overdue') {
    filter.status = 'pending';
    filter.dueDate = { $lt: day };
  } else if (range === 'upcoming') {
    filter.status = 'pending';
    filter.dueDate = { $gte: day };
  } else if (status) {
    filter.status = status;
  }

  // Pending work: soonest first. Completed work: most recently completed first.
  const sort = filter.status === 'done' ? { completedAt: -1, _id: -1 } : { dueDate: 1, _id: 1 };

  const [followUps, total] = await Promise.all([
    FollowUp.find(filter)
      .sort(sort)
      .skip(pageToSkip({ page, limit }))
      .limit(limit)
      .populate(FOLLOW_UP_POPULATE),
    FollowUp.countDocuments(filter),
  ]);

  res.json({ data: followUps, meta: buildPageMeta({ page, limit }, total) });
}

/** POST /api/follow-ups */
export async function createFollowUp(req, res) {
  const body = req.valid.body;
  await assertLinks(req.user._id, body.client, body.project);

  const followUp = new FollowUp({ ...body, owner: req.user._id });
  if (followUp.status === 'done') followUp.completedAt = new Date();
  await followUp.save();
  await followUp.populate(FOLLOW_UP_POPULATE);
  res.status(201).json({ data: followUp });
}

/** PATCH /api/follow-ups/:id: edit, mark done ({ status: "done" }) or reopen. */
export async function updateFollowUp(req, res) {
  const owner = req.user._id;
  const body = req.valid.body;
  const followUp = await findOwnedOrThrow(FollowUp, req.valid.params.id, owner, 'Follow-up');

  if (body.client !== undefined || body.project !== undefined) {
    const clientId = body.client ?? followUp.client;
    const projectId = body.project !== undefined ? body.project : followUp.project;
    await assertLinks(owner, clientId, projectId);
  }

  const wasDone = followUp.status === 'done';
  followUp.set(body);
  if (followUp.status === 'done' && !wasDone) followUp.completedAt = new Date();
  if (followUp.status === 'pending') followUp.completedAt = null;

  await followUp.save();
  await followUp.populate(FOLLOW_UP_POPULATE);
  res.json({ data: followUp });
}

/** DELETE /api/follow-ups/:id */
export async function deleteFollowUp(req, res) {
  const followUp = await findOwnedOrThrow(FollowUp, req.valid.params.id, req.user._id, 'Follow-up');
  await followUp.deleteOne();
  res.status(204).end();
}
