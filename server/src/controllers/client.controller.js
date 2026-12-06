import { Client, FollowUp, Project } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { findOwnedOrThrow } from '../utils/ownership.js';
import { buildPageMeta, pageToSkip } from '../utils/pagination.js';

const SORTS = {
  '-createdAt': { createdAt: -1 },
  createdAt: { createdAt: 1 },
  name: { name: 1 },
  '-name': { name: -1 },
};

/** { clientId → number of projects } for the given clients, in one aggregation query. */
async function countProjectsByClient(ownerId, clientIds) {
  if (clientIds.length === 0) return new Map();
  const rows = await Project.aggregate([
    { $match: { owner: ownerId, client: { $in: clientIds } } },
    { $group: { _id: '$client', count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((row) => [String(row._id), row.count]));
}

const withProjectCount = (client, count) => ({ ...client.toJSON(), projectCount: count ?? 0 });

/** GET /api/clients?search=&page=&limit=&sort= */
export async function listClients(req, res) {
  const { search, page, limit, sort } = req.valid.query;
  const filter = { owner: req.user._id };

  if (search) {
    // Case-insensitive "contains" match across the fields a user would search by.
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: pattern }, { company: pattern }, { email: pattern }];
  }

  const [clients, total] = await Promise.all([
    Client.find(filter)
      .sort({ ...SORTS[sort], _id: 1 }) // _id as tie-breaker keeps pagination stable
      .skip(pageToSkip({ page, limit }))
      .limit(limit),
    Client.countDocuments(filter),
  ]);

  const counts = await countProjectsByClient(req.user._id, clients.map((client) => client._id));
  res.json({
    data: clients.map((client) => withProjectCount(client, counts.get(String(client._id)))),
    meta: buildPageMeta({ page, limit }, total),
  });
}

/** POST /api/clients */
export async function createClient(req, res) {
  // `owner` always comes from the session, never from the request body.
  const client = await Client.create({ ...req.valid.body, owner: req.user._id });
  res.status(201).json({ data: withProjectCount(client, 0) });
}

/** GET /api/clients/:id */
export async function getClient(req, res) {
  const client = await findOwnedOrThrow(Client, req.valid.params.id, req.user._id, 'Client');
  const projectCount = await Project.countDocuments({ owner: req.user._id, client: client._id });
  res.json({ data: withProjectCount(client, projectCount) });
}

/** PATCH /api/clients/:id: partial update. */
export async function updateClient(req, res) {
  const client = await findOwnedOrThrow(Client, req.valid.params.id, req.user._id, 'Client');
  client.set(req.valid.body);
  await client.save(); // save() runs schema validators on the merged document
  const projectCount = await Project.countDocuments({ owner: req.user._id, client: client._id });
  res.json({ data: withProjectCount(client, projectCount) });
}

/**
 * DELETE /api/clients/:id
 * Refused (409) while the client still has projects: deleting a client must
 * never silently delete project and payment history. Its follow-ups are removed.
 */
export async function deleteClient(req, res) {
  const owner = req.user._id;
  const client = await findOwnedOrThrow(Client, req.valid.params.id, owner, 'Client');

  const projectCount = await Project.countDocuments({ owner, client: client._id });
  if (projectCount > 0) {
    const noun = projectCount === 1 ? 'project' : 'projects';
    throw ApiError.conflict(
      'CLIENT_HAS_PROJECTS',
      `This client has ${projectCount} ${noun}. Delete or reassign them before deleting the client.`,
    );
  }

  await FollowUp.deleteMany({ owner, client: client._id });
  await client.deleteOne();
  res.status(204).end();
}
