import './styles/main.css';
import { CATEGORY_META, ITEM_POOL, type ItemCategory, type MemoryItem } from './data/items';
import { pickDeckItems } from './core/shuffle';
import {
  annotatePreviousRoundMatches,
  matchTypedWords,
  parseInputWords,
  type WordMatchEntry,
} from './core/matching';
import {
  clearHistory,
  getStatsSummary,
  loadHistory,
  loadSettings,
  loadUsedDeck,
  recordRound,
  resetUsedDeck,
  saveSettings,
  saveUsedDeck,
  updateRoundScore,
  type GameSettings,
  type RecallMode,
  type RoundRecord,
} from './core/storage';
import { CountdownTimer } from './core/timer';
import { SoundFX } from './core/audio';
import { DrawingBoard, type DrawTool } from './core/canvas';
import {
  buildShareSummaryText,
  copyShareSummary,
  downloadDataURL,
  renderResultCardDataURL,
} from './core/share';

type ScreenName = 'home' | 'memorize' | 'ready' | 'recall' | 'reveal';

function mustEl<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required element #${id}`);
  }
  return el as T;
}

const initialSettings = loadSettings();
const sound = new SoundFX(initialSettings.soundEnabled);
const timer = new CountdownTimer();

const appState = {
  screen: 'home' as ScreenName,
  settings: { ...initialSettings } as GameSettings,
  currentItems: [] as MemoryItem[],
  previousRoundItems: [] as MemoryItem[],
  recallLocked: false,
  typedWords: [] as string[],
  checkedIds: new Set<number>(),
  currentRoundId: null as string | null,
  lastExportedDrawingUrl: null as string | null,
  lastWordMatches: [] as WordMatchEntry[],
  lastBrushTool: 'pen' as Exclude<DrawTool, 'eraser'>,
};

// DOM References
const settingCount = mustEl<HTMLSelectElement>('settingCount');
const settingMemorizeTime = mustEl<HTMLSelectElement>('settingMemorizeTime');
const settingRecallTime = mustEl<HTMLSelectElement>('settingRecallTime');
const settingCategory = mustEl<HTMLSelectElement>('settingCategory');
const step1Summary = mustEl<HTMLElement>('step1Summary');

const soundToggleBtn = mustEl<HTMLButtonElement>('soundToggleBtn');
const headerHomeBtn = mustEl<HTMLButtonElement>('headerHomeBtn');
const bestScoreBadge = mustEl<HTMLElement>('bestScoreBadge');
const bestScoreText = mustEl<HTMLElement>('bestScoreText');

const homeStatsStrip = mustEl<HTMLElement>('homeStatsStrip');
const homeGamesPlayed = mustEl<HTMLElement>('homeGamesPlayed');
const homeBestScore = mustEl<HTMLElement>('homeBestScore');
const homeAvgPercent = mustEl<HTMLElement>('homeAvgPercent');

const wordQuickInput = mustEl<HTMLInputElement>('wordQuickInput');
const freeNotesTextarea = mustEl<HTMLTextAreaElement>('freeNotesTextarea');
const addWordBtn = mustEl<HTMLButtonElement>('addWordBtn');
const clearTypedBtn = mustEl<HTMLButtonElement>('clearTypedBtn');
const typedChipsBox = mustEl<HTMLElement>('typedChipsBox');
const typedCountBadge = mustEl<HTMLElement>('typedCountBadge');

const drawBoard = new DrawingBoard(
  mustEl<HTMLCanvasElement>('drawCanvas'),
  mustEl<HTMLElement>('canvasContainer'),
  {
    onDrawStart: (tool) => sound.startDrawSound(tool),
    onDrawMove: (speed, tool) => sound.updateDrawSound(speed, tool),
    onDrawEnd: () => sound.stopDrawSound(),
  }
);

let confirmCallback: (() => void) | null = null;
let lastSecondTicked = -1;

/* =====================================================================
   UI Helpers
===================================================================== */
function showToast(message: string): void {
  const container = mustEl<HTMLElement>('toastContainer');
  const el = document.createElement('div');
  el.className =
    'bg-cocoa/90 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-2xl shadow-lg animate-pop';
  el.textContent = message;
  container.appendChild(el);
  window.setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    window.setTimeout(() => el.remove(), 260);
  }, 2100);
}

function showScreen(name: ScreenName): void {
  const screens: ScreenName[] = ['home', 'memorize', 'ready', 'recall', 'reveal'];
  screens.forEach((s) => {
    mustEl<HTMLElement>(`screen-${s}`).classList.toggle('hidden', s !== name);
  });
  appState.screen = name;
  headerHomeBtn.classList.toggle('hidden', name === 'home');

  const isGameGrid = name === 'memorize' || name === 'recall';
  document.body.classList.toggle('viewport-locked-all', name === 'memorize');
  document.body.classList.toggle('viewport-locked-lg', name === 'recall');
  mustEl<HTMLElement>('appFooter').classList.toggle('hidden', isGameGrid);

  const mainEl = mustEl<HTMLElement>('appMain');
  mainEl.className = isGameGrid
    ? 'flex-1 min-h-0 flex flex-col w-full max-w-6xl mx-auto px-3 sm:px-4 py-2 sm:py-2.5'
    : 'flex-1 min-h-0 flex flex-col w-full max-w-6xl mx-auto px-3 sm:px-4 py-3 sm:py-4';

  if (window.scrollY > 0) {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }
}

function openConfirmModal(title: string, desc: string, onOk: () => void, emoji = '🥺'): void {
  mustEl<HTMLElement>('confirmEmoji').textContent = emoji;
  mustEl<HTMLElement>('confirmTitle').textContent = title;
  mustEl<HTMLElement>('confirmDesc').textContent = desc;
  confirmCallback = onOk;
  const modal = mustEl<HTMLElement>('confirmModal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeConfirmModal(): void {
  const modal = mustEl<HTMLElement>('confirmModal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
  confirmCallback = null;
}

function updateStatsUI(): void {
  const history = loadHistory();
  const stats = getStatsSummary(history);

  if (stats.gamesPlayed > 0) {
    bestScoreText.textContent = `${stats.bestScore}/${stats.bestTotal}`;
    bestScoreBadge.classList.remove('hidden');
    bestScoreBadge.classList.add('flex');

    homeGamesPlayed.textContent = String(stats.gamesPlayed);
    homeBestScore.textContent = `${stats.bestScore}/${stats.bestTotal} (${stats.bestPercent}%)`;
    homeAvgPercent.textContent = `${stats.averagePercent}%`;
    homeStatsStrip.classList.remove('hidden');
  } else {
    bestScoreBadge.classList.add('hidden');
    bestScoreBadge.classList.remove('flex');
    homeStatsStrip.classList.add('hidden');
  }
}

function syncSettingsToInputs(): void {
  settingCount.value = String(appState.settings.itemCount);
  settingMemorizeTime.value = String(appState.settings.memorizeSeconds);
  settingRecallTime.value = String(appState.settings.recallSeconds);
  settingCategory.value = appState.settings.category;
  soundToggleBtn.textContent = appState.settings.soundEnabled ? '🔊' : '🔇';
  step1Summary.textContent = `ดูภาพ ${appState.settings.itemCount} รูปใน ${appState.settings.memorizeSeconds} วิ`;
}

function updateDeckStatusUI(): void {
  const cat = appState.settings.category;
  const categoryPool =
    cat === 'all' ? ITEM_POOL : ITEM_POOL.filter((item) => item.category === cat);
  const validIds = new Set(categoryPool.map((item) => item.id));
  const usedIds = loadUsedDeck(cat).filter((id) => validIds.has(id));
  const total = categoryPool.length;
  const remaining = Math.max(0, total - new Set(usedIds).size);

  mustEl<HTMLElement>('deckStatusText').textContent = `สำรับไม่ซ้ำ • เหลือภาพใหม่ ${remaining}/${total}`;
  mustEl<HTMLButtonElement>('resetDeckBtn').classList.toggle('hidden', usedIds.length === 0);
}

function readAndPersistSettings(): void {
  appState.settings.itemCount = parseInt(settingCount.value, 10) || 20;
  appState.settings.memorizeSeconds = parseInt(settingMemorizeTime.value, 10) || 20;
  appState.settings.recallSeconds = parseInt(settingRecallTime.value, 10) || 20;
  appState.settings.category = (settingCategory.value as ItemCategory) || 'all';
  saveSettings(appState.settings);
  step1Summary.textContent = `ดูภาพ ${appState.settings.itemCount} รูปใน ${appState.settings.memorizeSeconds} วิ`;
  updateDeckStatusUI();
}

function goHomeDirect(): void {
  timer.stop();
  showScreen('home');
  updateStatsUI();
  updateDeckStatusUI();
  sound.click();
}

function goHomeConfirm(): void {
  if (appState.screen === 'home') return;
  if (appState.screen === 'reveal') {
    goHomeDirect();
    return;
  }
  openConfirmModal(
    'กลับไปหน้าแรกไหม?',
    'เวลาและข้อมูลการจดในรอบนี้จะถูกรีเซ็ตนะ',
    goHomeDirect
  );
}

/* =====================================================================
   History Modal
===================================================================== */
function formatThaiDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('th-TH', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function renderHistoryModal(): void {
  const history = loadHistory();
  const stats = getStatsSummary(history);

  mustEl<HTMLElement>('histTotalGames').textContent = `${stats.gamesPlayed} รอบ`;
  mustEl<HTMLElement>('histBestScore').textContent =
    stats.gamesPlayed > 0 ? `${stats.bestScore}/${stats.bestTotal} (${stats.bestPercent}%)` : '0%';
  mustEl<HTMLElement>('histAvgPercent').textContent = `${stats.averagePercent}%`;

  const container = mustEl<HTMLElement>('historyListContainer');
  const clearBtn = mustEl<HTMLButtonElement>('clearHistoryBtn');
  clearBtn.disabled = history.length === 0;

  if (history.length === 0) {
    container.innerHTML = `
      <div class="text-center py-8 text-slate-400 text-sm">
        ยังไม่มีประวัติการฝึกซ้อมเลย ลองเริ่มเล่นรอบแรกดูสิ! 🚀
      </div>
    `;
    return;
  }

  container.innerHTML = '';
  history.forEach((rec: RoundRecord) => {
    const catMeta = CATEGORY_META[rec.category] ?? CATEGORY_META.all;
    const row = document.createElement('div');
    row.className =
      'bg-pink-50/40 border border-pink-100 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2';

    const left = document.createElement('div');
    const title = document.createElement('div');
    title.className = 'text-sm font-bold text-cocoa';
    title.textContent = `${catMeta.emoji} ${rec.score}/${rec.total} ภาพ (${rec.percent}%)`;

    const sub = document.createElement('div');
    sub.className = 'text-xs text-slate-400';
    sub.textContent = `${formatThaiDateTime(rec.playedAt)} • จำ ${rec.memorizeSeconds}วิ / จด ${rec.recallSeconds}วิ`;

    left.appendChild(title);
    left.appendChild(sub);

    const badge = document.createElement('span');
    badge.className =
      rec.percent >= 80
        ? 'text-xs font-bold bg-emerald-100 text-emerald-700 px-2.5 py-1 rounded-full'
        : rec.percent >= 50
          ? 'text-xs font-bold bg-amber-100 text-amber-700 px-2.5 py-1 rounded-full'
          : 'text-xs font-bold bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full';
    badge.textContent = rec.percent === 100 ? '👑 เต็มร้อย' : rec.percent >= 80 ? '🏆 เยี่ยม' : `${rec.percent}%`;

    row.appendChild(left);
    row.appendChild(badge);
    container.appendChild(row);
  });
}

function openHistoryModal(): void {
  sound.click();
  renderHistoryModal();
  const modal = mustEl<HTMLElement>('historyModal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeHistoryModal(): void {
  const modal = mustEl<HTMLElement>('historyModal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

/* =====================================================================
   Phase 1: Memorize
===================================================================== */
function updateMemorizeProgress(remainingMs: number, totalMs: number): void {
  const bar = mustEl<HTMLElement>('memProgressBar');
  const ratio = totalMs > 0 ? Math.max(0, Math.min(1, remainingMs / totalMs)) : 0;
  bar.style.transform = `scaleX(${ratio})`;
}

function updateMemorizeSecondUI(secondsLeft: number): void {
  const timerText = mustEl<HTMLElement>('memTimerText');
  const timerBox = mustEl<HTMLElement>('memTimerBox');

  timerText.textContent = String(secondsLeft);

  if (secondsLeft <= 5 && secondsLeft > 0) {
    timerBox.classList.add('timer-urgent', 'bg-rose-100', 'border-rose-400');
  } else {
    timerBox.classList.remove('timer-urgent', 'bg-rose-100', 'border-rose-400');
  }
}

function startMemorizePhase(): void {
  timer.stop();
  readAndPersistSettings();

  if (appState.currentItems.length > 0) {
    appState.previousRoundItems = [...appState.currentItems];
  }

  const cat = appState.settings.category;
  const deckResult = pickDeckItems(
    ITEM_POOL,
    appState.settings.itemCount,
    cat,
    loadUsedDeck(cat),
    appState.previousRoundItems.map((i) => i.id)
  );
  appState.currentItems = deckResult.items;
  saveUsedDeck(cat, deckResult.nextUsedIds);
  updateDeckStatusUI();

  if (deckResult.deckReshuffled) {
    showToast('🃏 วนครบสำรับแล้ว! สับสำรับภาพใหม่เรียบร้อย ✨');
  }

  // รีเซ็ตสถานะรอบใหม่
  appState.typedWords = [];
  appState.checkedIds = new Set();
  appState.recallLocked = false;
  appState.currentRoundId = null;
  appState.lastExportedDrawingUrl = null;
  appState.lastWordMatches = [];
  freeNotesTextarea.value = '';
  wordQuickInput.value = '';
  renderTypedChips();
  drawBoard.setLocked(false);
  drawBoard.clear();

  mustEl<HTMLElement>('memTotalCount').textContent = String(appState.currentItems.length);
  const grid = mustEl<HTMLElement>('memorizeGrid');

  const count = appState.currentItems.length;
  const gridVariant =
    count <= 12
      ? 'mem-grid-12'
      : count <= 16
        ? 'mem-grid-16'
        : count <= 20
          ? 'mem-grid-20'
          : 'mem-grid-24';
  grid.className = `flex-1 min-h-0 grid gap-2 sm:gap-3 ${gridVariant}`;

  const frag = document.createDocumentFragment();
  appState.currentItems.forEach((item, index) => {
    const card = document.createElement('div');
    card.className = `${item.bg} mem-card border-2 border-white rounded-2xl sm:rounded-3xl p-1.5 sm:p-2 flex items-center justify-center relative shadow-sm hover:scale-[1.03] transition-transform animate-pop w-full h-full`;
    card.style.animationDelay = `${index * 20}ms`;

    const num = document.createElement('span');
    num.className = 'absolute top-1.5 left-2 text-[10px] sm:text-xs font-bold text-cocoa/40';
    num.textContent = String(index + 1);

    const emojiEl = document.createElement('div');
    emojiEl.className = 'mem-emoji select-none drop-shadow-xs';
    emojiEl.textContent = item.emoji;

    card.appendChild(num);
    card.appendChild(emojiEl);
    frag.appendChild(card);
  });

  grid.innerHTML = '';
  grid.appendChild(frag);

  showScreen('memorize');
  sound.start();
  lastSecondTicked = -1;

  const totalSec = appState.settings.memorizeSeconds;
  updateMemorizeProgress(totalSec, totalSec);
  updateMemorizeSecondUI(totalSec);

  timer.start(totalSec, {
    onFrame: (rem, tot) => {
      updateMemorizeProgress(rem, tot);
    },
    onSecond: (sec) => {
      updateMemorizeSecondUI(sec);
      if (sec <= 5 && sec > 0 && sec !== lastSecondTicked) {
        lastSecondTicked = sec;
        sound.tick();
      }
    },
    onComplete: () => {
      sound.timeUp();
      goToReadyPhase();
    },
  });
}

function finishMemorizeEarly(): void {
  timer.stop();
  sound.click();
  goToReadyPhase();
}

/* =====================================================================
   Phase 2: Ready Transition
===================================================================== */
function selectPreferredMode(mode: RecallMode): void {
  appState.settings.preferredMode = mode;
  saveSettings(appState.settings);

  (['both', 'type', 'draw'] as const).forEach((m) => {
    const btn = mustEl<HTMLButtonElement>(`pref-${m}`);
    if (m === mode) {
      btn.className =
        'pref-btn py-2.5 px-2 rounded-xl border-2 border-rose-400 bg-rose-50 font-bold text-rose-600 transition';
    } else {
      btn.className =
        'pref-btn py-2.5 px-2 rounded-xl border-2 border-transparent bg-white font-semibold text-slate-600 transition hover:bg-pink-50/50';
    }
  });
}

function goToReadyPhase(): void {
  mustEl<HTMLElement>('readyRecallSeconds').textContent = `${appState.settings.recallSeconds} วินาที`;
  selectPreferredMode(appState.settings.preferredMode);
  showScreen('ready');
}

/* =====================================================================
   Phase 3: Recall (Typing + Drawing)
===================================================================== */
function updateRecallProgress(remainingMs: number, totalMs: number): void {
  const bar = mustEl<HTMLElement>('recallProgressBar');
  const ratio = totalMs > 0 ? Math.max(0, Math.min(1, remainingMs / totalMs)) : 0;
  bar.style.transform = `scaleX(${ratio})`;
}

function updateRecallSecondUI(secondsLeft: number): void {
  const timerText = mustEl<HTMLElement>('recallTimerText');
  const timerBox = mustEl<HTMLElement>('recallTimerBox');

  timerText.textContent = String(secondsLeft);

  if (secondsLeft <= 5 && secondsLeft > 0) {
    timerBox.classList.add('timer-urgent', 'bg-rose-100', 'border-rose-400');
    timerText.classList.remove('text-emerald-600');
    timerText.classList.add('text-rose-500');
  } else {
    timerBox.classList.remove('timer-urgent', 'bg-rose-100', 'border-rose-400');
    timerText.classList.remove('text-rose-500');
    timerText.classList.add('text-emerald-600');
  }
}

function setRecallView(mode: RecallMode): void {
  const workspace = mustEl<HTMLElement>('recallWorkspace');
  const panelType = mustEl<HTMLElement>('panel-type');
  const panelDraw = mustEl<HTMLElement>('panel-draw');
  const canvasContainer = mustEl<HTMLElement>('canvasContainer');

  (['both', 'type', 'draw'] as const).forEach((m) => {
    const tab = mustEl<HTMLButtonElement>(`tab-${m}`);
    if (m === mode) {
      tab.className =
        'view-tab px-3 sm:px-4 py-1 rounded-xl text-xs sm:text-sm font-bold bg-rose-400 text-white shadow-xs transition';
    } else {
      tab.className =
        'view-tab px-3 sm:px-4 py-1 rounded-xl text-xs sm:text-sm font-bold text-slate-500 hover:bg-pink-50 transition';
    }
  });

  if (mode === 'both') {
    workspace.className = 'grid grid-cols-1 lg:grid-cols-2 gap-3 lg:flex-1 lg:min-h-0';
    panelType.classList.remove('hidden');
    panelDraw.classList.remove('hidden');
    canvasContainer.className =
      'canvas-wrapper relative w-full h-[250px] sm:h-[290px] lg:h-auto lg:flex-1 min-h-[220px] rounded-2xl border-2 border-pink-200 overflow-hidden cursor-crosshair';
  } else if (mode === 'type') {
    workspace.className = 'grid grid-cols-1 max-w-2xl mx-auto w-full gap-3 lg:flex-1 lg:min-h-0';
    panelType.classList.remove('hidden');
    panelDraw.classList.add('hidden');
  } else {
    workspace.className = 'grid grid-cols-1 max-w-4xl mx-auto w-full gap-3 flex-1 min-h-0';
    panelType.classList.add('hidden');
    panelDraw.classList.remove('hidden');
    canvasContainer.className =
      'canvas-wrapper relative w-full h-[min(56dvh,420px)] lg:h-auto lg:flex-1 min-h-[240px] rounded-2xl border-2 border-pink-200 overflow-hidden cursor-crosshair';
  }

  if (mode !== 'type') {
    drawBoard.resize();
  }
}

function setRecallLockState(locked: boolean): void {
  appState.recallLocked = locked;
  drawBoard.setLocked(locked);

  wordQuickInput.disabled = locked;
  addWordBtn.disabled = locked;
  freeNotesTextarea.disabled = locked;
  clearTypedBtn.disabled = locked;

  mustEl<HTMLButtonElement>('toolPenBtn').disabled = locked;
  mustEl<HTMLButtonElement>('toolPencilBtn').disabled = locked;
  mustEl<HTMLButtonElement>('toolMarkerBtn').disabled = locked;
  mustEl<HTMLButtonElement>('toolEraserBtn').disabled = locked;
  mustEl<HTMLButtonElement>('toolUndoBtn').disabled = locked;
  mustEl<HTMLButtonElement>('toolClearCanvasBtn').disabled = locked;
  mustEl<HTMLElement>('canvasLockOverlay').classList.toggle('hidden', !locked);
  if (locked) {
    sound.stopDrawSound();
  }

  mustEl<HTMLElement>('lockedBanner').classList.toggle('hidden', !locked);
  mustEl<HTMLElement>('finishRecallBtn').classList.toggle('hidden', locked);

  if (locked) {
    mustEl<HTMLElement>('recallStatusIcon').textContent = '🔒';
    mustEl<HTMLElement>('recallTitle').textContent = 'หมดเวลาจดคำตอบแล้ว!';
    mustEl<HTMLElement>('recallSubtitle').textContent =
      'กดปุ่ม "ดูเฉลยและเทียบคำตอบ" เพื่อเช็กคะแนนได้เลย';
  } else {
    mustEl<HTMLElement>('recallStatusIcon').textContent = '✍️';
    mustEl<HTMLElement>('recallTitle').textContent = 'รีบจดสิ่งที่จำได้กันเลย!';
    mustEl<HTMLElement>('recallSubtitle').textContent =
      'พิมพ์แล้วกด Enter หรือวาด/เขียนบนกระดานได้เลย';
  }

  renderTypedChips();
}

function flushPendingQuickInput(): void {
  const pending = wordQuickInput.value.trim();
  if (pending) {
    addWordText(pending);
    wordQuickInput.value = '';
  }
}

function lockRecallOnTimeout(): void {
  flushPendingQuickInput();
  setRecallLockState(true);
  showToast('⏰ หมดเวลาแล้ว! ล็อกกระดานเรียบร้อย');
}

function startRecallPhase(): void {
  timer.stop();
  setRecallLockState(false);
  showScreen('recall');
  setRecallView(appState.settings.preferredMode);

  if (appState.settings.preferredMode !== 'draw') {
    wordQuickInput.focus();
  }

  sound.start();
  lastSecondTicked = -1;

  const totalSec = appState.settings.recallSeconds;
  updateRecallProgress(totalSec, totalSec);
  updateRecallSecondUI(totalSec);

  timer.start(totalSec, {
    onFrame: (rem, tot) => {
      updateRecallProgress(rem, tot);
    },
    onSecond: (sec) => {
      updateRecallSecondUI(sec);
      if (sec <= 5 && sec > 0 && sec !== lastSecondTicked) {
        lastSecondTicked = sec;
        sound.tick();
      }
    },
    onComplete: () => {
      sound.timeUp();
      lockRecallOnTimeout();
    },
  });
}

function finishRecallEarly(): void {
  timer.stop();
  flushPendingQuickInput();
  sound.click();
  goToRevealPhase();
}

/* =====================================================================
   Typing Logic
===================================================================== */
function addWordText(raw: string): void {
  const parts = parseInputWords(raw);
  for (const part of parts) {
    appState.typedWords.push(part);
  }
  renderTypedChips();
}

function addWordFromInput(): void {
  if (appState.recallLocked) return;
  const raw = wordQuickInput.value.trim();
  if (!raw) return;

  addWordText(raw);
  wordQuickInput.value = '';
  wordQuickInput.focus();
  sound.click();
}

function removeTypedWord(index: number): void {
  if (appState.recallLocked) return;
  appState.typedWords.splice(index, 1);
  renderTypedChips();
  sound.click();
}

function clearAllTypedWords(): void {
  if (appState.recallLocked) return;
  appState.typedWords = [];
  freeNotesTextarea.value = '';
  wordQuickInput.value = '';
  renderTypedChips();
  sound.click();
  showToast('ล้างข้อความทั้งหมดแล้ว 🗑️');
}

function renderTypedChips(): void {
  typedCountBadge.textContent = `${appState.typedWords.length} คำ`;
  typedChipsBox.innerHTML = '';

  if (appState.typedWords.length === 0) {
    const hint = document.createElement('span');
    hint.className = 'text-xs text-slate-400 m-auto';
    hint.textContent = 'คำที่เพิ่มจะมาเรียงน่ารักๆ ตรงนี้ (กด ✕ ลบคำผิดได้)';
    typedChipsBox.appendChild(hint);
    return;
  }

  appState.typedWords.forEach((word, idx) => {
    const chip = document.createElement('span');
    chip.className =
      'inline-flex items-center gap-1.5 bg-white border-2 border-pink-200 text-cocoa text-xs sm:text-sm font-semibold px-3 py-1 rounded-full shadow-2xs';

    const label = document.createElement('span');
    label.textContent = word;
    chip.appendChild(label);

    if (!appState.recallLocked) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.title = 'ลบคำนี้';
      delBtn.setAttribute('aria-label', `ลบคำว่า ${word}`);
      delBtn.className =
        'w-4 h-4 rounded-full bg-rose-100 hover:bg-rose-400 hover:text-white text-rose-500 flex items-center justify-center text-[10px] font-bold transition';
      delBtn.textContent = '✕';
      delBtn.addEventListener('click', () => removeTypedWord(idx));
      chip.appendChild(delBtn);
    }

    typedChipsBox.appendChild(chip);
  });
}

/* =====================================================================
   Drawing Toolbar Controls
===================================================================== */
function setActiveToolUI(tool: DrawTool): void {
  const buttons: Record<DrawTool, HTMLButtonElement> = {
    pen: mustEl<HTMLButtonElement>('toolPenBtn'),
    pencil: mustEl<HTMLButtonElement>('toolPencilBtn'),
    marker: mustEl<HTMLButtonElement>('toolMarkerBtn'),
    eraser: mustEl<HTMLButtonElement>('toolEraserBtn'),
  };

  (Object.keys(buttons) as DrawTool[]).forEach((key) => {
    const btn = buttons[key];
    if (key === tool) {
      btn.className =
        'px-2 sm:px-2.5 py-1 rounded-xl text-xs font-bold bg-rose-400 text-white transition disabled:opacity-40';
    } else {
      btn.className =
        'px-2 sm:px-2.5 py-1 rounded-xl text-xs font-bold bg-slate-100 text-slate-600 hover:bg-slate-200 transition disabled:opacity-40';
    }
  });
}

function setActiveColorUI(hex: string): void {
  document.querySelectorAll<HTMLButtonElement>('.color-dot').forEach((dot) => {
    if (dot.dataset.color === hex) {
      dot.classList.add('ring-2', 'ring-offset-1', 'ring-rose-400');
    } else {
      dot.classList.remove('ring-2', 'ring-offset-1', 'ring-rose-400');
    }
  });
}

function setActiveSizeUI(size: number): void {
  [3, 6, 11].forEach((s) => {
    const btn = mustEl<HTMLButtonElement>(`size-${s}`);
    if (s === size) {
      btn.className = 'size-btn px-2 py-0.5 rounded-lg text-xs font-bold bg-rose-100 text-rose-600';
    } else {
      btn.className = 'size-btn px-2 py-0.5 rounded-lg text-xs font-bold bg-white text-slate-500';
    }
  });
}

/* =====================================================================
   Phase 4: Reveal & Compare
===================================================================== */
function renderRevealTypedSection(wordMatches: readonly WordMatchEntry[], freeText: string): void {
  const list = mustEl<HTMLElement>('revealTypedList');
  mustEl<HTMLElement>('revealTypedCount').textContent = `${wordMatches.length} คำ`;
  list.innerHTML = '';

  if (wordMatches.length === 0) {
    const empty = document.createElement('span');
    empty.className = 'text-xs text-slate-400';
    empty.textContent = 'ไม่ได้พิมพ์คำตอบไว้ในรอบนี้';
    list.appendChild(empty);
  } else {
    wordMatches.forEach((entry) => {
      const isHit = entry.itemId !== null;
      const isFromPrev = !isHit && entry.fromPreviousRound === true;
      const span = document.createElement('span');

      if (isHit) {
        span.className =
          'inline-flex items-center gap-1 bg-emerald-100 border border-emerald-300 text-emerald-700 text-xs sm:text-sm font-bold px-3 py-1 rounded-full';
        span.textContent = `✅ ${entry.word}`;
        if (entry.itemName) {
          span.title = `ตรงกับภาพ: ${entry.itemName}`;
        }
      } else if (isFromPrev) {
        span.className =
          'inline-flex items-center gap-1 bg-amber-50 border border-amber-300 text-amber-700 text-xs sm:text-sm font-semibold px-3 py-1 rounded-full';
        span.textContent = `🔁 ${entry.word} (รอบก่อน)`;
        if (entry.previousItemName) {
          span.title = `คำนี้เคยออกในรอบที่แล้ว: ${entry.previousItemName}`;
        }
      } else {
        span.className =
          'inline-flex items-center gap-1 bg-white border border-slate-200 text-slate-600 text-xs sm:text-sm font-medium px-3 py-1 rounded-full';
        span.textContent = entry.word;
      }

      list.appendChild(span);
    });
  }

  const freeBox = mustEl<HTMLElement>('revealFreeNotesBox');
  if (freeText) {
    freeBox.classList.remove('hidden');
    mustEl<HTMLElement>('revealFreeNotesText').textContent = freeText;
  } else {
    freeBox.classList.add('hidden');
  }
}

function syncRevealCardUI(card: HTMLButtonElement, isChecked: boolean): void {
  const bg = card.dataset.bg ?? 'bg-pink-50';
  card.className = isChecked
    ? 'relative rounded-2xl p-2.5 sm:p-3 flex flex-col items-center justify-center text-center border-2 border-emerald-400 bg-emerald-50 shadow-sm transition-transform transition-colors hover:scale-[1.03]'
    : `relative rounded-2xl p-2.5 sm:p-3 flex flex-col items-center justify-center text-center border-2 border-pink-100 ${bg} opacity-90 hover:opacity-100 transition-transform transition-colors hover:scale-[1.03]`;

  const checkEl = card.querySelector<HTMLElement>('[data-role="check"]');
  if (checkEl) {
    checkEl.textContent = isChecked ? '✅' : '⬜';
  }
}

function renderRevealGrid(): void {
  const grid = mustEl<HTMLElement>('revealGrid');

  const count = appState.currentItems.length;
  grid.className =
    count <= 12
      ? 'grid grid-cols-3 sm:grid-cols-4 gap-2 sm:gap-2.5'
      : count <= 16
        ? 'grid grid-cols-4 gap-2 sm:gap-2.5'
        : count <= 20
          ? 'grid grid-cols-4 sm:grid-cols-5 gap-2 sm:gap-2.5'
          : 'grid grid-cols-4 sm:grid-cols-6 gap-2 sm:gap-2.5';

  const frag = document.createDocumentFragment();
  appState.currentItems.forEach((item, idx) => {
    const isChecked = appState.checkedIds.has(item.id);
    const card = document.createElement('button');
    card.type = 'button';
    card.dataset.itemId = String(item.id);
    card.dataset.bg = item.bg;

    const num = document.createElement('span');
    num.className = 'absolute top-1.5 left-2 text-[10px] font-bold text-cocoa/40';
    num.textContent = String(idx + 1);

    const check = document.createElement('span');
    check.dataset.role = 'check';
    check.className = 'absolute top-1.5 right-1.5 text-sm';

    const emoji = document.createElement('div');
    emoji.className = 'text-3xl sm:text-4xl mb-1 mt-1 select-none';
    emoji.textContent = item.emoji;

    const name = document.createElement('div');
    name.className = 'text-xs sm:text-sm font-bold text-cocoa leading-tight';
    name.textContent = item.name;

    card.appendChild(num);
    card.appendChild(check);
    card.appendChild(emoji);
    card.appendChild(name);
    syncRevealCardUI(card, isChecked);
    card.addEventListener('click', () => toggleCheckItem(item.id));
    frag.appendChild(card);
  });

  grid.innerHTML = '';
  grid.appendChild(frag);
}

function updateScoreSummary(): void {
  const score = appState.checkedIds.size;
  const total = appState.currentItems.length;
  const pct = total > 0 ? Math.round((score / total) * 100) : 0;

  mustEl<HTMLElement>('scoreCountText').textContent = String(score);
  mustEl<HTMLElement>('scoreTotalText').textContent = String(total);
  mustEl<HTMLElement>('scorePercentText').textContent = `(${pct}%)`;

  const emojiEl = mustEl<HTMLElement>('scoreEmoji');
  const msgEl = mustEl<HTMLElement>('scoreEncouragement');

  if (pct === 100) {
    emojiEl.textContent = '👑';
    msgEl.textContent = 'จำได้ครบ 100% เลย!! เตรียมรับถ้วยแชมป์บริษัทได้เลยสุดยอดมาก!';
  } else if (pct >= 80) {
    emojiEl.textContent = '🏆';
    msgEl.textContent = 'เก่งสุดๆ ไปเลย! ความจำระดับเทพ อีกนิดเดียวก็เต็มร้อยแล้ว!';
  } else if (pct >= 60) {
    emojiEl.textContent = '🌟';
    msgEl.textContent = 'ทำได้ดีมาก! ลองฝึกเชื่อมภาพเป็นเรื่องราวจะจำได้ไวขึ้นอีกนะ!';
  } else if (pct >= 40) {
    emojiEl.textContent = '💪';
    msgEl.textContent = 'เยี่ยมเลย เริ่มจับจังหวะได้แล้ว ซ้อมอีก 2-3 รอบรับรองพุ่งกระฉูด!';
  } else {
    emojiEl.textContent = '🐰';
    msgEl.textContent =
      'แตะที่ภาพด้านล่างเพื่อติ๊กถูก ✅ ภาพที่จดถูก (รวมถึงภาพที่วาดไว้) ได้เลยนะ!';
  }

  if (appState.currentRoundId) {
    updateRoundScore(appState.currentRoundId, score, total);
  }
  updateStatsUI();
}

function toggleCheckItem(id: number): void {
  const nextChecked = !appState.checkedIds.has(id);
  if (nextChecked) {
    appState.checkedIds.add(id);
  } else {
    appState.checkedIds.delete(id);
  }
  sound.click();

  const card = document.querySelector<HTMLButtonElement>(`#revealGrid button[data-item-id="${id}"]`);
  if (card) {
    syncRevealCardUI(card, nextChecked);
  } else {
    renderRevealGrid();
  }
  updateScoreSummary();
}

function resetCheckmarks(): void {
  appState.checkedIds.clear();
  sound.click();
  document
    .querySelectorAll<HTMLButtonElement>('#revealGrid button[data-item-id]')
    .forEach((card) => syncRevealCardUI(card, false));
  updateScoreSummary();
  showToast('ล้างติ๊กถูกทั้งหมดแล้ว');
}

function goToRevealPhase(): void {
  timer.stop();

  const freeText = freeNotesTextarea.value.trim();
  const freeWords = freeText ? parseInputWords(freeText) : [];
  const allTypedWords = [...appState.typedWords, ...freeWords];

  const matchResult = matchTypedWords(appState.currentItems, allTypedWords);
  const annotatedMatches = annotatePreviousRoundMatches(
    matchResult.wordMatches,
    appState.previousRoundItems
  );
  appState.checkedIds = new Set(matchResult.matchedItemIds);
  appState.lastWordMatches = annotatedMatches;

  renderRevealTypedSection(annotatedMatches, freeText);

  const drawURL = drawBoard.exportDataURL();
  appState.lastExportedDrawingUrl = drawURL;

  const drawImg = mustEl<HTMLImageElement>('revealDrawingImg');
  const noDraw = mustEl<HTMLElement>('revealNoDrawing');
  const drawStatus = mustEl<HTMLElement>('revealDrawStatus');
  const downloadDrawBtn = mustEl<HTMLButtonElement>('downloadDrawingBtn');

  if (drawURL) {
    drawImg.src = drawURL;
    drawImg.classList.remove('hidden');
    noDraw.classList.add('hidden');
    drawStatus.textContent = `วาดไว้ ${drawBoard.getStrokeCount()} เส้น`;
    downloadDrawBtn.classList.remove('hidden');
  } else {
    drawImg.classList.add('hidden');
    noDraw.classList.remove('hidden');
    drawStatus.textContent = 'ยังไม่มีภาพวาด';
    downloadDrawBtn.classList.add('hidden');
  }

  // บันทึกประวัติรอบนี้ลง localStorage
  const roundId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const initialScore = appState.checkedIds.size;
  const total = appState.currentItems.length;
  appState.currentRoundId = roundId;

  recordRound({
    id: roundId,
    playedAt: new Date().toISOString(),
    score: initialScore,
    total,
    percent: total > 0 ? Math.round((initialScore / total) * 100) : 0,
    memorizeSeconds: appState.settings.memorizeSeconds,
    recallSeconds: appState.settings.recallSeconds,
    category: appState.settings.category,
    typedCount: allTypedWords.length,
    strokeCount: drawBoard.getStrokeCount(),
  });

  renderRevealGrid();
  updateScoreSummary();

  showScreen('reveal');
  sound.success();
}

/* =====================================================================
   Event Wiring & Initialization
===================================================================== */
function bindEvents(): void {
  // Header & Modals
  mustEl<HTMLButtonElement>('logoHomeBtn').addEventListener('click', goHomeConfirm);
  headerHomeBtn.addEventListener('click', goHomeConfirm);

  soundToggleBtn.addEventListener('click', () => {
    appState.settings.soundEnabled = !appState.settings.soundEnabled;
    sound.enabled = appState.settings.soundEnabled;
    soundToggleBtn.textContent = appState.settings.soundEnabled ? '🔊' : '🔇';
    saveSettings(appState.settings);
    if (sound.enabled) sound.click();
    showToast(sound.enabled ? 'เปิดเสียงแล้ว 🔊' : 'ปิดเสียงแล้ว 🔇');
  });

  mustEl<HTMLButtonElement>('openHistoryBtn').addEventListener('click', openHistoryModal);
  mustEl<HTMLButtonElement>('closeHistoryBtn').addEventListener('click', closeHistoryModal);
  mustEl<HTMLButtonElement>('closeHistoryFooterBtn').addEventListener('click', closeHistoryModal);

  mustEl<HTMLButtonElement>('clearHistoryBtn').addEventListener('click', () => {
    openConfirmModal(
      'ล้างประวัติการฝึกทั้งหมด?',
      'สถิติและคะแนนสูงสุดที่บันทึกไว้ในเครื่องนี้จะถูกลบทั้งหมด',
      () => {
        clearHistory();
        renderHistoryModal();
        updateStatsUI();
        showToast('ล้างประวัติการเล่นเรียบร้อย 🗑️');
      },
      '🗑️'
    );
  });

  mustEl<HTMLButtonElement>('confirmCancelBtn').addEventListener('click', closeConfirmModal);
  mustEl<HTMLButtonElement>('confirmOkBtn').addEventListener('click', () => {
    const cb = confirmCallback;
    closeConfirmModal();
    if (cb) cb();
  });

  // Home settings & deck reset
  [settingCount, settingMemorizeTime, settingRecallTime, settingCategory].forEach((sel) => {
    sel.addEventListener('change', readAndPersistSettings);
  });
  mustEl<HTMLButtonElement>('resetDeckBtn').addEventListener('click', () => {
    resetUsedDeck(appState.settings.category);
    updateDeckStatusUI();
    sound.click();
    showToast('🔀 สับสำรับใหม่เรียบร้อย พร้อมลุยภาพชุดใหม่!');
  });
  mustEl<HTMLButtonElement>('startGameBtn').addEventListener('click', startMemorizePhase);

  // Memorize
  mustEl<HTMLButtonElement>('finishMemorizeBtn').addEventListener('click', finishMemorizeEarly);

  // Ready
  document.querySelectorAll<HTMLButtonElement>('[data-pref-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.prefMode as RecallMode | undefined;
      if (mode) {
        sound.click();
        selectPreferredMode(mode);
      }
    });
  });
  mustEl<HTMLButtonElement>('startRecallBtn').addEventListener('click', startRecallPhase);

  // Recall view tabs & completion
  document.querySelectorAll<HTMLButtonElement>('[data-view-mode]').forEach((tab) => {
    tab.addEventListener('click', () => {
      const mode = tab.dataset.viewMode as RecallMode | undefined;
      if (mode) {
        sound.click();
        setRecallView(mode);
      }
    });
  });

  mustEl<HTMLButtonElement>('finishRecallBtn').addEventListener('click', finishRecallEarly);
  mustEl<HTMLButtonElement>('goToRevealBtn').addEventListener('click', () => {
    sound.click();
    goToRevealPhase();
  });

  // Typing input (รองรับ Thai IME ไม่ตัดคำขณะกำลังสะกดสระ/วรรณยุกต์)
  wordQuickInput.addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      addWordFromInput();
    }
  });
  addWordBtn.addEventListener('click', addWordFromInput);
  clearTypedBtn.addEventListener('click', clearAllTypedWords);

  // Drawing toolbar
  const selectBrush = (brush: Exclude<DrawTool, 'eraser'>) => {
    appState.lastBrushTool = brush;
    drawBoard.setTool(brush);
    setActiveToolUI(brush);
    sound.click();
  };

  mustEl<HTMLButtonElement>('toolPenBtn').addEventListener('click', () => selectBrush('pen'));
  mustEl<HTMLButtonElement>('toolPencilBtn').addEventListener('click', () => selectBrush('pencil'));
  mustEl<HTMLButtonElement>('toolMarkerBtn').addEventListener('click', () => selectBrush('marker'));

  mustEl<HTMLButtonElement>('toolEraserBtn').addEventListener('click', () => {
    drawBoard.setTool('eraser');
    setActiveToolUI('eraser');
    sound.click();
  });

  mustEl<HTMLButtonElement>('toolUndoBtn').addEventListener('click', () => {
    if (drawBoard.undo()) {
      sound.click();
    }
  });

  mustEl<HTMLButtonElement>('toolClearCanvasBtn').addEventListener('click', () => {
    if (appState.recallLocked) return;
    drawBoard.clear();
    sound.click();
    showToast('ล้างกระดานวาดเรียบร้อย ✨');
  });

  document.querySelectorAll<HTMLButtonElement>('.color-dot').forEach((dot) => {
    dot.addEventListener('click', () => {
      const hex = dot.dataset.color;
      if (!hex || appState.recallLocked) return;
      drawBoard.setColor(hex, appState.lastBrushTool);
      setActiveToolUI(appState.lastBrushTool);
      setActiveColorUI(hex);
      sound.click();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('.size-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const size = Number(btn.dataset.size);
      if (!size || appState.recallLocked) return;
      drawBoard.setSize(size);
      setActiveSizeUI(size);
      sound.click();
    });
  });

  // Keyboard shortcuts (Ctrl+Z / Cmd+Z สำหรับย้อนเส้นวาด, Esc ปิด Modal)
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      if (appState.screen === 'recall' && !appState.recallLocked) {
        const activeTag = document.activeElement?.tagName;
        if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA') {
          e.preventDefault();
          if (drawBoard.undo()) sound.click();
        }
      }
    } else if (e.key === 'Escape') {
      closeConfirmModal();
      closeHistoryModal();
    }
  });

  // Reveal actions
  mustEl<HTMLButtonElement>('resetCheckmarksBtn').addEventListener('click', resetCheckmarks);
  mustEl<HTMLButtonElement>('goHomeDirectBtn').addEventListener('click', goHomeDirect);
  mustEl<HTMLButtonElement>('playAgainBtn').addEventListener('click', startMemorizePhase);

  mustEl<HTMLButtonElement>('copyShareBtn').addEventListener('click', async () => {
    const score = appState.checkedIds.size;
    const total = appState.currentItems.length;
    const percent = total > 0 ? Math.round((score / total) * 100) : 0;
    const text = buildShareSummaryText({
      score,
      total,
      percent,
      memorizeSeconds: appState.settings.memorizeSeconds,
      recallSeconds: appState.settings.recallSeconds,
    });
    const ok = await copyShareSummary(text);
    sound.click();
    showToast(ok ? 'คัดลอกผลคะแนนแล้ว เอาไปวางแชร์ได้เลย 📋' : 'ไม่สามารถคัดลอกอัตโนมัติได้');
  });

  mustEl<HTMLButtonElement>('downloadCardBtn').addEventListener('click', () => {
    const score = appState.checkedIds.size;
    const total = appState.currentItems.length;
    const percent = total > 0 ? Math.round((score / total) * 100) : 0;
    const url = renderResultCardDataURL({
      score,
      total,
      percent,
      memorizeSeconds: appState.settings.memorizeSeconds,
      recallSeconds: appState.settings.recallSeconds,
      items: appState.currentItems,
      checkedIds: appState.checkedIds,
    });
    if (url) {
      downloadDataURL(url, `jamgeng-result-${score}of${total}.png`);
      sound.click();
      showToast('ดาวน์โหลดการ์ดผลคะแนนแล้ว 🖼️');
    }
  });

  mustEl<HTMLButtonElement>('downloadDrawingBtn').addEventListener('click', () => {
    if (appState.lastExportedDrawingUrl) {
      downloadDataURL(appState.lastExportedDrawingUrl, `jamgeng-drawing-${Date.now()}.png`);
      sound.click();
      showToast('ดาวน์โหลดภาพวาดของคุณแล้ว 🎨');
    }
  });
}

function init(): void {
  syncSettingsToInputs();
  updateStatsUI();
  updateDeckStatusUI();
  bindEvents();
}

init();
