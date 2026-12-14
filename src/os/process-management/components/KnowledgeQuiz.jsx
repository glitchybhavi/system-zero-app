import { useState, useEffect, useCallback, useMemo } from 'react';
import { useDispatch } from 'react-redux';
import { recordExamResult, resetExamResult } from '../store/processSlice';
import QuizQuestion from './QuizQuestion';
import QuizSubmitModal from './QuizSubmitModal';
import QuizToast from './QuizToast';
import { useProgress } from '../context/ProgressContext';
import { COLLECTIVE_FINAL_EXAM } from '../data/processManagementQuizData';
import {
  fetchQuizQuestions,
  submitQuizAnswers,
  fetchExternalCsTrivia,
} from '../../../services/api';
import './KnowledgeQuiz.css';

const OS_QUIZ_TOPICS = Array.from(
  new Set(COLLECTIVE_FINAL_EXAM.map((q) => q.topic).filter(Boolean))
);

export default function KnowledgeQuiz() {
  const dispatch = useDispatch();
  // REST API & async workflow state
  const [quizSource, setQuizSource] = useState('os-exam'); // 'os-exam' | 'cs-trivia'
  const [selectedTopic, setSelectedTopic] = useState('ALL');
  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const [questions, setQuestions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isGrading, setIsGrading] = useState(false);
  const [fetchError, setFetchError] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);

  // Form state (tracks user answers as { q1: 'b', q2: 'a' })
  const [answers, setAnswers] = useState({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [score, setScore] = useState(0);

  // Validation state (tracks IDs of unanswered questions)
  const [unansweredList, setUnansweredList] = useState([]);

  // Modal & toast state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [toast, setToast] = useState(null);

  // Global Progress Context
  const { completedModules, markModuleCompleted } = useProgress();
  const isModuleDone = Boolean(completedModules?.['process-management']);

  const topicOptions = useMemo(() => {
    const discovered = questions.map((q) => q.topic).filter(Boolean);
    return Array.from(new Set([...OS_QUIZ_TOPICS, ...discovered]));
  }, [questions]);

  const loadQuizData = useCallback(
    async (signal) => {
      if (quizSource === 'cs-trivia') {
        return fetchExternalCsTrivia({ amount: 5, signal });
      }
      const data = await fetchQuizQuestions({ topic: selectedTopic, signal });
      return Array.isArray(data) ? data : [];
    },
    [quizSource, selectedTopic]
  );

  const retryFetchQuestions = () => {
    setIsOfflineMode(false);
    setReloadToken((prev) => prev + 1);
  };

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setFetchError(null);
    setIsOfflineMode(false);
    setAnswers({});
    setIsSubmitted(false);
    setScore(0);
    setUnansweredList([]);

    loadQuizData(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setQuestions(data);
        setFetchError(null);
        setIsLoading(false);
      })
      .catch((err) => {
        if (err.name === 'AbortError' || controller.signal.aborted) return;
        setFetchError(err.message || 'Unable to load quiz questions.');
        setIsLoading(false);
      });

    return () => controller.abort();
  }, [loadQuizData, reloadToken]);

  // Update answer selection for a specific question
  const handleSelectOption = (questionId, optionId) => {
    if (isSubmitted || isGrading) return;

    setAnswers((prev) => ({
      ...prev,
      [questionId]: optionId,
    }));

    setUnansweredList((prev) => prev.filter((id) => id !== questionId));
  };

  // Validation before showing submit confirmation modal
  const handleFormSubmit = (e) => {
    e.preventDefault();

    if (isSubmitted || isGrading) return;

    const missing = questions
      .filter((q) => !answers[q.id])
      .map((q) => q.id);

    if (missing.length > 0) {
      setUnansweredList(missing);
      setToast({
        type: 'warning',
        message: `Please answer all questions before submitting (${missing.length} remaining).`,
      });
      return;
    }

    setUnansweredList([]);
    setIsModalOpen(true);
  };

  const gradeLocally = () => {
    let calculatedScore = 0;
    questions.forEach((q) => {
      const selectedId = answers[q.id];
      const chosenOpt = q.options.find((opt) => opt.id === selectedId);
      if (chosenOpt?.isCorrect) {
        calculatedScore += 1;
      }
    });
    const passingScore = Math.ceil(questions.length * 0.6);
    return {
      score: calculatedScore,
      total: questions.length,
      passingScore,
      isPassed: calculatedScore >= passingScore,
    };
  };

  // Grade quiz after modal confirmation (server-side POST /api/quiz for OS Exam)
  const handleConfirmSubmit = async () => {
    setIsModalOpen(false);
    setIsGrading(true);

    try {
      let gradingResult;
      if (quizSource === 'os-exam' && !isOfflineMode) {
        gradingResult = await submitQuizAnswers({
          answers,
          questionIds: questions.map((q) => q.id),
        });
      } else {
        gradingResult = gradeLocally();
      }

      const calculatedScore = gradingResult.score;
      const totalQuestions = gradingResult.total || questions.length;
      const passingScore = gradingResult.passingScore || Math.ceil(totalQuestions * 0.6);
      const isPassed = Boolean(gradingResult.isPassed);

      setScore(calculatedScore);
      setIsSubmitted(true);

      if (quizSource === 'os-exam') {
        dispatch(
          recordExamResult({
            score: calculatedScore,
            total: totalQuestions,
            isPassed,
          })
        );

        if (isPassed) {
          markModuleCompleted('process-management');
          setToast({
            type: 'success',
            message: `🎉 Great job! You scored ${calculatedScore}/${totalQuestions}. Module marked as Completed!`,
          });
        } else {
          setToast({
            type: 'info',
            message: `Quiz graded: ${calculatedScore}/${totalQuestions}. You need ${passingScore}/${totalQuestions} to pass.`,
          });
        }
      } else {
        setToast({
          type: isPassed ? 'success' : 'info',
          message: `Live CS Trivia graded: ${calculatedScore}/${totalQuestions}.`,
        });
      }
    } catch (err) {
      setToast({
        type: 'error',
        message: err?.message || 'Unable to submit answers to grading API. Please retry.',
      });
    } finally {
      setIsGrading(false);
    }
  };

  // Reset quiz to retry
  const handleResetQuiz = () => {
    if (quizSource === 'os-exam') {
      dispatch(resetExamResult());
    }
    setAnswers({});
    setIsSubmitted(false);
    setScore(0);
    setUnansweredList([]);
    setToast({
      type: 'info',
      message: 'Quiz reset. You can now try again!',
    });
  };

  const handleSourceChange = (nextSource) => {
    if (nextSource === quizSource) return;
    setQuizSource(nextSource);
    if (nextSource === 'cs-trivia') {
      setSelectedTopic('ALL');
    }
  };

  return (
    <div className="quiz-panel font-mono">
      <QuizToast toast={toast} onClose={() => setToast(null)} />

      <QuizSubmitModal
        isOpen={isModalOpen}
        totalQuestions={questions.length}
        onConfirm={handleConfirmSubmit}
        onCancel={() => setIsModalOpen(false)}
      />

      {/* Header Row */}
      <div className="quiz-header-row">
        <div className="quiz-title-box">
          <span className="quiz-badge-tag">
            {quizSource === 'cs-trivia' ? 'EXTERNAL_REST_API // OPENTDB' : 'KNOWLEDGE_CHECK // REST_API'}
          </span>
          <h3 className="quiz-title-text font-body">
            {quizSource === 'cs-trivia'
              ? 'Live Computer Science Trivia Challenge'
              : 'Process Management Diagnostic Quiz'}
          </h3>
        </div>

        <div className="quiz-meta-pills">
          <span className="meta-pill">Questions: {questions.length}</span>
          {isSubmitted && (
            <span className="meta-pill score-tag">Score: {score} / {questions.length}</span>
          )}
          {isModuleDone && (
            <span className="meta-pill completed-badge-pill">✓ Module Completed</span>
          )}
        </div>
      </div>

      {/* REST API Source Switcher & Topic Filter */}
      <div className="quiz-controls-bar" role="region" aria-label="Quiz API Controls">
        <div className="quiz-source-tabs" role="tablist" aria-label="Quiz data source">
          <button
            type="button"
            role="tab"
            aria-selected={quizSource === 'os-exam'}
            className={`quiz-source-tab ${quizSource === 'os-exam' ? 'is-active' : ''}`}
            onClick={() => handleSourceChange('os-exam')}
          >
            OS Exam (/api/quiz)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={quizSource === 'cs-trivia'}
            className={`quiz-source-tab ${quizSource === 'cs-trivia' ? 'is-active' : ''}`}
            onClick={() => handleSourceChange('cs-trivia')}
          >
            Live CS Trivia (OpenTDB)
          </button>
        </div>

        {quizSource === 'os-exam' && (
          <div className="quiz-filter-wrap">
            <label htmlFor="quiz-topic-filter" className="quiz-filter-label">
              Topic Filter:
            </label>
            <select
              id="quiz-topic-filter"
              className="quiz-topic-select"
              value={selectedTopic}
              onChange={(e) => setSelectedTopic(e.target.value)}
            >
              <option value="ALL">All Topics (12)</option>
              {topicOptions.map((topic) => (
                <option key={topic} value={topic}>
                  {topic}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="quiz-loading-box" role="status">
          <div className="quiz-spinner" />
          <p>
            {quizSource === 'cs-trivia'
              ? 'Fetching live Computer Science trivia from OpenTDB API...'
              : 'Fetching diagnostic questions from API...'}
          </p>
        </div>
      )}

      {/* Error State */}
      {fetchError && !isLoading && (
        <div className="quiz-error-box" role="alert">
          <p>⚠️ {fetchError}</p>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" className="quiz-retry-btn" onClick={retryFetchQuestions}>
              Retry Fetching
            </button>
            {quizSource === 'os-exam' && (
              <button
                type="button"
                className="quiz-retry-btn"
                onClick={() => {
                  const fallbackList =
                    selectedTopic === 'ALL'
                      ? COLLECTIVE_FINAL_EXAM
                      : COLLECTIVE_FINAL_EXAM.filter((q) => q.topic === selectedTopic);
                  setQuestions(fallbackList);
                  setIsOfflineMode(true);
                  setFetchError(null);
                }}
              >
                Load Offline Questions
              </button>
            )}
          </div>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !fetchError && questions.length === 0 && (
        <div className="quiz-error-box" role="status">
          <p>No diagnostic questions available right now.</p>
          {selectedTopic !== 'ALL' && (
            <button
              type="button"
              className="quiz-retry-btn"
              onClick={() => setSelectedTopic('ALL')}
            >
              Show All Topics
            </button>
          )}
        </div>
      )}

      {/* Main Form with Reusable QuizQuestion Components */}
      {!isLoading && !fetchError && questions.length > 0 && (
        <form onSubmit={handleFormSubmit} className="quiz-form">
          {questions.map((question, index) => (
            <QuizQuestion
              key={question.id}
              question={question}
              index={index}
              selectedOption={answers[question.id]}
              onSelectOption={handleSelectOption}
              isSubmitted={isSubmitted}
              isUnanswered={unansweredList.includes(question.id)}
            />
          ))}

          {isSubmitted && (
            <div className="quiz-score-banner font-body">
              <div>
                <div className="score-details-title">
                  {score >= Math.ceil(questions.length * 0.6)
                    ? '🎉 Mastery Achieved!'
                    : '📚 Keep Practicing!'}
                </div>
                <p className="score-details-sub">
                  {quizSource === 'cs-trivia'
                    ? 'Completed live external CS trivia challenge via Open Trivia DB.'
                    : score >= Math.ceil(questions.length * 0.6)
                      ? 'You have demonstrated a solid understanding of PCB, context switching, and process lifecycles.'
                      : 'Review the explanations above and retake the quiz to earn your module completion badge.'}
                </p>
              </div>
              <div className="score-number font-mono">
                {score} / {questions.length}
              </div>
            </div>
          )}

          <div className="quiz-form-footer">
            {!isSubmitted ? (
              <button type="submit" className="quiz-submit-btn" disabled={isGrading}>
                {isGrading ? 'Grading via API...' : 'Submit Quiz ➔'}
              </button>
            ) : (
              <button type="button" className="quiz-reset-btn" onClick={handleResetQuiz}>
                ↺ Retake Quiz
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
