/* ==========================================================================
   LEADERBOARD.JS — CLASSEMENT EN DIRECT (TOP 10) VIA GOOGLE APPS SCRIPT
   ========================================================================== */

(function () {
    const API_URL = "https://script.google.com/macros/s/AKfycbzeTHwa5C4SChjsWcqhWRjV4S_tB-GXh35dZe0Pl_mnDGsOUyaMQB5rMrXkqyuJW6g3Kw/exec";

    let scoreSubmitted = false;
    let isSubmitting = false;

    function escapeHTML(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function normalizeTopList(data) {
        const rawList = Array.isArray(data)
            ? data
            : (data && Array.isArray(data.top) ? data.top : []);

        return rawList.slice(0, 10).map((entry) => ({
            pseudo: String(entry.pseudo || "Anonyme").trim().slice(0, 20),
            formattedTime: entry.formattedTime || entry.formattedFinalTime || "00:00",
            coins: Number.isFinite(Number(entry.coins))
                ? Number(entry.coins)
                : (Number.isFinite(Number(entry.totalCoins)) ? Number(entry.totalCoins) : 0)
        }));
    }

    const Leaderboard = {
        API_URL,

        /**
         * Réinitialise le verrou anti-double envoi (utile lors d'une nouvelle partie).
         */
        resetSubmissionState() {
            scoreSubmitted = false;
            isSubmitting = false;
        },

        /**
         * Récupère le Top 10 actuel depuis Google Apps Script (GET).
         * @returns {Promise<Array<{pseudo: string, formattedTime: string, coins: number}>>}
         */
        async fetchTop10() {
            const response = await fetch(API_URL, {
                method: "GET",
                cache: "no-store"
            });

            if (!response.ok) {
                throw new Error(`Erreur HTTP ${response.status}`);
            }

            const data = await response.json();
            return normalizeTopList(data);
        },

        /**
         * Valide le pseudo (3 à 20 caractères) et envoie le score en POST.
         * Utilise text/plain pour éviter les requêtes CORS preflight avec Google Apps Script.
         * @param {string} pseudo
         * @param {object} scoreData - Résultat de SaveManager.getFinalScore()
         * @returns {Promise<Array<{pseudo: string, formattedTime: string, coins: number}>>}
         */
        async submitScore(pseudo, scoreData) {
            if (scoreSubmitted || isSubmitting) {
                throw new Error("Score déjà envoyé pour cette partie.");
            }

            const cleanPseudo = String(pseudo || "").trim();
            if (cleanPseudo.length < 3 || cleanPseudo.length > 20) {
                throw new Error("Le pseudo doit contenir entre 3 et 20 caractères.");
            }

            const payload = {
                pseudo: cleanPseudo,
                finalTime: scoreData ? Number(scoreData.finalTime || 0) : 0,
                formattedFinalTime: scoreData ? (scoreData.formattedFinalTime || "00:00") : "00:00",
                formattedTotalTime: scoreData ? (scoreData.formattedTotalTime || "00:00") : "00:00",
                totalCoins: scoreData ? Number(scoreData.totalCoins || 0) : 0
            };

            isSubmitting = true;
            try {
                const response = await fetch(API_URL, {
                    method: "POST",
                    headers: {
                        "Content-Type": "text/plain;charset=utf-8"
                    },
                    body: JSON.stringify(payload)
                });

                if (!response.ok) {
                    throw new Error(`Erreur HTTP ${response.status}`);
                }

                const data = await response.json();
                scoreSubmitted = true;

                // Si l'API renvoie directement le Top 10 mis à jour, on l'utilise, sinon on recharge
                if (Array.isArray(data) || (data && Array.isArray(data.top))) {
                    return normalizeTopList(data);
                }
                return await this.fetchTop10();
            } finally {
                isSubmitting = false;
            }
        },

        /**
         * Génère le bloc HTML du formulaire d'envoi et du classement Top 10.
         * @returns {string}
         */
        renderLeaderboardHTML() {
            const formBlock = scoreSubmitted
                ? `<div id="leaderboard-form-area" style="margin-bottom:10px;padding:7px 10px;border-radius:8px;background:rgba(40,167,69,0.18);border:1px solid #28a745;color:#4ade80;font-weight:700;text-align:center;font-size:0.86rem;">
                       ✅ Score enregistré !
                   </div>`
                : `<div id="leaderboard-form-area" style="margin-bottom:10px;">
                       <div style="display:flex;gap:6px;align-items:center;">
                           <input id="leaderboard-pseudo" type="text" maxlength="20" placeholder="Ton pseudo..." autocomplete="off"
                               style="flex:1;min-width:0;padding:7px 10px;border-radius:8px;border:1px solid #4b5563;background:#0f131c;color:#f3f4f6;font-size:0.85rem;outline:none;">
                           <button id="leaderboard-submit-btn" type="button"
                               style="padding:7px 12px;border-radius:8px;border:none;background:linear-gradient(135deg,#ff6600,#ff9e00);color:#111;font-weight:700;font-size:0.83rem;cursor:pointer;white-space:nowrap;">
                               🏆 Envoyer mon score
                           </button>
                       </div>
                       <div id="leaderboard-feedback" style="margin-top:5px;font-size:0.78rem;color:#f87171;min-height:14px;text-align:center;"></div>
                   </div>`;

            return `
                <div style="margin-top:12px;padding:12px 14px;border-radius:10px;background:rgba(15,23,42,0.72);border:1.5px solid rgba(255,102,0,0.55);color:#f3f4f6;text-align:left;">
                    <div style="font-weight:700;color:#ff9e00;font-size:0.96rem;margin-bottom:8px;text-align:center;">
                        🏆 Classement en direct — Top 10
                    </div>
                    ${formBlock}
                    <div id="leaderboard-list" style="max-height:175px;overflow-y:auto;font-size:0.82rem;">
                        <div style="text-align:center;color:#9ca3af;padding:8px 0;">⏳ Chargement du classement...</div>
                    </div>
                </div>
            `;
        },

        /**
         * Met à jour le contenu de #leaderboard-list avec les entrées du Top 10.
         * @param {Array<{pseudo: string, formattedTime: string, coins: number}>} topList
         */
        updateListUI(topList) {
            const listEl = document.getElementById("leaderboard-list");
            if (!listEl) return;

            if (!Array.isArray(topList) || topList.length === 0) {
                listEl.innerHTML = `<div style="text-align:center;color:#9ca3af;padding:8px 0;">Aucun score enregistré pour le moment. Sois le premier !</div>`;
                return;
            }

            const medals = ["🥇", "🥈", "🥉"];
            const rowsHTML = topList.map((entry, idx) => {
                const rankLabel = idx < 3 ? `#${idx + 1} ${medals[idx]}` : `#${idx + 1}`;
                const rowBg = idx % 2 === 0 ? "rgba(255,255,255,0.04)" : "transparent";
                const rankColor = idx === 0 ? "#ffd166" : (idx === 1 ? "#e2e8f0" : (idx === 2 ? "#f4a261" : "#9ca3af"));

                return `
                    <tr style="background:${rowBg};border-bottom:1px solid rgba(255,255,255,0.06);">
                        <td style="padding:4px 6px;font-weight:700;color:${rankColor};white-space:nowrap;">${rankLabel}</td>
                        <td style="padding:4px 6px;color:#f3f4f6;max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHTML(entry.pseudo)}</td>
                        <td style="padding:4px 6px;color:#4ade80;font-weight:700;text-align:right;white-space:nowrap;">${escapeHTML(entry.formattedTime)}</td>
                        <td style="padding:4px 6px;color:#fcd34d;text-align:right;white-space:nowrap;">🪙 ${entry.coins}</td>
                    </tr>
                `;
            }).join("");

            listEl.innerHTML = `
                <table style="width:100%;border-collapse:collapse;">
                    <thead>
                        <tr style="color:#9ca3af;font-size:0.74rem;border-bottom:1px solid rgba(255,255,255,0.14);">
                            <th style="padding:3px 6px;text-align:left;">Rang</th>
                            <th style="padding:3px 6px;text-align:left;">Pseudo</th>
                            <th style="padding:3px 6px;text-align:right;">Temps</th>
                            <th style="padding:3px 6px;text-align:right;">Pièces</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHTML}
                    </tbody>
                </table>
            `;
        }
    };

    window.Leaderboard = Leaderboard;
})();
