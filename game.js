'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#90caf9', // J - pale blue
  '#ffb74d', // L - orange
];

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
];

const LINE_SCORES = [0, 100, 300, 500, 800];

const THEME_STORAGE_KEY = 'tetris-theme';
const HIGHSCORE_STORAGE_KEY = 'tetris-highscores';
const MAX_HIGHSCORES = 5;
const NAME_MAX_LENGTH = 12;
const GRID_COLORS = { dark: '#22222e', light: '#d6d6e4' };

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const themeToggle = document.getElementById('theme-toggle');

const startScreen = document.getElementById('start-screen');
const playBtn = document.getElementById('play-btn');
const resetScoresBtn = document.getElementById('reset-scores-btn');
const startHighscoreBody = document.getElementById('start-highscore-body');
const startHighscoreEmpty = document.getElementById('start-highscore-empty');
const startBestCombo = document.getElementById('start-best-combo');
const startMaxLines = document.getElementById('start-max-lines');

const highscoreEntry = document.getElementById('highscore-entry');
const highscoreRankMsg = document.getElementById('highscore-rank-msg');
const playerNameInput = document.getElementById('player-name-input');
const saveScoreBtn = document.getElementById('save-score-btn');
const overlayHighscores = document.getElementById('overlay-highscores');
const overlayHighscoreBody = document.getElementById('overlay-highscore-body');
const overlayHighscoreEmpty = document.getElementById('overlay-highscore-empty');
const overlayBestCombo = document.getElementById('overlay-best-combo');
const overlayMaxLines = document.getElementById('overlay-max-lines');

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
let combo, bestCombo;
let gameStarted = false;
let pendingHighScoreEntry = null;
let theme = getStoredTheme() === 'light' ? 'light' : 'dark';

function getStoredTheme() {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY);
  } catch (e) {
    return null;
  }
}

function applyTheme() {
  document.body.classList.toggle('light-theme', theme === 'light');
  themeToggle.checked = theme === 'light';
}

function setTheme(newTheme) {
  theme = newTheme;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch (e) {
    // localStorage no disponible (ej. modo privado); la preferencia no persiste.
  }
  applyTheme();
  if (current) {
    draw();
    drawNext();
  }
}

applyTheme();
themeToggle.addEventListener('change', () => setTheme(themeToggle.checked ? 'light' : 'dark'));

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.floor(Math.random() * 7) + 1;
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      return;
    }
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 90);
    combo++;
    if (combo > bestCombo) bestCombo = combo;
    updateHUD();
  }
  return cleared;
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  merge();
  const cleared = clearLines();
  if (cleared === 0) combo = 0;
  spawn();
}

function spawn() {
  current = next;
  next = randomPiece();
  if (collide(current.shape, current.x, current.y)) {
    endGame();
    return;
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  const color = COLORS[colorIndex];
  context.globalAlpha = alpha ?? 1;
  context.fillStyle = color;
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  // highlight
  context.fillStyle = 'rgba(255,255,255,0.12)';
  context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
  context.globalAlpha = 1;
}

function drawGrid() {
  ctx.strokeStyle = GRID_COLORS[theme];
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
}

// ---- Récords / high scores ----

function getStoredHighScores() {
  try {
    const raw = localStorage.getItem(HIGHSCORE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      entry => entry && typeof entry === 'object' && typeof entry.score === 'number'
    );
  } catch (e) {
    return [];
  }
}

function saveStoredHighScores(list) {
  try {
    localStorage.setItem(HIGHSCORE_STORAGE_KEY, JSON.stringify(list));
  } catch (e) {
    // localStorage no disponible (ej. modo privado); los récords no persisten.
  }
}

function computeAllTimeStats(list) {
  let bestComboAllTime = 0;
  let maxLinesAllTime = 0;
  for (const entry of list) {
    if (typeof entry.combo === 'number' && entry.combo > bestComboAllTime) {
      bestComboAllTime = entry.combo;
    }
    if (typeof entry.lines === 'number' && entry.lines > maxLinesAllTime) {
      maxLinesAllTime = entry.lines;
    }
  }
  return { bestComboAllTime, maxLinesAllTime };
}

function qualifiesForHighScores(candidateScore, list) {
  if (candidateScore <= 0) return false;
  if (list.length < MAX_HIGHSCORES) return true;
  return candidateScore > list[list.length - 1].score;
}

function renderHighScoreTable(tbodyEl, emptyEl, list, highlightEntry) {
  tbodyEl.textContent = '';
  if (!list.length) {
    if (emptyEl) emptyEl.classList.remove('hidden');
    return;
  }
  if (emptyEl) emptyEl.classList.add('hidden');
  list.forEach((entry, i) => {
    const tr = document.createElement('tr');
    if (highlightEntry && entry === highlightEntry) {
      tr.classList.add('highscore-highlight');
    }
    const values = [
      String(i + 1),
      entry.name || '---',
      (entry.score || 0).toLocaleString(),
      String(entry.lines ?? 0),
      String(entry.combo ?? 0),
      entry.date || '',
    ];
    values.forEach(text => {
      const td = document.createElement('td');
      td.textContent = text;
      tr.appendChild(td);
    });
    tbodyEl.appendChild(tr);
  });
}

function renderAllHighScoreViews(highlightEntry, preloadedList) {
  // Accept an optional preloaded list so a freshly-created entry object can be
  // matched by reference for highlighting; re-fetching from localStorage here
  // would JSON round-trip into new objects and break reference equality.
  const list = preloadedList || getStoredHighScores();
  const { bestComboAllTime, maxLinesAllTime } = computeAllTimeStats(list);

  renderHighScoreTable(startHighscoreBody, startHighscoreEmpty, list, null);
  startBestCombo.textContent = bestComboAllTime;
  startMaxLines.textContent = maxLinesAllTime;

  renderHighScoreTable(overlayHighscoreBody, overlayHighscoreEmpty, list, highlightEntry || null);
  overlayBestCombo.textContent = bestComboAllTime;
  overlayMaxLines.textContent = maxLinesAllTime;
}

function saveHighScore() {
  if (!pendingHighScoreEntry) return;
  let name = playerNameInput.value.trim();
  if (!name) name = 'AAA';
  name = name.slice(0, NAME_MAX_LENGTH);

  const entry = pendingHighScoreEntry;
  entry.name = name;

  const list = getStoredHighScores();
  list.push(entry);
  list.sort((a, b) => b.score - a.score);
  list.length = Math.min(list.length, MAX_HIGHSCORES);
  saveStoredHighScores(list);

  pendingHighScoreEntry = null;
  highscoreEntry.classList.add('hidden');
  overlayHighscores.classList.remove('hidden');
  renderAllHighScoreViews(list.includes(entry) ? entry : null, list);
}

function resetHighScores() {
  if (!confirm('¿Seguro que quieres borrar todos los récords guardados?')) return;
  saveStoredHighScores([]);
  renderAllHighScoreViews(null);
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  animId = null;
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  overlay.classList.remove('hidden');
  overlayHighscores.classList.remove('hidden');

  const list = getStoredHighScores();
  if (qualifiesForHighScores(score, list)) {
    pendingHighScoreEntry = {
      name: '',
      score,
      lines,
      combo: bestCombo,
      date: new Date().toLocaleDateString('es-ES'),
    };
    highscoreEntry.classList.remove('hidden');
    highscoreRankMsg.textContent = '¡Nueva puntuación en el top 5!';
    playerNameInput.value = '';
    playerNameInput.maxLength = NAME_MAX_LENGTH;
    renderAllHighScoreViews(null);
    setTimeout(() => playerNameInput.focus(), 0);
  } else {
    pendingHighScoreEntry = null;
    highscoreEntry.classList.add('hidden');
    renderAllHighScoreViews(null);
  }
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  if (!paused) {
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    overlayTitle.textContent = 'PAUSA';
    overlayScore.textContent = '';
    highscoreEntry.classList.add('hidden');
    overlayHighscores.classList.add('hidden');
    overlay.classList.remove('hidden');
  }
}

function loop(ts) {
  if (gameOver || paused) return;
  const dt = ts - lastTime;
  lastTime = ts;
  dropAccum += dt;
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }
  if (gameOver) {
    draw();
    return;
  }
  draw();
  animId = requestAnimationFrame(loop);
}

function init() {
  board = createBoard();
  score = 0;
  lines = 0;
  level = 1;
  combo = 0;
  bestCombo = 0;
  paused = false;
  gameOver = false;
  gameStarted = true;
  pendingHighScoreEntry = null;
  dropInterval = 1000;
  dropAccum = 0;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  highscoreEntry.classList.add('hidden');
  overlayHighscores.classList.add('hidden');
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (document.activeElement === playerNameInput) return;
  if (!gameStarted) return;
  if (e.code === 'KeyP') { togglePause(); return; }
  if (paused || gameOver) return;
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) current.x--;
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) current.x++;
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
  }
  updateHUD();
});

restartBtn.addEventListener('click', init);

playBtn.addEventListener('click', () => {
  startScreen.classList.add('hidden');
  init();
});

resetScoresBtn.addEventListener('click', resetHighScores);

saveScoreBtn.addEventListener('click', saveHighScore);

playerNameInput.addEventListener('keydown', e => {
  if (e.code === 'Enter') saveHighScore();
});

renderAllHighScoreViews(null);
