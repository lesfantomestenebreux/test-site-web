/* ==========================================================================
   SAVE_MANAGER.JS — GESTIONNAIRE CENTRALISÉ DE SAUVEGARDE, CHRONO & SCORE
   ========================================================================== */

(function () {
    const STORAGE_KEY = 'laby_save_v1';
    const LEGACY_KEY = 'labyrinthe_save';
    const INTEGRITY_SALT = 'L4BY_R7_2026_CHK';
    const BONUS_SECONDS_PER_COIN = 20; // Nombre de secondes retirées au chrono par pièce récoltée

    function createDefaultData() {
        return {
            levelIndex: 0,
            totalValidatedTime: 0,
            currentLevelTime: 0,
            checkpoint: null,
            coinsByLevel: [],
            stats: {
                deaths: 0,
                vampiresKilled: 0,
                monstersDefeated: 0
            },
            checksum: ''
        };
    }

    // Empreinte simple (FNV-1a 32-bit) sur les champs critiques pour décourager la triche manuelle
    function computeChecksum(data) {
        const payload = JSON.stringify({
            l: data.levelIndex,
            tv: data.totalValidatedTime,
            cl: data.currentLevelTime,
            cp: data.checkpoint ? {
                x: data.checkpoint.x,
                y: data.checkpoint.y,
                bossHp: data.checkpoint.bossHp ?? null,
                v: Array.isArray(data.checkpoint.vampiresAlive) ? data.checkpoint.vampiresAlive.length : 0
            } : null,
            c: data.coinsByLevel,
            s: data.stats
        }) + '|' + INTEGRITY_SALT;

        let hash = 0x811c9dc5;
        for (let i = 0; i < payload.length; i++) {
            hash ^= payload.charCodeAt(i);
            hash = Math.imul(hash, 0x01000193);
        }
        return (hash >>> 0).toString(16).padStart(8, '0');
    }

    function formatTime(totalSeconds) {
        const sec = Math.max(0, Math.floor(totalSeconds || 0));
        const mins = Math.floor(sec / 60);
        const rem = sec % 60;
        return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
    }

    const SaveManager = {
        _data: createDefaultData(),
        _hasValidStoredSave: false,

        /**
         * Charge la sauvegarde depuis localStorage et vérifie son checksum.
         */
        load() {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) {
                this._data = createDefaultData();
                this._hasValidStoredSave = false;
                return this._data;
            }

            try {
                const parsed = JSON.parse(raw);
                if (!parsed || typeof parsed !== 'object') {
                    throw new Error('Format de sauvegarde invalide');
                }

                const normalized = {
                    levelIndex: Number.isInteger(parsed.levelIndex) && parsed.levelIndex >= 0 ? parsed.levelIndex : 0,
                    totalValidatedTime: typeof parsed.totalValidatedTime === 'number' && parsed.totalValidatedTime >= 0 ? parsed.totalValidatedTime : 0,
                    currentLevelTime: typeof parsed.currentLevelTime === 'number' && parsed.currentLevelTime >= 0 ? parsed.currentLevelTime : 0,
                    checkpoint: parsed.checkpoint && typeof parsed.checkpoint === 'object' ? parsed.checkpoint : null,
                    coinsByLevel: Array.isArray(parsed.coinsByLevel) ? parsed.coinsByLevel : [],
                    stats: {
                        deaths: parsed.stats && Number.isFinite(parsed.stats.deaths) ? parsed.stats.deaths : 0,
                        vampiresKilled: parsed.stats && Number.isFinite(parsed.stats.vampiresKilled) ? parsed.stats.vampiresKilled : 0,
                        monstersDefeated: parsed.stats && Number.isFinite(parsed.stats.monstersDefeated) ? parsed.stats.monstersDefeated : 0
                    },
                    checksum: typeof parsed.checksum === 'string' ? parsed.checksum : ''
                };

                const expected = computeChecksum(normalized);
                if (normalized.checksum !== expected) {
                    console.warn('[SaveManager] Empreinte de sauvegarde invalide : réinitialisation.');
                    this.reset();
                    return this._data;
                }

                this._data = normalized;
                this._hasValidStoredSave = true;
                return this._data;
            } catch (err) {
                console.warn('[SaveManager] Sauvegarde corrompue, suppression.', err);
                this.reset();
                return this._data;
            }
        },

        /**
         * Retourne une référence aux données chargées.
         */
        getData() {
            return this._data;
        },

        /**
         * Recalcule le checksum et écrit dans localStorage.
         */
        persist() {
            try {
                this._data.checksum = computeChecksum(this._data);
                localStorage.setItem(STORAGE_KEY, JSON.stringify(this._data));
                this._hasValidStoredSave = true;
            } catch (err) {
                console.error('[SaveManager] Impossible de sauvegarder dans localStorage :', err);
            }
        },

        /**
         * Retourne true si une sauvegarde valide existe avec une réelle progression.
         */
        hasActiveSave() {
            if (!this._hasValidStoredSave) {
                this.load();
            }
            if (!this._hasValidStoredSave) return false;

            const d = this._data;
            return (
                d.levelIndex > 0 ||
                d.checkpoint !== null ||
                d.currentLevelTime > 0 ||
                d.totalValidatedTime > 0
            );
        },

        /**
         * Incrémente le chronomètre actif d'une seconde uniquement en jeu actif.
         */
        tick() {
            const statusOverlay = document.getElementById('status-overlay');
            const isStatusOpen = statusOverlay && statusOverlay.style.display === 'flex';
            const isTabHidden = typeof document !== 'undefined' && document.hidden;

            const active =
                !isTabHidden &&
                !isStatusOpen &&
                (typeof window.isGameActive === 'function' ? window.isGameActive() : true);

            if (!active) return;

            this._data.currentLevelTime += 1;
            this.persist();
        },

        /**
         * Enregistre l'état complet d'un checkpoint (M) ou d'une phase de Boss.
         */
        saveCheckpoint(snapshotData) {
            if (!snapshotData || typeof snapshotData !== 'object') return;

            this._data.checkpoint = JSON.parse(JSON.stringify(snapshotData));
            if (typeof currentLevelIndex === 'number' && currentLevelIndex >= 0) {
                this._data.levelIndex = currentLevelIndex;
            }
            this.persist();
        },

        /**
         * Valide la fin d'un niveau : cumule le temps, efface le checkpoint, met à jour pièces & niveau.
         */
        completeLevel(levelIndex, coinsEarned) {
            const idx = Number.isInteger(levelIndex) && levelIndex >= 0 ? levelIndex : this._data.levelIndex;

            this._data.totalValidatedTime += this._data.currentLevelTime;
            this._data.currentLevelTime = 0;
            this._data.checkpoint = null;

            if (coinsEarned !== undefined && coinsEarned !== null) {
                this._data.coinsByLevel[idx] = JSON.parse(JSON.stringify(coinsEarned));
            }

            const maxLevelIdx = (window.LEVELS && window.LEVELS.length > 0) ? window.LEVELS.length - 1 : idx;
            this._data.levelIndex = Math.min(idx + 1, maxLevelIdx);

            this.persist();
        },

        /**
         * Incrémente une statistique (deaths, vampiresKilled, monstersDefeated).
         */
        recordStat(key, delta = 1) {
            if (!this._data.stats || typeof this._data.stats[key] !== 'number') return;
            this._data.stats[key] += delta;
            this.persist();
        },

        /**
         * Calcule le temps total, le total de pièces et le Temps Final officiel.
         */
        getFinalScore(bonusSecondsPerCoin = BONUS_SECONDS_PER_COIN) {
            const totalTime = (this._data.totalValidatedTime || 0) + (this._data.currentLevelTime || 0);
            const totalCoins = (this._data.coinsByLevel || []).reduce((sum, entry) => {
                if (typeof entry === 'number') return sum + entry;
                if (entry && typeof entry.got === 'number') return sum + entry.got;
                return sum;
            }, 0);

            const bonusSeconds = totalCoins * bonusSecondsPerCoin;
            const finalTime = Math.max(0, totalTime - bonusSeconds);

            return {
                totalTime,
                totalCoins,
                bonusSeconds,
                finalTime,
                formattedTotalTime: formatTime(totalTime),
                formattedFinalTime: formatTime(finalTime)
            };
        },

        formatTime,

        /**
         * Supprime la sauvegarde et remet toutes les valeurs à zéro.
         */
        reset() {
            localStorage.removeItem(STORAGE_KEY);
            localStorage.removeItem(LEGACY_KEY);
            this._data = createDefaultData();
            this._hasValidStoredSave = false;
        },

        /**
         * Affiche une modale stylisée de confirmation avant d'écraser une partie en cours.
         */
        confirmNewGame(onConfirm) {
            if (!this.hasActiveSave()) {
                this.reset();
                if (typeof onConfirm === 'function') onConfirm();
                return;
            }

            const hostContainer =
                document.fullscreenElement ||
                document.webkitFullscreenElement ||
                document.getElementById('game-wrapper') ||
                document.body;

            let modal = document.getElementById('save-confirm-modal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'save-confirm-modal';
                modal.style.cssText = [
                    'position:fixed', 'inset:0', 'z-index:2147483646',
                    'display:flex', 'align-items:center', 'justify-content:center',
                    'background:rgba(10, 12, 20, 0.82)', 'backdrop-filter:blur(4px)',
                    'font-family:inherit'
                ].join(';');
 
                modal.innerHTML = `
                    <div style="background:#1c2030;border:2px solid #ff4444;border-radius:12px;padding:24px;max-width:380px;width:90%;text-align:center;color:#f3f4f6;box-shadow:0 12px 32px rgba(0,0,0,0.6);">
                        <h3 style="margin:0 0 12px;color:#ff5c5c;font-size:1.25rem;">⚠️ Nouvelle partie</h3>
                        <p style="margin:0 0 20px;line-height:1.5;color:#d1d5db;">Êtes-vous sûr ? Vous allez perdre votre progression en cours.</p>
                        <div style="display:flex;gap:12px;justify-content:center;">
                            <button id="save-confirm-cancel" type="button" style="padding:10px 18px;border-radius:8px;border:1px solid #4b5563;background:#2b3145;color:#f3f4f6;cursor:pointer;font-weight:600;">Annuler</button>
                            <button id="save-confirm-ok" type="button" style="padding:10px 18px;border-radius:8px;border:none;background:#e63946;color:#ffffff;cursor:pointer;font-weight:700;">Recommencer</button>
                        </div>
                    </div>
                `;
            }

            if (modal.parentElement !== hostContainer) {
                hostContainer.appendChild(modal);
            }

            modal.style.display = 'flex';

            const cancelBtn = document.getElementById('save-confirm-cancel');
            const okBtn = document.getElementById('save-confirm-ok');

            cancelBtn.onclick = () => {
                modal.style.display = 'none';
            };

            okBtn.onclick = () => {
                modal.style.display = 'none';
                this.reset();
                if (typeof onConfirm === 'function') onConfirm();
            };
        }
    };

    // Charge automatiquement les données au démarrage du script
    SaveManager.load();
    window.SaveManager = SaveManager;
})();
