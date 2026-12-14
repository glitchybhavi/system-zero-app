const DEFAULT_SYNC_OVERVIEW_URL =
  import.meta.env.VITE_PROCESS_SYNC_OVERVIEW_API_URL || '/api/sync-topics';

const DEFAULT_QUIZ_API_URL =
  import.meta.env.VITE_QUIZ_API_URL || '/api/quiz';

const OPENTDB_CS_TRIVIA_URL =
  'https://opentdb.com/api.php?amount=5&category=18&type=multiple';

function appendQueryParams(baseUrl, params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      searchParams.set(key, String(value).trim());
    }
  });
  const queryString = searchParams.toString();
  if (!queryString) return baseUrl;
  const separator = baseUrl.includes('?') ? '&' : '?';
  return `${baseUrl}${separator}${queryString}`;
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, options);

  const contentType = response.headers?.get?.('content-type') || '';
  if (contentType.includes('text/html')) {
    throw new Error('API endpoint returned HTML instead of JSON.');
  }

  if (!response.ok) {
    let serverMessage = '';
    try {
      const errBody = await response.json();
      serverMessage = errBody?.error || errBody?.message || '';
    } catch {
      // Ignore non-JSON error body
    }
    throw new Error(
      serverMessage
        ? `HTTP ${response.status}: ${serverMessage}`
        : `HTTP ${response.status}: Request to ${url} failed.`
    );
  }

  return response.json();
}

function decodeHtmlEntities(text) {
  if (!text) return '';
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(text, 'text/html');
    return doc.documentElement.textContent || '';
  }
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Fetches Process Synchronization overview topics from REST API.
 */
export async function fetchProcessSyncOverview({ q, page, limit, signal } = {}) {
  const url = appendQueryParams(DEFAULT_SYNC_OVERVIEW_URL, { q, page, limit });
  return requestJson(url, { signal });
}

/**
 * Fetches OS Process Management diagnostic quiz questions (supports ?topic= filtering).
 */
export async function fetchQuizQuestions({ topic, signal } = {}) {
  const topicFilter = topic && topic !== 'ALL' ? topic : undefined;
  const url = appendQueryParams(DEFAULT_QUIZ_API_URL, { topic: topicFilter });
  return requestJson(url, { signal });
}

/**
 * Submits quiz answers to POST /api/quiz for server-side validation & grading.
 */
export async function submitQuizAnswers({ answers, questionIds, signal }) {
  return requestJson(DEFAULT_QUIZ_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ answers, questionIds }),
    signal,
  });
}

/**
 * Fetches live Computer Science multiple-choice trivia from the external Open Trivia DB REST API.
 */
export async function fetchExternalCsTrivia({ amount = 5, signal } = {}) {
  const url = `https://opentdb.com/api.php?amount=${encodeURIComponent(amount)}&category=18&type=multiple`;
  const payload = await requestJson(url, { signal });

  if (payload?.response_code === 5) {
    throw new Error('Open Trivia DB rate limit reached. Wait 5 seconds and click Retry.');
  }
  if (payload?.response_code !== 0 || !Array.isArray(payload.results)) {
    throw new Error('External CS Trivia API returned no questions.');
  }

  const optionIds = ['a', 'b', 'c', 'd'];

  return payload.results.map((item, idx) => {
    const correctAnswer = decodeHtmlEntities(item.correct_answer);
    const allChoices = shuffleArray([
      { text: correctAnswer, isCorrect: true },
      ...item.incorrect_answers.map((ans) => ({
        text: decodeHtmlEntities(ans),
        isCorrect: false,
      })),
    ]);

    return {
      id: `opentdb_${idx + 1}`,
      topic: `${decodeHtmlEntities(item.category)} (${item.difficulty})`,
      question: decodeHtmlEntities(item.question),
      options: allChoices.map((choice, optIdx) => ({
        id: optionIds[optIdx] || String(optIdx),
        text: choice.text,
        isCorrect: choice.isCorrect,
        explanation: choice.isCorrect
          ? `Correct! "${correctAnswer}" is the verified answer.`
          : `The correct answer is "${correctAnswer}".`,
      })),
    };
  });
}

export { DEFAULT_SYNC_OVERVIEW_URL, DEFAULT_QUIZ_API_URL, OPENTDB_CS_TRIVIA_URL };
