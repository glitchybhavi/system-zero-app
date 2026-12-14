import { loadPublicJson, sendMethodNotAllowed } from './_lib/dataStore.js';

/**
 * GET /api/sync-topics
 * Supports optional query parameters:
 * - ?topic=<id>  : fetch a single synchronization topic
 * - ?q=<text>    : server-side case-insensitive search across title/heading/index
 * - ?page=&limit=: server-side pagination
 */
export default function handler(req, res) {
  if (req.method !== 'GET') {
    return sendMethodNotAllowed(res, ['GET']);
  }

  try {
    const data = loadPublicJson('process-sync-overview.json');
    const allTopics = Array.isArray(data?.topics) ? data.topics : [];
    const query = req.query || {};

    res.setHeader('Cache-Control', 'no-store');

    const requestedTopicId = typeof query.topic === 'string' ? query.topic.trim() : '';
    if (requestedTopicId) {
      const match = allTopics.find((t) => t.id === requestedTopicId);
      if (!match) {
        return res.status(404).json({ error: `Topic "${requestedTopicId}" not found.` });
      }
      return res.status(200).json({ page: data.page, topic: match });
    }

    const search = typeof query.q === 'string' ? query.q.trim().toLowerCase() : '';
    const filteredTopics = search
      ? allTopics.filter(
          (t) =>
            t.title?.toLowerCase().includes(search) ||
            t.heading?.toLowerCase().includes(search) ||
            t.index?.toLowerCase().includes(search) ||
            t.id?.toLowerCase().includes(search)
        )
      : allTopics;

    const total = filteredTopics.length;
    const rawLimit = Number.parseInt(query.limit, 10);
    const rawPage = Number.parseInt(query.page, 10);

    let resultTopics = filteredTopics;
    let pagination = { page: 1, limit: total || 1, total, totalPages: total > 0 ? 1 : 0 };

    if (Number.isInteger(rawLimit) && rawLimit > 0) {
      const totalPages = Math.ceil(total / rawLimit);
      const currentPage =
        Number.isInteger(rawPage) && rawPage >= 1
          ? Math.min(rawPage, Math.max(1, totalPages))
          : 1;
      const start = (currentPage - 1) * rawLimit;
      resultTopics = filteredTopics.slice(start, start + rawLimit);
      pagination = { page: currentPage, limit: rawLimit, total, totalPages };
    }

    return res.status(200).json({
      page: data.page,
      topics: resultTopics,
      pagination,
      availableTopicsCount: allTopics.length,
    });
  } catch (err) {
    return res.status(500).json({
      error: err?.message || 'Failed to load process synchronization overview data.',
    });
  }
}
