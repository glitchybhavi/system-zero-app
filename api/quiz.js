import { loadPublicJson, sendMethodNotAllowed } from './_lib/dataStore.js';

function parseBody(body) {
  if (!body) return null;
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return null;
    }
  }
  return typeof body === 'object' ? body : null;
}

/**
 * GET /api/quiz?topic=<name>
 *   Returns quiz questions (optionally filtered by topic).
 * POST /api/quiz
 *   Grades submitted answers server-side and returns score breakdown.
 */
export default function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return sendMethodNotAllowed(res, ['GET', 'POST']);
  }

  try {
    const questions = loadPublicJson('quiz-data.json');
    res.setHeader('Cache-Control', 'no-store');

    if (req.method === 'GET') {
      const rawTopic = typeof req.query?.topic === 'string' ? req.query.topic.trim() : '';
      const filtered =
        rawTopic && rawTopic.toLowerCase() !== 'all'
          ? questions.filter((q) => q.topic?.toLowerCase() === rawTopic.toLowerCase())
          : questions;

      res.setHeader('X-Total-Count', String(filtered.length));
      return res.status(200).json(filtered);
    }

    // POST /api/quiz -> server-side grading
    const payload = parseBody(req.body);
    if (!payload || typeof payload.answers !== 'object' || Array.isArray(payload.answers)) {
      return res.status(400).json({
        error: 'Invalid payload. Expected JSON body with an "answers" object.',
      });
    }

    const { answers, questionIds } = payload;
    let targetQuestions = questions;

    if (Array.isArray(questionIds) && questionIds.length > 0) {
      const idSet = new Set(questionIds);
      targetQuestions = questions.filter((q) => idSet.has(q.id));
      if (targetQuestions.length === 0) {
        return res.status(400).json({
          error: 'No valid question IDs matched the quiz bank.',
        });
      }
    }

    const missingIds = targetQuestions
      .filter((q) => !answers[q.id])
      .map((q) => q.id);

    if (missingIds.length > 0) {
      return res.status(400).json({
        error: `Please answer all questions before submitting (${missingIds.length} remaining).`,
        missingIds,
      });
    }

    let score = 0;
    const results = targetQuestions.map((q) => {
      const selectedId = answers[q.id];
      const correctOpt = q.options.find((opt) => opt.isCorrect);
      const isCorrect = Boolean(correctOpt && correctOpt.id === selectedId);
      if (isCorrect) score += 1;

      return {
        questionId: q.id,
        selectedId,
        correctId: correctOpt?.id || null,
        isCorrect,
      };
    });

    const total = targetQuestions.length;
    const passingScore = Math.ceil(total * 0.6);
    const percentage = total > 0 ? Math.round((score / total) * 100) : 0;

    return res.status(200).json({
      score,
      total,
      percentage,
      passingScore,
      isPassed: score >= passingScore,
      results,
      gradedAt: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(500).json({
      error: err?.message || 'Quiz API encountered an internal error.',
    });
  }
}
