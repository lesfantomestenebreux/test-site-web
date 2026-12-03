/* ==========================================================================
   LEADERBOARD.JS — CLASSEMENT EN DIRECT (TOP 10) VIA GOOGLE APPS SCRIPT
   ========================================================================== */

(function () {
    const API_URL = "https://script.google.com/macros/s/AKfycbzeTHwa5C4SChjsWcqhWRjV4S_tB-GXh35dZe0Pl_mnDGsOUyaMQB5rMrXkqyuJW6g3Kw/exec";
    const PLAYER_ID_KEY = "laby_player_id";

    let scoreSubmitted = false;
    let isSubmitting = false;

    function getOrCreatePlayerId() {
        try {
            let playerId = localStorage.getItem(PLAYER_ID_KEY);
            if (!playerId || !playerId.trim()) {
                playerId = "pid_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
                localStorage.setItem(PLAYER_ID_KEY, playerId);
            }
            return playerId;
        } catch (err) {
            return "pid_mem_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        }
    }

    function escapeHTML(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function formatSeconds(totalSeconds) {
        const sec = Math.max(0, Math.floor(Number(totalSeconds) || 0));
        const mins = Math.floor(sec / 60);
        const rem = sec % 60;
        return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
    }

    function normalizeTopList(data) {
        const rawList = Array.isArray(data)
            ? data
            : (data && Array.isArray(data.top) ? data.top : []);

        return rawList.slice(0, 10).map((entry) => {
            const rawSec = Number(entry.finalTime);
            let formattedTime = "00:00";

            if (entry.finalTime !== undefined && entry.finalTime !== null && entry.finalTime !== "" && Number.isFinite(rawSec)) {
                formattedTime = formatSeconds(rawSec);
            } else if (typeof entry.formattedTime === "string" && /^\d{1,3}:\d{2}$/.test(entry.formattedTime.trim())) {
                formattedTime = entry.formattedTime.trim();
            } else if (typeof entry.formattedFinalTime === "string" && /^\d{1,3}:\d{2}$/.test(entry.formattedFinalTime.trim())) {
                formattedTime = entry.formattedFinalTime.trim();
            }

            return {
                pseudo: String(entry.pseudo || "Anonyme").trim().slice(0, 20),
                formattedTime,
                coins: Number.isFinite(Number(entry.coins))
                    ? Number(entry.coins)
                    : (Number.isFinite(Number(entry.totalCoins)) ? Number(entry.totalCoins) : 0)
            };
        });
    }

    const Leaderboard = {
        API_URL,

        getPlayerId: getOrCreatePlayerId,

        resetSubmissionState() {
            scoreSubmitted = false;
            isSubmitting = false;
        },

        async fetchTop10() {
            const urlWithTs = `${API_URL}?t=${Date.now()}`;
            const response = await fetch(urlWithTs, {
                method: "GET",
                mode: "cors",
                redirect: "follow"
            });

            if (!response.ok) {
                throw new Error(`Erreur HTTP ${response.status}`);
            }

            const text = await response.text();
            const data = JSON.parse(text);
            return normalizeTopList(data);
        },

        async submitScore(pseudo, scoreData) {
            if (scoreSubmitted || isSubmitting) {
                throw new Error("Score déjà envoyé pour cette partie.");
            }

            const cleanPseudo = String(pseudo || "").trim();
            if (cleanPseudo.length < 3 || cleanPseudo.length > 20) {
                throw new Error("Le pseudo doit contenir entre 3 et 20 caractères.");
            }

            const payload = {
                playerId: getOrCreatePlayerId(),
                pseudo: cleanPseudo,
                totalTime: scoreData ? Number(scoreData.totalTime || 0) : 0,
                finalTime: scoreData ? Number(scoreData.finalTime || 0) : 0,
                formattedFinalTime: scoreData ? (scoreData.formattedFinalTime || "00:00") : "00:00",
                formattedTotalTime: scoreData ? (scoreData.formattedTotalTime || "00:00") : "00:00",
                totalCoins: scoreData ? Number(scoreData.totalCoins || 0) : 0
            };

            isSubmitting = true;
            try {
                const response = await fetch(API_URL, {
                    method: "POST",
                    mode: "cors",
                    redirect: "follow",
                    headers: {
                        "Content-Type": "text/plain;charset=utf-8"
                    },
                    body: JSON.stringify(payload)
                });

                if (!response.ok) {
                    throw new Error(`Erreur HTTP ${response.status}`);
                }

                const text = await response.text();
                const data = JSON.parse(text);
                if (data && data.error) {
                    throw new Error(data.error);
                }

                scoreSubmitted = true;

                if (data && data.secretData && data.secretData.secretUnlocked &&
                    window.SecretReward && typeof window.SecretReward.unlockFromServer === "function") {
                    window.SecretReward.unlockFromServer(data.secretData);
                }

                if (Array.isArray(data) || (data && Array.isArray(data.top))) {
                    return normalizeTopList(data);
                }
                return await this.fetchTop10();
            } finally {
                isSubmitting = false;
            }
        },

        setStatus(text, tone = "info") {
            const statusEl = document.getElementById("leaderboard-status");
            if (!statusEl) return;

            const colors = {
                info: "#9ca3af",
                loading: "#fcd34d",
                success: "#4ade80",
                error: "#f87171"
            };
            statusEl.style.color = colors[tone] || colors.info;
            statusEl.textContent = text;
        },

        renderLeaderboardHTML(initialStatusText = "⏳ Chargement du classement...") {
            return `
                <div style="margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(15,23,42,0.72);border:1.5px solid rgba(255,102,0,0.55);color:#f3f4f6;text-align:left;">
                    <div style="font-weight:700;color:#ff9e00;font-size:0.88rem;margin-bottom:4px;text-align:center;">
                        🏆 Classement en direct — Top 10
                    </div>
                    <div id="leaderboard-status" style="font-size:0.76rem;text-align:center;color:#fcd34d;margin-bottom:6px;">
                        ${escapeHTML(initialStatusText)}
                    </div>
                    <div id="leaderboard-list" style="max-height:150px;overflow-y:auto;overflow-x:hidden;font-size:0.78rem;">
                        <div style="text-align:center;color:#9ca3af;padding:4px 0;">⏳ Chargement...</div>
                    </div>
                </div>
            `;
        },

        updateListUI(topList) {
            const listEl = document.getElementById("leaderboard-list");
            if (!listEl) return;

            if (!Array.isArray(topList) || topList.length === 0) {
                listEl.innerHTML = `<div style="text-align:center;color:#9ca3af;padding:4px 0;">Aucun score enregistré pour le moment.</div>`;
                return;
            }

            const medals = ["🥇", "🥈", "🥉"];
            const rowsHTML = topList.map((entry, idx) => {
                const rankLabel = idx < 3 ? `#${idx + 1} ${medals[idx]}` : `#${idx + 1}`;
                const rowBg = idx % 2 === 0 ? "rgba(255,255,255,0.04)" : "transparent";
                const rankColor = idx === 0 ? "#ffd166" : (idx === 1 ? "#e2e8f0" : (idx === 2 ? "#f4a261" : "#9ca3af"));

                return `
                    <tr style="background:${rowBg};border-bottom:1px solid rgba(255,255,255,0.06);">
                        <td style="padding:2px 4px;font-weight:700;color:${rankColor};white-space:nowrap;width:46px;">${rankLabel}</td>
                        <td style="padding:2px 4px;color:#f3f4f6;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHTML(entry.pseudo)}</td>
                        <td style="padding:2px 4px;color:#4ade80;font-weight:700;text-align:right;white-space:nowrap;width:54px;">${escapeHTML(entry.formattedTime)}</td>
                        <td style="padding:2px 4px;color:#fcd34d;text-align:right;white-space:nowrap;width:52px;">🪙${entry.coins}</td>
                    </tr>
                `;
            }).join("");

            listEl.innerHTML = `
                <table style="width:100%;border-collapse:collapse;table-layout:fixed;">
                    <thead>
                        <tr style="color:#9ca3af;font-size:0.70rem;border-bottom:1px solid rgba(255,255,255,0.14);">
                            <th style="padding:2px 4px;text-align:left;width:46px;">Rang</th>
                            <th style="padding:2px 4px;text-align:left;">Pseudo</th>
                            <th style="padding:2px 4px;text-align:right;width:54px;">Temps</th>
                            <th style="padding:2px 4px;text-align:right;width:52px;">Pièces</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHTML}
                    </tbody>
                </table>
            `;
        },
        openModal() {
            const hostContainer =
                document.fullscreenElement ||
                document.webkitFullscreenElement ||
                document.getElementById("game-wrapper") ||
                document.body;

            let modal = document.getElementById("leaderboard-modal");
            if (!modal) {
                modal = document.createElement("div");
                modal.id = "leaderboard-modal";
                modal.style.cssText = [
                    "position:fixed", "inset:0", "z-index:2147483646",
                    "display:flex", "align-items:center", "justify-content:center",
                    "background:rgba(10, 12, 20, 0.85)", "backdrop-filter:blur(4px)",
                    "padding:16px"
                ].join(";");
            }

            if (modal.parentElement !== hostContainer) {
                hostContainer.appendChild(modal);
            }

            modal.innerHTML = `
                <div style="background:#151822;border:2px solid #ff6600;border-radius:14px;padding:18px;max-width:420px;width:100%;color:#f3f4f6;box-shadow:0 16px 40px rgba(0,0,0,0.75);">
                    ${this.renderLeaderboardHTML("⏳ Chargement du classement...")}
                    <div style="text-align:center;margin-top:12px;">
                        <button id="leaderboard-modal-close" type="button" style="padding:7px 20px;border-radius:8px;border:1px solid #4b5563;background:#262c3d;color:#f3f4f6;font-weight:600;cursor:pointer;">
                            Fermer
                        </button>
                    </div>
                </div>
            `;
            modal.style.display = "flex";

            const closeBtn = document.getElementById("leaderboard-modal-close");
            closeBtn.onclick = () => { modal.style.display = "none"; };
            modal.onclick = (e) => {
                if (e.target === modal) modal.style.display = "none";
            };

            this.fetchTop10()
                .then((topList) => {
                    this.setStatus("Classement actualisé en direct", "success");
                    this.updateListUI(topList);
                })
                .catch(() => {
                    this.setStatus("⚠️ Impossible de charger le classement.", "error");
                });
        },
    };
    
    window.Leaderboard = Leaderboard;
    
})();
