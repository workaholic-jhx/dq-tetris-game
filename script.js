const COLS = 10;
const ROWS = 20;
const CELL_SIZE = 32;
const PREVIEW_CELL = 26;
const LEVEL_STEP = 10;

const TETROMINOES = {
  I: {
    color: '#38bdf8',
    matrix: [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
  },
  J: {
    color: '#60a5fa',
    matrix: [
      [1, 0, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
  },
  L: {
    color: '#fb923c',
    matrix: [
      [0, 0, 1],
      [1, 1, 1],
      [0, 0, 0],
    ],
  },
  O: {
    color: '#facc15',
    matrix: [
      [1, 1],
      [1, 1],
    ],
  },
  S: {
    color: '#4ade80',
    matrix: [
      [0, 1, 1],
      [1, 1, 0],
      [0, 0, 0],
    ],
  },
  T: {
    color: '#c084fc',
    matrix: [
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
  },
  Z: {
    color: '#f87171',
    matrix: [
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 0],
    ],
  },
};

const boardCanvas = document.getElementById('game-board');
const previewCanvas = document.getElementById('next-piece');
const boardContext = boardCanvas.getContext('2d');
const previewContext = previewCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const statusEl = document.getElementById('status');
const overlayEl = document.getElementById('game-over-overlay');
const finalScoreEl = document.getElementById('final-score');
const restartButton = document.getElementById('restart-button');
const overlayRestartButton = document.getElementById('overlay-restart');
const controlButtons = document.querySelectorAll('[data-action]');

let board = createBoard();
let currentPiece = null;
let nextQueue = [];
let bag = [];
let score = 0;
let lines = 0;
let level = 1;
let dropAccumulator = 0;
let lastTime = 0;
let animationFrameId = null;
let isGameOver = false;

function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function cloneMatrix(matrix) {
  return matrix.map((row) => [...row]);
}

function shuffle(items) {
  const array = [...items];

  for (let index = array.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [array[index], array[swapIndex]] = [array[swapIndex], array[index]];
  }

  return array;
}

function refillBag() {
  bag = shuffle(Object.keys(TETROMINOES));
}

function takeType() {
  if (bag.length === 0) {
    refillBag();
  }

  return bag.pop();
}

function fillQueue() {
  while (nextQueue.length < 4) {
    nextQueue.push(takeType());
  }
}

function createPiece(type) {
  const template = TETROMINOES[type];
  const matrix = cloneMatrix(template.matrix);

  return {
    type,
    color: template.color,
    matrix,
    x: Math.floor(COLS / 2) - Math.ceil(matrix[0].length / 2),
    y: -1,
  };
}

function getDropInterval() {
  return Math.max(110, 900 - (level - 1) * 70);
}

function updateHud() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = String(lines);
  levelEl.textContent = String(level);
  statusEl.textContent = isGameOver ? 'Game Over' : `Level ${level}`;
}

function drawCell(context, x, y, color, cellSize, alpha = 1) {
  const px = x * cellSize;
  const py = y * cellSize;

  context.save();
  context.globalAlpha = alpha;
  context.fillStyle = color;
  context.fillRect(px + 1, py + 1, cellSize - 2, cellSize - 2);

  context.fillStyle = 'rgba(255, 255, 255, 0.25)';
  context.fillRect(px + 3, py + 3, cellSize - 8, 5);
  context.fillRect(px + 3, py + 3, 5, cellSize - 8);

  context.fillStyle = 'rgba(0, 0, 0, 0.26)';
  context.fillRect(px + cellSize - 8, py + 4, 4, cellSize - 10);
  context.fillRect(px + 4, py + cellSize - 8, cellSize - 8, 4);

  context.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  context.strokeRect(px + 1.5, py + 1.5, cellSize - 3, cellSize - 3);
  context.restore();
}

function drawGrid() {
  boardContext.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  boardContext.lineWidth = 1;

  for (let row = 0; row <= ROWS; row += 1) {
    boardContext.beginPath();
    boardContext.moveTo(0, row * CELL_SIZE);
    boardContext.lineTo(boardCanvas.width, row * CELL_SIZE);
    boardContext.stroke();
  }

  for (let col = 0; col <= COLS; col += 1) {
    boardContext.beginPath();
    boardContext.moveTo(col * CELL_SIZE, 0);
    boardContext.lineTo(col * CELL_SIZE, boardCanvas.height);
    boardContext.stroke();
  }
}

function drawBoard() {
  boardContext.clearRect(0, 0, boardCanvas.width, boardCanvas.height);
  boardContext.fillStyle = '#070d18';
  boardContext.fillRect(0, 0, boardCanvas.width, boardCanvas.height);

  board.forEach((row, rowIndex) => {
    row.forEach((cell, colIndex) => {
      if (cell) {
        drawCell(boardContext, colIndex, rowIndex, cell, CELL_SIZE);
      }
    });
  });

  drawGrid();
}

function getGhostOffset() {
  let offset = 0;

  while (!collides(currentPiece, 0, offset + 1)) {
    offset += 1;
  }

  return offset;
}

function drawMatrix(matrix, offsetX, offsetY, color, alpha = 1, context = boardContext, cellSize = CELL_SIZE) {
  matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (!value) {
        return;
      }

      const drawY = y + offsetY;

      if (drawY < 0) {
        return;
      }

      drawCell(context, x + offsetX, drawY, color, cellSize, alpha);
    });
  });
}

function drawCurrentPiece() {
  if (!currentPiece) {
    return;
  }

  const ghostOffset = getGhostOffset();
  drawMatrix(currentPiece.matrix, currentPiece.x, currentPiece.y + ghostOffset, currentPiece.color, 0.18);
  drawMatrix(currentPiece.matrix, currentPiece.x, currentPiece.y, currentPiece.color);
}

function getOccupiedBounds(matrix) {
  const cells = [];

  matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value) {
        cells.push({ x, y });
      }
    });
  });

  const xs = cells.map((cell) => cell.x);
  const ys = cells.map((cell) => cell.y);

  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
}

function drawPreview() {
  previewContext.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
  previewContext.fillStyle = 'rgba(10, 16, 27, 0.95)';
  previewContext.fillRect(0, 0, previewCanvas.width, previewCanvas.height);

  const nextType = nextQueue[0];

  if (!nextType) {
    return;
  }

  const { matrix, color } = TETROMINOES[nextType];
  const bounds = getOccupiedBounds(matrix);
  const width = (bounds.maxX - bounds.minX + 1) * PREVIEW_CELL;
  const height = (bounds.maxY - bounds.minY + 1) * PREVIEW_CELL;
  const startX = Math.floor((previewCanvas.width - width) / 2);
  const startY = Math.floor((previewCanvas.height - height) / 2);

  matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (!value) {
        return;
      }

      const px = startX + (x - bounds.minX) * PREVIEW_CELL;
      const py = startY + (y - bounds.minY) * PREVIEW_CELL;
      previewContext.save();
      previewContext.translate(px, py);
      drawCell(previewContext, 0, 0, color, PREVIEW_CELL);
      previewContext.restore();
    });
  });
}

function render() {
  drawBoard();
  drawCurrentPiece();
  drawPreview();
}

function collides(piece, moveX = 0, moveY = 0, matrix = piece.matrix) {
  for (let y = 0; y < matrix.length; y += 1) {
    for (let x = 0; x < matrix[y].length; x += 1) {
      if (!matrix[y][x]) {
        continue;
      }

      const boardX = piece.x + x + moveX;
      const boardY = piece.y + y + moveY;

      if (boardX < 0 || boardX >= COLS || boardY >= ROWS) {
        return true;
      }

      if (boardY >= 0 && board[boardY][boardX]) {
        return true;
      }
    }
  }

  return false;
}

function mergePiece() {
  for (let y = 0; y < currentPiece.matrix.length; y += 1) {
    for (let x = 0; x < currentPiece.matrix[y].length; x += 1) {
      if (!currentPiece.matrix[y][x]) {
        continue;
      }

      const boardY = currentPiece.y + y;
      const boardX = currentPiece.x + x;

      if (boardY < 0) {
        triggerGameOver();
        return false;
      }

      board[boardY][boardX] = currentPiece.color;
    }
  }

  return true;
}

function lineScore(cleared) {
  const values = {
    1: 100,
    2: 300,
    3: 500,
    4: 800,
  };

  return values[cleared] || 0;
}

function sweepBoard() {
  let cleared = 0;

  for (let row = ROWS - 1; row >= 0; row -= 1) {
    if (board[row].every(Boolean)) {
      board.splice(row, 1);
      board.unshift(Array(COLS).fill(null));
      cleared += 1;
      row += 1;
    }
  }

  if (cleared > 0) {
    lines += cleared;
    score += lineScore(cleared) * level;
    level = Math.floor(lines / LEVEL_STEP) + 1;
  }
}

function spawnPiece() {
  fillQueue();
  currentPiece = createPiece(nextQueue.shift());
  fillQueue();

  if (collides(currentPiece)) {
    triggerGameOver();
  }
}

function lockPiece() {
  const merged = mergePiece();

  if (!merged) {
    return;
  }

  sweepBoard();
  spawnPiece();
  updateHud();
  render();
}

function movePiece(direction) {
  if (isGameOver || collides(currentPiece, direction, 0)) {
    return;
  }

  currentPiece.x += direction;
  render();
}

function dropPiece(fromInput = false) {
  if (isGameOver) {
    return;
  }

  if (!collides(currentPiece, 0, 1)) {
    currentPiece.y += 1;
    dropAccumulator = 0;

    if (fromInput) {
      score += 1;
      updateHud();
    }
  } else {
    lockPiece();
  }

  render();
}

function hardDrop() {
  if (isGameOver) {
    return;
  }

  let distance = 0;

  while (!collides(currentPiece, 0, 1)) {
    currentPiece.y += 1;
    distance += 1;
  }

  score += distance * 2;
  updateHud();
  lockPiece();
}

function rotateMatrix(matrix) {
  return matrix[0].map((_, index) => matrix.map((row) => row[index]).reverse());
}

function rotatePiece() {
  if (isGameOver) {
    return;
  }

  const rotated = rotateMatrix(currentPiece.matrix);
  const kickOffsets = [0, -1, 1, -2, 2];

  for (const offset of kickOffsets) {
    if (!collides(currentPiece, offset, 0, rotated)) {
      currentPiece.matrix = rotated;
      currentPiece.x += offset;
      render();
      return;
    }
  }
}

function triggerGameOver() {
  isGameOver = true;
  finalScoreEl.textContent = score.toLocaleString();
  overlayEl.classList.remove('hidden');
  updateHud();

  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }
}

function resetGame() {
  board = createBoard();
  nextQueue = [];
  bag = [];
  score = 0;
  lines = 0;
  level = 1;
  dropAccumulator = 0;
  lastTime = 0;
  isGameOver = false;
  overlayEl.classList.add('hidden');

  fillQueue();
  spawnPiece();
  updateHud();
  render();

  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId);
  }

  animationFrameId = requestAnimationFrame(update);
}

function update(timestamp = 0) {
  if (isGameOver) {
    return;
  }

  const delta = timestamp - lastTime;
  lastTime = timestamp;
  dropAccumulator += delta;

  if (dropAccumulator >= getDropInterval()) {
    dropPiece(false);
  }

  render();
  animationFrameId = requestAnimationFrame(update);
}

function handleAction(action) {
  switch (action) {
    case 'left':
      movePiece(-1);
      break;
    case 'right':
      movePiece(1);
      break;
    case 'down':
      dropPiece(true);
      break;
    case 'rotate':
      rotatePiece();
      break;
    case 'drop':
      hardDrop();
      break;
    default:
      break;
  }
}

window.addEventListener('keydown', (event) => {
  const key = event.key;

  if ([
    'ArrowLeft',
    'ArrowRight',
    'ArrowDown',
    'ArrowUp',
    'x',
    'X',
    ' ',
    'r',
    'R',
  ].includes(key)) {
    event.preventDefault();
  }

  switch (key) {
    case 'ArrowLeft':
      movePiece(-1);
      break;
    case 'ArrowRight':
      movePiece(1);
      break;
    case 'ArrowDown':
      dropPiece(true);
      break;
    case 'ArrowUp':
    case 'x':
    case 'X':
      rotatePiece();
      break;
    case ' ':
      hardDrop();
      break;
    case 'r':
    case 'R':
      resetGame();
      break;
    default:
      break;
  }
});

[restartButton, overlayRestartButton].forEach((button) => {
  button.addEventListener('click', resetGame);
});

controlButtons.forEach((button) => {
  button.addEventListener('click', () => {
    handleAction(button.dataset.action);
  });
});

resetGame();
