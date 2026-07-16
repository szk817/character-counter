// 文字数カウントサイトの主要ロジック。すべてブラウザ内で完結します。
const STORAGE_KEY = 'character-counter:text';
const THEME_KEY = 'character-counter:theme';
const WORKER_THRESHOLD = 100000;
const DEBOUNCE_DELAY = 40;
const HISTORY_KEY = 'character-counter:history';
const MAX_HISTORY_ITEMS = 5;

const textInput = document.querySelector('#textInput');
const fileInput = document.querySelector('#fileInput');
const dropZone = document.querySelector('#dropZone');
const copyButton = document.querySelector('#copyButton');
const resetButton = document.querySelector('#resetButton');
const undoButton = document.querySelector('#undoButton');
const redoButton = document.querySelector('#redoButton');
const installButton = document.querySelector('#installButton');
const clearHistoryButton = document.querySelector('#clearHistoryButton');
const historyList = document.querySelector('#historyList');
const toast = document.querySelector('#toast');
const themeToggle = document.querySelector('#themeToggle');
const statusMessage = document.querySelector('#statusMessage');

const statElements = {
  totalChars: document.querySelector('#totalChars'),
  charsWithNewlines: document.querySelector('#charsWithNewlines'),
  charsWithoutNewlines: document.querySelector('#charsWithoutNewlines'),
  charsWithSpaces: document.querySelector('#charsWithSpaces'),
  charsWithoutSpaces: document.querySelector('#charsWithoutSpaces'),
  wordCount: document.querySelector('#wordCount'),
  sentenceCount: document.querySelector('#sentenceCount'),
  paragraphCount: document.querySelector('#paragraphCount'),
  manuscriptPages: document.querySelector('#manuscriptPages'),
  japaneseChars: document.querySelector('#japaneseChars'),
  alphanumericChars: document.querySelector('#alphanumericChars'),
  hiraganaCount: document.querySelector('#hiraganaCount'),
  katakanaCount: document.querySelector('#katakanaCount'),
  kanjiCount: document.querySelector('#kanjiCount'),
  emojiCount: document.querySelector('#emojiCount'),
  urlCount: document.querySelector('#urlCount'),
  emailCount: document.querySelector('#emailCount'),
  phoneCount: document.querySelector('#phoneCount'),
  halfwidthChars: document.querySelector('#halfwidthChars'),
  fullwidthChars: document.querySelector('#fullwidthChars'),
  digitCount: document.querySelector('#digitCount'),
  alphabetCount: document.querySelector('#alphabetCount'),
  symbolCount: document.querySelector('#symbolCount'),
  manuscript800: document.querySelector('#manuscript800'),
  manuscript1200: document.querySelector('#manuscript1200'),
  manuscript1600: document.querySelector('#manuscript1600'),
  manuscript2000: document.querySelector('#manuscript2000'),
  manuscript4000: document.querySelector('#manuscript4000'),
  manuscript8000: document.querySelector('#manuscript8000'),
  manuscript10000: document.querySelector('#manuscript10000'),
  readingTime: document.querySelector('#readingTime'),
  readAloudTime: document.querySelector('#readAloudTime'),
  speechTime: document.querySelector('#speechTime'),
  aiReadingTime: document.querySelector('#aiReadingTime')
};

let previousCounts = {};
let renderFrameId = 0;
let workerRequestId = 0;
let statsWorker = null;
let undoStack = [];
let redoStack = [];
let historyItems = [];
let deferredInstallPrompt = null;
let lastHistoryText = '';
let lastTextValue = '';

const formatNumber = (value) => new Intl.NumberFormat('ja-JP').format(value);

const debounce = (fn, delay = DEBOUNCE_DELAY) => {
  let timerId = 0;
  return (...args) => {
    window.clearTimeout(timerId);
    timerId = window.setTimeout(() => fn(...args), delay);
  };
};

const safeStorage = {
  get(key, fallback = '') {
    try {
      return localStorage.getItem(key) || fallback;
    } catch (error) {
      console.warn('localStorageの読み込みに失敗しました。', error);
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (error) {
      console.warn('localStorageの保存に失敗しました。', error);
    }
  }
};

const parseJson = (value, fallback) => {
  try {
    return JSON.parse(value) || fallback;
  } catch (error) {
    console.warn('保存データの読み込みに失敗しました。', error);
    return fallback;
  }
};

const showToast = (message) => {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  window.setTimeout(() => toast.classList.remove('show'), 2600);
};

const setTextValue = (value, shouldTrack = true) => {
  if (shouldTrack && textInput.value !== value) {
    undoStack.push(textInput.value);
    redoStack = [];
  }
  textInput.value = value;
  lastTextValue = value;
  updateStats();
};

const renderHistory = () => {
  if (!historyList) return;
  historyList.replaceChildren();
  if (!historyItems.length) {
    const empty = document.createElement('p');
    empty.className = 'helper-text';
    empty.textContent = 'まだ履歴はありません。';
    historyList.append(empty);
    return;
  }
  historyItems.forEach((item) => {
    const button = document.createElement('button');
    button.className = 'history-item';
    button.type = 'button';
    button.textContent = item.preview;
    const meta = document.createElement('small');
    meta.textContent = `${formatNumber(item.length)}文字・${item.savedAt}`;
    button.append(meta);
    button.addEventListener('click', () => {
      setTextValue(item.text);
      textInput.focus();
      showToast('履歴から復元しました。');
    });
    historyList.append(button);
  });
};

const saveHistory = debounce((text) => {
  const trimmed = text.trim();
  if (!trimmed || trimmed === lastHistoryText) return;
  lastHistoryText = trimmed;
  const item = {
    text,
    preview: trimmed.slice(0, 48),
    length: text.length,
    savedAt: new Date().toLocaleString('ja-JP', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
  };
  historyItems = [item, ...historyItems.filter((history) => history.text !== text)].slice(0, MAX_HISTORY_ITEMS);
  safeStorage.set(HISTORY_KEY, JSON.stringify(historyItems));
  renderHistory();
}, 900);

const countWords = (text) => {
  const latinWords = text.match(/[A-Za-z0-9]+(?:[-'][A-Za-z0-9]+)*/g) || [];
  const japaneseUnits = text.replace(/[\sA-Za-z0-9\p{P}\p{S}]/gu, '').length;
  return latinWords.length + japaneseUnits;
};

const countMatches = (text, pattern) => text.match(pattern)?.length || 0;

const countEmoji = (text) => {
  const emojiSequences = text.match(/\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/gu);
  return emojiSequences?.length || 0;
};

const getStats = (text) => {
  const charsWithoutNewlines = text.replace(/\r?\n/g, '').length;
  const charsWithoutSpaces = text.replace(/[\s　]/g, '').length;
  const sentences = text.trim().match(/[^。！？.!?]+[。！？.!?]?/g) || [];
  const paragraphs = text.trim() ? text.trim().split(/(?:\r?\n){2,}/).filter(Boolean).length : 0;
  const manuscriptPages = text.length ? Math.ceil(text.length / 400) : 0;
  const emailMatches = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
  const urlMatches = text.match(/https?:\/\/[^\s　<>()]+/gi) || [];
  const phoneMatches = text.match(/(?:\+?81[- ]?)?0\d{1,4}[- ]?\d{1,4}[- ]?\d{3,4}/g) || [];
  const halfwidthChars = countMatches(text, /[\u0020-\u007E\uFF61-\uFF9F]/g);
  const fullwidthChars = countMatches(text, /[^\u0000-\u00ff]/g);
  const digitCount = countMatches(text, /[0-9０-９]/g);
  const alphabetCount = countMatches(text, /[A-Za-zＡ-Ｚａ-ｚ]/g);
  const symbolCount = countMatches(text, /[\p{P}\p{S}]/gu);
  const manuscriptBy = (size) => text.length ? Math.ceil(text.length / size) : 0;

  return {
    totalChars: text.length,
    charsWithNewlines: text.length,
    charsWithoutNewlines,
    charsWithSpaces: text.length,
    charsWithoutSpaces,
    wordCount: text.trim() ? countWords(text) : 0,
    sentenceCount: text.trim() ? sentences.length : 0,
    paragraphCount: paragraphs,
    manuscriptPages,
    japaneseChars: countMatches(text, /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}々〆ヶー]/gu),
    alphanumericChars: countMatches(text, /[A-Za-z0-9]/g),
    hiraganaCount: countMatches(text, /[\p{Script=Hiragana}]/gu),
    katakanaCount: countMatches(text, /[\p{Script=Katakana}ー]/gu),
    kanjiCount: countMatches(text, /[\p{Script=Han}々〆ヶ]/gu),
    emojiCount: countEmoji(text),
    urlCount: urlMatches.length,
    emailCount: emailMatches.length,
    phoneCount: phoneMatches.length,
    halfwidthChars,
    fullwidthChars,
    digitCount,
    alphabetCount,
    symbolCount,
    manuscript800: manuscriptBy(800),
    manuscript1200: manuscriptBy(1200),
    manuscript1600: manuscriptBy(1600),
    manuscript2000: manuscriptBy(2000),
    manuscript4000: manuscriptBy(4000),
    manuscript8000: manuscriptBy(8000),
    manuscript10000: manuscriptBy(10000),
    readAloudTime: Math.ceil(charsWithoutSpaces / 300),
    speechTime: Math.ceil(charsWithoutSpaces / 350),
    aiReadingTime: Math.ceil((charsWithoutSpaces / 450) + (paragraphs * 0.08)),
    readingTimeSlow: Math.ceil(charsWithoutSpaces / 250),
    readingTimeFast: Math.ceil(charsWithoutSpaces / 500)
  };
};

const getStatsWorker = () => {
  if (!('Worker' in window)) return null;
  if (statsWorker) return statsWorker;

  statsWorker = new Worker('worker.js');
  statsWorker.addEventListener('error', (error) => {
    console.warn('Web Workerの実行に失敗しました。メインスレッドで処理します。', error);
    statsWorker?.terminate();
    statsWorker = null;
  });
  return statsWorker;
};

const animateIfIncreased = (key, value) => {
  if (value > (previousCounts[key] || 0)) {
    const card = statElements[key]?.closest('.stat-card');
    card?.classList.remove('updated');
    requestAnimationFrame(() => card?.classList.add('updated'));
  }
};

const renderStats = (stats) => {
  Object.entries(statElements).forEach(([key, element]) => {
    if (!element) return;
    const value = stats[key];
    animateIfIncreased(key, Number.isFinite(value) ? value : 0);

    if (key === 'manuscriptPages' || key.startsWith('manuscript')) {
      element.textContent = `${formatNumber(value)}枚`;
    } else if (key === 'readingTime') {
      element.textContent = `${formatNumber(stats.readingTimeSlow)}分 / ${formatNumber(stats.readingTimeFast)}分`;
    } else if (key === 'readAloudTime' || key === 'speechTime' || key === 'aiReadingTime') {
      element.textContent = `${formatNumber(value)}分`;
    } else {
      element.textContent = formatNumber(value);
    }
  });

  previousCounts = stats;
};

const requestStats = (text) => {
  const worker = text.length >= WORKER_THRESHOLD ? getStatsWorker() : null;

  if (!worker) {
    renderStats(getStats(text));
    return;
  }

  const currentRequestId = ++workerRequestId;
  worker.onmessage = (event) => {
    if (event.data.id !== currentRequestId) return;
    requestAnimationFrame(() => renderStats(event.data.stats));
  };
  worker.onerror = () => {
    requestAnimationFrame(() => renderStats(getStats(text)));
  };
  worker.postMessage({ id: currentRequestId, text });
};

const updateStats = () => {
  const text = textInput.value;
  window.cancelAnimationFrame(renderFrameId);
  renderFrameId = window.requestAnimationFrame(() => requestStats(text));
  safeStorage.set(STORAGE_KEY, text);
  saveHistory(text);
};

const scheduleUpdateStats = debounce(updateStats);

const showStatus = (message) => {
  statusMessage.textContent = message;
  showToast(message);
  window.setTimeout(() => { statusMessage.textContent = ''; }, 2400);
};

const readTextFile = (file) => {
  if (!file || (!file.type.includes('text') && !file.name.endsWith('.txt'))) {
    showStatus('txtファイルを選択してください。');
    return;
  }

  const reader = new FileReader();
  reader.addEventListener('load', () => {
    textInput.value = String(reader.result || '');
    updateStats();
    showStatus('ファイルを読み込みました。');
  });
  reader.readAsText(file, 'UTF-8');
};

const applyTheme = (theme) => {
  document.documentElement.dataset.theme = theme;
  const isDark = theme === 'dark';
  themeToggle.setAttribute('aria-pressed', String(isDark));
  themeToggle.setAttribute('aria-label', isDark ? 'ライトモードに切り替え' : 'ダークモードに切り替え');
  themeToggle.firstElementChild.textContent = isDark ? '☀' : '☾';
  safeStorage.set(THEME_KEY, theme);
};

textInput.addEventListener('input', () => {
  if (lastTextValue !== textInput.value) {
    undoStack.push(lastTextValue);
    if (undoStack.length > 80) undoStack.shift();
    redoStack = [];
    lastTextValue = textInput.value;
  }
  scheduleUpdateStats();
});
fileInput.addEventListener('change', (event) => readTextFile(event.target.files[0]));

['dragenter', 'dragover'].forEach((eventName) => {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.add('drag-over');
  });
});

['dragleave', 'drop'].forEach((eventName) => {
  dropZone.addEventListener(eventName, () => dropZone.classList.remove('drag-over'));
});

dropZone.addEventListener('drop', (event) => {
  event.preventDefault();
  readTextFile(event.dataTransfer.files[0]);
});

undoButton.addEventListener('click', () => {
  if (!undoStack.length) return;
  redoStack.push(textInput.value);
  const previous = undoStack.pop();
  setTextValue(previous, false);
  showStatus('元に戻しました。');
});

redoButton.addEventListener('click', () => {
  if (!redoStack.length) return;
  undoStack.push(textInput.value);
  const next = redoStack.pop();
  setTextValue(next, false);
  showStatus('やり直しました。');
});

copyButton.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(textInput.value);
    showStatus('コピーしました。');
  } catch (error) {
    console.warn('クリップボードへのコピーに失敗しました。', error);
    showStatus('コピーに失敗しました。手動で選択してください。');
  }
});

resetButton.addEventListener('click', () => {
  setTextValue('');
  textInput.focus();
  showStatus('入力を削除しました。');
});

clearHistoryButton?.addEventListener('click', () => {
  historyItems = [];
  lastHistoryText = '';
  safeStorage.set(HISTORY_KEY, '[]');
  renderHistory();
  showStatus('履歴を削除しました。');
});

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  installButton?.classList.remove('hidden');
});

installButton?.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  installButton.classList.add('hidden');
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/service-worker.js').catch((error) => {
      console.warn('Service Workerの登録に失敗しました。', error);
    });
  });
}

themeToggle.addEventListener('click', () => {
  const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(nextTheme);
});

historyItems = parseJson(safeStorage.get(HISTORY_KEY, '[]'), []);
renderHistory();

const savedTheme = safeStorage.get(THEME_KEY, matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
applyTheme(savedTheme);
textInput.value = safeStorage.get(STORAGE_KEY);
lastTextValue = textInput.value;
updateStats();
