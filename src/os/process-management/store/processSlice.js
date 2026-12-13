import { createSlice } from '@reduxjs/toolkit';

// Read saved exam state so score survives browser reload
const loadSavedState = () => {
  try {
    const saved = localStorage.getItem('systemzero_exam_state');
    if (saved) return JSON.parse(saved);
  } catch {
    // fallback if localStorage not accessible
  }
  return {
    examScore: null,
    totalQuestions: 12,
    isExamPassed: false,
    lastAttemptAt: null,
  };
};

const defaultAccessibility = {
  fontScale: 0, // -2 to +3
  contrastMode: 'default', // 'default' | 'high-contrast' | 'grayscale' | 'inverted'
  highlightLinks: false,
  textSpacing: false,
  bigCursor: false,
  reducedMotion: false,
  speechEnabled: false,
  announcement: '',
};

const savedExam = loadSavedState();

const initialState = {
  ...savedExam,
  accessibility: defaultAccessibility,
};

export const processSlice = createSlice({
  name: 'processManagement',
  initialState,
  reducers: {
    // Save exam result to Redux store and sync to localStorage
    recordExamResult: (state, action) => {
      const { score, total, isPassed } = action.payload;
      state.examScore = score;
      state.totalQuestions = total || 12;
      state.isExamPassed = Boolean(isPassed);
      state.lastAttemptAt = new Date().toLocaleTimeString();
      try {
        localStorage.setItem(
          'systemzero_exam_state',
          JSON.stringify({
            examScore: state.examScore,
            totalQuestions: state.totalQuestions,
            isExamPassed: state.isExamPassed,
            lastAttemptAt: state.lastAttemptAt,
          })
        );
      } catch {
        // ignore storage quota / privacy errors
      }
    },
    resetExamResult: (state) => {
      state.examScore = null;
      state.isExamPassed = false;
      state.lastAttemptAt = null;
      try {
        localStorage.removeItem('systemzero_exam_state');
      } catch {
        // ignore storage errors
      }
    },
    // mygov.in-style Accessibility reducers
    increaseFont: (state) => {
      if (state.accessibility.fontScale < 3) {
        state.accessibility.fontScale += 1;
      }
    },
    decreaseFont: (state) => {
      if (state.accessibility.fontScale > -2) {
        state.accessibility.fontScale -= 1;
      }
    },
    resetFont: (state) => {
      state.accessibility.fontScale = 0;
    },
    setContrastMode: (state, action) => {
      state.accessibility.contrastMode = action.payload;
    },
    toggleHighlightLinks: (state) => {
      state.accessibility.highlightLinks = !state.accessibility.highlightLinks;
    },
    toggleTextSpacing: (state) => {
      state.accessibility.textSpacing = !state.accessibility.textSpacing;
    },
    toggleBigCursor: (state) => {
      state.accessibility.bigCursor = !state.accessibility.bigCursor;
    },
    toggleReducedMotion: (state) => {
      state.accessibility.reducedMotion = !state.accessibility.reducedMotion;
    },
    toggleSpeech: (state) => {
      state.accessibility.speechEnabled = !state.accessibility.speechEnabled;
    },
    setA11yAnnouncement: (state, action) => {
      state.accessibility.announcement = action.payload;
    },
    resetAccessibility: (state) => {
      state.accessibility = { ...defaultAccessibility };
    },
  },
});

export const {
  recordExamResult,
  resetExamResult,
  increaseFont,
  decreaseFont,
  resetFont,
  setContrastMode,
  toggleHighlightLinks,
  toggleTextSpacing,
  toggleBigCursor,
  toggleReducedMotion,
  toggleSpeech,
  setA11yAnnouncement,
  resetAccessibility,
} = processSlice.actions;

export default processSlice.reducer;
