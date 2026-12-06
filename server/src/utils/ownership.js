import { ApiError } from './ApiError.js';

/**
 * Loads a document by id ONLY if it belongs to the given owner; otherwise 404.
 *
 * This is the single most important security rule in the API: every read,
 * update and delete goes through an `{ _id, owner }` filter. Answering 404
 * (not 403) for someone else's record means we never confirm that it exists.
 */
export async function findOwnedOrThrow(Model, id, ownerId, label, populate) {
  const query = Model.findOne({ _id: id, owner: ownerId });
  if (populate) query.populate(populate);
  const document = await query;
  if (!document) throw ApiError.notFound(label);
  return document;
}
