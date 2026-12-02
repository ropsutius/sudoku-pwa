const gridElement = document.getElementById("grid");
const numberPad = document.getElementById("numberPad");
let selectedCell = null;
let notesMode = false;
let undoHistory = [];
let currentSolution = null;

const PUZZLE_ENDPOINT = "api/puzzle";
const FETCH_TIMEOUT_MS = 6000;
const GRID_PATTERN = /^[0-9]{81}$/;

if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("service-worker.js")
        .catch(err => console.warn("Service worker registration failed:", err));
}

document.getElementById("startBtn").addEventListener("click", startGame);

// Show game screen and load a new puzzle
async function startGame() {
    const startBtn = document.getElementById("startBtn");
    startBtn.disabled = true;

    document.getElementById("mainMenu").classList.add("hidden");
    document.getElementById("gameScreen").classList.remove("hidden");
    gridElement.innerHTML = "";
    setStatus("Loading puzzle…", "loading");

    const difficulty = document.getElementById("difficulty").value;
    const { puzzle, solution, source } = await loadPuzzle(difficulty);

    currentSolution = solution;
    renderGrid(stringToGrid(puzzle));
    if (source === "fallback") {
        setStatus("Couldn't reach the puzzle service – playing a built-in puzzle.", "notice");
    } else {
        setStatus("");
    }
    startBtn.disabled = false;
}

function setStatus(message, kind = "") {
    const statusEl = document.getElementById("status");
    statusEl.textContent = message;
    statusEl.className = `status ${kind}`;
    statusEl.classList.toggle("hidden", !message);
}

// Try the puzzle service first; fall back to a built-in puzzle if it fails
async function loadPuzzle(difficulty) {
    try {
        const data = await fetchPuzzle(difficulty);
        return { ...data, source: "api" };
    } catch (err) {
        console.warn("Puzzle service failed, using built-in puzzle:", err);
        return { ...fallbackPuzzle(difficulty), source: "fallback" };
    }
}

async function fetchPuzzle(difficulty) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
        const response = await fetch(`${PUZZLE_ENDPOINT}?difficulty=${encodeURIComponent(difficulty)}`, {
            signal: controller.signal,
            cache: "no-store"
        });
        if (!response.ok) {
            throw new Error(`Puzzle service responded ${response.status}`);
        }
        const data = await response.json();
        if (!GRID_PATTERN.test(data.puzzle) || !GRID_PATTERN.test(data.solution)) {
            throw new Error("Puzzle service returned an unexpected format");
        }
        return { puzzle: data.puzzle, solution: data.solution };
    } finally {
        clearTimeout(timer);
    }
}

function fallbackPuzzle(difficulty) {
    const pool = FALLBACK_PUZZLES[difficulty] || FALLBACK_PUZZLES.medium;
    return pool[Math.floor(Math.random() * pool.length)];
}

// Convert string → 2D grid
function stringToGrid(str) {
    let grid = [];
    for (let i = 0; i < 9; i++) {
        grid.push(str.slice(i * 9, i * 9 + 9).split("").map(Number));
    }

    return grid;
}

// Render grid
function renderGrid(grid) {
    selectedCell = null;
    gridElement.innerHTML = "";
    undoHistory = [];
    updateUndoButton();

    grid.flat().forEach(value => {
        const cell = document.createElement("div");
        cell.classList.add("cell");
        cell.tabIndex = 0;

        // Create main value span
        const mainValue = document.createElement("span");
        mainValue.classList.add("main-value");

        // Create notes container
        const notesDiv = document.createElement("div");
        notesDiv.classList.add("notes");
        for (let i = 1; i <= 9; i++) {
            const noteSpan = document.createElement("span");
            noteSpan.textContent = "";
            notesDiv.appendChild(noteSpan);
        }

        cell.appendChild(mainValue);
        cell.appendChild(notesDiv);

        if (value !== 0) {
            mainValue.textContent = value;
            cell.classList.add("fixed");
        }

        cell.addEventListener("click", () => {
            if (cell.classList.contains('fixed')) return;
            selectCell(cell);
        });

        gridElement.appendChild(cell);
    });
}

function selectCell(cell) {
    const allCells = document.querySelectorAll(".cell");
    
    // Remove previous selection and highlight classes
    if (selectedCell) {
        selectedCell.classList.remove('selected');
        allCells.forEach(c => {
            c.classList.remove('row-highlight', 'col-highlight');
        });
    }
    
    selectedCell = cell;
    selectedCell.classList.add('selected');
    
    // Find row and column of selected cell
    const selectedIndex = Array.from(allCells).indexOf(cell);
    const selectedRow = Math.floor(selectedIndex / 9);
    const selectedCol = selectedIndex % 9;
    
    // Highlight cells in same row and column
    allCells.forEach((c, index) => {
        const cellRow = Math.floor(index / 9);
        const cellCol = index % 9;
        
        if (cellRow === selectedRow && c !== selectedCell) {
            c.classList.add('row-highlight');
        }
        if (cellCol === selectedCol && c !== selectedCell) {
            c.classList.add('col-highlight');
        }
    });
}

function saveState() {
    // Save current grid state to undo history
    const cells = document.querySelectorAll(".cell");
    const state = [];
    
    cells.forEach(cell => {
        const mainValue = cell.querySelector('.main-value').textContent;
        const notes = Array.from(cell.querySelector('.notes').querySelectorAll('span')).map(s => s.textContent);
        state.push({ mainValue, notes });
    });
    
    undoHistory.push(state);
    updateUndoButton();
}

function updateUndoButton() {
    const undoBtn = document.getElementById('undoBtn');
    undoBtn.disabled = undoHistory.length === 0;
}

function undo() {
    if (undoHistory.length === 0) return;
    
    const previousState = undoHistory.pop();
    const cells = document.querySelectorAll(".cell");
    
    previousState.forEach((state, index) => {
        const cell = cells[index];
        const mainValue = cell.querySelector('.main-value');
        const noteSpans = cell.querySelector('.notes').querySelectorAll('span');
        
        mainValue.textContent = state.mainValue;
        noteSpans.forEach((span, i) => {
            span.textContent = state.notes[i];
        });
    });
    
    updateUndoButton();
}

function fillSelected(value) {
    if (!selectedCell) return;

    const mainValue = selectedCell.querySelector('.main-value');

    if (notesMode && value !== "") {
        // In notes mode, save state and toggle the note
        saveState();
        const notesDiv = selectedCell.querySelector('.notes');
        const noteSpans = notesDiv.querySelectorAll('span');
        const noteIndex = parseInt(value) - 1;

        if (noteSpans[noteIndex].textContent === value) {
            noteSpans[noteIndex].textContent = "";
        } else {
            noteSpans[noteIndex].textContent = value;
        }
    } else if (value !== "") {
        // In normal mode, save state then set the main value and clear notes
        saveState();
        mainValue.textContent = value;
        const notesDiv = selectedCell.querySelector('.notes');
        const noteSpans = notesDiv.querySelectorAll('span');
        noteSpans.forEach(span => span.textContent = "");
    } else {
        // Clear button
        saveState();
        mainValue.textContent = "";
        const notesDiv = selectedCell.querySelector('.notes');
        const noteSpans = notesDiv.querySelectorAll('span');
        noteSpans.forEach(span => span.textContent = "");
    }
}

function getGridValues() {
    const cells = document.querySelectorAll(".cell");
    let grid = [];
    for (let i = 0; i < 9; i++) {
        grid.push([]);
        for (let j = 0; j < 9; j++) {
            const cell = cells[i * 9 + j];
            const mainValue = cell.querySelector('.main-value').textContent.trim();
            const value = parseInt(mainValue) || 0;
            grid[i].push(value);
        }
    }
    return grid;
}

// Check Sudoku validity
function isValid(grid, checkEmpty=false) {
    console.log("Checking solution...");

    const rows = Array.from({ length: 9 }, () => Array(9).fill(false));
    const cols = Array.from({ length: 9 }, () => Array(9).fill(false));
    const boxes = Array.from({ length: 9 }, () => Array(9).fill(false));

    for (let i = 0; i < 9; i++) {
        for (let j = 0; j < 9; j++) {
            if (checkEmpty && grid[i][j] === 0) return false;
            else if (grid[i][j] === 0) continue;

            let num = grid[i][j] - 1;
            let boxIndex = Math.floor(i / 3) * 3 + Math.floor(j / 3);

            if (rows[i][num] || cols[j][num] || boxes[boxIndex][num]) {
                console.log(`Duplicate found at row ${i+1}, col ${j+1} for number ${num+1}`);
                return false;
            }

            rows[i][num] = cols[j][num] = boxes[boxIndex][num] = true;
        }
    }

    return true;
}

function checkSolution() {
    const grid = getGridValues();
    alert(isValid(grid, true) ? "Looks good!" : "Something's wrong ❌");
}

if (numberPad) {
    numberPad.addEventListener('click', event => {
        const btn = event.target.closest('.pad-btn');
        if (!btn) return;
        if (btn.disabled) return;

        const value = btn.getAttribute('data-value');

        if (value === 'notes') {
            // Toggle notes mode
            notesMode = !notesMode;
            btn.classList.toggle('active', notesMode);
            return;
        }

        if (value === 'undo') {
            undo();
            return;
        }

        fillSelected(value);
    });
}
