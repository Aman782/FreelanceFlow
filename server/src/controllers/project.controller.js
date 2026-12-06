import { Client, FollowUp, Project, projectRuleViolations } from '../models/index.js';
import { ApiError, fieldError } from '../utils/ApiError.js';
import { todayUtc } from '../utils/dates.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { findOwnedOrThrow } from '../utils/ownership.js';
import { buildPageMeta, pageToSkip } from '../utils/pagination.js';

// Projects are always returned with their client's name, which every screen needs.
const WITH_CLIENT = { path: 'client', select: 'name company' };

const SORTS = {
  '-createdAt': { createdAt: -1 },
  createdAt: { createdAt: 1 },
  title: { title: 1 },
  '-title': { title: -1 },
  dueDate: { dueDate: 1 },
  '-dueDate': { dueDate: -1 },
  budget: { budget: 1 },
  '-budget': { budget: -1 },
};

/** A project may only reference a client owned by the same user. */
async function assertClientOwned(ownerId, clientId) {
  const exists = await Client.exists({ _id: clientId, owner: ownerId });
  if (!exists) throw fieldError('client', 'Select one of your clients');
}

function assertProjectRules(project) {
  const problems = projectRuleViolations(project);
  if (problems.length > 0) throw ApiError.badRequest(problems[0].message, problems);
}

/** GET /api/projects?status=&client=&search=&page=&limit=&sort= */
export async function listProjects(req, res) {
  const { status, client, search, page, limit, sort } = req.valid.query;
  const filter = { owner: req.user._id };
  if (status) filter.status = status;
  if (client) filter.client = client;
  if (search) filter.title = new RegExp(escapeRegex(search), 'i');

  const [projects, total] = await Promise.all([
    Project.find(filter)
      .sort({ ...SORTS[sort], _id: 1 })
      .skip(pageToSkip({ page, limit }))
      .limit(limit)
      .populate(WITH_CLIENT),
    Project.countDocuments(filter),
  ]);

  res.json({ data: projects, meta: buildPageMeta({ page, limit }, total) });
}

/** POST /api/projects */
export async function createProject(req, res) {
  const body = req.valid.body;
  await assertClientOwned(req.user._id, body.client);

  const project = new Project({ ...body, owner: req.user._id });
  assertProjectRules(project);
  await project.save();
  await project.populate(WITH_CLIENT);
  res.status(201).json({ data: project });
}

/** GET /api/projects/:id */
export async function getProject(req, res) {
  const project = await findOwnedOrThrow(Project, req.valid.params.id, req.user._id, 'Project', WITH_CLIENT);
  res.json({ data: project });
}

/** PATCH /api/projects/:id */
export async function updateProject(req, res) {
  const owner = req.user._id;
  const body = req.valid.body;
  const project = await findOwnedOrThrow(Project, req.valid.params.id, owner, 'Project');

  const clientChanged = body.client !== undefined && String(body.client) !== String(project.client);
  if (clientChanged) await assertClientOwned(owner, body.client);

  project.set(body);
  assertProjectRules(project); // checks the merged result, e.g. new budget vs. existing payments
  await project.save();

  // Keep follow-ups about this project pointing at the project's (new) client.
  if (clientChanged) {
    await FollowUp.updateMany({ owner, project: project._id }, { $set: { client: project.client } });
  }

  await project.populate(WITH_CLIENT);
  res.json({ data: project });
}

/** DELETE /api/projects/:id: also deletes the project's follow-ups. */
export async function deleteProject(req, res) {
  const owner = req.user._id;
  const project = await findOwnedOrThrow(Project, req.valid.params.id, owner, 'Project');
  await FollowUp.deleteMany({ owner, project: project._id });
  await project.deleteOne();
  res.status(204).end();
}

/** POST /api/projects/:id/payments: record a payment; total paid can't exceed the budget. */
export async function addPayment(req, res) {
  const { amount, paidOn, note } = req.valid.body;
  const project = await findOwnedOrThrow(Project, req.valid.params.id, req.user._id, 'Project');

  if (project.amountPaid + amount > project.budget) {
    throw fieldError('amount', 'Payment is more than the remaining balance');
  }

  project.payments.push({ amount, paidOn: paidOn ?? todayUtc(), note: note ?? '' });
  await project.save();
  await project.populate(WITH_CLIENT);
  res.status(201).json({ data: project });
}

/** DELETE /api/projects/:id/payments/:paymentId → the updated project. */
export async function deletePayment(req, res) {
  const { id, paymentId } = req.valid.params;
  const project = await findOwnedOrThrow(Project, id, req.user._id, 'Project');

  if (!project.payments.id(paymentId)) throw ApiError.notFound('Payment');
  project.payments.pull({ _id: paymentId });
  await project.save();
  await project.populate(WITH_CLIENT);
  res.json({ data: project });
}
