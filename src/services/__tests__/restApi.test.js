import { describe, it, expect, vi, afterEach } from 'vitest';
import syncTopicsHandler from '../../../api/sync-topics.js';
import quizHandler from '../../../api/quiz.js';
import { fetchExternalCsTrivia } from '../api.js';

function createMockRes() {
  const headers = {};
  const res = {
    statusCode: 200,
    headers,
    body: null,
    setHeader(key, value) {
      headers[key] = value;
    },
    getHeader(key) {
      return headers[key];
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe('Vercel REST API handlers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('GET /api/sync-topics supports search (?q=) and pagination (?page=&limit=)', () => {
    const res = createMockRes();
    syncTopicsHandler(
      { method: 'GET', query: { q: 'mutex' } },
      res
    );

    expect(res.statusCode).toBe(200);
    expect(res.body.topics.length).toBeGreaterThan(0);
    expect(res.body.topics[0].id).toBe('mutex-locks');

    const pagedRes = createMockRes();
    syncTopicsHandler(
      { method: 'GET', query: { page: '2', limit: '3' } },
      pagedRes
    );

    expect(pagedRes.statusCode).toBe(200);
    expect(pagedRes.body.topics).toHaveLength(3);
    expect(pagedRes.body.pagination.page).toBe(2);
    expect(pagedRes.body.pagination.limit).toBe(3);
  });

  it('GET /api/sync-topics returns 404 for unknown single topic ID', () => {
    const res = createMockRes();
    syncTopicsHandler({ method: 'GET', query: { topic: 'nonexistent' } }, res);

    expect(res.statusCode).toBe(404);
    expect(res.body.error).toMatch(/not found/i);
  });

  it('GET /api/quiz filters questions by ?topic= and returns empty array for unknown topic', () => {
    const filteredRes = createMockRes();
    quizHandler({ method: 'GET', query: { topic: 'Process Concept' } }, filteredRes);

    expect(filteredRes.statusCode).toBe(200);
    expect(filteredRes.body).toHaveLength(1);
    expect(filteredRes.body[0].id).toBe('fe_1');

    const emptyRes = createMockRes();
    quizHandler({ method: 'GET', query: { topic: 'Unknown Topic' } }, emptyRes);

    expect(emptyRes.statusCode).toBe(200);
    expect(emptyRes.body).toEqual([]);
  });

  it('POST /api/quiz validates incomplete payloads (400) and grades valid submissions (200)', () => {
    const badRes = createMockRes();
    quizHandler(
      {
        method: 'POST',
        body: { answers: {}, questionIds: ['fe_1'] },
      },
      badRes
    );
    expect(badRes.statusCode).toBe(400);
    expect(badRes.body.missingIds).toEqual(['fe_1']);

    const goodRes = createMockRes();
    quizHandler(
      {
        method: 'POST',
        body: { answers: { fe_1: 'b' }, questionIds: ['fe_1'] },
      },
      goodRes
    );
    expect(goodRes.statusCode).toBe(200);
    expect(goodRes.body.score).toBe(1);
    expect(goodRes.body.total).toBe(1);
    expect(goodRes.body.isPassed).toBe(true);
  });

  it('fetchExternalCsTrivia normalizes Open Trivia DB response into quiz questions', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              response_code: 0,
              results: [
                {
                  category: 'Science: Computers',
                  difficulty: 'easy',
                  question: 'What does &quot;CPU&quot; stand for?',
                  correct_answer: 'Central Processing Unit',
                  incorrect_answers: [
                    'Central Process Unit',
                    'Computer Personal Unit',
                    'Central Processor Utility',
                  ],
                },
              ],
            }),
        })
      )
    );

    const questions = await fetchExternalCsTrivia({ amount: 1 });
    expect(questions).toHaveLength(1);
    expect(questions[0].question).toBe('What does "CPU" stand for?');
    expect(questions[0].options).toHaveLength(4);
    expect(questions[0].options.filter((o) => o.isCorrect)).toHaveLength(1);
  });
});
