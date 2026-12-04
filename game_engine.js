/* FICHIER GENERE AUTOMATIQUEMENT VIA build.ps1 - NE PAS MODIFIER DIRECTEMENT */
(function () {
    "use strict";

// --- config.js ---
/* ==========================================================================
   1. CONFIG.JS — ÉTAT GLOBAL, PARSEUR DE MATRICE & CHARGEMENT
   ========================================================================== */

let cameraX = 0;
let cameraY = 0;
let currentLevelIndex = 0;
let currentLevel = null;
let isGameOver = false;
let isDying = false;
let hasWon = false;
let gameStarted = false;
let gameTimer = null;
let cellSize = 38;
let lastFrameTime = performance.now();
let levelCoinHistory = [];

// Références DOM
const canvas = document.getElementById('gameCanvas');
const ctx = canvas ? canvas.getContext('2d') : null;
const levelTitle = document.getElementById('level-title');
const levelDesc = document.getElementById('level-desc');
const coinStatus = document.getElementById('coin-status');
const trapStatus = document.getElementById('trap-status');
const overlay = document.getElementById('status-overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayMsg = document.getElementById('overlay-msg');
const overlayBtnReplay = document.getElementById('overlay-btn-replay');
const overlayBtnNext = document.getElementById('overlay-btn-next');
const resetBtn = document.getElementById('reset-btn');

const startOverlay = document.getElementById('start-overlay');
const startBtn = document.getElementById('new-game-btn');

// Avatar sélectionné par le joueur (par défaut 👩)
window.chosenAvatar = localStorage.getItem('labyrinth_avatar') || "👩";

function setPlayerAvatar(avatar) {
    window.chosenAvatar = avatar;
    localStorage.setItem('labyrinth_avatar', avatar);
    if (currentLevel && currentLevel.player) {
        currentLevel.player.avatar = avatar;
        if (typeof render === 'function') render();
    }
    document.querySelectorAll('.avatar-card, .avatar-btn').forEach(el => {
        if (el.getAttribute('data-avatar') === avatar) {
            el.classList.add('active');
            if (el.classList.contains('btn')) {
                el.classList.add('btn-warning');
                el.classList.remove('btn-outline-warning');
            }
        } else {
            el.classList.remove('active');
            if (el.classList.contains('btn')) {
                el.classList.remove('btn-warning');
                el.classList.add('btn-outline-warning');
            }
        }
    });
}
// Pseudo du joueur pour le classement (persistant)
window.chosenPseudo = (localStorage.getItem('labyrinth_pseudo') || "").trim().slice(0, 20);

function setPlayerPseudo(rawPseudo) {
    const clean = String(rawPseudo ?? "").trim().slice(0, 20);
    window.chosenPseudo = clean;

    if (clean) {
        localStorage.setItem('labyrinth_pseudo', clean);
    } else {
        localStorage.removeItem('labyrinth_pseudo');
    }

    const badge = document.getElementById('pseudo-badge');
    if (badge) {
        badge.textContent = `👤 ${clean || "Invité"}`;
    }

    const startInput = document.getElementById('start-pseudo-input');
    if (startInput && document.activeElement !== startInput) {
        startInput.value = clean;
    }
}
window.setPlayerPseudo = setPlayerPseudo;

function openPseudoEditor() {
    let modal = document.getElementById('pseudo-edit-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'pseudo-edit-modal';
        modal.style.cssText = [
            'position:fixed', 'inset:0', 'z-index:9999',
            'display:flex', 'align-items:center', 'justify-content:center',
            'background:rgba(10, 12, 20, 0.82)', 'backdrop-filter:blur(4px)'
        ].join(';');

        modal.innerHTML = `
            <div style="background:#1c2030;border:2px solid #ff6600;border-radius:12px;padding:20px;max-width:340px;width:90%;text-align:center;color:#f3f4f6;box-shadow:0 12px 32px rgba(0,0,0,0.6);">
                <h4 style="margin:0 0 10px;color:#ff9e00;font-size:1.1rem;">👤 Ton pseudo</h4>
                <input id="pseudo-modal-input" type="text" maxlength="20" placeholder="3 à 20 caractères..." autocomplete="off"
                    style="width:100%;padding:8px 12px;margin-bottom:14px;border-radius:8px;border:1px solid #4b5563;background:#0f131c;color:#f3f4f6;text-align:center;font-size:0.95rem;outline:none;">
                <div style="display:flex;gap:10px;justify-content:center;">
                    <button id="pseudo-modal-cancel" type="button" style="padding:7px 16px;border-radius:8px;border:1px solid #4b5563;background:#2b3145;color:#f3f4f6;cursor:pointer;font-weight:600;">Annuler</button>
                    <button id="pseudo-modal-save" type="button" style="padding:7px 16px;border-radius:8px;border:none;background:#ff6600;color:#111;cursor:pointer;font-weight:700;">Valider</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    }

    const input = document.getElementById('pseudo-modal-input');
    const cancelBtn = document.getElementById('pseudo-modal-cancel');
    const saveBtn = document.getElementById('pseudo-modal-save');

    input.value = window.chosenPseudo || "";
    modal.style.display = 'flex';
    setTimeout(() => input.focus(), 20);

    const saveAndClose = () => {
        setPlayerPseudo(input.value);
        modal.style.display = 'none';
    };

    cancelBtn.onclick = () => { modal.style.display = 'none'; };
    saveBtn.onclick = saveAndClose;
    input.onkeydown = (e) => {
        if (e.key === 'Enter') saveAndClose();
        if (e.key === 'Escape') modal.style.display = 'none';
    };
}
window.openPseudoEditor = openPseudoEditor;

// Pré-remplit #start-pseudo-input et #pseudo-badge dès le chargement
setPlayerPseudo(window.chosenPseudo);

function startGame() {
    gameStarted = true;
    if (startOverlay) startOverlay.style.display = 'none';
    if (typeof startGameCycle === 'function') startGameCycle();
}

function handleNewGameClick() {
    const startInput = document.getElementById('start-pseudo-input');
    if (startInput) setPlayerPseudo(startInput.value);

    const launchNewGame = () => {
        if (typeof SaveManager !== 'undefined') {
            SaveManager.reset();
        }
        if (window.Leaderboard && typeof window.Leaderboard.resetSubmissionState === 'function') {
            window.Leaderboard.resetSubmissionState();
        }
        levelCoinHistory = [];

        const continueBtn = document.getElementById('continue-btn');
        if (continueBtn) continueBtn.style.display = 'none';

        gameStarted = false;
        if (gameTimer) {
            clearInterval(gameTimer);
            gameTimer = null;
        }
        loadLevel(0);

        if (startOverlay) startOverlay.style.display = 'none';

        if (window.GuideModule && typeof window.GuideModule.openIntroOnly === 'function') {
            window.GuideModule.firstStartPending = true;
            window.GuideModule.openIntroOnly();
        } else {
            startGame();
        }
    };

    if (typeof SaveManager !== 'undefined') {
        SaveManager.confirmNewGame(launchNewGame);
    } else {
        launchNewGame();
    }
}
window.handleNewGameClick = handleNewGameClick;

/* ==========================================================================
   PARSEUR DE MATRICE COMPLET
   ========================================================================== */
function parseLevelMatrix(levelDef) {
    const rawLines = levelDef.matrix;
    const grid = [];

    rawLines.forEach((line) => {
        let tokens = [];
        const trimmed = line.trim();
        if (trimmed.includes(' ')) {
            tokens = trimmed.split(/\s+/);
        } else {
            tokens = trimmed.match(/(T\d+|E\d+|S\d+|.)/g) || [];
        }
        grid.push(tokens);
    });

    const rows = grid.length;
    const cols = Math.max(...grid.map(r => r.length));

    const parsed = {
        name: levelDef.name || `Niveau ${currentLevelIndex + 1}`,
        desc: levelDef.desc || "Atteins la porte 🚪 !",
        rows: rows,
        cols: cols,
        map: [],
        player: { 
            x: 1, y: 1, fromX: 1, fromY: 1, moveStartTime: 0, 
            avatar: window.chosenAvatar || "👩", 
            garlicPowerTime: 0, pumpkinPowerTime: 0 
        },
        zombies: [],
        pumpkins: [],
        exit: { x: 1, y: 1 },
        coins: [],
        keys: [],
        traps: [],
        trapsActive: true,
        ghosts: [],
        vampires: [],
        garlics: [],
        cannons: [],
        laserCooldown: 0,
        bombs: [],
        teleporters: {},
        lastTpTime: 0,
        tpEffect: null,
        slowTiles: [],
        spiders: [],
        witches: [],
        potions: [],
        potionSplashes: [],
        acidPuddles: [],
        checkpoints: [],
        lastCheckpoint: null, 
        bats: [],
        trolls: [],
        tombstones: [],
        bows: [],
        arrows: [],
        shockwaves: [],
        skulls: [],
        bones: [],
        boneProjectiles: [],
    };

    for (let y = 0; y < rows; y++) {
        parsed.map[y] = [];
        for (let x = 0; x < cols; x++) {
            const token = grid[y][x] || '#';

            if (token === '#') {
                parsed.map[y][x] = 1;
            } else {
                parsed.map[y][x] = 0;

                if (token === 'J') {
                    parsed.player.x = x;
                    parsed.player.y = y;
                    parsed.player.fromX = x;
                    parsed.player.fromY = y;
                } else if (token === 'D') {
                    parsed.exit = { x, y };
                } else if (token === 'A') {
                    parsed.spiders.push({x, y, fromX: x, fromY: y, spawnX: x, spawnY: y, state: 'idle', targetWebX: null, targetWebY: null, targetX: x, targetY: y, stepStartTime: 0, stepDuration: 333 });
                } else if (token === 'P') {
                    parsed.coins.push({ x, y, collected: false });
                } else if (token === 'K') {
                    parsed.keys.push({ x, y, collected: false });
                } else if (token === 'X') {
                    parsed.traps.push({ x, y });
                } else if (token === 'H') {
                    parsed.ghosts.push({ x, y, fromX: x, fromY: y, dirX: 1, dirY: 0, type: 'H', stepStartTime: 0 });
                } else if (token === 'V') {
                    parsed.ghosts.push({ x, y, fromX: x, fromY: y, dirX: 0, dirY: 1, type: 'V', stepStartTime: 0 });
                } else if (token === 'R') {
                    parsed.vampires.push({ x, y, fromX: x, fromY: y, alive: true, chasing: false, stepStartTime: 0, alertTimer: 0, lastSeenX: x, lastSeenY: y });
                } else if (token === 'G') {
                    parsed.garlics.push({ x, y, collected: false });
                } else if (token === 'L') {
                    parsed.cannons.push({ x, y }); 
                    parsed.map[y][x] = 1; // Le bloc du laser est un mur solide infranchissable
                } else if (token === 'B') {
                    parsed.slowTiles.push({ x, y });
                } else if (token === 'M') {
                    parsed.checkpoints.push({ x, y, activated: false });
                } else if (token === 'W') {
                    parsed.witches.push({ x, y, fromX: x, fromY: y, spawnX: x, spawnY: y, state: 'idle',  channelEndTime: 0, nextCastTime: 0, lastMoveTime: 0,  stepStartTime: 0});
                } else if (token === 'Z') {
                    parsed.zombies.push({ x, y, fromX: x, fromY: y, spawnX: x, spawnY: y, originX: x, originY: y, state: 'idle', returnSteps: 0, chaseEndTime: 0, lastSeenX: x, lastSeenY: y, stepStartTime: 0, lastCheck: 0 });
                } else if (token === 'C') {
                    parsed.pumpkins.push({ x, y, collected: false });
                } else if (token === 'N') {
                    // Crâne Errant 💀 (Phase 1 -> fusionne en Tête de Mort ☠️ après 2 os)
                    parsed.skulls.push({x, y, fromX: x, fromY: y, moveStartTime: 0, lastMoveTime: 0, bonesCollected: 0, isTransformed: false, targetBone: null, lastAttackTime: 0, chargeEnd: 0});
                } else if (token === 'I') {
                    // Os au sol 🦴 (attire le Crâne si le joueur marche dessus)
                    parsed.bones.push({ x, y, collected: false, triggered: false});
                } else if (token === 'U') {
                    const isTop = (y === 0 || grid[y - 1][x] !== 'U');
                    const isLeft = (x === 0 || grid[y][x - 1] !== 'U');
                    if (isTop && isLeft) {
                        parsed.trolls.push({
                            x, y,
                            hp: 3,
                            maxHp: 3,
                            alive: true,
                            meleeChargeEnd: 0,
                            meleeDir: { dx: 0, dy: 0 },
                            chargedEnd: 0,
                            chargedAim: null,
                            attackCount: 0,
                            cooldownEnd: 0
                        });
                    }
                    parsed.map[y][x] = 3;
                } else if (token === 'Q') {
                    // Pierre Tombale 🪦 : valeur 2 dans la matrice (bloque mouvements, mais pas la vue ni les projectiles)
                    parsed.tombstones.push({ x, y });
                    parsed.map[y][x] = 2;
                } else if (token === 'O') {
                    // Arc 🏹 (utilisable 1 fois)
                    parsed.bows.push({ x, y, used: false, chargeStartTime: null });
                } else if (token === 'Y') {
                    parsed.bats.push({x, y, fromX: x, fromY: y, dirX: -1, dirY: -1, stepStartTime: 0, lastStepTime: 0});
                } else if (token.startsWith('T')) {
                    const id = token;
                    if (!parsed.teleporters[id]) parsed.teleporters[id] = [];
                    parsed.teleporters[id].push({ x, y, label: id });
                } else if (token.startsWith('E')) {
                    const num = token.substring(1);
                    if (!parsed.teleporters['DIR_' + num]) parsed.teleporters['DIR_' + num] = {};
                    parsed.teleporters['DIR_' + num].in = { x, y, label: token };
                } else if (token.startsWith('S')) {
                    const num = token.substring(1);
                    if (!parsed.teleporters['DIR_' + num]) parsed.teleporters['DIR_' + num] = {};
                    parsed.teleporters['DIR_' + num].out = { x, y, label: token };
                }
            }
        }
    }

    return parsed;
}

/* ==========================================================================
   CHARGEMENT & STATUTS
   ========================================================================== */
function loadLevel(index) {
    if (!window.LEVELS || !window.LEVELS[index]) return;
    currentLevelIndex = index;
    currentLevel = parseLevelMatrix(window.LEVELS[index]);

    if (levelTitle) levelTitle.textContent = currentLevel.name;
    if (levelDesc) levelDesc.textContent = currentLevel.desc;

    isGameOver = false;
    isDying = false;
    hasWon = false;
    updateStatsUI();

    if (overlay) overlay.style.display = "none";
    if (overlayBtnNext) overlayBtnNext.style.display = "none";

    window.cameraScale = 1;
    resizeGame();

    const startPx = currentLevel.player.x * cellSize + cellSize / 2;
    const startPy = currentLevel.player.y * cellSize + cellSize / 2;
    cameraX = canvas ? Math.min(0, Math.max(canvas.width - currentLevel.cols * cellSize, canvas.width / 2 - startPx)) : 0;
    cameraY = canvas ? Math.min(0, Math.max(canvas.height - currentLevel.rows * cellSize, canvas.height / 2 - startPy)) : 0;

    if (gameStarted) {
        if (typeof startGameCycle === 'function') startGameCycle();
    } else {
        if (startOverlay) startOverlay.style.display = 'flex';
        if (typeof render === 'function') render();
    }
}

function updateStatsUI() {
    if (!currentLevel) return;

    if (coinStatus) {
        const currentTotal = currentLevel.coins.length;
        const currentGot = currentLevel.coins.filter(c => c.collected).length;
        levelCoinHistory[currentLevelIndex] = { got: currentGot, total: currentTotal };

        let cumulativeGot = 0;
        let cumulativeTotal = 0;

        for (let i = 0; i <= currentLevelIndex; i++) {
            if (levelCoinHistory[i]) {
                cumulativeGot += levelCoinHistory[i].got;
                cumulativeTotal += levelCoinHistory[i].total;
            } else if (window.LEVELS && window.LEVELS[i]) {
                const rawCoins = (window.LEVELS[i].matrix.join(' ').match(/P/g) || []).length;
                cumulativeTotal += rawCoins;
            }
        }

        coinStatus.textContent = `${cumulativeGot} / ${cumulativeTotal}`;
        coinStatus.className = (cumulativeGot === cumulativeTotal && cumulativeTotal > 0) ? "text-success fw-bold" : "text-warning";
    }

    const keyBadge = document.getElementById('key-status');
    if (keyBadge) {
        const totalKeys = currentLevel.keys.length;
        const gotKeys = currentLevel.keys.filter(k => k.collected).length;
        if (totalKeys === 0) {
            keyBadge.parentElement.style.display = 'none';
        } else {
            keyBadge.parentElement.style.display = 'inline-block';
            keyBadge.textContent = `${gotKeys} / ${totalKeys}`;
            keyBadge.className = gotKeys === totalKeys ? "text-success fw-bold" : "text-warning";
        }
    }

    if (trapStatus) {
        if (currentLevel.traps.length > 0) {
            trapStatus.parentElement.style.display = 'inline-block';
            trapStatus.textContent = currentLevel.trapsActive ? "ACTIFS" : "INACTIFS";
            trapStatus.className = currentLevel.trapsActive ? "text-danger fw-bold" : "text-success fw-bold";
        } else {
            trapStatus.parentElement.style.display = 'none';
        }
    }

    const garlicBadge = document.getElementById('garlic-status');
    if (garlicBadge) {
        if (currentLevel.player.garlicPowerTime > 0) {
            garlicBadge.parentElement.style.display = 'inline-block';
            garlicBadge.textContent = `${currentLevel.player.garlicPowerTime}s`;
            garlicBadge.className = "text-success fw-bold";
        } else {
            garlicBadge.parentElement.style.display = 'none';
        }
    }

    const pumpkinBadge = document.getElementById('pumpkin-status');
    if (pumpkinBadge) {
        if (currentLevel.player.pumpkinPowerTime > 0) {
            pumpkinBadge.parentElement.style.display = 'inline-block';
            pumpkinBadge.textContent = `${currentLevel.player.pumpkinPowerTime}s`;
            pumpkinBadge.className = "text-warning fw-bold";
        } else {
            pumpkinBadge.parentElement.style.display = 'none';
        }
    }
}

function resizeGame() {
    if (!currentLevel || !canvas) return;

    const wrapperWidth = Math.min(window.innerWidth - 32, 540);
    const isLarge = currentLevel.cols >= 18 || currentLevel.rows >= 18;

    if (isLarge) {
        const VIEW_TILES = 18;
        cellSize = Math.floor(wrapperWidth / VIEW_TILES);
        canvas.width = cellSize * VIEW_TILES;
        canvas.height = cellSize * VIEW_TILES;
    } else {
        cellSize = Math.floor(wrapperWidth / currentLevel.cols);
        canvas.width = cellSize * currentLevel.cols;
        canvas.height = cellSize * currentLevel.rows;
    }
    if (typeof render === 'function') render();
}

window.addEventListener('resize', resizeGame);

// --- monsters.js ---
/* ==========================================================================
   2. MONSTERS.JS — BOUCLE DE JEU & INTELLIGENCE ARTIFICIELLE DES MONSTRES
   ========================================================================== */

function startGameCycle() {
    if (gameTimer) clearInterval(gameTimer);

    gameTimer = setInterval(() => {
        if (isGameOver || isDying || hasWon || !currentLevel) return;
        // --- A. DÉCOMPTE EFFETS BONUS ---
        if (currentLevel.player.garlicPowerTime > 0) {
            currentLevel.player.garlicPowerTime--;
        }
        if (currentLevel.player.pumpkinPowerTime > 0) {
            currentLevel.player.pumpkinPowerTime--;
        }

        // --- B. BASCULE FLAMMES TEMPORISÉES ---
        if (currentLevel.traps.length > 0) {
            currentLevel.trapsActive = !currentLevel.trapsActive;
            if (currentLevel.trapsActive) {
                const onTrap = currentLevel.traps.some(t => t.x === currentLevel.player.x && t.y === currentLevel.player.y);
                if (onTrap) {
                    triggerGameOver("Aïe ! Tu as brûlé dans les flammes !");
                    render();
                    return;
                }
            }
        }

        // --- C. DÉPLACEMENT DES FANTÔMES (GLISSEMENT 0.2s) ---
        const now = Date.now();
        currentLevel.ghosts.forEach(m => {
            m.fromX = m.x;
            m.fromY = m.y;
            m.stepStartTime = now;

            let nextX = m.x + m.dirX;
            let nextY = m.y + m.dirY;

            // Rebondit sur tout obstacle : mur (1), tombe (2), troll (3) ou bord de carte
            const nextTile = currentLevel.map[nextY] && currentLevel.map[nextY][nextX];
            if (nextTile === undefined || nextTile !== 0) {
                m.dirX = -m.dirX;
                m.dirY = -m.dirY;
                nextX = m.x + m.dirX;
                nextY = m.y + m.dirY;
            }

            if (currentLevel.map[nextY] && currentLevel.map[nextY][nextX] === 0) {
                m.x = nextX;
                m.y = nextY;
            }

            if (m.x === currentLevel.player.x && m.y === currentLevel.player.y) {
                triggerGameOver("Un fantôme t'a capturé !", "ghost");
            }
        });

        // --- D. VAMPIRES (TRAQUEURS AVEC FUITE SOUS AIL EN LIGNE DE VUE & ANTI-STACKING) ---
        const hasGarlic = currentLevel.player.garlicPowerTime > 0;

        currentLevel.vampires.forEach(v => {
            if (!v.alive) return;

            const canSee = hasLineOfSight(v.x, v.y, currentLevel.player.x, currentLevel.player.y);
            const isFleeing = hasGarlic && canSee;

            if (hasGarlic) {
                // Sous l'effet de l'ail : annule la traque et ne fuit que si la ligne de vue est directe
                v.chasing = false;
                v.alertTimer = 0;
            } else if (canSee) {
                v.chasing = true;
                v.lastSeenX = currentLevel.player.x;
                v.lastSeenY = currentLevel.player.y;
                v.alertTimer = 4;
            } else if (v.alertTimer > 0) {
                v.alertTimer--;
                if (v.alertTimer === 0) {
                    v.chasing = false;
                }
            }

            if (isFleeing || v.chasing) {
                const targetX = (isFleeing || canSee) ? currentLevel.player.x : v.lastSeenX;
                const targetY = (isFleeing || canSee) ? currentLevel.player.y : v.lastSeenY;
                const currentDist = Math.hypot(targetX - v.x, targetY - v.y);

                let nextX = v.x;
                let nextY = v.y;

                const candidates = [
                    { x: v.x + 1, y: v.y },
                    { x: v.x - 1, y: v.y },
                    { x: v.x, y: v.y + 1 },
                    { x: v.x, y: v.y - 1 }
                ];

                candidates.sort((a, b) => {
                    const distA = Math.hypot(targetX - a.x, targetY - a.y);
                    const distB = Math.hypot(targetX - b.x, targetY - b.y);
                    return isFleeing ? (distB - distA) : (distA - distB);
                });

                for (const pos of candidates) {
                    const distToTarget = Math.hypot(targetX - pos.x, targetY - pos.y);

                    if (!isFleeing && distToTarget > currentDist + 0.1) continue;
                    if (isFleeing && distToTarget < currentDist - 0.1) continue;

                    const isFloor = currentLevel.map[pos.y] && currentLevel.map[pos.y][pos.x] === 0;
                    const isOccupiedByVampire = isTileOccupiedByUndead(pos.x, pos.y, v);

                    if (isFloor && !isOccupiedByVampire) {
                        nextX = pos.x;
                        nextY = pos.y;
                        break;
                    }
                }

                if (nextX !== v.x || nextY !== v.y) {
                    v.fromX = v.x;
                    v.fromY = v.y;
                    v.stepStartTime = Date.now();
                    v.x = nextX;
                    v.y = nextY;
                }
            }

            if (v.x === currentLevel.player.x && v.y === currentLevel.player.y) {
                if (hasGarlic) {
                    v.alive = false;
                    if (typeof SaveManager !== 'undefined') SaveManager.recordStat('vampiresKilled', 1);
                } else {
                    triggerGameOver("Un vampire t'a mordu !", "vampire");
                }
            }
        });

        // --- E. TIRS SYNCHRONISÉS TOUTES LES 4 SECONDES ---
        if (currentLevel.cannons.length > 0) {
            currentLevel.laserCooldown++;

            if (currentLevel.laserCooldown >= 4) {
                currentLevel.laserCooldown = 0;

                const dirs = [
                    { dx: 0, dy: -1 },
                    { dx: 0, dy: 1 },
                    { dx: -1, dy: 0 },
                    { dx: 1, dy: 0 }
                ];

                currentLevel.cannons.forEach(c => {
                    dirs.forEach(d => {
                        const sx = c.x + d.dx;
                        const sy = c.y + d.dy;
                        const isCannonAdjacent = currentLevel.cannons.some(other => other.x === sx && other.y === sy);

                        if (!isCannonAdjacent && currentLevel.map[sy] && currentLevel.map[sy][sx] === 0) {
                            currentLevel.bombs.push({
                                x: sx,
                                y: sy,
                                dirX: d.dx,
                                dirY: d.dy
                            });
                        }
                    });
                });
            }
        }

        updateStatsUI();
        render();
    }, 1000);
}

// Détection de ligne de vue directe à 360° (Raycasting — Pierres Tombales 2 transparentes)
function hasLineOfSight(x1, y1, x2, y2, ignoreBox = null) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const distance = Math.hypot(dx, dy);

    if (distance === 0) return true;

    const steps = Math.ceil(distance * 3);
    for (let i = 1; i < steps; i++) {
        const checkX = Math.round(x1 + (dx * (i / steps)));
        const checkY = Math.round(y1 + (dy * (i / steps)));

        if (checkX === x1 && checkY === y1) continue;
        if (ignoreBox && checkX >= ignoreBox.minX && checkX <= ignoreBox.maxX &&
            checkY >= ignoreBox.minY && checkY <= ignoreBox.maxY) {
            continue;
        }

        const tile = currentLevel.map[checkY] && currentLevel.map[checkY][checkX];
        if (tile === 1 || tile === 3) {
            return false;
        }
    }

    return true;
}

// Ligne de vue stricte (s'arrête sur les murs 1 ET les Pierres Tombales 2)
function hasStrictSight(x1, y1, x2, y2, ignoreBox = null) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const distance = Math.hypot(dx, dy);

    if (distance === 0) return true;

    const steps = Math.ceil(distance * 3);
    for (let i = 1; i < steps; i++) {
        const checkX = Math.round(x1 + (dx * (i / steps)));
        const checkY = Math.round(y1 + (dy * (i / steps)));

        if (checkX === x1 && checkY === y1) continue;
        if (ignoreBox && checkX >= ignoreBox.minX && checkX <= ignoreBox.maxX &&
            checkY >= ignoreBox.minY && checkY <= ignoreBox.maxY) {
            continue;
        }

        const tile = currentLevel.map[checkY] && currentLevel.map[checkY][checkX];
        if (tile === 1 || tile === 2 || tile === 3) {
            return false;
        }
    }

    return true;
}
// =========================================================================
// CONSTANTES D'ÉQUILIBRAGE DU BOSS TROLL 🧌 (PARTAGÉES AVEC MAIN.JS)
// =========================================================================
const MINI_TROLL_COUNT_P2 = 22;       // Mini-Trolls invoqués au passage en Phase 2 (hp === 2)
const MINI_TROLL_COUNT_P3_ENTRY = 14; // Vague invoquée dès l'entrée en Phase 3 (hp === 1)
const MINI_TROLL_COUNT_P3_CYCLE = 3;  // Renforts invoqués à chaque boucle du cycle Phase 3

window.BOSS_CONFIG = {
    MINI_TROLL_COUNT_P2,
    MINI_TROLL_COUNT_P3_ENTRY,
    MINI_TROLL_COUNT_P3_CYCLE
};

function spawnMiniTrollHorde(boss, customCount = MINI_TROLL_COUNT_P2) {
    if (!currentLevel || !boss) return;
    if (!currentLevel.miniTrolls) currentLevel.miniTrolls = [];

    const now = Date.now();
    const player = currentLevel.player;
    const bossX = boss.x;
    const bossY = boss.y;
    const visited = new Set();
    const queue = [];

    for (let y = bossY - 1; y <= bossY + 2; y++) {
        for (let x = bossX - 1; x <= bossX + 2; x++) {
            if (x >= bossX && x <= bossX + 1 && y >= bossY && y <= bossY + 1) continue;
            if (Math.abs(x - bossX) > 7 || Math.abs(y - bossY) > 7) continue;
            if (currentLevel.map[y] && currentLevel.map[y][x] === 0) {
                const key = `${x},${y}`;
                if (!visited.has(key)) {
                    visited.add(key);
                    queue.push({ x, y });
                }
            }
        }
    }

    const dirs = [
        { dx: 1, dy: 0 }, { dx: -1, dy: 0 },
        { dx: 0, dy: 1 }, { dx: 0, dy: -1 }
    ];
    const reachable = [];

    while (queue.length > 0) {
        const curr = queue.shift();
        reachable.push(curr);

        for (const d of dirs) {
            const nx = curr.x + d.dx;
            const ny = curr.y + d.dy;
            if (Math.abs(nx - bossX) > 7 || Math.abs(ny - bossY) > 7) continue;
            if (ny < 0 || ny >= currentLevel.rows || nx < 0 || nx >= currentLevel.cols) continue;
            if (currentLevel.map[ny][nx] !== 0) continue;

            const key = `${nx},${ny}`;
            if (!visited.has(key)) {
                visited.add(key);
                queue.push({ x: nx, y: ny });
            }
        }
    }

    const candidates = reachable.filter(pos =>
        Math.hypot(pos.x - player.x, pos.y - player.y) >= 2 &&
        !currentLevel.miniTrolls.some(mt => mt.x === pos.x && mt.y === pos.y)
    );

    candidates.sort(() => Math.random() - 0.5);
    const count = Math.min(customCount, candidates.length);
    for (let i = 0; i < count; i++) {
        const pos = candidates[i];
        currentLevel.miniTrolls.push({
            x: pos.x,
            y: pos.y,
            fromX: pos.x,
            fromY: pos.y,
            stepStartTime: 0,
            lastMoveTime: now + Math.floor(Math.random() * 400),
            chargeEnd: 0,
            aimDir: { dx: 0, dy: 1 },
            slamAnimStart: 0,
            slamAnimEnd: 0
        });
    }
}
window.spawnMiniTrollHorde = spawnMiniTrollHorde;
// =========================================================================
// IA DU BOSS TROLL 🧌 (3 PHASES, RECUL STRICT, MINI-TROLLS BFS, CHARGE) & ARC 🏹
// =========================================================================
function updateTrollsAndBows(now) {
    if (!currentLevel || !gameStarted || isGameOver || hasWon) return;

    // --- CONSTANTES D'ÉQUILIBRAGE ---
    const BOW_CHARGE_MS = 1500;             // Temps de charge de l'arc
    const ARROW_SPEED = 13;                 // Vitesse des flèches
    const WALL_HURT_DURATION_MS = 6000;     // Durée de la blessure murale rouge
    const WALL_SLOW_DURATION_MS = 2000;     // Durée du ralentissement après choc mural
    const BOSS_MELEE_CHARGE_MS = 600;       // Charge attaque de base du Boss
    const BOSS_MELEE_PUSH_STEPS = 2;        // Cases de recul de l'attaque de base
    const BOSS_POWER_CHARGE_MS = 1500;      // Charge du tir puissant Phases 1 & 2
    const BOSS_POWER_LOCK_MS = 500;         // Verrouillage de la visée en fin de charge
    const BOSS_POWER_EVERY_N_ATTACKS = 4;   // Fréquence du tir puissant
    const BOSS_COVER_TRIGGER_MS = 2500;     // Temps derrière une tombe avant tir puissant forcé
    const BOSS_SHOCKWAVE_SPEED = 9;         // Vitesse de l'onde de choc
    const BOSS_DASH_CHARGE_MS = 875;       // Charge de la ruée Phase 3
    const BOSS_DASH_LOCK_MS = 375;          // Verrouillage de la ruée
    const BOSS_DASH_SPEED = 11;             // Vitesse de la ruée
    const BOSS_STUN_MS = 1000;              // Étourdissement après ruée contre un mur
    const BOSS_COOLDOWN_MS = 1900;          // Répit Phases 1 & 2
    const BOSS_COOLDOWN_P3_MS = 1325;       // Répit Phase 3
    const MINI_TROLL_STEP_MS = 750;         // Vitesse de déplacement des mini-trolls
    const MINI_TROLL_CHARGE_MS = 1000;      // Temps de charge de leur coup de massue
    const MINI_TROLL_PUSH_STEPS = 1;        // Cases de recul des cases grises
    const BOSS_DEATH_ANIM_MS = 1000;        // Durée de l'animation de mort du Boss
    
    const dt = Math.min((now - (currentLevel._lastTrollTick || now)) / 1000, 0.05);
    currentLevel._lastTrollTick = now;

    const player = currentLevel.player;
    if (!currentLevel.miniTrolls) currentLevel.miniTrolls = [];

    // Utilitaire : vérifie si une case (ex, ey) fait partie des 8 cases collées aux flancs du Boss 2x2
    const isOnBossFlank = (boss, ex, ey) => {
        const dx = Math.max(boss.x - ex, 0, ex - (boss.x + 1));
        const dy = Math.max(boss.y - ey, 0, ey - (boss.y + 1));
        return (dx === 1 && dy === 0) || (dx === 0 && dy === 1);
    };

    // Utilitaire : repousse le joueur de N cases et applique la blessure murale
    const applyKnockbackWithWallHurt = (pushX, pushY, steps) => {
        let hitObstacle = false;
        for (let s = 0; s < steps; s++) {
            const nx = player.x + pushX;
            const ny = player.y + pushY;
            const tile = currentLevel.map[ny] && currentLevel.map[ny][nx];

            // Si la poussée traverse le corps du Boss (3), on continue pour éjecter le joueur hors du Boss
            if (tile === 3) {
                player.fromX = player.x;
                player.fromY = player.y;
                player.x = nx;
                player.y = ny;
                player.moveStartTime = now;
                continue;
            }

            const blockedByMini = currentLevel.miniTrolls.some(mt => mt.x === nx && mt.y === ny);
            if (tile === undefined || tile !== 0 || blockedByMini) {
                hitObstacle = true;
                break;
            }

            player.fromX = player.x;
            player.fromY = player.y;
            player.x = nx;
            player.y = ny;
            player.moveStartTime = now;
        }

        if (hitObstacle) {
            if (player.wallHurtEndTime && now < player.wallHurtEndTime) {
                triggerGameOver("Tu t'es fracassé contre le mur !", "troll");
                return true;
            } else {
                player.wallHurtEndTime = now + WALL_HURT_DURATION_MS;
                player.slowDebuffEndTime = now + WALL_SLOW_DURATION_MS;
            }
        }
        return false;
    };

    // Utilitaire : calcule la visée du Tir Puissant (Phases 1 & 2)
    const computePowerfulShotAim = (t) => {
        const cx = t.x + 0.5;
        const cy = t.y + 0.5;
        const dist = Math.hypot(player.x - cx, player.y - cy) || 1;
        const dirX = (player.x - cx) / dist;
        const dirY = (player.y - cy) / dist;

        let endX = cx;
        let endY = cy;
        for (let step = 1; step <= 60; step++) {
            const sx = Math.round(cx + dirX * step * 0.5);
            const sy = Math.round(cy + dirY * step * 0.5);
            const tile = currentLevel.map[sy] && currentLevel.map[sy][sx];
            if (tile === undefined || tile === 1) break;
            endX = cx + dirX * step * 0.5;
            endY = cy + dirY * step * 0.5;
        }

        return { dirX, dirY, angle: Math.atan2(dirY, dirX), endX, endY };
    };

    // Utilitaire : calcule la trajectoire de la Charge Rectiligne (Phase 3)
    const computeChargeDashAim = (t) => {
        const cx = t.x + 0.5;
        const cy = t.y + 0.5;
        const dist = Math.hypot(player.x - cx, player.y - cy) || 1;
        const dirX = (player.x - cx) / dist;
        const dirY = (player.y - cy) / dist;

        let endX = cx;
        let endY = cy;
        const box = t.arenaBox;
        for (let step = 1; step <= 40; step++) {
            const nx = Math.round(t.x + dirX * step * 0.5);
            const ny = Math.round(t.y + dirY * step * 0.5);
            if (nx < box.minX || nx + 1 > box.maxX || ny < box.minY || ny + 1 > box.maxY) break;

            let hitWall = false;
            for (let oy = 0; oy < 2; oy++) {
                for (let ox = 0; ox < 2; ox++) {
                    const tile = currentLevel.map[ny + oy] && currentLevel.map[ny + oy][nx + ox];
                    if (tile === undefined || tile === 1) hitWall = true;
                }
            }
            if (hitWall) break;
            endX = nx + 0.5;
            endY = ny + 0.5;
        }

        return { dirX, dirY, angle: Math.atan2(dirY, dirX), endX, endY };
    };

    // --- A. GESTION DES ARCS 🏹 ---
    if (currentLevel.bows) {
        currentLevel.bows.forEach(bow => {
            if (bow.used) return;

            const hasAliveTroll = currentLevel.trolls && currentLevel.trolls.some(t => t.alive && !t.dyingEndTime);
            if (!hasAliveTroll) {
                bow.chargeStartTime = null;
                return;
            }

            if (player.x === bow.x && player.y === bow.y) {
                if (!bow.chargeStartTime) {
                    bow.chargeStartTime = now;
                } else if (now - bow.chargeStartTime >= BOW_CHARGE_MS) {
                    bow.used = true;
                    bow.chargeStartTime = null;

                    let targetTroll = null;
                    let bestDist = Infinity;
                    currentLevel.trolls.forEach(t => {
                        if (!t.alive || t.dyingEndTime) return;
                        const d = Math.hypot((t.x + 0.5) - bow.x, (t.y + 0.5) - bow.y);
                        if (d < bestDist) {
                            bestDist = d;
                            targetTroll = t;
                        }
                    });

                    if (targetTroll) {
                        const tx = targetTroll.x + 0.5;
                        const ty = targetTroll.y + 0.5;
                        const dist = Math.hypot(tx - bow.x, ty - bow.y) || 1;
                        currentLevel.arrows.push({
                            x: bow.x,
                            y: bow.y,
                            dirX: (tx - bow.x) / dist,
                            dirY: (ty - bow.y) / dist,
                            angle: Math.atan2(ty - bow.y, tx - bow.x)
                        });
                    }
                }
            } else {
                bow.chargeStartTime = null;
            }
        });
    }

    // --- B. VOL DES FLÈCHES 🏹 & TRANSITIONS DE PHASES ---
    if (currentLevel.arrows) {
        const keptArrows = [];
        currentLevel.arrows.forEach(ar => {
            ar.x += ar.dirX * ARROW_SPEED * dt;
            ar.y += ar.dirY * ARROW_SPEED * dt;

            const gx = Math.round(ar.x);
            const gy = Math.round(ar.y);
            const tile = currentLevel.map[gy] && currentLevel.map[gy][gx];

            if (tile === undefined || tile === 1) return;

            const hitTroll = currentLevel.trolls && currentLevel.trolls.find(t =>
                t.alive && !t.dyingEndTime &&
                ar.x >= t.x - 0.3 && ar.x <= t.x + 1.3 && ar.y >= t.y - 0.3 && ar.y <= t.y + 1.3
            );

            if (hitTroll) {
                hitTroll.hp = Math.max(0, (hitTroll.hp || 0) - 1);

                if (hitTroll.hp === 2) {
                    // Phase 2 : apparition des Mini-Trolls + sauvegarde automatique de phase
                    spawnMiniTrollHorde(hitTroll, MINI_TROLL_COUNT_P2);
                    if (typeof saveBossPhaseCheckpoint === 'function') {
                        saveBossPhaseCheckpoint(hitTroll);
                    }
                } else if (hitTroll.hp === 1) {
                    // Phase 3 : vague d'entrée + initialisation du cycle à 3 étapes + sauvegarde de phase
                    hitTroll.chargedEnd = 0;
                    hitTroll.chargedAim = null;
                    hitTroll.phase3Step = 'classic';
                    spawnMiniTrollHorde(hitTroll, MINI_TROLL_COUNT_P3_ENTRY);
                    if (typeof saveBossPhaseCheckpoint === 'function') {
                        saveBossPhaseCheckpoint(hitTroll);
                    }
                } else if (hitTroll.hp <= 0) {
                    // Déclenche l'animation de mort de 1500 ms et neutralise toutes les attaques
                    hitTroll.hp = 0;
                    hitTroll.dyingStartTime = now;
                    hitTroll.dyingEndTime = now + BOSS_DEATH_ANIM_MS;
                    hitTroll.isDashing = false;
                    hitTroll.meleeChargeEnd = 0;
                    hitTroll.dashChargeEnd = 0;
                    hitTroll.dashAim = null;
                    hitTroll.chargedEnd = 0;
                    hitTroll.chargedAim = null;
                    hitTroll.stunEnd = 0;

                    // Programme la disparition progressive des Mini-Trolls restants pendant les 1500 ms
                    if (currentLevel.miniTrolls && currentLevel.miniTrolls.length > 0) {
                        currentLevel.miniTrolls.forEach((mt, idx) => {
                            const delay = Math.min(900, idx * 45);
                            mt.chargeEnd = 0;
                            mt.vanishAt = now + delay;
                        });
                    }
                }
                return;
            }

            keptArrows.push(ar);
        });
        currentLevel.arrows = keptArrows;
    }

    // --- C. IA DU BOSS TROLL 🧌 ---
    if (currentLevel.trolls) {
        currentLevel.trolls.forEach(t => {
            if (!t.alive) return;
            // Gestion de l'animation de mort (1500 ms) : le Boss est inoffensif puis libère la salle et la clé
            if (t.dyingEndTime > 0) {
                if (currentLevel.miniTrolls && currentLevel.miniTrolls.length > 0) {
                    currentLevel.miniTrolls = currentLevel.miniTrolls.filter(
                        mt => !mt.vanishAt || now < mt.vanishAt
                    );
                }

                if (now >= t.dyingEndTime) {
                    t.dyingEndTime = 0;
                    t.alive = false;
                    t.isDashing = false;
                    for (let oy = 0; oy < 2; oy++) {
                        for (let ox = 0; ox < 2; ox++) {
                            if (currentLevel.map[t.y + oy]) {
                                currentLevel.map[t.y + oy][t.x + ox] = 0;
                            }
                        }
                    }
                    currentLevel.miniTrolls = [];
                    currentLevel.keys.push({ x: t.x, y: t.y, collected: false });
                    if (typeof SaveManager !== 'undefined') SaveManager.recordStat('monstersDefeated', 1);
                    updateStatsUI();
                }
                return;
            }
            if (t.spawnX === undefined) {
                t.spawnX = t.x;
                t.spawnY = t.y;
            }
            if (!t.arenaBox) {
                t.arenaBox = {
                    minX: Math.max(0, t.x - 8),
                    maxX: Math.min(currentLevel.cols - 1, t.x + 8),
                    minY: Math.max(0, t.y - 8),
                    maxY: Math.min(currentLevel.rows - 1, t.y + 8)
                };
            }

            const trollBox = { minX: t.x, maxX: t.x + 1, minY: t.y, maxY: t.y + 1 };
            const inArena18x18 = (
                player.x >= t.arenaBox.minX && player.x <= t.arenaBox.maxX &&
                player.y >= t.arenaBox.minY && player.y <= t.arenaBox.maxY
            );
            // Enregistre la position sécurisée d'entrée du joueur dans l'arène
            if (inArena18x18 && !t.arenaEntryPos) {
                t.arenaEntryPos = { x: player.x, y: player.y };
            }

            // Détection à travers les tombes (pour déclencher les attaques)
            const checkSight = () => {
                for (let oy = 0; oy < 2; oy++) {
                    for (let ox = 0; ox < 2; ox++) {
                        if (hasLineOfSight(t.x + ox, t.y + oy, player.x, player.y, trollBox)) {
                            return true;
                        }
                    }
                }
                return false;
            };

            // Détection stricte bloquée par les murs (1) ET les Pierres Tombales (2)
            const checkStrictSight = () => {
                for (let oy = 0; oy < 2; oy++) {
                    for (let ox = 0; ox < 2; ox++) {
                        if (hasStrictSight(t.x + ox, t.y + oy, player.x, player.y, trollBox)) {
                            return true;
                        }
                    }
                }
                return false;
            };

            const isBehindTombstone = () => {
                const cx = t.x + 0.5;
                const cy = t.y + 0.5;
                const d = Math.hypot(player.x - cx, player.y - cy);
                if (d === 0) return false;
                const steps = Math.ceil(d * 3);
                for (let i = 1; i < steps; i++) {
                    const sx = Math.round(cx + (player.x - cx) * (i / steps));
                    const sy = Math.round(cy + (player.y - cy) * (i / steps));
                    if (sx >= t.x && sx <= t.x + 1 && sy >= t.y && sy <= t.y + 1) continue;
                    if (currentLevel.map[sy] && currentLevel.map[sy][sx] === 2) return true;
                }
                return false;
            };

            // 0. État Étourdi après une Charge Rectiligne
            if (t.stunEnd > 0) {
                if (now >= t.stunEnd) {
                    t.stunEnd = 0;
                    t.cooldownEnd = now + 800;
                }
                return;
            }

            // 1. PHASE 3 : Ruée de la Charge Rectiligne
            if (t.isDashing) {
                t.fx += t.dashDirX * BOSS_DASH_SPEED * dt;
                t.fy += t.dashDirY * BOSS_DASH_SPEED * dt;

                const nx = Math.round(t.fx);
                const ny = Math.round(t.fy);

                if (nx !== t.x || ny !== t.y) {
                    const outOfArena = (
                        nx < t.arenaBox.minX || nx + 1 > t.arenaBox.maxX ||
                        ny < t.arenaBox.minY || ny + 1 > t.arenaBox.maxY
                    );

                    let hitWall = outOfArena;
                    if (!hitWall) {
                        for (let oy = 0; oy < 2; oy++) {
                            for (let ox = 0; ox < 2; ox++) {
                                const tile = currentLevel.map[ny + oy] && currentLevel.map[ny + oy][nx + ox];
                                if (tile === undefined || tile === 1) {
                                    hitWall = true;
                                }
                            }
                        }
                    }

                    if (hitWall) {
                        t.fx = t.x;
                        t.fy = t.y;
                        t.isDashing = false;
                        t.stunEnd = now + BOSS_STUN_MS;
                        t.phase3Step = 'summon';
                        return;
                    }

                    // Libère les anciennes cases 3 du Boss
                    for (let oy = 0; oy < 2; oy++) {
                        for (let ox = 0; ox < 2; ox++) {
                            if (currentLevel.map[t.y + oy] && currentLevel.map[t.y + oy][t.x + ox] === 3) {
                                currentLevel.map[t.y + oy][t.x + ox] = 0;
                            }
                        }
                    }

                    // Occupe les nouvelles cases 3 et pulvérise toute Pierre Tombale (2 -> 0) sur son chemin
                    for (let oy = 0; oy < 2; oy++) {
                        for (let ox = 0; ox < 2; ox++) {
                            const gx = nx + ox;
                            const gy = ny + oy;
                            if (currentLevel.map[gy][gx] === 2) {
                                currentLevel.map[gy][gx] = 0;
                                currentLevel.tombstones = currentLevel.tombstones.filter(tb => !(tb.x === gx && tb.y === gy));
                            }
                            currentLevel.map[gy][gx] = 3;
                        }
                    }

                    t.x = nx;
                    t.y = ny;
                }

                // Écrase et supprime instantanément tout Mini-Troll sur la trajectoire du Boss
                if (currentLevel.miniTrolls.length > 0) {
                    currentLevel.miniTrolls = currentLevel.miniTrolls.filter(mt => {
                        const onGridBox = (mt.x >= t.x && mt.x <= t.x + 1 && mt.y >= t.y && mt.y <= t.y + 1);
                        const closeToFloatBox = Math.hypot(mt.x - (t.fx + 0.5), mt.y - (t.fy + 0.5)) < 1.15;
                        return !onGridBox && !closeToFloatBox;
                    });
                }

                // Collision joueur sur la trajectoire -> Repousse + blessure murale
                const onBossBody = (
                    player.x >= t.x && player.x <= t.x + 1 &&
                    player.y >= t.y && player.y <= t.y + 1
                );
                const closeToBoss = Math.hypot(player.x - (t.fx + 0.5), player.y - (t.fy + 0.5)) < 1.15;

                if (!t.dashHitPlayer && (onBossBody || closeToBoss)) {
                    t.dashHitPlayer = true;
                    triggerGameOver("Tu as été piétiné par la charge du Troll 🧌 !", "troll");
                    return;
                }
                return;
            }

            // 2. PHASE 3 : Préparation de la Charge Rectiligne
            if (t.dashChargeEnd > 0) {
                const remaining = t.dashChargeEnd - now;
                if (remaining > 0) {
                    if (remaining > BOSS_DASH_LOCK_MS) {
                        t.dashAim = computeChargeDashAim(t);
                    }
                } else {
                    const aim = t.dashAim || computeChargeDashAim(t);
                    t.dashChargeEnd = 0;
                    t.dashAim = null;
                    t.isDashing = true;
                    t.dashHitPlayer = false;
                    t.fx = t.x;
                    t.fy = t.y;
                    t.dashDirX = aim.dirX;
                    t.dashDirY = aim.dirY;
                }
                return;
            }

            // 3. PHASES 1 & 2 : Préparation du Tir Puissant
            if (t.chargedEnd > 0) {
                const remaining = t.chargedEnd - now;
                if (remaining > 0) {
                    if (remaining > BOSS_POWER_LOCK_MS) {
                        t.chargedAim = computePowerfulShotAim(t);
                    }
                } else {
                    const aim = t.chargedAim;
                    t.chargedEnd = 0;
                    t.chargedAim = null;
                    t.cooldownEnd = now + BOSS_COOLDOWN_MS;
                    t.slamAnimStart = now;
                    t.slamAnimEnd = now + 350;
                    t.slamType = 'charged';

                    if (aim) {
                        currentLevel.shockwaves.push({
                            x: t.x + 0.5,
                            y: t.y + 0.5,
                            dirX: aim.dirX,
                            dirY: aim.dirY,
                            angle: aim.angle,
                            brokeTombstone: false
                        });
                    }
                }
                return;
            }

            // 4. ATTAQUE DE BASE : Coup de massue (zone mortelle 8 flancs + recul si à découvert)
            if (t.meleeChargeEnd > 0) {
                if (now >= t.meleeChargeEnd) {
                    t.meleeChargeEnd = 0;
                    t.cooldownEnd = now + (t.hp === 1 ? BOSS_COOLDOWN_P3_MS : BOSS_COOLDOWN_MS);
                    t.slamAnimStart = now;
                    t.slamAnimEnd = now + 350;
                    t.slamType = 'melee';
                    if (t.hp === 1) t.phase3Step = 'charge';

                    // Écrase et supprime tout Mini-Troll situé sur les 8 cases collées aux flancs du Boss
                    if (currentLevel.miniTrolls.length > 0) {
                        currentLevel.miniTrolls = currentLevel.miniTrolls.filter(
                            mt => !isOnBossFlank(t, mt.x, mt.y)
                        );
                    }

                    // Tue instantanément le joueur s'il est sur l'une des 8 cases collées aux flancs du Boss
                    if (isOnBossFlank(t, player.x, player.y)) {
                        triggerGameOver("Tu as été écrasé par la massue du Troll 🧌 !", "troll");
                        return;
                    }

                    // Applique le recul uniquement si aucune tombe (2) ni mur (1) ne protège le joueur
                    if (inArena18x18 && checkStrictSight()) {
                        const diffX = player.x - (t.x + 0.5);
                        const diffY = player.y - (t.y + 0.5);
                        let pushX = 0, pushY = 0;
                        if (Math.abs(diffX) >= Math.abs(diffY)) {
                            pushX = diffX >= 0 ? 1 : -1;
                        } else {
                            pushY = diffY >= 0 ? 1 : -1;
                        }
                        if (applyKnockbackWithWallHurt(pushX, pushY, BOSS_MELEE_PUSH_STEPS)) return;
                    }
                }
                return;
            }

            // 5. Temps de répit entre deux attaques
            if (now < (t.cooldownEnd || 0)) return;

            // Vérifie que le joueur est dans la zone 18x18 et visible
            if (!inArena18x18 || !checkSight()) {
                t.behindCoverSince = null;
                return;
            }

            // --- DÉCISION D'ATTAQUE SELON LA PHASE ---
            if (t.hp === 1) {
                if (!t.phase3Step) t.phase3Step = 'classic';

                if (t.phase3Step === 'classic') {
                    t.meleeChargeEnd = now + BOSS_MELEE_CHARGE_MS;
                } else if (t.phase3Step === 'charge') {
                    t.dashChargeEnd = now + BOSS_DASH_CHARGE_MS;
                    t.dashAim = computeChargeDashAim(t);
                } else if (t.phase3Step === 'summon') {
                    spawnMiniTrollHorde(t, MINI_TROLL_COUNT_P3_CYCLE);
                    t.slamAnimStart = now;
                    t.slamAnimEnd = now + 350;
                    t.slamType = 'charged';
                    t.cooldownEnd = now + BOSS_COOLDOWN_P3_MS;
                    t.phase3Step = 'classic';
                }
            } else {
                if (isBehindTombstone()) {
                    if (!t.behindCoverSince) t.behindCoverSince = now;
                } else {
                    t.behindCoverSince = null;
                }

                const stayedBehindCover = t.behindCoverSince && (now - t.behindCoverSince >= BOSS_COVER_TRIGGER_MS);
                t.attackCount = (t.attackCount || 0) + 1;

                if (stayedBehindCover || t.attackCount % BOSS_POWER_EVERY_N_ATTACKS === 0) {
                    t.behindCoverSince = null;
                    t.chargedEnd = now + BOSS_POWER_CHARGE_MS;
                    t.chargedAim = computePowerfulShotAim(t);
                } else {
                    t.meleeChargeEnd = now + BOSS_MELEE_CHARGE_MS;
                }
            }
        });
    }

    // --- D. DÉPLACEMENT DE L'ONDE DE CHOC DU TIR PUISSANT ---
    if (currentLevel.shockwaves) {
        const keptWaves = [];
        currentLevel.shockwaves.forEach(sw => {
            sw.x += sw.dirX * BOSS_SHOCKWAVE_SPEED * dt;
            sw.y += sw.dirY * BOSS_SHOCKWAVE_SPEED * dt;

            const gx = Math.round(sw.x);
            const gy = Math.round(sw.y);
            const tile = currentLevel.map[gy] && currentLevel.map[gy][gx];

            if (tile === undefined || tile === 1) return;

            if (tile === 2) {
                if (!sw.brokeTombstone) {
                    sw.brokeTombstone = true;
                    currentLevel.map[gy][gx] = 0;
                    currentLevel.tombstones = currentLevel.tombstones.filter(tb => !(tb.x === gx && tb.y === gy));
                } else {
                    return;
                }
            }

            if (currentLevel.miniTrolls.length > 0) {
                currentLevel.miniTrolls = currentLevel.miniTrolls.filter(
                    mt => Math.hypot(sw.x - mt.x, sw.y - mt.y) >= 0.7
                );
            }

            if (Math.hypot(sw.x - player.x, sw.y - player.y) < 0.6) {
                triggerGameOver("Tu as été pulvérisé par l'onde de choc du Troll 🧌 !", "troll");
                return;
            }

            keptWaves.push(sw);
        });
        currentLevel.shockwaves = keptWaves;
    }

    // --- E. IA DES MINI-TROLLS (1x1 — PHASE 2) ---
    if (currentLevel.trolls && currentLevel.trolls.some(t => t.dyingEndTime > now)) return;
    if (currentLevel.miniTrolls && currentLevel.miniTrolls.length > 0) {
        const survivors = new Set(currentLevel.miniTrolls);

        currentLevel.miniTrolls.forEach(mt => {
            if (!survivors.has(mt)) return;

            // 1. Exécution du coup de massue après charge
            if (mt.chargeEnd > 0) {
                if (now >= mt.chargeEnd) {
                    mt.chargeEnd = 0;
                    mt.lastMoveTime = now;
                    mt.slamAnimStart = now;
                    mt.slamAnimEnd = now + 280;

                    const dx = mt.aimDir.dx;
                    const dy = mt.aimDir.dy;
                    const perpX = -dy;
                    const perpY = dx;

                    const redTiles = [
                        { x: mt.x + dx, y: mt.y + dy },
                        { x: mt.x + 2 * dx, y: mt.y + 2 * dy }
                    ];

                    const firstWall = currentLevel.map[redTiles[0].y] && currentLevel.map[redTiles[0].y][redTiles[0].x] === 1;
                    const activeRedTiles = firstWall ? [redTiles[0]] : redTiles;

                    if (activeRedTiles.some(rt => rt.x === player.x && rt.y === player.y)) {
                        triggerGameOver("Tu as été écrasé par la massue d'un Mini-Troll 🧌 !", "troll");
                        return;
                    }

                    survivors.forEach(other => {
                        if (other !== mt && activeRedTiles.some(rt => rt.x === other.x && rt.y === other.y)) {
                            survivors.delete(other);
                        }
                    });

                    const greyTiles = [
                        { x: mt.x + perpX, y: mt.y + perpY },
                        { x: mt.x + dx + perpX, y: mt.y + dy + perpY },
                        { x: mt.x - perpX, y: mt.y - perpY },
                        { x: mt.x + dx - perpX, y: mt.y + dy - perpY },
                        { x: mt.x + 3 * dx, y: mt.y + 3 * dy }
                    ];

                    if (greyTiles.some(gt => gt.x === player.x && gt.y === player.y)) {
                        if (applyKnockbackWithWallHurt(dx, dy, MINI_TROLL_PUSH_STEPS)) return;
                    }
                }
                return;
            }

            // 2. Déclenchement de la charge dès qu'il est adjacent au joueur (distance 1)
            const distToPlayer = Math.abs(player.x - mt.x) + Math.abs(player.y - mt.y);
            if (distToPlayer === 1) {
                mt.aimDir = {
                    dx: Math.sign(player.x - mt.x),
                    dy: Math.sign(player.y - mt.y)
                };
                mt.chargeEnd = now + MINI_TROLL_CHARGE_MS;
                return;
            }

            // 3. Déplacement pas à pas vers le joueur
            if (now - mt.lastMoveTime < MINI_TROLL_STEP_MS) return;
            mt.lastMoveTime = now;

            const canStep = (tx, ty) => {
                const tile = currentLevel.map[ty] && currentLevel.map[ty][tx];
                if (tile !== 0) return false;
                if (tx === player.x && ty === player.y) return false;
                for (const other of survivors) {
                    if (other !== mt && other.x === tx && other.y === ty) return false;
                }
                return true;
            };

            const candidates = [
                { x: mt.x + 1, y: mt.y },
                { x: mt.x - 1, y: mt.y },
                { x: mt.x, y: mt.y + 1 },
                { x: mt.x, y: mt.y - 1 }
            ].sort((a, b) => Math.hypot(player.x - a.x, player.y - a.y) - Math.hypot(player.x - b.x, player.y - b.y));

            for (const c of candidates) {
                if (canStep(c.x, c.y)) {
                    mt.fromX = mt.x;
                    mt.fromY = mt.y;
                    mt.x = c.x;
                    mt.y = c.y;
                    mt.stepStartTime = now;
                    break;
                }
            }
        });

        currentLevel.miniTrolls = Array.from(survivors);
    }
}

// Vérifie si une case est déjà occupée par un autre Vampire vivant ou un Zombie
function isTileOccupiedByUndead(x, y, selfEntity) {
    const hasVampire = currentLevel.vampires.some(v => v !== selfEntity && v.alive && v.x === x && v.y === y);
    const hasZombie = currentLevel.zombies.some(z => z !== selfEntity && z.x === x && z.y === y);
    return hasVampire || hasZombie;
}

// IA des Zombies : repos 3x3, traque 4s hors vue et retour 5 pas
function updateZombies(now) {
    if (!currentLevel || !gameStarted || isGameOver || hasWon) return;

    const canMoveTo = (tx, ty, selfZombie) => {
        return currentLevel.map[ty] && currentLevel.map[ty][tx] === 0 && !isTileOccupiedByUndead(tx, ty, selfZombie);
    };

    currentLevel.zombies.forEach(z => {
        if (now - z.lastCheck < 550) return;
        z.lastCheck = now;

        const isPlayerHidden = currentLevel.player.pumpkinPowerTime > 0;
        const canSeePlayer = !isPlayerHidden && hasLineOfSight(z.x, z.y, currentLevel.player.x, currentLevel.player.y);

        if (canSeePlayer) {
            z.state = 'chasing';
            z.lastSeenX = currentLevel.player.x;
            z.lastSeenY = currentLevel.player.y;
            z.chaseEndTime = now + 4000;
        } else if (z.state === 'chasing') {
            if (now >= z.chaseEndTime || (z.x === z.lastSeenX && z.y === z.lastSeenY)) {
                z.state = 'returning';
                z.returnSteps = 10;
            }
        }

        let nextX = z.x;
        let nextY = z.y;

        if (z.state === 'idle') {
            if (Math.random() < 0.5) {
                const dirs = [
                    { dx: 1, dy: 0 }, { dx: -1, dy: 0 },
                    { dx: 0, dy: 1 }, { dx: 0, dy: -1 }
                ].sort(() => Math.random() - 0.5);

                for (const d of dirs) {
                    const tx = z.x + d.dx;
                    const ty = z.y + d.dy;
                    if (Math.abs(tx - z.originX) <= 1 && Math.abs(ty - z.originY) <= 1) {
                        if (canMoveTo(tx, ty, z)) {
                            nextX = tx;
                            nextY = ty;
                            break;
                        }
                    }
                }
            }
        } else if (z.state === 'chasing' || z.state === 'returning') {
            const targetX = (z.state === 'chasing') ? (canSeePlayer ? currentLevel.player.x : z.lastSeenX) : z.spawnX;
            const targetY = (z.state === 'chasing') ? (canSeePlayer ? currentLevel.player.y : z.lastSeenY) : z.spawnY;

            const dx = targetX - z.x;
            const dy = targetY - z.y;
            const stepX = Math.sign(dx);
            const stepY = Math.sign(dy);

            if (Math.abs(dx) >= Math.abs(dy) && stepX !== 0) {
                if (canMoveTo(z.x + stepX, z.y, z)) {
                    nextX = z.x + stepX;
                } else if (stepY !== 0 && canMoveTo(z.x, z.y + stepY, z)) {
                    nextY = z.y + stepY;
                }
            } else if (stepY !== 0) {
                if (canMoveTo(z.x, z.y + stepY, z)) {
                    nextY = z.y + stepY;
                } else if (stepX !== 0 && canMoveTo(z.x + stepX, z.y, z)) {
                    nextX = z.x + stepX;
                }
            }

            if (z.state === 'returning') {
                z.returnSteps--;

                if (nextX === z.spawnX && nextY === z.spawnY) {
                    z.state = 'idle';
                    z.originX = z.spawnX;
                    z.originY = z.spawnY;
                } else if (z.returnSteps <= 0) {
                    z.state = 'idle';
                    z.originX = nextX;
                    z.originY = nextY;
                }
            }
        }

        if (nextX !== z.x || nextY !== z.y) {
            z.fromX = z.x;
            z.fromY = z.y;
            z.stepStartTime = Date.now();
            z.x = nextX;
            z.y = nextY;
        }

        if (z.x === currentLevel.player.x && z.y === currentLevel.player.y) {
            triggerGameOver("Un zombie 🧟‍♂️ t'a dévoré !", "zombie");
        }
    });
}

// IA DE L'ARAIGNÉE 🕷️ : SURVEILLANCE 3x3
function updateSpiders(now) {
    if (!currentLevel || !gameStarted || isGameOver || hasWon || !currentLevel.spiders) return;

    const player = currentLevel.player;

    currentLevel.spiders.forEach(s => {
        if (s.x === player.x && s.y === player.y) {
            triggerGameOver("Une araignée 🕷️ t'a dévoré !", "spider");
            return;
        }

        const inNestZone = Math.abs(player.x - s.spawnX) <= 1 && Math.abs(player.y - s.spawnY) <= 1;
        if (s.state === 'idle' && inNestZone) {
            s.state = 'hunting';
        }

        if (s.state === 'waiting' && s.targetWebX !== null) {
            const inWebZone = Math.abs(player.x - s.targetWebX) <= 1 && Math.abs(player.y - s.targetWebY) <= 1;
            if (inWebZone) {
                s.state = 'hunting';
            }
        }

        if (s.state === 'hunting') {
            s.targetX = player.x;
            s.targetY = player.y;
        }

        if (s.state === 'investigating' && s.x === s.targetWebX && s.y === s.targetWebY) {
            s.state = 'waiting';
            s.waitEndTime = now +1200;
        }

        if (s.state === 'waiting') {
            if (now >= s.waitEndTime) {
                s.state = 'returning';
                s.targetX = s.spawnX;
                s.targetY = s.spawnY;
            } else {
                return;
            }
        }

        if (s.state === 'returning' && s.x === s.spawnX && s.y === s.spawnY) {
            s.state = 'idle';
            s.targetWebX = null;
            s.targetWebY = null;
        }

        if (now - s.stepStartTime < s.stepDuration) return;

        if (s.state === 'investigating' || s.state === 'returning' || s.state === 'hunting') {
            const dx = s.targetX - s.x;
            const dy = s.targetY - s.y;

            if (dx === 0 && dy === 0) return;

            let stepX = 0;
            let stepY = 0;

            if (Math.abs(dx) >= Math.abs(dy) && dx !== 0) {
                stepX = Math.sign(dx);
            } else if (dy !== 0) {
                stepY = Math.sign(dy);
            } else if (dx !== 0) {
                stepX = Math.sign(dx);
            }

            const nextX = s.x + stepX;
            const nextY = s.y + stepY;
            const nextTile = currentLevel.map[nextY] && currentLevel.map[nextY][nextX];

            // Bloque uniquement sur le Boss Troll (3), escalade les murs (1) et les tombes (2)
            if (nextTile === 3) return;
            if (nextY >= 0 && nextY < currentLevel.rows && nextX >= 0 && nextX < currentLevel.cols) {
                const currTile = currentLevel.map[s.y] && currentLevel.map[s.y][s.x];
                const currentIsObstacle = (currTile === 1 || currTile === 2);
                const nextIsObstacle = (nextTile === 1 || nextTile === 2);

                const duration = (currentIsObstacle || nextIsObstacle) ? 450 : 125;

                s.fromX = s.x;
                s.fromY = s.y;
                s.x = nextX;
                s.y = nextY;
                s.stepStartTime = now;
                s.stepDuration = duration;

                if (s.x === player.x && s.y === player.y) {
                    triggerGameOver("Une araignée 🕷️ t'a dévoré !", "spider");
                }
            }
        }
    });
}

// IA DE LA SORCIÈRE 🧙‍♀️
function updateWitches(now) {
    if (!currentLevel || !gameStarted || isGameOver || hasWon || !currentLevel.witches) return;

    const player = currentLevel.player;
    const isPlayerHidden = player.pumpkinPowerTime > 0;

    const WITCH_BURST_CHANCE = 0.04;
    const WITCH_STEP_DURATION = 1500; 
    const WITCH_STEP_PAUSE = 1600; 
    const WITCH_MIN_STEP_DELAY = WITCH_STEP_DURATION + WITCH_STEP_PAUSE; 
    const WITCH_COOLDOWN_MS = 2500; 
    const WITCH_CHANNEL_MS = 750; 
    const WITCH_PATROL_INTERVAL = 3000; 

    currentLevel.witches.forEach(w => {
        if (!w.lastPatrolTime) w.lastPatrolTime = now;
        if (!w.nextCastTime) w.nextCastTime = 0;

        if (w.x === player.x && w.y === player.y) {
            if (!w.isBurst && now >= (w.nextBurstTime || 0)) {
                w.state = 'channeling';
                w.isBurst = true;
                w.channelEndTime = now + WITCH_CHANNEL_MS;
                return;
            }
        }

        const dist = Math.hypot(player.x - w.x, player.y - w.y);
        const inBox12x12 = Math.abs(player.x - w.x) <= 6 && Math.abs(player.y - w.y) <= 6;
        const canSee = !isPlayerHidden && inBox12x12 && hasLineOfSight(w.x, w.y, player.x, player.y);

        if (w.state === 'channeling') {
            if (now >= w.channelEndTime) {
                w.state = 'idle';
                w.nextCastTime = now + WITCH_COOLDOWN_MS;
                w.lastPatrolTime = now;

                if (w.isBurst) {
                    w.isBurst = false;
                    w.nextBurstTime = now + WITCH_COOLDOWN_MS;

                    for (let i = 0; i < 8; i++) {
                        const angle = (i * 2 * Math.PI) / 8;
                        const dirX = Math.cos(angle);
                        const dirY = Math.sin(angle);

                        currentLevel.potions.push({
                            x: w.x + dirX * 0.6,
                            y: w.y + dirY * 0.6,
                            dirX: dirX,
                            dirY: dirY,
                            angle: angle
                        });
                    }
                } else {
                    const currentDist = Math.hypot(player.x - w.x, player.y - w.y) || 1;
                    currentLevel.potions.push({
                        x: w.x,
                        y: w.y,
                        dirX: (player.x - w.x) / currentDist,
                        dirY: (player.y - w.y) / currentDist,
                        angle: 0
                    });
                }
            }
            return;
        }

        if (canSee && now >= w.nextCastTime) {
            w.state = 'channeling';
            w.channelEndTime = now + WITCH_CHANNEL_MS;
            w.isBurst = Math.random() < WITCH_BURST_CHANCE;
            return;
        }

        if (w.stepStartTime && (now - w.stepStartTime < WITCH_MIN_STEP_DELAY)) {
            return;
        }

        let didKite = false;
        if (!isPlayerHidden && dist < 4) {
            const candidates = [
                { dx: 1, dy: 0 }, { dx: -1, dy: 0 },
                { dx: 0, dy: 1 }, { dx: 0, dy: -1 }
            ].sort((a, b) => {
                const distA = Math.hypot(player.x - (w.x + a.dx), player.y - (w.y + a.dy));
                const distB = Math.hypot(player.x - (w.x + b.dx), player.y - (w.y + b.dy));
                return distB - distA;
            });

            for (const c of candidates) {
                const tx = w.x + c.dx;
                const ty = w.y + c.dy;

                const isInside = ty >= 0 && ty < currentLevel.rows && tx >= 0 && tx < currentLevel.cols;
                const isFloor = isInside && currentLevel.map[ty] && currentLevel.map[ty][tx] === 0;
                const isFarther = Math.hypot(player.x - tx, player.y - ty) > dist;

                if (isFloor && isFarther) {
                    w.fromX = w.x;
                    w.fromY = w.y;
                    w.x = tx;
                    w.y = ty;
                    w.stepStartTime = now;
                    didKite = true;
                    break;
                }
            }
        }

        if (!didKite && (now - w.lastPatrolTime >= WITCH_PATROL_INTERVAL)) {
            w.lastPatrolTime = now;

            const dirs = [
                { dx: 1, dy: 0 }, { dx: -1, dy: 0 },
                { dx: 0, dy: 1 }, { dx: 0, dy: -1 }
            ].sort(() => Math.random() - 0.5);

            for (const d of dirs) {
                const tx = w.x + d.dx;
                const ty = w.y + d.dy;

                const inZone = Math.abs(tx - w.spawnX) <= 1 && Math.abs(ty - w.spawnY) <= 1;
                const isInside = ty >= 0 && ty < currentLevel.rows && tx >= 0 && tx < currentLevel.cols;
                const isFloor = isInside && currentLevel.map[ty] && currentLevel.map[ty][tx] === 0;

                if (inZone && isFloor) {
                    w.fromX = w.x;
                    w.fromY = w.y;
                    w.x = tx;
                    w.y = ty;
                    w.stepStartTime = now;
                    break;
                }
            }
        }
    });
}

// IA DE LA CHAUVE-SOURIS 🦇
function updateBats(now) {
    if (!currentLevel || !gameStarted || isGameOver || hasWon || !currentLevel.bats) return;

    const BAT_STEP_MS = 500;

    const isFree = (tx, ty) => {
        return ty >= 0 && ty < currentLevel.rows &&
               tx >= 0 && tx < currentLevel.cols &&
               currentLevel.map[ty] && currentLevel.map[ty][tx] === 0;
    };

    currentLevel.bats.forEach(bat => {
        if (!bat.lastStepTime) bat.lastStepTime = now;
        if (now - bat.lastStepTime < BAT_STEP_MS) return;
        bat.lastStepTime = now;

        let dx = bat.dirX;
        let dy = bat.dirY;

        const canX = isFree(bat.x + dx, bat.y);
        const canY = isFree(bat.x, bat.y + dy);
        const canDiag = isFree(bat.x + dx, bat.y + dy);

        if (canDiag && (canX || canY)) {
            // Continue en diagonale
        } else if (!canX && canY && isFree(bat.x - dx, bat.y + dy)) {
            dx = -dx;
        } else if (canX && !canY && isFree(bat.x + dx, bat.y - dy)) {
            dy = -dy;
        } else {
            if (isFree(bat.x - dx, bat.y - dy)) {
                dx = -dx;
                dy = -dy;
            } else if (isFree(bat.x - dx, bat.y + dy)) {
                dx = -dx;
            } else if (isFree(bat.x + dx, bat.y - dy)) {
                dy = -dy;
            } else {
                return;
            }
        }

        bat.dirX = dx;
        bat.dirY = dy;
        bat.fromX = bat.x;
        bat.fromY = bat.y;
        bat.x += dx;
        bat.y += dy;
        bat.stepStartTime = now;

        if (bat.x === currentLevel.player.x && bat.y === currentLevel.player.y) {
            triggerGameOver("Une chauve-souris 🦇 t'a percuté en plein vol !", "bat");
        }
    });
}
// =========================================================================
// IA DU CRÂNE ERRANT 💀 & DE LA TÊTE DE MORT ☠️ (8 DIRECTIONS + COLLECTE D'OS)
// =========================================================================
function updateSkullsAndBones(now) {
    if (!currentLevel || !gameStarted || isGameOver || hasWon) return;

    // --- CONSTANTES D'ÉQUILIBRAGE ---
    const SKULL_WANDER_STEP_MS = 850;           // Vitesse d'errance du Crâne 💀
    const SKULL_HUNT_BONE_STEP_MS = 300;        // Vitesse accélérée vers un os activé 🦴
    const DEATH_HEAD_STEP_MS = 750;             // Vitesse de déplacement de la Tête de Mort ☠️
    const DEATH_HEAD_ATTACK_INTERVAL_MS = 1700; // Explosion d'os
    const DEATH_HEAD_CHARGE_MS = 350;           // Télégraphe visuel avant le tir en croix X
    const BONE_PROJECTILE_SPEED = 10;            // Vitesse des 4 os projetés en diagonale

    const dt = Math.min((now - (currentLevel._lastSkullTick || now)) / 1000, 0.05);
    currentLevel._lastSkullTick = now;

    const player = currentLevel.player;
    if (!currentLevel.skulls) currentLevel.skulls = [];
    if (!currentLevel.bones) currentLevel.bones = [];
    if (!currentLevel.boneProjectiles) currentLevel.boneProjectiles = [];

    const DIRS_8 = [
        { dx: 0, dy: -1 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 }, { dx: 1, dy: 0 },
        { dx: -1, dy: -1 }, { dx: 1, dy: -1 }, { dx: -1, dy: 1 }, { dx: 1, dy: 1 }
    ];

    // Vérifie si une case est praticable (ni mur 1, ni tombe 2, ni boss 3, ni porte, ni autre crâne)
    const isTileFreeForSkull = (tx, ty, selfSkull) => {
        if (ty < 0 || ty >= currentLevel.rows || tx < 0 || tx >= currentLevel.cols) return false;
        if (currentLevel.map[ty][tx] !== 0) return false;
        if (currentLevel.exit && tx === currentLevel.exit.x && ty === currentLevel.exit.y) return false;
        if (currentLevel.miniTrolls && currentLevel.miniTrolls.some(mt => mt.x === tx && mt.y === ty)) return false;
        if (currentLevel.skulls.some(other => other !== selfSkull && other.x === tx && other.y === ty)) return false;
        return true;
    };

    // Repousse le joueur d'1 case sans blessure murale ni Game Over (contact Crâne 💀)
    const pushPlayerOneTile = (fromX, fromY) => {
        let pushX = Math.sign(player.x - fromX);
        let pushY = Math.sign(player.y - fromY);
        if (pushX === 0 && pushY === 0) pushY = 1;

        const candidates = [
            { dx: pushX, dy: pushY },
            { dx: pushX, dy: 0 },
            { dx: 0, dy: pushY },
            { dx: -pushY, dy: pushX },
            { dx: pushY, dy: -pushX }
        ].filter(d => d.dx !== 0 || d.dy !== 0);

        for (const d of candidates) {
            const nx = player.x + d.dx;
            const ny = player.y + d.dy;
            const tile = currentLevel.map[ny] && currentLevel.map[ny][nx];
            const hasSkull = currentLevel.skulls.some(s => s.x === nx && s.y === ny);
            const hasMini = currentLevel.miniTrolls && currentLevel.miniTrolls.some(mt => mt.x === nx && mt.y === ny);

            if (tile === 0 && !hasSkull && !hasMini) {
                player.fromX = player.x;
                player.fromY = player.y;
                player.x = nx;
                player.y = ny;
                player.moveStartTime = now;

                // Alerte l'araignée la plus proche si le joueur atterrit sur une toile 🕸️
                const landedOnWeb = currentLevel.slowTiles && currentLevel.slowTiles.some(t => t.x === nx && t.y === ny);
                if (landedOnWeb && currentLevel.spiders && currentLevel.spiders.length > 0) {
                    let closestSpider = null;
                    let minDistance = Infinity;

                    currentLevel.spiders.forEach(sp => {
                        const dist = Math.hypot(sp.x - nx, sp.y - ny);
                        if (dist < minDistance) {
                            minDistance = dist;
                            closestSpider = sp;
                        }
                    });

                    if (closestSpider) {
                        closestSpider.state = 'investigating';
                        closestSpider.targetWebX = nx;
                        closestSpider.targetWebY = ny;
                        closestSpider.targetX = nx;
                        closestSpider.targetY = ny;
                    }
                }
                return;
            }
        }
    };

    // Vérifie par BFS si un crâne peut atteindre un os dans sa salle fermée
    const canSkullReachBone = (skull, bone) => {
        const visited = new Set([`${skull.x},${skull.y}`]);
        const queue = [{ x: skull.x, y: skull.y }];

        while (queue.length > 0) {
            const curr = queue.shift();
            if (curr.x === bone.x && curr.y === bone.y) return true;

            for (const d of DIRS_8) {
                const nx = curr.x + d.dx;
                const ny = curr.y + d.dy;
                if (ny < 0 || ny >= currentLevel.rows || nx < 0 || nx >= currentLevel.cols) continue;
                if (currentLevel.map[ny][nx] !== 0) continue;

                const key = `${nx},${ny}`;
                if (!visited.has(key)) {
                    visited.add(key);
                    queue.push({ x: nx, y: ny });
                }
            }
        }
        return false;
    };

    // --- A. DÉCLENCHEMENT DES OS AU SOL 🦴 PAR LE JOUEUR ---
    currentLevel.bones.forEach(bone => {
        if (bone.collected) return;

        if (!bone.triggered && player.x === bone.x && player.y === bone.y) {
            bone.triggered = true;

            // Assigne cet os en cible prioritaire au Crâne le plus proche dans la même salle
            let bestSkull = null;
            let bestDist = Infinity;

            currentLevel.skulls.forEach(s => {
                if (s.isTransformed) return;
                if (s.targetBone && !s.targetBone.collected) return;
                if (!canSkullReachBone(s, bone)) return;

                const d = Math.hypot(bone.x - s.x, bone.y - s.y);
                if (d < bestDist) {
                    bestDist = d;
                    bestSkull = s;
                }
            });

            if (bestSkull) {
                bestSkull.targetBone = bone;
            }
        }
    });

    // --- B. DÉPLACEMENT & COMPORTEMENT DES CRÂNES 💀 / TÊTES DE MORT ☠️ ---
    currentLevel.skulls.forEach(s => {
        // Collision permanente avec le joueur (repousse uniquement, même transformé en ☠️)
        if (s.x === player.x && s.y === player.y) {
            pushPlayerOneTile(s.fromX, s.fromY);
        }

        // Phase 2 : Gestion de la charge et du tir en croix diagonale (X) de la Tête de Mort ☠️
        if (s.isTransformed) {
            if (!s.lastAttackTime) s.lastAttackTime = now;

            if (s.chargeEnd > 0) {
                if (now >= s.chargeEnd) {
                    s.chargeEnd = 0;
                    s.lastAttackTime = now;

                    // Projette 4 os simultanément dans les 4 diagonales
                    const diags = [
                        { dx: -1, dy: -1 },
                        { dx: 1, dy: -1 },
                        { dx: -1, dy: 1 },
                        { dx: 1, dy: 1 }
                    ];
                    diags.forEach(d => {
                        const norm = Math.SQRT1_2;
                        currentLevel.boneProjectiles.push({
                            x: s.x,
                            y: s.y,
                            dirX: d.dx * norm,
                            dirY: d.dy * norm,
                            angle: Math.atan2(d.dy, d.dx)
                        });
                    });
                }
            } else if (now - s.lastAttackTime >= DEATH_HEAD_ATTACK_INTERVAL_MS) {
                // Déclenche le télégraphe de charge uniquement si le joueur est à portée dans la salle
                const distToPlayer = Math.hypot(player.x - s.x, player.y - s.y);
                if (distToPlayer <= 12 && hasLineOfSight(s.x, s.y, player.x, player.y)) {
                    s.chargeEnd = now + DEATH_HEAD_CHARGE_MS;
                } else {
                    s.lastAttackTime = now - DEATH_HEAD_ATTACK_INTERVAL_MS + 400;
                }
            }
        }

        // Cadence de déplacement selon l'état
        const hasActiveTarget = !s.isTransformed && s.targetBone && !s.targetBone.collected;
        const stepDelay = s.isTransformed
            ? DEATH_HEAD_STEP_MS
            : (hasActiveTarget ? SKULL_HUNT_BONE_STEP_MS : SKULL_WANDER_STEP_MS);

        if (!s.lastMoveTime) s.lastMoveTime = now - Math.floor(Math.random() * stepDelay);
        if (now - s.lastMoveTime < stepDelay) return;
        s.lastMoveTime = now;

        // Liste des cases voisines valides (Roi aux échecs — 8 directions)
        const validMoves = [];
        for (const d of DIRS_8) {
            const nx = s.x + d.dx;
            const ny = s.y + d.dy;
            if (isTileFreeForSkull(nx, ny, s)) {
                validMoves.push({ x: nx, y: ny });
            }
        }

        if (validMoves.length === 0) return;

        let chosen = null;

        if (!s.isTransformed && hasActiveTarget) {
            // Fonce en ligne droite/diagonale (distance de Chebyshev) vers l'os verrouillé
            validMoves.sort((a, b) => {
                const distA = Math.max(Math.abs(s.targetBone.x - a.x), Math.abs(s.targetBone.y - a.y));
                const distB = Math.max(Math.abs(s.targetBone.x - b.x), Math.abs(s.targetBone.y - b.y));
                return distA - distB;
            });
            chosen = validMoves[0];
        } else if (s.isTransformed && hasLineOfSight(s.x, s.y, player.x, player.y) && Math.random() < 0.65) {
            // Tête de Mort ☠️ : tend légèrement vers le joueur tout en gardant un déplacement erratique
            validMoves.sort((a, b) => {
                const distA = Math.hypot(player.x - a.x, player.y - a.y);
                const distB = Math.hypot(player.x - b.x, player.y - b.y);
                return distA - distB;
            });
            chosen = validMoves[0];
        } else {
            // Errance aléatoire dans les 8 directions
            chosen = validMoves[Math.floor(Math.random() * validMoves.length)];
        }

        if (chosen) {
            const prevX = s.x;
            const prevY = s.y;
            s.fromX = prevX;
            s.fromY = prevY;
            s.x = chosen.x;
            s.y = chosen.y;
            s.moveStartTime = now;

            // Vérifie le contact ou le croisement avec le joueur après le pas (repousse uniquement, même transformé en ☠️)
            if (s.x === player.x && s.y === player.y) {
                pushPlayerOneTile(prevX, prevY);
            }

            // Phase 1 : Collecte d'un os au sol 🦴
            if (!s.isTransformed) {
                const steppedBone = currentLevel.bones.find(b => !b.collected && b.x === s.x && b.y === s.y);
                if (steppedBone) {
                    steppedBone.collected = true;
                    s.bonesCollected = (s.bonesCollected || 0) + 1;
                    if (s.targetBone === steppedBone) {
                        s.targetBone = null;
                    }

                    // Fusion définitive en Tête de Mort ☠️ dès 2 os collectés
                    if (s.bonesCollected >= 2) {
                        s.isTransformed = true;
                        s.targetBone = null;
                        s.lastAttackTime = now;
                    }
                }
            }
        }
    });

    // --- C. VOL DES PROJECTILES D'OS EN DIAGONALE 🦴 ---
    if (currentLevel.boneProjectiles.length > 0) {
        const keptProjectiles = [];
        currentLevel.boneProjectiles.forEach(bp => {
            bp.x += bp.dirX * BONE_PROJECTILE_SPEED * dt;
            bp.y += bp.dirY * BONE_PROJECTILE_SPEED * dt;
            bp.angle = (bp.angle || 0) + dt * 14;

            const gx = Math.round(bp.x);
            const gy = Math.round(bp.y);
            const tile = currentLevel.map[gy] && currentLevel.map[gy][gx];

            // Les Pierres Tombales (2) laissent passer les os ; seuls les murs (1) et le Boss (3) les bloquent
            if (tile === undefined || tile === 1 || tile === 3) return;

            if (Math.hypot(bp.x - player.x, bp.y - player.y) < 0.55) {
                triggerGameOver("Tu as été transpercé par un os maudit 🦴 !", "skull");
                return;
            }

            keptProjectiles.push(bp);
        });
        currentLevel.boneProjectiles = keptProjectiles;
    }
}

// --- player.js ---
/* ==========================================================================
   3. PLAYER.JS — DÉPLACEMENTS, INTERACTIONS, CHECKPOINT & FIN DE PARTIE
   ========================================================================== */

function movePlayer(dx, dy) {
    if (!gameStarted || isGameOver || isDying || hasWon || !currentLevel) return;
    const now = Date.now();

    const onSlowTile = currentLevel.slowTiles && currentLevel.slowTiles.some(t => t.x === currentLevel.player.x && t.y === currentLevel.player.y);
    const isKnockbackSlowed = (currentLevel.player.slowDebuffEndTime || 0) > now;
    const requiredDelay = isKnockbackSlowed ? 650 : (onSlowTile ? 500 : (currentLevel.player.pumpkinPowerTime > 0 ? 333 : 0));

    if (requiredDelay > 0 && (now - currentLevel.player.moveStartTime < requiredDelay)) {
        return;
    }

    currentLevel.player.fromX = currentLevel.player.x;
    currentLevel.player.fromY = currentLevel.player.y;
    currentLevel.player.moveStartTime = now;

    let newX = currentLevel.player.x + dx;
    let newY = currentLevel.player.y + dy;

    // Bloque si Mur (1), Pierre Tombale (2) ou Troll (3)
    if (currentLevel.map[newY] === undefined || currentLevel.map[newY][newX] !== 0) return;

    currentLevel.player.x = newX;
    currentLevel.player.y = newY;

    // Validation du Checkpoint (usage unique : sauvegarde l'état puis supprime le drapeau)
    if (currentLevel.checkpoints && currentLevel.checkpoints.length > 0) {
        const cpIndex = currentLevel.checkpoints.findIndex(cp => !cp.activated && newX === cp.x && newY === cp.y);
        if (cpIndex !== -1) {
            // Consomme et retire immédiatement le checkpoint pour que le drapeau disparaisse
            currentLevel.checkpoints.splice(cpIndex, 1);

            currentLevel.lastCheckpoint = {
                x: newX,
                y: newY,
                map: JSON.parse(JSON.stringify(currentLevel.map)),
                checkpoints: JSON.parse(JSON.stringify(currentLevel.checkpoints)),
                coins: JSON.parse(JSON.stringify(currentLevel.coins || [])),
                keys: JSON.parse(JSON.stringify(currentLevel.keys || [])),
                garlics: JSON.parse(JSON.stringify(currentLevel.garlics || [])),
                pumpkins: JSON.parse(JSON.stringify(currentLevel.pumpkins || [])),
                garlicPowerTime: currentLevel.player.garlicPowerTime || 0,
                pumpkinPowerTime: currentLevel.player.pumpkinPowerTime || 0,
                vampires: JSON.parse(JSON.stringify(currentLevel.vampires || [])),
                vampiresAlive: (currentLevel.vampires || []).map(v => v.alive),
                zombies: JSON.parse(JSON.stringify(currentLevel.zombies || [])),
                witches: JSON.parse(JSON.stringify(currentLevel.witches || [])),
                spiders: JSON.parse(JSON.stringify(currentLevel.spiders || [])),
                bats: JSON.parse(JSON.stringify(currentLevel.bats || [])),
                trolls: JSON.parse(JSON.stringify(currentLevel.trolls || [])),
                tombstones: JSON.parse(JSON.stringify(currentLevel.tombstones || [])),
                bows: JSON.parse(JSON.stringify(currentLevel.bows || [])),
                skulls: JSON.parse(JSON.stringify(currentLevel.skulls || [])),
                bones: JSON.parse(JSON.stringify(currentLevel.bones || []))
            };
            if (typeof SaveManager !== 'undefined') {
                SaveManager.saveCheckpoint({ type: 'checkpoint', ...currentLevel.lastCheckpoint });
            }
        }
    }

    // 1. Alerte UNIQUEMENT l'araignée la plus proche de la toile 🕸️
    const steppedOnWeb = currentLevel.slowTiles && currentLevel.slowTiles.some(t => t.x === newX && t.y === newY);
    if (steppedOnWeb && currentLevel.spiders && currentLevel.spiders.length > 0) {
        let closestSpider = null;
        let minDistance = Infinity;

        currentLevel.spiders.forEach(s => {
            const dist = Math.hypot(s.x - newX, s.y - newY);
            if (dist < minDistance) {
                minDistance = dist;
                closestSpider = s;
            }
        });

        if (closestSpider) {
            closestSpider.state = 'investigating';
            closestSpider.targetWebX = newX;
            closestSpider.targetWebY = newY;
            closestSpider.targetX = newX;
            closestSpider.targetY = newY;
        }
    }

    // 2. Collision si le joueur fonce directement sur une araignée
    if (currentLevel.spiders && currentLevel.spiders.length > 0) {
        const hitSpider = currentLevel.spiders.some(s => s.x === newX && s.y === newY);
        if (hitSpider) {
            triggerGameOver("Tu as foncé droit sur une araignée 🕷️ !", "spider");
            render();
            return;
        }
    }

    // Bloque le passage si la case visée est un émetteur laser
    const hitCannon = currentLevel.cannons && currentLevel.cannons.some(c => c.x === newX && c.y === newY);
    if (hitCannon) return;

    // Collecte Citrouille 🎃
    currentLevel.pumpkins.forEach(p => {
        if (!p.collected && newX === p.x && newY === p.y) {
            p.collected = true;
            currentLevel.player.pumpkinPowerTime = 10;
        }
    });

    // Collision directe Zombie
    const hitZombie = currentLevel.zombies.some(z => z.x === newX && z.y === newY);
    if (hitZombie) {
        triggerGameOver("Tu as foncé droit sur un zombie 🧟‍♂️ !", "zombie");
        render();
        return;
    }

    // Gestion de la téléportation en premier
    handleTeleport(currentLevel.player.x, currentLevel.player.y);
    // Synchronise les coordonnées si un téléporteur a déplacé le joueur
    newX = currentLevel.player.x;
    newY = currentLevel.player.y;

    // Réveil immédiat de tous les vampires qui ont une ligne de vue dégagée
    currentLevel.vampires.forEach(v => {
        if (!v.alive) return;
        if (hasLineOfSight(v.x, v.y, currentLevel.player.x, currentLevel.player.y)) {
            v.chasing = true;
            v.lastSeenX = currentLevel.player.x;
            v.lastSeenY = currentLevel.player.y;
            v.alertTimer = 3;
        }
    });

    // Réveil immédiat des zombies si non déguisé
    if (currentLevel.player.pumpkinPowerTime <= 0) {
        currentLevel.zombies.forEach(z => {
            if (hasLineOfSight(z.x, z.y, currentLevel.player.x, currentLevel.player.y)) {
                z.state = 'chasing';
                z.lastSeenX = currentLevel.player.x;
                z.lastSeenY = currentLevel.player.y;
                z.chaseEndTime = Date.now() + 4000;
            }
        });
    }

    // Collecte Pièces
    currentLevel.coins.forEach(c => {
        if (!c.collected && newX === c.x && newY === c.y) {
            c.collected = true;
            updateStatsUI();
        }
    });

    // Collecte Clés
    currentLevel.keys.forEach(k => {
        if (!k.collected && newX === k.x && newY === k.y) {
            k.collected = true;
            updateStatsUI();
        }
    });

    // Collecte Ail 🧄
    currentLevel.garlics.forEach(g => {
        if (!g.collected && newX === g.x && newY === g.y) {
            g.collected = true;
            currentLevel.player.garlicPowerTime = 6;
            updateStatsUI();
        }
    });

    // Collision Flammes
    if (currentLevel.trapsActive) {
        const hitTrap = currentLevel.traps.some(t => t.x === newX && t.y === newY);
        if (hitTrap) {
            triggerGameOver("Aïe ! Tu as marché dans les flammes !");
            render();
            return;
        }
    }

    // Collision avec une flaque d'acide toxique au sol
    if (currentLevel.acidPuddles) {
        const hitPuddle = currentLevel.acidPuddles.some(p => p.x === newX && p.y === newY);
        if (hitPuddle) {
            triggerGameOver("Aïe ! Tu as marché dans une flaque d'acide toxique 🧪 !", "witch");
            render();
            return;
        }
    }

    // Collision Fantômes
    const hitGhost = currentLevel.ghosts.some(m => m.x === newX && m.y === newY);
    if (hitGhost) {
        triggerGameOver("Un fantôme t'a barré la route !", "ghost");
        render();
        return;
    }

    // Collision Chauves-souris 🦇
    if (currentLevel.bats) {
        const hitBat = currentLevel.bats.some(b => b.x === newX && b.y === newY);
        if (hitBat) {
            triggerGameOver("Tu as foncé dans une chauve-souris 🦇 !", "bat");
            render();
            return;
        }
    }

    // Collision Crânes Errants 💀 & Têtes de Mort ☠️ (repousse uniquement, même transformé en ☠️)
    if (currentLevel.skulls) {
        const hitSkull = currentLevel.skulls.find(s => s.x === newX && s.y === newY);
        if (hitSkull) {
            const backX = currentLevel.player.fromX;
            const backY = currentLevel.player.fromY;
            if (currentLevel.map[backY] && currentLevel.map[backY][backX] === 0) {
                currentLevel.player.x = backX;
                currentLevel.player.y = backY;
            }
        }
    }

    // Collision Vampires
    currentLevel.vampires.forEach(v => {
        if (v.alive && v.x === newX && v.y === newY) {
            if (currentLevel.player.garlicPowerTime > 0) {
                v.alive = false;
                if (typeof SaveManager !== 'undefined') SaveManager.recordStat('vampiresKilled', 1);
            } else {
                triggerGameOver("Un vampire t'a mordu !", "vampire");
            }
        }
    });

    // Collision Lasers
    const hitBomb = currentLevel.bombs.some(b => Math.hypot(b.x - newX, b.y - newY) < 0.55);
    if (hitBomb) {
        triggerGameOver("Zzzap ! Tu as percuté un rayon laser !");
        render();
        return;
    }

    // Arrivée Porte 🚪 (verrouillée tant qu'il reste des clés OU un Troll vivant)
    if (newX === currentLevel.exit.x && newY === currentLevel.exit.y) {
        const remainingKeys = currentLevel.keys.filter(k => !k.collected).length;
        const aliveTroll = currentLevel.trolls && currentLevel.trolls.some(t => t.alive);

        if (remainingKeys > 0 || aliveTroll) {
            // Garde le joueur devant la porte verrouillée sans le téléporter au départ
            currentLevel.player.x = currentLevel.player.fromX;
            currentLevel.player.y = currentLevel.player.fromY;

            if (aliveTroll && remainingKeys > 0) {
                overlayMsg.textContent = `La porte est verrouillée ! Élimine d'abord le Troll 🧌 et trouve les ${remainingKeys} clé(s) manquante(s) 🔑 !`;
            } else if (aliveTroll) {
                overlayMsg.textContent = "La porte est verrouillée ! Tu dois d'abord vaincre le Troll 🧌 !";
            } else {
                overlayMsg.textContent = `La porte est verrouillée ! Trouve d'abord les ${remainingKeys} clé(s) manquante(s) 🔑 !`;
            }
            overlayTitle.textContent = "🔒 Porte Verrouillée";
            overlayTitle.style.color = "#ffaa00";
            overlayBtnReplay.textContent = "Continuer";
            overlayBtnNext.style.display = "none";
            overlay.style.display = "flex";
            render();
            return;
        } else {
            triggerVictory();
        }
    }

    render();
}

function handleTeleport(px, py) {
    const now = Date.now();
    if (now - currentLevel.lastTpTime < 25) return;

    const triggerTpEffect = (destX, destY) => {
        currentLevel.player.x = destX;
        currentLevel.player.y = destY;
        currentLevel.player.fromX = destX;
        currentLevel.player.fromY = destY;
        currentLevel.lastTpTime = now;

        currentLevel.tpEffect = {
            fromX: px,
            fromY: py,
            toX: destX,
            toY: destY,
            startTime: now,
            duration: 850
        };
    };

    for (const [id, points] of Object.entries(currentLevel.teleporters)) {
        if (Array.isArray(points) && points.length >= 2) {
            const p0 = points[0];
            const p1 = points[1];

            if (px === p0.x && py === p0.y) {
                triggerTpEffect(p1.x, p1.y);
                return;
            } else if (px === p1.x && py === p1.y) {
                triggerTpEffect(p0.x, p0.y);
                return;
            }
        }
    }

    for (const [id, pair] of Object.entries(currentLevel.teleporters)) {
        if (pair && pair.in && pair.out) {
            if (px === pair.in.x && py === pair.in.y) {
                triggerTpEffect(pair.out.x, pair.out.y);
                return;
            }
        }
    }
}

function triggerGameOver(msg, deathType = 'default') {
    if (isGameOver || isDying) return;
    isDying = true;

    // Laisse 220 ms au monstre pour terminer son glissement visuel jusqu'à la case du joueur
    setTimeout(() => {
        isDying = false;
        isGameOver = true;
        if (typeof SaveManager !== 'undefined') {
            SaveManager.recordStat('deaths', 1);
        }

        // Force l'alignement exact de toutes les entités sur leur case finale
        if (currentLevel) {
            const snapList = (arr) => {
                if (!arr) return;
                arr.forEach(e => {
                    e.fromX = e.x;
                    e.fromY = e.y;
                    e.stepStartTime = 0;
                    e.moveStartTime = 0;
                });
            };
            snapList(currentLevel.ghosts);
            snapList(currentLevel.vampires);
            snapList(currentLevel.zombies);
            snapList(currentLevel.spiders);
            snapList(currentLevel.bats);
            snapList(currentLevel.miniTrolls);
            snapList(currentLevel.skulls);
        }

        render();

        if (window.ScreamerModule) {
            window.ScreamerModule.trigger(deathType, 1000);
        }

        if (overlayTitle) {
            overlayTitle.textContent = "💀 Game Over !";
            overlayTitle.style.color = "#ff4444";
        }
        if (overlayMsg) overlayMsg.textContent = msg;

        if (overlayBtnReplay) {
            if (currentLevel && currentLevel.bossPhaseCheckpoint) {
                overlayBtnReplay.textContent = "Reprendre la Phase du Boss 🧌";
            } else if (currentLevel && currentLevel.lastCheckpoint) {
                overlayBtnReplay.textContent = "Reprendre au Checkpoint 🏳️";
            } else {
                overlayBtnReplay.textContent = "Réessayer";
            }
        }

        if (overlayBtnNext) overlayBtnNext.style.display = "none";
        if (overlay) overlay.style.display = "flex";
    }, 220);
}

function triggerVictory() {
    hasWon = true;
    if (overlayTitle) {
        overlayTitle.textContent = "🎉 Niveau Terminé !";
        overlayTitle.style.color = "#28a745";
    }
    if (typeof SaveManager !== 'undefined') {
        const currentCoins = levelCoinHistory[currentLevelIndex] || {
            got: currentLevel.coins.filter(c => c.collected).length,
            total: currentLevel.coins.length
        };
        SaveManager.completeLevel(currentLevelIndex, currentCoins);
    }

    let cumulativeGot = 0;
    let cumulativeTotal = 0;
    for (let i = 0; i <= currentLevelIndex; i++) {
        if (levelCoinHistory[i]) {
            cumulativeGot += levelCoinHistory[i].got;
            cumulativeTotal += levelCoinHistory[i].total;
        }
    }
    const bonusText = cumulativeTotal > 0 ? ` (Pièces : ${cumulativeGot}/${cumulativeTotal})` : "";

    if (currentLevelIndex < window.LEVELS.length - 1) {
        if (overlayMsg) overlayMsg.textContent = `Bravo, tu as franchi la porte du ${currentLevel.name} !${bonusText}`;
        if (overlayBtnReplay) overlayBtnReplay.textContent = "Rejouer";
        if (overlayBtnNext) overlayBtnNext.style.display = "inline-block";
    } else {
        const coinPercentage = cumulativeTotal > 0 ? Math.round((cumulativeGot / cumulativeTotal) * 100) : 100;
        const missingCoins = Math.max(0, cumulativeTotal - cumulativeGot);

        const saveData = (typeof SaveManager !== 'undefined') ? SaveManager.getData() : null;
        const stats = (saveData && saveData.stats) ? saveData.stats : { deaths: 0, vampiresKilled: 0, monstersDefeated: 0 };
        const score = (typeof SaveManager !== 'undefined')
            ? SaveManager.getFinalScore()
            : { finalTime: 0, totalCoins: cumulativeGot, formattedTotalTime: '00:00', bonusSeconds: 0, formattedFinalTime: '00:00' };

        const pseudo = (window.chosenPseudo || "").trim();
        const hasValidPseudo = pseudo.length >= 3 && pseudo.length <= 20;

        const initialStatus = hasValidPseudo
            ? `⏳ Envoi automatique du score de ${pseudo}...`
            : (pseudo.length > 0
                ? "ℹ️ Pseudo trop court (3 car. min) — score non classé."
                : "ℹ️ Aucun pseudo renseigné — score non classé.");

        const rewardHTML = (window.SecretReward && typeof window.SecretReward.renderTierHTML === 'function')
            ? window.SecretReward.renderTierHTML(coinPercentage, missingCoins)
            : '';

        const leaderboardHTML = (window.Leaderboard && typeof window.Leaderboard.renderLeaderboardHTML === 'function')
            ? window.Leaderboard.renderLeaderboardHTML(initialStatus)
            : '';

        if (overlayMsg) {
            overlayMsg.innerHTML = `
                <div style="text-align:left;max-width:380px;width:100%;margin:0 auto;color:#e5e7eb;font-size:0.82rem;">
                    <div style="background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.14);border-radius:10px;padding:7px 10px;line-height:1.45;">
                        <div style="font-weight:700;color:#ff9e00;margin-bottom:4px;text-align:center;font-size:0.86rem;">📜 Bilan de l'expédition</div>
                        <div style="display:grid;grid-template-columns:1fr 1fr;gap:2px 8px;">
                            <div>⏱️ Brut : <strong>${score.formattedTotalTime}</strong></div>
                            <div>🪙 Bonus : <strong style="color:#4ade80;">-${score.bonusSeconds}s</strong></div>
                            <div>🏆 Final : <strong style="color:#ffd166;">${score.formattedFinalTime}</strong></div>
                            <div>💰 Pièces : <strong>${cumulativeGot}/${cumulativeTotal}</strong> (${coinPercentage}%)</div>
                            <div>💀 Morts : <strong>${stats.deaths}</strong></div>
                            <div>🧛 Vampires : <strong>${stats.vampiresKilled}</strong></div>
                        </div>
                    </div>
                    ${rewardHTML}
                    ${leaderboardHTML}
                </div>
            `;
        }

        // Envoi automatique du score ou simple chargement du Top 10
        if (window.Leaderboard) {
            if (hasValidPseudo) {
                window.Leaderboard.submitScore(pseudo, score)
                    .then((updatedTop) => {
                        window.Leaderboard.setStatus("✅ Score enregistré !", "success");
                        window.Leaderboard.updateListUI(updatedTop);
                    })
                    .catch((err) => {
                        window.Leaderboard.setStatus(`⚠️ ${err.message || "Envoi impossible."}`, "error");
                        window.Leaderboard.fetchTop10()
                            .then((topList) => window.Leaderboard.updateListUI(topList))
                            .catch(() => {});
                    });
            } else {
                window.Leaderboard.setStatus(initialStatus, "info");
                window.Leaderboard.fetchTop10()
                    .then((topList) => window.Leaderboard.updateListUI(topList))
                    .catch(() => {
                        const listEl = document.getElementById('leaderboard-list');
                        if (listEl) {
                            listEl.innerHTML = `<div style="text-align:center;color:#f87171;padding:4px 0;">⚠️ Impossible de charger le classement.</div>`;
                        }
                    });
            }
        }

        if (overlayBtnReplay) overlayBtnReplay.textContent = "Recommencer le jeu";
        if (overlayBtnNext) overlayBtnNext.style.display = "none";
    }

    if (overlay) overlay.style.display = "flex";
}

function respawnAtCheckpoint() {
    if (!currentLevel || !currentLevel.lastCheckpoint) return;
    const snap = currentLevel.lastCheckpoint;
    const now = Date.now();

    // 1. Replacer le joueur et réinitialiser ses malus/bonus
    currentLevel.player.x = snap.x;
    currentLevel.player.y = snap.y;
    currentLevel.player.fromX = snap.x;
    currentLevel.player.fromY = snap.y;
    currentLevel.player.moveStartTime = now;
    currentLevel.player.garlicPowerTime = snap.garlicPowerTime || 0;
    currentLevel.player.pumpkinPowerTime = snap.pumpkinPowerTime || 0;
    currentLevel.player.slowDebuffEndTime = 0;
    currentLevel.player.wallHurtEndTime = 0;

    // 2. Restaurer la matrice et les objets
    if (snap.map) currentLevel.map = JSON.parse(JSON.stringify(snap.map));
    if (snap.checkpoints) currentLevel.checkpoints = JSON.parse(JSON.stringify(snap.checkpoints));
    if (snap.coins) currentLevel.coins = JSON.parse(JSON.stringify(snap.coins));
    if (snap.keys) currentLevel.keys = JSON.parse(JSON.stringify(snap.keys));
    if (snap.garlics) currentLevel.garlics = JSON.parse(JSON.stringify(snap.garlics));
    if (snap.pumpkins) currentLevel.pumpkins = JSON.parse(JSON.stringify(snap.pumpkins));
    if (snap.tombstones) currentLevel.tombstones = JSON.parse(JSON.stringify(snap.tombstones));
    if (snap.bones) currentLevel.bones = JSON.parse(JSON.stringify(snap.bones));

    if (snap.bows) {
        currentLevel.bows = JSON.parse(JSON.stringify(snap.bows));
        currentLevel.bows.forEach(b => { b.chargeStartTime = null; });
    }
    if (currentLevel.spiders) {
        currentLevel.spiders.forEach(s => {
            s.state = 'idle';
            s.x = s.spawnX;
            s.y = s.spawnY;
            s.fromX = s.spawnX;
            s.fromY = s.spawnY;
            s.targetX = s.spawnX;
            s.targetY = s.spawnY;
            s.targetWebX = null;
            s.targetWebY = null;
            s.stepStartTime = 0;
        });
    }

    // 3. Réinitialiser Vampires, Zombies et Sorcières à leur position d'origine (évite le spawn-kill)
    // tout en conservant les Vampires déjà éliminés avant le checkpoint
    const initialLevel = (typeof parseLevelMatrix === 'function' && window.LEVELS && window.LEVELS[currentLevelIndex])
        ? parseLevelMatrix(window.LEVELS[currentLevelIndex])
        : null;

    if (initialLevel) {
        currentLevel.vampires = initialLevel.vampires;
        currentLevel.vampires.forEach((v, idx) => {
            v.fromX = v.x;
            v.fromY = v.y;
            v.chasing = false;
            v.alertTimer = 0;
            v.stepStartTime = 0;

            if (Array.isArray(snap.vampiresAlive) && snap.vampiresAlive[idx] !== undefined) {
                v.alive = snap.vampiresAlive[idx];
            } else if (Array.isArray(snap.vampires) && snap.vampires[idx] !== undefined) {
                v.alive = snap.vampires[idx].alive;
            }
        });

        currentLevel.zombies = initialLevel.zombies;
        currentLevel.witches = initialLevel.witches;
    }
    if (snap.trolls) {
        currentLevel.trolls = JSON.parse(JSON.stringify(snap.trolls));
        currentLevel.trolls.forEach(t => {
            t.meleeChargeEnd = 0;
            t.chargedEnd = 0;
            t.chargedAim = null;
            t.dashChargeEnd = 0;
            t.dashAim = null;
            t.isDashing = false;
            t.stunEnd = 0;
            t.cooldownEnd = now + 1000;
            t.dyingEndTime = 0;
            t.dyingStartTime = 0;
        });
    }
    if (initialLevel) {
        currentLevel.vampires = initialLevel.vampires;
        currentLevel.vampires.forEach((v, idx) => {
            v.fromX = v.x;
            v.fromY = v.y;
            v.chasing = false;
            v.alertTimer = 0;
            v.stepStartTime = 0;

            if (Array.isArray(snap.vampiresAlive) && snap.vampiresAlive[idx] !== undefined) {
                v.alive = snap.vampiresAlive[idx];
            } else if (Array.isArray(snap.vampires) && snap.vampires[idx] !== undefined) {
                v.alive = snap.vampires[idx].alive;
            }
        });

        currentLevel.zombies = initialLevel.zombies;
        currentLevel.witches = initialLevel.witches;
        currentLevel.bats = initialLevel.bats;
        currentLevel.bats.forEach(b => {
            b.fromX = b.x;
            b.fromY = b.y;
            b.stepStartTime = 0;
            b.lastStepTime = 0;
        });
    }

    if (snap.skulls) {
        currentLevel.skulls = JSON.parse(JSON.stringify(snap.skulls));
        currentLevel.skulls.forEach(s => {
            s.fromX = s.x;
            s.fromY = s.y;
            s.moveStartTime = 0;
            s.targetBone = null;
            s.chargeEnd = 0;
        });
    }

    // 4. Nettoyer tous les projectiles et effets en cours
    currentLevel.potions = [];
    currentLevel.potionSplashes = [];
    currentLevel.acidPuddles = [];
    currentLevel.bombs = [];
    currentLevel.arrows = [];
    currentLevel.shockwaves = [];
    currentLevel.miniTrolls = [];
    currentLevel.boneProjectiles = [];
    currentLevel.tpEffect = null;

    // 5. Relancer la partie
    isGameOver = false;
    isDying = false;
    hasWon = false;

    updateStatsUI();
    if (overlay) overlay.style.display = "none";
    render();
}

// --- render.js ---
/* ==========================================================================
   4. RENDER.JS — MOTEUR GRAPHIQUE CANVAS & EFFETS VISUELS
   ========================================================================== */

function render() {
    if (!ctx || !currentLevel || cellSize <= 0) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const renderNow = Date.now();
    const dyingBoss = currentLevel.trolls && currentLevel.trolls.find(t => t.alive && t.dyingEndTime > renderNow);
    if (dyingBoss) {
        const totalDeathMs = (dyingBoss.dyingEndTime - dyingBoss.dyingStartTime) || 1500;
        const deathProgress = Math.min(1, Math.max(0, (renderNow - dyingBoss.dyingStartTime) / totalDeathMs));
        const shakeAmp = 5 * (1 - deathProgress);
        const shakeX = (Math.random() * 2 - 1) * shakeAmp;
        const shakeY = (Math.random() * 2 - 1) * shakeAmp;
        ctx.save();
        ctx.translate(shakeX, shakeY);
    }
    // --- PARAMÈTRE MODIFIABLE DE LA VUE ARÈNE BOSS ---
    const BOSS_ARENA_VIEW_SIZE = 20; // Zone affichée : 20×20 cases (colonnes 0 à 19, lignes 0 à 19)

    // 1. Détection actuelle du Boss Troll actif et verrouillage dans son arène
    const activeBoss = currentLevel.trolls && currentLevel.trolls.find(t => t.alive);
    let lockBossArena = false;

    if (activeBoss) {
        const bx = activeBoss.spawnX !== undefined ? activeBoss.spawnX : activeBoss.x;
        const by = activeBoss.spawnY !== undefined ? activeBoss.spawnY : activeBoss.y;
        const inArena = Math.abs(currentLevel.player.x - (bx + 0.5)) <= 9 &&
                        Math.abs(currentLevel.player.y - (by + 0.5)) <= 9 ;

        if (inArena) activeBoss.cameraLocked = true;
        if (activeBoss.cameraLocked || (currentLevel.cols <= 22 && currentLevel.rows <= 22)) {
            lockBossArena = true;
        }
    }

    const isLarge = currentLevel.cols >= 18 || currentLevel.rows >= 18;
    const useCamera = isLarge || lockBossArena;

    let minX = 0, maxX = currentLevel.cols - 1;
    let minY = 0, maxY = currentLevel.rows - 1;

    if (useCamera) {
        ctx.save();

        if (typeof window.cameraScale !== 'number') window.cameraScale = 1;

        let targetCamX = 0;
        let targetCamY = 0;
        let targetScale = 1;
        let camLerp = 0.12;

        if (lockBossArena && activeBoss) {
            // Origine fixée en haut à gauche de la matrice (0, 0) sur BOSS_ARENA_VIEW_SIZE × BOSS_ARENA_VIEW_SIZE cases
            targetCamX = 0;
            targetCamY = 0;
            targetScale = Math.min(
                canvas.width / (BOSS_ARENA_VIEW_SIZE * cellSize),
                canvas.height / (BOSS_ARENA_VIEW_SIZE * cellSize)
            );
            camLerp = 0.05; // Transition fluide vers la vue fixe de l'arène
        } else {
            // Caméra libre centrée sur le joueur
            const playerScreenTargetX = currentLevel.player.x * cellSize + cellSize / 2;
            const playerScreenTargetY = currentLevel.player.y * cellSize + cellSize / 2;
            targetCamX = Math.min(0, Math.max(canvas.width - currentLevel.cols * cellSize, canvas.width / 2 - playerScreenTargetX));
            targetCamY = Math.min(0, Math.max(canvas.height - currentLevel.rows * cellSize, canvas.height / 2 - playerScreenTargetY));
            targetScale = 1;

            const isJustTeleported = (Date.now() - (currentLevel.lastTpTime || 0)) < 600;
            camLerp = isJustTeleported ? 0.35 : 0.12;
        }

        // Interpolation fluide de la position et du zoom
        cameraX += (targetCamX - cameraX) * camLerp;
        cameraY += (targetCamY - cameraY) * camLerp;
        window.cameraScale += (targetScale - window.cameraScale) * camLerp;

        ctx.scale(window.cameraScale, window.cameraScale);
        ctx.translate(cameraX, cameraY);

        const viewW = canvas.width / window.cameraScale;
        const viewH = canvas.height / window.cameraScale;
        const MARGIN = 1;

        minX = Math.max(0, Math.floor((-cameraX) / cellSize) - MARGIN);
        maxX = Math.min(currentLevel.cols - 1, Math.ceil((-cameraX + viewW) / cellSize) + MARGIN);
        minY = Math.max(0, Math.floor((-cameraY) / cellSize) - MARGIN);
        maxY = Math.min(currentLevel.rows - 1, Math.ceil((-cameraY + viewH) / cellSize) + MARGIN);

        // Une fois la transition stabilisée en mode Boss, borne strictement l'affichage de 0 à BOSS_ARENA_VIEW_SIZE - 1
        if (lockBossArena && Math.abs(window.cameraScale - targetScale) < 0.01) {
            minX = 0;
            minY = 0;
            maxX = Math.min(currentLevel.cols - 1, BOSS_ARENA_VIEW_SIZE - 1);
            maxY = Math.min(currentLevel.rows - 1, BOSS_ARENA_VIEW_SIZE - 1);
        }
    }


    // Mémorise les bornes exactes de la caméra pour drawEmoji et drawPortal
    currentLevel.viewBounds = { minX, maxX, minY, maxY };

    // Fonction rapide pour savoir si un objet/monstre est dans le champ de la caméra
    const isVisible = (x, y) => (x >= minX && x <= maxX && y >= minY && y <= maxY);

    // 1. Fond et Murs
    for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
            const px = x * cellSize;
            const py = y * cellSize;

            if (currentLevel.map[y][x] === 1) {
                ctx.fillStyle = "#2c303c";
                ctx.fillRect(px, py, cellSize, cellSize);
                ctx.strokeStyle = "#1e222b";
                ctx.lineWidth = 1;
                ctx.strokeRect(px, py, cellSize, cellSize);
            } else {
                ctx.fillStyle = "#ffffff";
                ctx.fillRect(px, py, cellSize, cellSize);
                ctx.strokeStyle = "#e5e7eb";
                ctx.lineWidth = 0.5;
                ctx.strokeRect(px, py, cellSize, cellSize);
            }
        }
    }

    // 2. Émetteurs laser fixes (L) - Rendu Croix Rouge ➕
    currentLevel.cannons.forEach(c => {
        if (!isVisible(c.x, c.y)) return;
        const cx = c.x * cellSize + cellSize / 2;
        const cy = c.y * cellSize + cellSize / 2;
        const s = cellSize * 0.32;
        const t = Math.max(3, cellSize * 0.12);

        ctx.fillStyle = "#22252e";
        ctx.fillRect(c.x * cellSize + 2, c.y * cellSize + 2, cellSize - 4, cellSize - 4);

        ctx.fillStyle = "#ff1133";
        ctx.fillRect(cx - s, cy - t/2, s * 2, t);
        ctx.fillRect(cx - t/2, cy - s, t, s * 2);
    });

    // 3. Téléporteurs 🌀
    for (const [id, points] of Object.entries(currentLevel.teleporters)) {
        if (Array.isArray(points)) {
            points.forEach(p => drawPortal(p.x, p.y));
        } else if (points.in && points.out) {
            drawPortal(points.in.x, points.in.y);
            drawPortal(points.out.x, points.out.y);
        }
    }

    // 4. Flammes / Feu (X) - Actif: 🔥 / Inactif: Cendres
    currentLevel.traps.forEach(t => {
        if (!isVisible(t.x, t.y)) return;
        const tx = t.x * cellSize + cellSize / 2;
        const ty = t.y * cellSize + cellSize / 2;

        if (currentLevel.trapsActive) {
            drawEmoji(t.x, t.y, "🔥", 0.78);
        } else {
            ctx.fillStyle = "#555b6e";
            const r = Math.max(2, cellSize * 0.07);
            ctx.beginPath();
            ctx.arc(tx - cellSize * 0.18, ty + cellSize * 0.1, r, 0, Math.PI * 2);
            ctx.arc(tx, ty - cellSize * 0.05, r * 1.2, 0, Math.PI * 2);
            ctx.arc(tx + cellSize * 0.18, ty + cellSize * 0.1, r, 0, Math.PI * 2);
            ctx.fill();
        }
    });

    // 5. Pièces 🪙
    currentLevel.coins.forEach(c => {
        if (!c.collected) drawEmoji(c.x, c.y, "🪙", 0.68);
    });

    // 6. Clés 🔑
    currentLevel.keys.forEach(k => {
        if (!k.collected) drawEmoji(k.x, k.y, "🔑", 0.75);
    });

    // 7. Ail 🧄
    currentLevel.garlics.forEach(g => {
        if (!g.collected) drawEmoji(g.x, g.y, "🧄", 0.75);
    });

    // 8. Citrouilles 🎃 (au sol)
    const now = Date.now();
    const pumpkinFloat = Math.sin(now / 220) * (cellSize * 0.08);
    currentLevel.pumpkins.forEach(p => {
        if (!p.collected && isVisible(p.x, p.y)) {
            const cx = p.x * cellSize + cellSize / 2;
            const cy = p.y * cellSize + cellSize / 2 + pumpkinFloat;
            ctx.font = `${Math.floor(cellSize * 0.76)}px sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("🎃", cx, cy);
        }
    });

    // 9. Porte de sortie 🚪 / 🔒
    const hasRemainingKeys = currentLevel.keys.some(k => !k.collected);
    const hasAliveTroll = currentLevel.trolls && currentLevel.trolls.some(t => t.alive);
    const isDoorLocked = hasRemainingKeys || hasAliveTroll;
    drawEmoji(currentLevel.exit.x, currentLevel.exit.y, isDoorLocked ? "🔒" : "🚪", 0.78);

    // 10. Rayons Lasers en vol ➖
    currentLevel.bombs.forEach(b => {
        if (!isVisible(b.x, b.y)) return;
        const cx = b.x * cellSize + cellSize / 2;
        const cy = b.y * cellSize + cellSize / 2;
        const isHoriz = (b.dirX !== 0);

        ctx.fillStyle = "#ff1122";
        if (isHoriz) {
            const lw = cellSize * 0.75;
            const lh = Math.max(4, cellSize * 0.18);
            ctx.fillRect(cx - lw/2, cy - lh/2, lw, lh);
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(cx - lw/2 + 2, cy - lh/4, lw - 4, lh/2);
        } else {
            const lw = Math.max(4, cellSize * 0.18);
            const lh = cellSize * 0.75;
            ctx.fillRect(cx - lw/2, cy - lh/2, lw, lh);
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(cx - lw/4, cy - lh/2 + 2, lw/2, lh - 4);
        }
    });

    // 11. Fantômes 👻 (Glissement fluide 0.2s)
    const moveDuration = 200;
    currentLevel.ghosts.forEach(m => {
        if (!isVisible(m.x, m.y)) return;
        let currentX = m.x;
        let currentY = m.y;

        if (m.stepStartTime) {
            const elapsed = now - m.stepStartTime;
            if (elapsed < moveDuration) {
                const t = elapsed / moveDuration;
                currentX = m.fromX + (m.x - m.fromX) * t;
                currentY = m.fromY + (m.y - m.fromY) * t;
            }
        }

        const mx = currentX * cellSize + cellSize / 2;
        const my = currentY * cellSize + cellSize / 2;

        ctx.save();
        ctx.translate(mx, my);
        if (m.dirX === -1) ctx.scale(-1, 1);

        ctx.font = `${Math.floor(cellSize * 0.78)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("👻", 0, 0);
        ctx.restore();
    });

    // 12. Vampires 🧛 (Glissement fluide 0.2s)
    currentLevel.vampires.forEach(v => {
        if (!v.alive) return;
        let currentX = v.x;
        let currentY = v.y;

        if (v.stepStartTime) {
            const elapsed = now - v.stepStartTime;
            if (elapsed < moveDuration) {
                const t = elapsed / moveDuration;
                currentX = v.fromX + (v.x - v.fromX) * t;
                currentY = v.fromY + (v.y - v.fromY) * t;
            }
        }
        drawEmoji(currentX, currentY, "🧛", 0.78);
    });

    // 13. Zombies 🧟‍♂️ (Glissement fluide 0.2s)
    currentLevel.zombies.forEach(z => {
        let zx = z.x;
        let zy = z.y;
        if (z.stepStartTime) {
            const elapsed = now - z.stepStartTime;
            if (elapsed < moveDuration) {
                const t = elapsed / moveDuration;
                zx = z.fromX + (z.x - z.fromX) * t;
                zy = z.fromY + (z.y - z.fromY) * t;
            }
        }
        drawEmoji(zx, zy, "🧟‍♂️", 0.78);
    });

    // 13b. Chauves-souris 🦇 (Rotation par paliers de 90° : 0°, 90°, 180°, 270°)
    if (currentLevel.bats) {
        const batMoveDuration = 500;
        currentLevel.bats.forEach(b => {
            if (!isVisible(b.x, b.y)) return;

            let bx = b.x;
            let by = b.y;
            if (b.stepStartTime) {
                const elapsed = now - b.stepStartTime;
                if (elapsed < batMoveDuration) {
                    const t = elapsed / batMoveDuration;
                    bx = b.fromX + (b.x - b.fromX) * t;
                    by = b.fromY + (b.y - b.fromY) * t;
                }
            }

            const px = bx * cellSize + cellSize / 2;
            const py = by * cellSize + cellSize / 2;

            ctx.save();
            ctx.translate(px, py);

            let angle = 0;
            if (b.dirX === -1 && b.dirY === -1) angle = 0;
            else if (b.dirX === 1 && b.dirY === -1) angle = Math.PI / 2;
            else if (b.dirX === 1 && b.dirY === 1) angle = Math.PI;
            else if (b.dirX === -1 && b.dirY === 1) angle = -Math.PI / 2;

            ctx.rotate(angle);

            const wingFlap = 1 + Math.sin(now / 60) * 0.12;
            ctx.scale(wingFlap, 1 / wingFlap);

            ctx.font = `${Math.floor(cellSize * 0.80)}px sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("🦇", 0, 0);
            ctx.restore();
        });
    }

    // Dessin des cases lentes 🕸️
    if (currentLevel.slowTiles) {
        currentLevel.slowTiles.forEach(t => {
            drawEmoji(t.x, t.y, "🕸️", 0.95);
        });
    }

    // Araignées 🕷️
    if (currentLevel.spiders) {
        currentLevel.spiders.forEach(s => {
            if (!isVisible(s.x, s.y)) return;
            let sx = s.x;
            let sy = s.y;
            let isMoving = false;
            let moveProgress = 0;

            const dirX = s.x - s.fromX;
            const dirY = s.y - s.fromY;

            if (s.stepStartTime && s.stepDuration) {
                const elapsed = now - s.stepStartTime;
                if (elapsed < s.stepDuration) {
                    isMoving = true;
                    moveProgress = elapsed / s.stepDuration;
                    sx = s.fromX + dirX * moveProgress;
                    sy = s.fromY + dirY * moveProgress;
                }
            }

            let px = sx * cellSize + cellSize / 2;
            let py = sy * cellSize + cellSize / 2;
            const isOnWall = currentLevel.map[Math.round(sy)] && currentLevel.map[Math.round(sy)][Math.round(sx)] === 1;

            ctx.save();
            ctx.translate(px, py);

            let angle = 0;
            if (dirX > 0) angle = Math.PI / 2;
            else if (dirX < 0) angle = -Math.PI / 2;
            else if (dirY > 0) angle = Math.PI;
            else if (dirY < 0) angle = 0;

            ctx.rotate(angle);

            if (isMoving) {
                const stepWiggle = Math.sin(moveProgress * Math.PI * 6) * 0.15;
                const sideShift = Math.cos(moveProgress * Math.PI * 6) * (cellSize * 0.04);
                ctx.translate(sideShift, 0);
                ctx.rotate(stepWiggle);
            }

            let scaleMultiplier = 1;
            if (s.state === 'waiting') scaleMultiplier = 1 + Math.sin(now / 110) * 0.14;
            else if (isOnWall) scaleMultiplier = 1.18;

            const spiderSize = Math.floor(cellSize * 0.82 * scaleMultiplier);
            ctx.font = `${spiderSize}px sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("🕷️", 0, 0);
            ctx.restore();
        });
    }

    // 14. Sorcières 🧙‍♀️ & Canalisation magique
    if (currentLevel.witches) {
        currentLevel.witches.forEach(w => {
            if (!isVisible(w.x, w.y)) return;
            let wx = w.x;
            let wy = w.y;

            if (w.stepStartTime) {
                const elapsed = now - w.stepStartTime;
                if (elapsed < 1500) {
                    const t = elapsed / 1500;
                    wx = w.fromX + (w.x - w.fromX) * t;
                    wy = w.fromY + (w.y - w.fromY) * t;
                }
            }

            const cx = wx * cellSize + cellSize / 2;
            const cy = wy * cellSize + cellSize / 2;

            if (w.state === 'channeling') {
                const chargeProgress = 1 - Math.max(0, (w.channelEndTime - now) / 750);
                const pulseR = (cellSize * 0.45) + Math.sin(now / 40) * (cellSize * 0.08);
                const isRed = w.isBurst;
                const fillColor = isRed 
                    ? `rgba(239, 35, 60, ${0.30 + chargeProgress * 0.50})`
                    : `rgba(168, 85, 247, ${0.25 + chargeProgress * 0.45})`;
                const strokeColor = isRed ? "#ff1a40" : "#00f9e0";
                const particleColor = isRed ? "#eeff00" : "#0069fd";

                ctx.save();
                ctx.fillStyle = fillColor;
                ctx.beginPath();
                ctx.arc(cx, cy, pulseR, 0, Math.PI * 2);
                ctx.fill();

                ctx.strokeStyle = strokeColor;
                ctx.lineWidth = 2 + chargeProgress * 3;
                ctx.stroke();

                for (let i = 0; i < 4; i++) {
                    const ang = (now / 150) + (i * Math.PI / 2);
                    const px = cx + Math.cos(ang) * (cellSize * 0.38);
                    const py = cy + Math.sin(ang) * (cellSize * 0.38);
                    ctx.fillStyle = particleColor;
                    ctx.beginPath();
                    ctx.arc(px, py, 3, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();
            }

            drawEmoji(wx, wy, "🧙‍♀️", 0.82);
        });
    }

    // Flaques d'acide 🫟
    if (currentLevel.acidPuddles) {
        currentLevel.acidPuddles.forEach(pdl => {
            if (!isVisible(pdl.x, pdl.y)) return;
            const px = pdl.x * cellSize + cellSize / 2;
            const py = pdl.y * cellSize + cellSize / 2;
            const timeLeft = pdl.expireTime - now;
            const lifeRatio = Math.max(0, timeLeft / 1750);

            if (lifeRatio <= 0) return;

            ctx.save();
            const boil = Math.sin(now / 80) * (cellSize * 0.06);
            const r = (cellSize * 0.38 + boil) * Math.min(1, lifeRatio * 1.4);

            ctx.fillStyle = `rgba(57, 255, 20, ${0.6 * lifeRatio})`;
            ctx.beginPath();
            ctx.arc(px, py, r, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = `rgba(168, 85, 247, ${0.9 * lifeRatio})`;
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.font = `${Math.floor(cellSize * 0.95)}px sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.globalAlpha = Math.min(1, lifeRatio * 1.5);
            ctx.fillText("🫟", px, py);
            ctx.restore();
        });
    }

    // 15. Fioles en vol 🧪
    if (currentLevel.potions) {
        currentLevel.potions.forEach(p => {
            if (!isVisible(p.x, p.y)) return;
            const px = p.x * cellSize + cellSize / 2;
            const py = p.y * cellSize + cellSize / 2;

            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(p.angle || 0);
            ctx.font = `${Math.floor(cellSize * 0.85)}px sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("🧪", 0, 0);
            ctx.restore();
        });
    }

    // 16. Éclaboussures de fioles
    if (currentLevel.potionSplashes) {
        currentLevel.potionSplashes.forEach(sp => {
            if (!isVisible(sp.x, sp.y)) return;
            const elapsed = now - sp.startTime;
            const progress = elapsed / sp.duration;
            const alpha = 1 - progress;
            const radius = (cellSize * 0.25) + (progress * cellSize * 0.65);

            const sx = sp.x * cellSize + cellSize / 2;
            const sy = sp.y * cellSize + cellSize / 2;

            ctx.save();
            ctx.fillStyle = `rgba(57, 255, 20, ${alpha * 0.7})`;
            ctx.beginPath();
            ctx.arc(sx, sy, radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });
    }

    // --- OS AU SOL 🦴 ---
    if (currentLevel.bones) {
        currentLevel.bones.forEach(b => {
            if (b.collected || !isVisible(b.x, b.y)) return;

            const bx = b.x * cellSize + cellSize / 2;
            const by = b.y * cellSize + cellSize / 2;

            // Halo rouge/jaune pulsant si le joueur a piétiné l'os (triggered)
            if (b.triggered) {
                const pulseR = cellSize * (0.36 + Math.sin(now / 90) * 0.07);
                ctx.save();
                ctx.fillStyle = "rgba(255, 190, 11, 0.35)";
                ctx.beginPath();
                ctx.arc(bx, by, pulseR, 0, Math.PI * 2);
                ctx.fill();

                ctx.strokeStyle = "#ff4d00";
                ctx.lineWidth = 2;
                ctx.stroke();
                ctx.restore();
            }

            drawEmoji(b.x, b.y, "🦴", 0.72);
        });
    }

    // --- CRÂNES ERRANTS 💀 & TÊTES DE MORT ☠️ ---
    if (currentLevel.skulls) {
        currentLevel.skulls.forEach(s => {
            let sx = s.x;
            let sy = s.y;
            if (s.moveStartTime) {
                const elapsed = now - s.moveStartTime;
                if (elapsed < 220) {
                    const t = elapsed / 220;
                    sx = s.fromX + (s.x - s.fromX) * t;
                    sy = s.fromY + (s.y - s.fromY) * t;
                }
            }

            if (!isVisible(Math.round(sx), Math.round(sy))) return;

            const cx = sx * cellSize + cellSize / 2;
            const cy = sy * cellSize + cellSize / 2;

            if (s.isTransformed) {
                // Télégraphe de charge avant l'explosion en croix diagonale (X)
                if (s.chargeEnd > now) {
                    const p = 1 - Math.max(0, (s.chargeEnd - now) / 350);
                    ctx.save();
                    ctx.fillStyle = `rgba(180, 20, 60, ${0.25 + p * 0.45})`;
                    ctx.beginPath();
                    ctx.arc(cx, cy, cellSize * (0.48 + p * 0.15), 0, Math.PI * 2);
                    ctx.fill();

                    ctx.strokeStyle = "#ff2a55";
                    ctx.lineWidth = 2.5;
                    ctx.stroke();
                    ctx.restore();
                }

                drawEmoji(sx, sy, "☠️", 0.84);
            } else {
                drawEmoji(sx, sy, "💀", 0.80);

                // Si 1/2 os collecté : affiche un petit os en orbite + badge 1/2
                if (s.bonesCollected === 1) {
                    const orbitAng = now / 240;
                    const ox = cx + Math.cos(orbitAng) * (cellSize * 0.34);
                    const oy = cy + Math.sin(orbitAng) * (cellSize * 0.34);

                    ctx.save();
                    ctx.font = `${Math.floor(cellSize * 0.42)}px sans-serif`;
                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";
                    ctx.fillText("🦴", ox, oy);

                    ctx.font = `bold ${Math.max(9, Math.floor(cellSize * 0.28))}px sans-serif`;
                    ctx.fillStyle = "#ffbe0b";
                    ctx.strokeStyle = "#111827";
                    ctx.lineWidth = 2.5;
                    ctx.strokeText("1/2", cx, cy - cellSize * 0.42);
                    ctx.fillText("1/2", cx, cy - cellSize * 0.42);
                    ctx.restore();
                }
            }
        });
    }

    // --- PROJECTILES D'OS EN VOL DIAGONAL 🦴 ---
    if (currentLevel.boneProjectiles) {
        currentLevel.boneProjectiles.forEach(bp => {
            if (!isVisible(Math.round(bp.x), Math.round(bp.y))) return;
            const px = bp.x * cellSize + cellSize / 2;
            const py = bp.y * cellSize + cellSize / 2;

            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(bp.angle || 0);
            ctx.font = `${Math.floor(cellSize * 0.68)}px sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("🦴", 0, 0);
            ctx.restore();
        });
    }

    // Checkpoints 🏴 / 🏳️
    if (currentLevel.checkpoints) {
        currentLevel.checkpoints.forEach(cp => {
            drawEmoji(cp.x, cp.y, cp.activated ? "🏳️" : "🏴", 0.78);
        });
    }
    // --- PIERRES TOMBALES 🪦 ---
    if (currentLevel.tombstones) {
        currentLevel.tombstones.forEach(tb => {
            if (!isVisible(tb.x, tb.y)) return;
            drawEmoji(tb.x, tb.y, "🪦", 0.95);
        });
    }

    // --- ARCS 🏹 & CERCLE DE CHARGEMENT (1.5s) ---
    if (currentLevel.bows) {
        currentLevel.bows.forEach(bow => {
            if (bow.used || !isVisible(bow.x, bow.y)) return;
            drawEmoji(bow.x, bow.y, "🏹", 0.78);

            if (bow.chargeStartTime) {
                const progress = Math.min(1, (now - bow.chargeStartTime) / 1500);
                const cx = bow.x * cellSize + cellSize / 2;
                const cy = bow.y * cellSize + cellSize / 2;
                ctx.save();
                ctx.strokeStyle = "#00f5d4";
                ctx.lineWidth = 3.5;
                ctx.beginPath();
                ctx.arc(cx, cy, cellSize * 0.46, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }
        });
    }

    // --- BOSS TROLL 🧌 (BLOC 2x2, CHARGE PHASE 3, MASSUE) ---
    if (currentLevel.trolls) {
        currentLevel.trolls.forEach(t => {
            if (!t.alive) return;
            // --- ANIMATION DE MORT SPECTACULAIRE DU BOSS (1500 MS) ---
            if (t.dyingEndTime && t.dyingEndTime > 0) {
                const totalMs = (t.dyingEndTime - t.dyingStartTime) || 1500;
                const progress = Math.min(1, Math.max(0, (now - t.dyingStartTime) / totalMs));
                const cx = (t.x + 1) * cellSize;
                const cy = (t.y + 1) * cellSize;

                // Tremblement horizontal de plus en plus rapide
                const freq = 0.04 + progress * 0.14;
                const amp = cellSize * 0.16 * (1 - progress * 0.35);
                const vibX = Math.sin(now * freq) * amp;

                // Alternance de flashs blanc lumineux / rouge ardent
                const isWhiteFlash = Math.floor(now / 65) % 2 === 0;
                const flashColor = isWhiteFlash ? "rgba(255, 255, 255, 0.9)" : "rgba(255, 35, 55, 0.9)";

                // Explosion finale sur les derniers 40 % (progress > 0.6)
                const isExploding = progress > 0.6;
                const explodeProgress = isExploding ? Math.min(1, (progress - 0.6) / 0.4) : 0;
                const bossScale = isExploding ? Math.max(0, 1 - explodeProgress) : (1 + Math.sin(progress * Math.PI) * 0.12);
                const bossAlpha = isExploding ? Math.max(0, 1 - explodeProgress) : 1;

                // 1. Halo lumineux pulsant sous le Boss
                ctx.save();
                const auraR = cellSize * (1.25 + (isExploding ? explodeProgress * 1.1 : Math.sin(now / 45) * 0.15));
                const grad = ctx.createRadialGradient(cx, cy, cellSize * 0.1, cx, cy, auraR);
                grad.addColorStop(0, flashColor);
                grad.addColorStop(0.6, isWhiteFlash ? "rgba(255, 215, 100, 0.45)" : "rgba(220, 20, 45, 0.45)");
                grad.addColorStop(1, "rgba(0, 0, 0, 0)");
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();

                // 2. Sprite du Boss qui vibre, flash, rétrécit et s'estompe
                if (bossAlpha > 0.01 && bossScale > 0.01) {
                    ctx.save();
                    ctx.translate(cx + vibX, cy);
                    ctx.scale(bossScale, bossScale);
                    ctx.globalAlpha = bossAlpha;
                    ctx.shadowColor = isWhiteFlash ? "#ffffff" : "#ff1e38";
                    ctx.shadowBlur = 18 + progress * 14;

                    ctx.font = `${Math.floor(cellSize * 1.65)}px sans-serif`;
                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";
                    ctx.fillText("🧌", 0, 0);
                    ctx.restore();
                }

                // 3. Explosion finale : 18 particules (poussière grise, étincelles dorées, fumée violette) + révélation de la clé 🔑
                if (isExploding) {
                    // Onde de choc d'explosion
                    ctx.save();
                    ctx.strokeStyle = `rgba(255, 215, 80, ${(1 - explodeProgress) * 0.85})`;
                    ctx.lineWidth = Math.max(1.5, 5 * (1 - explodeProgress));
                    ctx.beginPath();
                    ctx.arc(cx, cy, cellSize * (0.4 + explodeProgress * 2.1), 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.restore();

                    // 18 particules jaillissant depuis le centre du bloc 2×2
                    const PARTICLE_COUNT = 18;
                    const palette = ["#94a3b8", "#ffd166", "#a855f7", "#cbd5e1", "#ffbe0b", "#7e22ce"];
                    ctx.save();
                    for (let i = 0; i < PARTICLE_COUNT; i++) {
                        const angle = (i * 2 * Math.PI) / PARTICLE_COUNT + (i % 3) * 0.18;
                        const speedFactor = 0.75 + (i % 4) * 0.22;
                        const dist = cellSize * (0.2 + explodeProgress * 2.2 * speedFactor);
                        const px = cx + Math.cos(angle) * dist;
                        const py = cy + Math.sin(angle) * dist - (explodeProgress * cellSize * 0.15);
                        const radius = Math.max(1.5, cellSize * (0.14 - (i % 3) * 0.025) * (1 - explodeProgress * 0.75));

                        ctx.globalAlpha = Math.max(0, 1 - explodeProgress * 0.9);
                        ctx.fillStyle = palette[i % palette.length];
                        ctx.beginPath();
                        ctx.arc(px, py, radius, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    ctx.restore();

                    // Révélation progressive de la clé dorée 🔑 au centre de l'explosion
                    const keyX = t.x * cellSize + cellSize / 2;
                    const keyY = t.y * cellSize + cellSize / 2;
                    const keyScale = Math.min(1, explodeProgress * 1.35);
                    ctx.save();
                    ctx.translate(keyX, keyY);
                    ctx.scale(keyScale, keyScale);
                    ctx.globalAlpha = Math.min(1, explodeProgress * 1.4);
                    ctx.shadowColor = "#ffd166";
                    ctx.shadowBlur = 12;
                    ctx.font = `${Math.floor(cellSize * 0.75)}px sans-serif`;
                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";
                    ctx.fillText("🔑", 0, 0);
                    ctx.restore();
                }

                return;
            }

            const drawX = t.isDashing ? t.fx : t.x;
            const drawY = t.isDashing ? t.fy : t.y;
            const centerX = (drawX + 1) * cellSize;
            const centerY = (drawY + 1) * cellSize;
            const dirSign = (currentLevel.player.x >= drawX + 0.5) ? 1 : -1;

            const isChargingMelee = t.meleeChargeEnd > 0 && now < t.meleeChargeEnd;
            const isChargingUlt = t.chargedEnd > 0 && now < t.chargedEnd;
            const isChargingDash = t.dashChargeEnd > 0 && now < t.dashChargeEnd;
            const isSlamming = (t.slamAnimEnd || 0) > now;
            const isStunned = (t.stunEnd || 0) > now;

            // 1. Télégraphe Tir Puissant (Phases 1 & 2) : aura rouge + ligne de mire
            if (isChargingUlt && t.chargedAim) {
                const chargeRatio = 1 - Math.max(0, (t.chargedEnd - now) / 1500);
                const pulseRadius = cellSize * (1.1 + Math.sin(now / 50) * 0.12);

                ctx.save();
                ctx.fillStyle = `rgba(255, 25, 45, ${0.25 + chargeRatio * 0.45})`;
                ctx.beginPath();
                ctx.arc(centerX, centerY, pulseRadius, 0, Math.PI * 2);
                ctx.fill();

                ctx.strokeStyle = "#ff1a35";
                ctx.lineWidth = 2.5 + chargeRatio * 3;
                ctx.stroke();

                ctx.strokeStyle = `rgba(255, 40, 40, ${0.45 + chargeRatio * 0.55})`;
                ctx.lineWidth = 2 + chargeRatio * 4;
                ctx.setLineDash([8, 6]);
                ctx.beginPath();
                ctx.moveTo(centerX, centerY);
                ctx.lineTo((t.chargedAim.endX + 0.5) * cellSize, (t.chargedAim.endY + 0.5) * cellSize);
                ctx.stroke();
                ctx.restore();
            }

            // 2. Télégraphe Charge Rectiligne (Phase 3) : aura orange/rouge + flèche directionnelle
            if (isChargingDash && t.dashAim) {
                const chargeRatio = 1 - Math.max(0, (t.dashChargeEnd - now) / 1200);
                const pulseRadius = cellSize * (1.15 + Math.sin(now / 45) * 0.14);
                const endPx = (t.dashAim.endX + 0.5) * cellSize;
                const endPy = (t.dashAim.endY + 0.5) * cellSize;

                ctx.save();
                ctx.fillStyle = `rgba(255, 95, 20, ${0.28 + chargeRatio * 0.42})`;
                ctx.beginPath();
                ctx.arc(centerX, centerY, pulseRadius, 0, Math.PI * 2);
                ctx.fill();

                ctx.strokeStyle = "#ff5500";
                ctx.lineWidth = 3;
                ctx.stroke();

                ctx.strokeStyle = `rgba(255, 110, 20, ${0.55 + chargeRatio * 0.45})`;
                ctx.lineWidth = cellSize * 0.45;
                ctx.lineCap = "round";
                ctx.beginPath();
                ctx.moveTo(centerX, centerY);
                ctx.lineTo(endPx, endPy);
                ctx.stroke();

                const headLen = cellSize * 0.55;
                const ang = t.dashAim.angle;
                ctx.fillStyle = "#ff3b1f";
                ctx.beginPath();
                ctx.moveTo(endPx + Math.cos(ang) * headLen * 0.5, endPy + Math.sin(ang) * headLen * 0.5);
                ctx.lineTo(endPx - Math.cos(ang - Math.PI / 6) * headLen, endPy - Math.sin(ang - Math.PI / 6) * headLen);
                ctx.lineTo(endPx - Math.cos(ang + Math.PI / 6) * headLen, endPy - Math.sin(ang + Math.PI / 6) * headLen);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            }

            // 3. Onde de choc circulaire orange à l'impact de massue
            if (isSlamming) {
                const slamDuration = (t.slamAnimEnd - (t.slamAnimStart || (t.slamAnimEnd - 350))) || 350;
                const slamProgress = Math.min(1, Math.max(0, 1 - (t.slamAnimEnd - now) / slamDuration));
                const alpha = 1 - slamProgress;
                const maxRadius = (t.slamType === 'charged') ? cellSize * 3.2 : cellSize * 2.3;
                const ringRadius = cellSize * 0.35 + slamProgress * maxRadius;

                const impactX = centerX + dirSign * cellSize * 0.45;
                const impactY = centerY + cellSize * 0.35;

                ctx.save();
                ctx.strokeStyle = `rgba(255, 115, 0, ${alpha * 0.95})`;
                ctx.lineWidth = Math.max(2, (1 - slamProgress * 0.5) * 6);
                ctx.beginPath();
                ctx.arc(impactX, impactY, ringRadius, 0, Math.PI * 2);
                ctx.stroke();

                ctx.strokeStyle = `rgba(255, 200, 40, ${alpha * 0.8})`;
                ctx.lineWidth = Math.max(1.5, (1 - slamProgress * 0.5) * 3.5);
                ctx.beginPath();
                ctx.arc(impactX, impactY, ringRadius * 0.68, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }

            // 4. Posture du Boss et de sa massue
            let bodyScale = 1;
            let bodyTilt = 0;
            let clubAngle = dirSign * 0.35;

            if (isChargingMelee || isChargingUlt || isChargingDash) {
                const totalCharge = isChargingUlt ? 1500 : (isChargingDash ? 1200 : 600);
                const rem = isChargingUlt ? (t.chargedEnd - now) : (isChargingDash ? (t.dashChargeEnd - now) : (t.meleeChargeEnd - now));
                const p = Math.min(1, Math.max(0, 1 - rem / totalCharge));

                bodyScale = 1 + p * (isChargingUlt || isChargingDash ? 0.22 : 0.14);
                bodyTilt = -dirSign * (0.10 + p * 0.20);
                clubAngle = -dirSign * (0.85 + p * 0.55);
            } else if (t.isDashing) {
                bodyScale = 1.16;
                bodyTilt = (t.dashDirX >= 0 ? 1 : -1) * 0.24;
                clubAngle = (t.dashDirX >= 0 ? 1 : -1) * 1.35;
            } else if (isSlamming) {
                const slamDuration = (t.slamAnimEnd - (t.slamAnimStart || (t.slamAnimEnd - 350))) || 350;
                const p = Math.min(1, Math.max(0, 1 - (t.slamAnimEnd - now) / slamDuration));

                bodyScale = 1.15 - p * 0.15;
                bodyTilt = dirSign * 0.28 * (1 - p * 0.35);
                clubAngle = dirSign * 1.55;
            }

            ctx.save();
            ctx.translate(centerX, centerY);
            ctx.rotate(bodyTilt);
            ctx.scale(bodyScale, bodyScale);

            ctx.font = `${Math.floor(cellSize * 1.65)}px sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("🧌", 0, 0);

            // Massue du Boss
            ctx.save();
            ctx.translate(dirSign * cellSize * 0.38, cellSize * 0.08);
            ctx.rotate(clubAngle);

            const handleLen = cellSize * 0.45;
            const headLen = cellSize * 0.58;

            ctx.fillStyle = "#5c3a21";
            ctx.strokeStyle = "#2b180a";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.roundRect(-cellSize * 0.06, -handleLen, cellSize * 0.12, handleLen, 3);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = "#7c4d2b";
            ctx.beginPath();
            ctx.moveTo(-cellSize * 0.08, -handleLen);
            ctx.lineTo(-cellSize * 0.20, -handleLen - headLen * 0.75);
            ctx.quadraticCurveTo(0, -handleLen - headLen * 1.15, cellSize * 0.20, -handleLen - headLen * 0.75);
            ctx.lineTo(cellSize * 0.08, -handleLen);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = "#cbd5e1";
            ctx.beginPath();
            ctx.arc(-cellSize * 0.11, -handleLen - headLen * 0.65, Math.max(1.5, cellSize * 0.045), 0, Math.PI * 2);
            ctx.arc(cellSize * 0.11, -handleLen - headLen * 0.50, Math.max(1.5, cellSize * 0.045), 0, Math.PI * 2);
            ctx.arc(0, -handleLen - headLen * 0.82, Math.max(1.5, cellSize * 0.045), 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
            ctx.restore();

            if (isStunned) {
                const dizzyBob = Math.sin(now / 110) * (cellSize * 0.08);
                ctx.font = `${Math.floor(cellSize * 0.75)}px sans-serif`;
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText("💫", centerX, drawY * cellSize - cellSize * 0.45 + dizzyBob);
            }

            const safeHp = Math.max(0, t.hp || 0);
            const safeMaxHp = Math.max(safeHp, t.maxHp || 3);
            const hearts = "❤️".repeat(safeHp) + "🖤".repeat(safeMaxHp - safeHp);
            ctx.font = `${Math.max(10, Math.floor(cellSize * 0.34))}px sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(hearts, centerX, drawY * cellSize - 6);
            
        });
    }

    // --- MINI-TROLLS 🧌 (1x1 — PHASE 2 : CHARGE 1000 MS, ZONES ROUGE/GRISE & PETITE MASSUE) ---
    if (currentLevel.miniTrolls && currentLevel.miniTrolls.length > 0) {
        currentLevel.miniTrolls.forEach(mt => {
            let mx = mt.x;
            let my = mt.y;
            if (mt.stepStartTime) {
                const elapsed = now - mt.stepStartTime;
                if (elapsed < 220) {
                    const t = elapsed / 220;
                    mx = mt.fromX + (mt.x - mt.fromX) * t;
                    my = mt.fromY + (mt.y - mt.fromY) * t;
                }
            }

            if (!isVisible(Math.round(mx), Math.round(my))) return;

            const isCharging = mt.chargeEnd > 0 && now < mt.chargeEnd;
            const isSlamming = (mt.slamAnimEnd || 0) > now;
            const dx = mt.aimDir ? mt.aimDir.dx : 0;
            const dy = mt.aimDir ? mt.aimDir.dy : 1;
            const perpX = -dy;
            const perpY = dx;

            // 1. Télégraphe des 2 cases rouges mortelles et 5 cases grises de recul pendant les 1000 ms de charge
            if (isCharging) {
                const p = 1 - Math.max(0, (mt.chargeEnd - now) / 1000);
                const redTiles = [
                    { x: mt.x + dx, y: mt.y + dy },
                    { x: mt.x + 2 * dx, y: mt.y + 2 * dy }
                ];
                const greyTiles = [
                    { x: mt.x + perpX, y: mt.y + perpY },
                    { x: mt.x + dx + perpX, y: mt.y + dy + perpY },
                    { x: mt.x - perpX, y: mt.y - perpY },
                    { x: mt.x + dx - perpX, y: mt.y + dy - perpY },
                    { x: mt.x + 3 * dx, y: mt.y + 3 * dy }
                ];

                ctx.save();
                ctx.fillStyle = `rgba(148, 163, 184, ${0.26 + p * 0.24})`;
                ctx.strokeStyle = `rgba(148, 163, 184, ${0.55 + p * 0.35})`;
                ctx.lineWidth = 1.2;
                greyTiles.forEach(gt => {
                    if (gt.y >= 0 && gt.y < currentLevel.rows && gt.x >= 0 && gt.x < currentLevel.cols && currentLevel.map[gt.y][gt.x] !== 1) {
                        ctx.fillRect(gt.x * cellSize + 1, gt.y * cellSize + 1, cellSize - 2, cellSize - 2);
                        ctx.strokeRect(gt.x * cellSize + 1, gt.y * cellSize + 1, cellSize - 2, cellSize - 2);
                    }
                });

                ctx.fillStyle = `rgba(255, 30, 50, ${0.30 + p * 0.35})`;
                ctx.strokeStyle = `rgba(255, 60, 80, ${0.70 + p * 0.30})`;
                ctx.lineWidth = 1.5;
                for (let i = 0; i < redTiles.length; i++) {
                    const rt = redTiles[i];
                    if (rt.y < 0 || rt.y >= currentLevel.rows || rt.x < 0 || rt.x >= currentLevel.cols) break;
                    if (currentLevel.map[rt.y][rt.x] === 1) break;
                    ctx.fillRect(rt.x * cellSize + 1, rt.y * cellSize + 1, cellSize - 2, cellSize - 2);
                    ctx.strokeRect(rt.x * cellSize + 1, rt.y * cellSize + 1, cellSize - 2, cellSize - 2);
                }
                ctx.restore();
            }

            // 2. Corps du Mini-Troll (1x1) + petite massue animée
            const cx = mx * cellSize + cellSize / 2;
            const cy = my * cellSize + cellSize / 2;
            const dirSign = (dx !== 0) ? dx : ((currentLevel.player.x >= mx) ? 1 : -1);

            let scale = 1;
            let tilt = 0;
            let clubAngle = dirSign * 0.35;

            if (isCharging) {
                const p = 1 - Math.max(0, (mt.chargeEnd - now) / 1000);
                scale = 1 + p * 0.16;
                tilt = -dirSign * (0.12 + p * 0.22);
                clubAngle = -dirSign * (0.9 + p * 0.55);
            } else if (isSlamming) {
                scale = 1.1;
                tilt = dirSign * 0.28;
                clubAngle = dirSign * 1.55;
            }

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(tilt);
            ctx.scale(scale, scale);

            ctx.font = `${Math.floor(cellSize * 0.78)}px sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("🧌", 0, 0);

            ctx.save();
            ctx.translate(dirSign * cellSize * 0.22, cellSize * 0.05);
            ctx.rotate(clubAngle);

            const mHandle = cellSize * 0.24;
            const mHead = cellSize * 0.30;

            ctx.fillStyle = "#5c3a21";
            ctx.strokeStyle = "#2b180a";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(-cellSize * 0.035, -mHandle, cellSize * 0.07, mHandle, 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = "#7c4d2b";
            ctx.beginPath();
            ctx.moveTo(-cellSize * 0.045, -mHandle);
            ctx.lineTo(-cellSize * 0.11, -mHandle - mHead * 0.75);
            ctx.quadraticCurveTo(0, -mHandle - mHead * 1.15, cellSize * 0.11, -mHandle - mHead * 0.75);
            ctx.lineTo(cellSize * 0.045, -mHandle);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            ctx.restore();
            ctx.restore();
        });
    }

    // --- FLÈCHES EN VOL ---
    if (currentLevel.arrows) {
        currentLevel.arrows.forEach(ar => {
            const ax = ar.x * cellSize + cellSize / 2;
            const ay = ar.y * cellSize + cellSize / 2;
            ctx.save();
            ctx.translate(ax, ay);
            ctx.rotate(ar.angle + Math.PI / 4);
            ctx.font = `${Math.floor(cellSize * 0.72)}px sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("🏹", 0, 0);
            ctx.restore();
        });
    }

    // --- ONDES DE CHOC DU TROLL ---
    if (currentLevel.shockwaves) {
        currentLevel.shockwaves.forEach(sw => {
            const sx = sw.x * cellSize + cellSize / 2;
            const sy = sw.y * cellSize + cellSize / 2;
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(sw.angle);
            ctx.strokeStyle = "#ff2a2a";
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(0, 0, cellSize * 0.45, -Math.PI / 2.2, Math.PI / 2.2);
            ctx.stroke();
            ctx.restore();
        });
    }

    // 17. Joueur
    let playerGridX = currentLevel.player.x;
    let playerGridY = currentLevel.player.y;

    if (currentLevel.player.pumpkinPowerTime > 0 && currentLevel.player.moveStartTime) {
        const elapsed = now - currentLevel.player.moveStartTime;
        if (elapsed < 340) {
            const t = elapsed / 340;
            playerGridX = currentLevel.player.fromX + (currentLevel.player.x - currentLevel.player.fromX) * t;
            playerGridY = currentLevel.player.fromY + (currentLevel.player.y - currentLevel.player.fromY) * t;
        }
    }

    const playerScreenX = playerGridX * cellSize + cellSize / 2;
    const playerScreenY = playerGridY * cellSize + cellSize / 2;

    if (currentLevel.player.garlicPowerTime > 0) {
        let showAura = true;
        if (currentLevel.player.garlicPowerTime <= 2) {
            showAura = Math.floor(now / 150) % 2 === 0;
        }

        if (showAura) {
            ctx.fillStyle = "rgba(40, 167, 69, 0.35)";
            ctx.beginPath();
            ctx.arc(playerScreenX, playerScreenY, cellSize * 0.45, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = "#28a745";
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    }

    const avatarToDraw = currentLevel.player.pumpkinPowerTime > 0 ? "🎃" : currentLevel.player.avatar;
    drawEmoji(playerGridX, playerGridY, avatarToDraw, 0.82);
    // Indicateur de malus de vitesse 💫 après un coup du Troll
    if (currentLevel.player.slowDebuffEndTime && now < currentLevel.player.slowDebuffEndTime) {
        const dizzyBob = Math.sin(now / 120) * (cellSize * 0.06);
        ctx.font = `${Math.floor(cellSize * 0.52)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("💫", playerScreenX, playerScreenY - cellSize * 0.52 + dizzyBob);
    }

    // 18. Animation de téléportation 🌀
    if (currentLevel.tpEffect) {
        const tp = currentLevel.tpEffect;
        const elapsed = now - tp.startTime;

        if (elapsed < tp.duration) {
            const progress = elapsed / tp.duration;
            const alpha = 1 - progress;

            const departX = tp.fromX * cellSize + cellSize / 2;
            const departY = tp.fromY * cellSize + cellSize / 2;
            ctx.save();
            ctx.strokeStyle = `rgba(168, 85, 247, ${alpha * 0.8})`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(departX, departY, cellSize * 0.65 * (1 - progress), 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();

            ctx.save();
            const beamGrad = ctx.createLinearGradient(playerScreenX, playerScreenY - cellSize * 1.4, playerScreenX, playerScreenY + cellSize * 0.4);
            beamGrad.addColorStop(0, "rgba(0, 245, 212, 0)");
            beamGrad.addColorStop(0.5, `rgba(0, 245, 212, ${alpha * 0.45})`);
            beamGrad.addColorStop(1, "rgba(0, 245, 212, 0)");
            ctx.fillStyle = beamGrad;
            ctx.fillRect(playerScreenX - cellSize * 0.35, playerScreenY - cellSize * 1.4, cellSize * 0.7, cellSize * 1.8);

            const outerRadius = cellSize * (0.3 + progress * 1.6);
            ctx.strokeStyle = `rgba(0, 245, 212, ${alpha})`;
            ctx.lineWidth = Math.max(1.5, 4 * alpha);
            ctx.beginPath();
            ctx.arc(playerScreenX, playerScreenY, outerRadius, 0, Math.PI * 2);
            ctx.stroke();

            const innerRadius = cellSize * (0.2 + progress * 0.95);
            ctx.strokeStyle = `rgba(255, 158, 0, ${alpha})`;
            ctx.lineWidth = Math.max(1, 3 * alpha);
            ctx.beginPath();
            ctx.arc(playerScreenX, playerScreenY, innerRadius, 0, Math.PI * 2);
            ctx.stroke();

            for (let i = 0; i < 6; i++) {
                const angle = (progress * Math.PI * 3) + (i * Math.PI / 3);
                const orbitR = cellSize * (0.45 + Math.sin(progress * Math.PI) * 0.35);
                const sx = playerScreenX + Math.cos(angle) * orbitR;
                const sy = playerScreenY + Math.sin(angle) * orbitR;

                ctx.fillStyle = (i % 2 === 0) ? `rgba(0, 245, 212, ${alpha})` : `rgba(255, 209, 102, ${alpha})`;
                ctx.beginPath();
                ctx.arc(sx, sy, Math.max(2, cellSize * 0.08 * alpha), 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        } else {
            currentLevel.tpEffect = null;
        }
    }

    if (useCamera) {
        ctx.restore();
    }
    // --- FILTRE VIGNETTE ROUGE PULSANT ÉPAIS (BLESSURE CONTRE UN MUR — 5 SECONDES) ---
    if (currentLevel.player.wallHurtEndTime && now < currentLevel.player.wallHurtEndTime) {
        const remaining = currentLevel.player.wallHurtEndTime - now;
        const lifeRatio = Math.min(1, remaining / 5000);
        const pulse = 0.82 + Math.sin(now / 120) * 0.18;
        const edgeAlpha = (0.58 + lifeRatio * 0.32) * pulse;

        const cx = canvas.width / 2;
        const cy = canvas.height / 2;
        const innerR = Math.min(canvas.width, canvas.height) * 0.16;
        const outerR = Math.hypot(cx, cy);

        const vignette = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
        vignette.addColorStop(0, "rgba(220, 15, 35, 0)");
        vignette.addColorStop(0.38, `rgba(220, 15, 35, ${edgeAlpha * 0.38})`);
        vignette.addColorStop(0.70, `rgba(210, 10, 30, ${edgeAlpha * 0.75})`);
        vignette.addColorStop(1, `rgba(185, 0, 20, ${edgeAlpha})`);

        ctx.save();
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.strokeStyle = `rgba(255, 30, 50, ${edgeAlpha * 0.9})`;
        ctx.lineWidth = 6;
        ctx.strokeRect(3, 3, canvas.width - 6, canvas.height - 6);
        ctx.restore();
    }
    if (dyingBoss) {
        ctx.restore();
    }
}

function drawEmoji(gx, gy, emoji, scale) {
    if (currentLevel && currentLevel.viewBounds) {
        const b = currentLevel.viewBounds;
        if (gx < b.minX || gx > b.maxX || gy < b.minY || gy > b.maxY) return;
    }

    const cx = gx * cellSize + cellSize / 2;
    const cy = gy * cellSize + cellSize / 2;
    ctx.font = `${Math.floor(cellSize * scale)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(emoji, cx, cy);
}

function drawPortal(gx, gy) {
    if (currentLevel && currentLevel.viewBounds) {
        const b = currentLevel.viewBounds;
        if (gx < b.minX || gx > b.maxX || gy < b.minY || gy > b.maxY) return;
    }

    const cx = gx * cellSize + cellSize / 2;
    const cy = gy * cellSize + cellSize / 2;
    ctx.font = `${Math.floor(cellSize * 0.78)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🌀", cx, cy);
}


// --- main.js ---
// =========================================================================
// RACCORDEMENT AU SAVE_MANAGER (PROGRESSION, CHECKPOINT & CHRONO ACTIF)
// =========================================================================
function saveProgress() {
    if (typeof SaveManager === 'undefined') return;
    const data = SaveManager.getData();
    data.levelIndex = currentLevelIndex;
    data.coinsByLevel = JSON.parse(JSON.stringify(levelCoinHistory.slice(0, currentLevelIndex)));
    SaveManager.persist();
}

function loadProgress() {
    const continueBtn = document.getElementById('continue-btn');
    if (!continueBtn || typeof SaveManager === 'undefined') return;

    if (!SaveManager.hasActiveSave()) {
        continueBtn.style.display = 'none';
        return;
    }

    const saveData = SaveManager.getData();
    const savedLevel = saveData.levelIndex;

    if (window.LEVELS && savedLevel >= 0 && savedLevel < window.LEVELS.length) {
        continueBtn.textContent = `▶️ Continuer la partie (Niveau ${savedLevel + 1})`;
        continueBtn.style.display = 'inline-block';

        continueBtn.onclick = () => {
            levelCoinHistory = Array.isArray(saveData.coinsByLevel)
                ? JSON.parse(JSON.stringify(saveData.coinsByLevel))
                : [];

            loadLevel(savedLevel);
            startGame();

            // Restaure automatiquement le checkpoint (M) ou la phase de Boss si présent
            if (saveData.checkpoint && currentLevel) {
                if (saveData.checkpoint.type === 'bossPhase') {
                    currentLevel.bossPhaseCheckpoint = JSON.parse(JSON.stringify(saveData.checkpoint));
                    restoreBossPhaseCheckpoint();
                } else {
                    currentLevel.lastCheckpoint = JSON.parse(JSON.stringify(saveData.checkpoint));
                    if (typeof respawnAtCheckpoint === 'function') {
                        respawnAtCheckpoint();
                    }
                }
            }
        };
    } else {
        continueBtn.style.display = 'none';
    }
}

// Chronomètre actif : 1 tick par seconde (uniquement lorsque la partie est active)
setInterval(() => {
    if (typeof SaveManager !== 'undefined') {
        SaveManager.tick();
    }
}, 1000);
/* ==========================================================================
   5. MAIN.JS — BOUCLE TEMPS RÉEL (60 FPS), CONTRÔLES & INITIALISATION
   ========================================================================== */

function animateLasers(timestamp) {
    const now = Date.now();
    const dt = Math.min((timestamp - lastFrameTime) / 1000, 0.1);
    lastFrameTime = timestamp;

    if (currentLevel && gameStarted && !isGameOver && !hasWon) {
        if (!isDying) {
            updateZombies(now);
            if (typeof updateSpiders === 'function') updateSpiders(now);
            updateWitches(now);
            updateBats(now);
            if (typeof updateTrollsAndBows === 'function') updateTrollsAndBows(now);
            if (typeof updateSkullsAndBones === 'function') updateSkullsAndBones(now);

            // --- VITESSE DU FAISCEAU LASER CANON ---
            const laserSpeed = 4;
            const keptBombs = [];
            currentLevel.bombs.forEach(b => {
                b.x += b.dirX * laserSpeed * dt;
                b.y += b.dirY * laserSpeed * dt;

                const checkX = b.dirX > 0 ? Math.ceil(b.x) : Math.floor(b.x);
                const checkY = b.dirY > 0 ? Math.ceil(b.y) : Math.floor(b.y);

                const laserTile = currentLevel.map[checkY] && currentLevel.map[checkY][checkX];
                if (laserTile === 1 || laserTile === 3) return;

                if (Math.hypot(b.x - currentLevel.player.x, b.y - currentLevel.player.y) < 0.55) {
                    triggerGameOver("Zzzap ! Tu as été désintégré par un laser !");
                }
                keptBombs.push(b);
            });
            currentLevel.bombs = keptBombs;

        // --- VOL ET IMPACTS DES FIOLES DE SORCIÈRE 🧪 ---
            if (currentLevel.potions) {
                const potionSpeed = 2.5;
                const keptPotions = [];
                const PUDDLE_DURATION_MS = 2500;

                currentLevel.potions.forEach(p => {
                    const prevX = p.x;
                    const prevY = p.y;

                    p.x += p.dirX * potionSpeed * dt;
                    p.y += p.dirY * potionSpeed * dt;
                    p.angle = (p.angle || 0) + dt * 10;

                    let hitObstacle = false;
                    
                    const targetTileX = Math.round(p.x);
                    const targetTileY = Math.round(p.y);
                    const potionTile = currentLevel.map[targetTileY] && currentLevel.map[targetTileY][targetTileX];
                    if (potionTile === 1 || potionTile === 3) {
                        hitObstacle = true;    
                    }

                    if (!hitObstacle && currentLevel.bombs.some(b => Math.hypot(b.x - p.x, b.y - p.y) < 0.6)) {
                        hitObstacle = true;
                    }

                    if (!hitObstacle && Math.hypot(p.x - currentLevel.player.x, p.y - currentLevel.player.y) < 0.55) {
                        hitObstacle = true;
                        triggerGameOver("Une fiole toxique 🧪 de sorcière t'a frappé de plein fouet !", "witch");
                    }

                    if (!hitObstacle) {
                        const hitZombie = currentLevel.zombies.some(z => Math.hypot(z.x - p.x, z.y - p.y) < 0.6);
                        const hitVampire = currentLevel.vampires.some(v => v.alive && Math.hypot(v.x - p.x, v.y - p.y) < 0.6);
                        const hitSpider = currentLevel.spiders && currentLevel.spiders.some(s => Math.hypot(s.x - p.x, s.y - p.y) < 0.6);

                        if (hitZombie || hitVampire || hitSpider) {
                            hitObstacle = true;
                        }
                    }
                

                    if (hitObstacle) {
                        let puddleX = Math.round(prevX);
                        let puddleY = Math.round(prevY);

                        if (currentLevel.map[puddleY] && currentLevel.map[puddleY][puddleX] === 1) {
                            puddleX = Math.max(0, Math.min(currentLevel.cols - 1, Math.round(p.x - p.dirX * 0.5)));
                            puddleY = Math.max(0, Math.min(currentLevel.rows - 1, Math.round(p.y - p.dirY * 0.5)));
                        }

                        if (!currentLevel.acidPuddles) currentLevel.acidPuddles = [];
                        currentLevel.acidPuddles.push({
                            x: puddleX,
                            y: puddleY,
                            spawnTime: now,
                            expireTime: now + PUDDLE_DURATION_MS
                        });

                        currentLevel.potionSplashes.push({ x: puddleX, y: puddleY, startTime: now, duration: 400 });

                        if (currentLevel.player.x === puddleX && currentLevel.player.y === puddleY) {
                            triggerGameOver("Une flaque toxique 🧪 s'est répandue sous tes pieds !", "witch");
                        }
                        return;
                    }

                    keptPotions.push(p);
                });
                currentLevel.potions = keptPotions;
                }

            // --- GESTION DES FLAQUES D'ACIDE ACTIVES ---
            if (currentLevel.acidPuddles) {
                currentLevel.acidPuddles = currentLevel.acidPuddles.filter(p => now < p.expireTime);
                const onPuddle = currentLevel.acidPuddles.some(p => p.x === currentLevel.player.x && p.y === currentLevel.player.y);
                if (onPuddle) {
                    triggerGameOver("Aïe ! Tu as marché dans une flaque d'acide toxique 🧪 !", "witch");
                }
            }
        

            if (currentLevel.potionSplashes) {
                currentLevel.potionSplashes = currentLevel.potionSplashes.filter(sp => now - sp.startTime < sp.duration);
            }
        }

        render();
    }

    requestAnimationFrame(animateLasers);
}
requestAnimationFrame(animateLasers);

// --- CONTRÔLES CLAVIER ---
window.addEventListener('keydown', (e) => {
    switch (e.key) {
        case 'ArrowUp': case 'z': case 'Z': movePlayer(0, -1); break;
        case 'ArrowDown': case 's': case 'S': movePlayer(0, 1); break;
        case 'ArrowLeft': case 'q': case 'Q': movePlayer(-1, 0); break;
        case 'ArrowRight': case 'd': case 'D': movePlayer(1, 0); break;
    }
});

// --- CONTRÔLES D-PAD MOBILE ---
let dpadInitialTimeout = null;
let dpadRepeatInterval = null;

function stopDpadHold() {
    if (dpadInitialTimeout) {
        clearTimeout(dpadInitialTimeout);
        dpadInitialTimeout = null;
    }
    if (dpadRepeatInterval) {
        clearInterval(dpadRepeatInterval);
        dpadRepeatInterval = null;
    }
}

document.querySelectorAll('.dpad-btn').forEach(btn => {
    const dir = btn.getAttribute('data-dir');

    const stepMove = () => {
        if (dir === 'up') movePlayer(0, -1);
        if (dir === 'down') movePlayer(0, 1);
        if (dir === 'left') movePlayer(-1, 0);
        if (dir === 'right') movePlayer(1, 0);
    };

    const startHold = (e) => {
        if (e.cancelable) e.preventDefault();
        stopDpadHold();
        stepMove();
        dpadInitialTimeout = setTimeout(() => {
            dpadRepeatInterval = setInterval(stepMove, 55);
        }, 220);
    };

    btn.addEventListener('touchstart', startHold, { passive: false });
    btn.addEventListener('touchend', stopDpadHold);
    btn.addEventListener('touchcancel', stopDpadHold);

    btn.addEventListener('mousedown', (e) => {
        if ('ontouchstart' in window) return;
        startHold(e);
    });
    btn.addEventListener('mouseup', stopDpadHold);
    btn.addEventListener('mouseleave', stopDpadHold);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
});

// --- SWIPE SUR CANVAS ---
if (canvas) {
    let touchStartX = 0;
    let touchStartY = 0;
    canvas.addEventListener('touchstart', (e) => {
        const t = e.touches[0];
        touchStartX = t.clientX;
        touchStartY = t.clientY;
    }, { passive: true });

    canvas.addEventListener('touchend', (e) => {
        const t = e.changedTouches[0];
        const dx = t.clientX - touchStartX;
        const dy = t.clientY - touchStartY;
        if (Math.max(Math.abs(dx), Math.abs(dy)) > 20) {
            if (Math.abs(dx) > Math.abs(dy)) {
                movePlayer(dx > 0 ? 1 : -1, 0);
            } else {
                movePlayer(0, dy > 0 ? 1 : -1);
            }
        }
    }, { passive: true });
}

function updateCheckpointBtnUI() {
    const cpBtn = document.getElementById('checkpoint-btn');
    if (!cpBtn) return;

    const hasCp = Boolean(
        currentLevel && (currentLevel.bossPhaseCheckpoint || currentLevel.lastCheckpoint)
    );
    cpBtn.style.display = hasCp ? 'inline-block' : 'none';
}
window.updateCheckpointBtnUI = updateCheckpointBtnUI;

const checkpointBtn = document.getElementById('checkpoint-btn');
if (checkpointBtn) {
    checkpointBtn.addEventListener('click', () => {
        if (currentLevel && currentLevel.bossPhaseCheckpoint) {
            restoreBossPhaseCheckpoint();
        } else if (currentLevel && currentLevel.lastCheckpoint) {
            respawnAtCheckpoint();
        }
    });
}

if (resetBtn) {
    resetBtn.addEventListener('click', () => {
        if (typeof SaveManager !== 'undefined') {
            const data = SaveManager.getData();
            data.checkpoint = null;
            SaveManager.persist();
        }
        loadLevel(currentLevelIndex);
        updateCheckpointBtnUI();
    });
}

if (overlayBtnReplay) {
    overlayBtnReplay.addEventListener('click', () => {
        if (!isGameOver && !hasWon) {
            if (overlay) overlay.style.display = "none";
            return;
        }
        if (hasWon) {
            if (window.LEVELS && currentLevelIndex >= window.LEVELS.length - 1) {
                if (typeof SaveManager !== 'undefined') SaveManager.reset();
                if (window.Leaderboard && typeof window.Leaderboard.resetSubmissionState === 'function') {
                    window.Leaderboard.resetSubmissionState();
                }
                levelCoinHistory = [];
                const continueBtn = document.getElementById('continue-btn');
                if (continueBtn) continueBtn.style.display = 'none';

                gameStarted = false;
                if (gameTimer) {
                    clearInterval(gameTimer);
                    gameTimer = null;
                }
                loadLevel(0);
            } else {
                loadLevel(currentLevelIndex);
            }
            return;
        }
        if (currentLevel && currentLevel.bossPhaseCheckpoint) {
            restoreBossPhaseCheckpoint();
        } else if (currentLevel && currentLevel.lastCheckpoint) {
            respawnAtCheckpoint();
        } else {
            loadLevel(currentLevelIndex);
        }
    });
}

if (overlayBtnNext) {
    overlayBtnNext.addEventListener('click', () => {
        if (currentLevelIndex < window.LEVELS.length - 1) {
            loadLevel(currentLevelIndex + 1);
            saveProgress(); // Sauvegarde le nouveau niveau et les pièces des niveaux précédents
        }
    });
}

if (startBtn) {
    startBtn.onclick = handleNewGameClick;
}

document.addEventListener('DOMContentLoaded', () => {
    setPlayerAvatar(window.chosenAvatar);

    if (window.LEVELS && window.LEVELS.length > 0) {
        let targetLevel = 0;
        const params = new URLSearchParams(window.location.search);
        const lvlParam = params.get('lvl') || params.get('level');
        const hashParam = window.location.hash.replace('#', '');
        const chosen = lvlParam || hashParam;

        if (chosen !== null && chosen !== "") {
            const parsedNum = parseInt(chosen, 10);
            if (!isNaN(parsedNum) && parsedNum >= 1 && parsedNum <= window.LEVELS.length) {
                targetLevel = parsedNum - 1;
            }
        }
        loadLevel(targetLevel);
    }

    loadProgress(); // Affiche le bouton "Continuer (Niveau X)" si une sauvegarde existe
});
// =========================================================================
// CHECKPOINT AUTOMATIQUE PAR PHASE DE BOSS 🧌
// =========================================================================
function saveBossPhaseCheckpoint(boss) {
    if (!currentLevel || !boss) return;

    const initialData = (typeof parseLevelMatrix === 'function' && window.LEVELS && window.LEVELS[currentLevelIndex])
        ? parseLevelMatrix(window.LEVELS[currentLevelIndex])
        : null;

    // Position sécurisée : dernier checkpoint actif > entrée de l'arène > départ du niveau
    let safePos = { x: currentLevel.player.x, y: currentLevel.player.y };
    if (currentLevel.lastCheckpoint) {
        safePos = { x: currentLevel.lastCheckpoint.x, y: currentLevel.lastCheckpoint.y };
    } else if (boss.arenaEntryPos) {
        safePos = { x: boss.arenaEntryPos.x, y: boss.arenaEntryPos.y };
    } else if (initialData && initialData.player) {
        safePos = { x: initialData.player.x, y: initialData.player.y };
    }

    currentLevel.bossPhaseCheckpoint = {
        type: 'bossPhase',
        x: safePos.x,
        y: safePos.y,
        safePos,
        bossHp: boss.hp,
        bossMaxHp: boss.maxHp,
        phase3Step: boss.phase3Step || 'classic',
        bossSpawnX: boss.spawnX !== undefined ? boss.spawnX : boss.x,
        bossSpawnY: boss.spawnY !== undefined ? boss.spawnY : boss.y,
        map: JSON.parse(JSON.stringify(currentLevel.map)),
        checkpoints: JSON.parse(JSON.stringify(currentLevel.checkpoints || [])),
        coins: JSON.parse(JSON.stringify(currentLevel.coins || [])),
        keys: JSON.parse(JSON.stringify(currentLevel.keys || [])),
        garlics: JSON.parse(JSON.stringify(currentLevel.garlics || [])),
        pumpkins: JSON.parse(JSON.stringify(currentLevel.pumpkins || [])),
        tombstones: JSON.parse(JSON.stringify(currentLevel.tombstones || [])),
        bows: JSON.parse(JSON.stringify(currentLevel.bows || [])),
        vampiresAlive: (currentLevel.vampires || []).map(v => v.alive),
        spiders: JSON.parse(JSON.stringify(currentLevel.spiders || [])),
        bats: JSON.parse(JSON.stringify(currentLevel.bats || [])),
        skulls: JSON.parse(JSON.stringify(currentLevel.skulls || [])),
        bones: JSON.parse(JSON.stringify(currentLevel.bones || []))
    };

    if (typeof SaveManager !== 'undefined') {
        SaveManager.saveCheckpoint(currentLevel.bossPhaseCheckpoint);
    }
}

function restoreBossPhaseCheckpoint() {
    if (!currentLevel || !currentLevel.bossPhaseCheckpoint) return;
    const snap = currentLevel.bossPhaseCheckpoint;
    const now = Date.now();

    // 1. Replace le joueur à la position sécurisée et annule les malus
    currentLevel.player.x = snap.safePos.x;
    currentLevel.player.y = snap.safePos.y;
    currentLevel.player.fromX = snap.safePos.x;
    currentLevel.player.fromY = snap.safePos.y;
    currentLevel.player.moveStartTime = now;
    currentLevel.player.slowDebuffEndTime = 0;
    currentLevel.player.wallHurtEndTime = 0;
    currentLevel.player.garlicPowerTime = 0;
    currentLevel.player.pumpkinPowerTime = 0;

    // 2. Restaure la matrice et les objets (pièces, tombes, arcs, checkpoints)
    if (snap.map) currentLevel.map = JSON.parse(JSON.stringify(snap.map));
    if (snap.checkpoints) currentLevel.checkpoints = JSON.parse(JSON.stringify(snap.checkpoints));
    if (snap.coins) currentLevel.coins = JSON.parse(JSON.stringify(snap.coins));
    if (snap.keys) currentLevel.keys = JSON.parse(JSON.stringify(snap.keys));
    if (snap.garlics) currentLevel.garlics = JSON.parse(JSON.stringify(snap.garlics));
    if (snap.pumpkins) currentLevel.pumpkins = JSON.parse(JSON.stringify(snap.pumpkins));
    if (snap.tombstones) currentLevel.tombstones = JSON.parse(JSON.stringify(snap.tombstones));
    if (snap.bones) currentLevel.bones = JSON.parse(JSON.stringify(snap.bones));

    if (snap.bows) {
        currentLevel.bows = JSON.parse(JSON.stringify(snap.bows));
        currentLevel.bows.forEach(b => { b.chargeStartTime = null; });
    }

    // 3. Réinitialise les monstres annexes (Vampires, Zombies, Sorcières) au début du niveau
    const initialLevel = (typeof parseLevelMatrix === 'function' && window.LEVELS && window.LEVELS[currentLevelIndex])
        ? parseLevelMatrix(window.LEVELS[currentLevelIndex])
        : null;

    if (initialLevel) {
        currentLevel.vampires = initialLevel.vampires;
        currentLevel.vampires.forEach((v, idx) => {
            v.fromX = v.x;
            v.fromY = v.y;
            v.chasing = false;
            v.alertTimer = 0;
            v.stepStartTime = 0;
            if (Array.isArray(snap.vampiresAlive) && snap.vampiresAlive[idx] !== undefined) {
                v.alive = snap.vampiresAlive[idx];
            }
        });
        currentLevel.zombies = initialLevel.zombies;
        currentLevel.witches = initialLevel.witches;
    }

    if (snap.spiders) {
        currentLevel.spiders = JSON.parse(JSON.stringify(snap.spiders));
        currentLevel.spiders.forEach(s => {
            s.state = 'idle';
            s.x = s.spawnX;
            s.y = s.spawnY;
            s.fromX = s.spawnX;
            s.fromY = s.spawnY;
            s.targetX = s.spawnX;
            s.targetY = s.spawnY;
            s.targetWebX = null;
            s.targetWebY = null;
            s.stepStartTime = 0;
        });
    }

    if (snap.bats) {
        currentLevel.bats = JSON.parse(JSON.stringify(snap.bats));
        currentLevel.bats.forEach(b => {
            b.fromX = b.x;
            b.fromY = b.y;
            b.stepStartTime = 0;
        });
    }

    if (snap.skulls) {
        currentLevel.skulls = JSON.parse(JSON.stringify(snap.skulls));
        currentLevel.skulls.forEach(s => {
            s.fromX = s.x;
            s.fromY = s.y;
            s.moveStartTime = 0;
            s.targetBone = null;
            s.chargeEnd = 0;
        });
    }

    // 4. Restaure le Boss à sa position initiale avec ses PV et sa phase sauvegardés
    for (let y = 0; y < currentLevel.rows; y++) {
        for (let x = 0; x < currentLevel.cols; x++) {
            if (currentLevel.map[y][x] === 3) currentLevel.map[y][x] = 0;
        }
    }

    currentLevel.miniTrolls = [];
    if (currentLevel.trolls && currentLevel.trolls.length > 0) {
        const boss = currentLevel.trolls[0];
        boss.x = snap.bossSpawnX;
        boss.y = snap.bossSpawnY;
        boss.spawnX = snap.bossSpawnX;
        boss.spawnY = snap.bossSpawnY;
        boss.hp = snap.bossHp;
        boss.maxHp = snap.bossMaxHp;
        boss.alive = true;

        // Réoccupe le bloc 2x2 dans la matrice
        for (let oy = 0; oy < 2; oy++) {
            for (let ox = 0; ox < 2; ox++) {
                if (currentLevel.map[boss.y + oy]) {
                    currentLevel.map[boss.y + oy][boss.x + ox] = 3;
                }
            }
        }

        // Réinitialise les états d'attaque et applique la phase correspondante
        boss.meleeChargeEnd = 0;
        boss.chargedEnd = 0;
        boss.chargedAim = null;
        boss.dashChargeEnd = 0;
        boss.dashAim = null;
        boss.isDashing = false;
        boss.stunEnd = 0;
        boss.dyingEndTime = 0;
        boss.dyingStartTime = 0;
        boss.behindCoverSince = null;
        boss.cooldownEnd = now + 1200;

        const bossCfg = window.BOSS_CONFIG || {};
        if (boss.hp === 2) {
            // Phase 2 : réinvoque la horde de Mini-Trolls définie dans monsters.js
            if (typeof window.spawnMiniTrollHorde === 'function') {
                window.spawnMiniTrollHorde(boss, bossCfg.MINI_TROLL_COUNT_P2);
            }
        } else if (boss.hp === 1) {
            // Phase 3 : réinvoque la vague d'entrée et réinitialise le cycle sur 'classic'
            boss.phase3Step = 'classic';
            if (typeof window.spawnMiniTrollHorde === 'function') {
                window.spawnMiniTrollHorde(boss, bossCfg.MINI_TROLL_COUNT_P3_ENTRY);
            }
        }
    }

    // 5. Nettoie tous les projectiles et effets actifs
    currentLevel.potions = [];
    currentLevel.potionSplashes = [];
    currentLevel.acidPuddles = [];
    currentLevel.bombs = [];
    currentLevel.arrows = [];
    currentLevel.shockwaves = [];
    currentLevel.boneProjectiles = [];
    currentLevel.tpEffect = null;

    // 6. Relance le combat et rafraîchit immédiatement la barre de vie (❤️) du Boss
    isGameOver = false;
    isDying = false;
    hasWon = false;

    updateStatsUI();
    if (overlay) overlay.style.display = "none";
    render();
}
function toggleFullScreen() {
    const gameContainer = document.getElementById('game-wrapper');
    const btn = document.getElementById('fullscreen-btn');

    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        if (gameContainer.requestFullscreen) gameContainer.requestFullscreen();
        else if (gameContainer.webkitRequestFullscreen) gameContainer.webkitRequestFullscreen();
        if (btn) btn.textContent = "✕ Quitter plein écran";
    } else {
        if (document.exitFullscreen) document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        if (btn) btn.textContent = "⛶ Plein écran";
    }
}

document.addEventListener('fullscreenchange', () => {
    resizeGame();
    const btn = document.getElementById('fullscreen-btn');
    if (!document.fullscreenElement && btn) btn.textContent = "⛶ Plein écran";
});
document.addEventListener('webkitfullscreenchange', () => {
    resizeGame();
    const btn = document.getElementById('fullscreen-btn');
    if (!document.webkitFullscreenElement && btn) btn.textContent = "⛶ Plein écran";
});
// --- GESTION AUTOMATIQUE DES BOUTONS RECOMMENCER & CHECKPOINT ---
(function () {
    const cpBtn = document.getElementById('checkpoint-btn');
    const oldResetBtn = document.getElementById('reset-btn');

    // 1. Remplace l'action du bouton "Recommencer" pour repartir toujours au début du niveau
    if (oldResetBtn) {
        const cleanResetBtn = oldResetBtn.cloneNode(true);
        oldResetBtn.parentNode.replaceChild(cleanResetBtn, oldResetBtn);
        cleanResetBtn.addEventListener('click', () => {
            if (typeof SaveManager !== 'undefined') {
                const data = SaveManager.getData();
                data.checkpoint = null;
                SaveManager.persist();
            }
            loadLevel(currentLevelIndex);
        });
    }

    // 2. Branche le clic sur le bouton "Checkpoint"
    if (cpBtn) {
        cpBtn.addEventListener('click', () => {
            if (currentLevel && currentLevel.bossPhaseCheckpoint) {
                restoreBossPhaseCheckpoint();
            } else if (currentLevel && currentLevel.lastCheckpoint) {
                respawnAtCheckpoint();
            }
        });

        // 3. Affiche ou masque automatiquement le bouton toutes les 300ms
        setInterval(() => {
            const hasCp = Boolean(
                currentLevel && (currentLevel.bossPhaseCheckpoint || currentLevel.lastCheckpoint)
            );
            cpBtn.style.display = hasCp ? 'inline-block' : 'none';
        }, 300);
    }
})();

    // Exposition minimale pour les evenements HTML et guide.js
    window.setPlayerAvatar = setPlayerAvatar;
    window.setPlayerPseudo = setPlayerPseudo;
    window.openPseudoEditor = openPseudoEditor;
    window.handleNewGameClick = handleNewGameClick;
    window.toggleFullScreen = toggleFullScreen;
    window.startGame = startGame;
    window.isGameActive = () => gameStarted && !isGameOver && !hasWon && !isDying;
    if (typeof startGameCycle === 'function') {
        window.startGameCycle = startGameCycle;
    }
})();