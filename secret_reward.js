/* ==========================================================================
   SECRET_REWARD.JS — GESTIONNAIRE MODULAIRE DES RÉCOMPENSES & TEASER 2027
   ========================================================================== */

(function () {
    const REWARD_CONFIG = {
        lowTier: {
            title: "🗝️ Un secret sommeille encore dans le Manoir...",
            message: "Récolte 100 % des pièces du jeu pour débloquer l'exclusivité 2027 !"
        },
        maxTier: {
            title: "🏆 Maître du Manoir — Secret 2027 Débloqué !",
            message: "Incroyable ! Tu as récolté 100 % des pièces du Manoir. Voici l'exclusivité 2027 :",
            buttonLabel: "🎬 Découvrir le secret 2027"
        }
    };

    let unlockedData = null;

    function escapeHTML(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    const SecretReward = {
        config: REWARD_CONFIG,

        reset() {
            unlockedData = null;
        },

        /**
         * Reçoit le code secret et l'URL vidéo validés par le serveur Google Apps Script.
         */
        unlockFromServer(secretData) {
            if (!secretData || !secretData.secretUnlocked) return;

            unlockedData = {
                secretCode: String(secretData.secretCode || "").trim(),
                videoUrl: String(secretData.videoUrl || "").trim()
            };

            const box = document.getElementById("secret-reward-box");
            if (box) {
                box.innerHTML = this.renderTierHTML(100, 0);
            }
        },

        renderTierHTML(coinPercentage, missingCoins) {
            const pct = Math.max(0, Math.min(100, Math.round(coinPercentage || 0)));
            const missing = Math.max(0, Math.floor(missingCoins || 0));

            if (pct >= 100 && missing === 0) {
                const cfg = this.config.maxTier;
                const codeBlock = (unlockedData && unlockedData.secretCode)
                    ? `<div style="display:inline-block;padding:4px 12px;margin-bottom:8px;border-radius:6px;background:#111827;border:1px dashed #ffd166;color:#ffd166;font-family:monospace;font-weight:700;letter-spacing:1px;">
                           CODE : ${escapeHTML(unlockedData.secretCode)}
                       </div>`
                    : `<div style="font-size:0.78rem;color:#fcd34d;margin-bottom:8px;">
                           🔐 Renseigne un pseudo (3–20 car.) pour valider et déverrouiller ton code exclusif.
                       </div>`;

                return `
                    <div id="secret-reward-box" style="margin-top:8px;padding:10px 12px;border-radius:10px;background:rgba(255,193,7,0.12);border:1.5px solid #ffbe0b;text-align:center;color:#f3f4f6;">
                        <div style="font-weight:700;color:#ffd166;font-size:0.94rem;margin-bottom:4px;">${cfg.title}</div>
                        <p style="margin:0 0 6px;font-size:0.80rem;line-height:1.35;color:#e5e7eb;">${cfg.message}</p>
                        ${codeBlock}
                        <div>
                            <button type="button" onclick="window.SecretReward.openSecret()" style="padding:7px 14px;border-radius:8px;border:none;background:linear-gradient(135deg,#ff6600,#ff9e00);color:#111;font-weight:700;font-size:0.82rem;cursor:pointer;box-shadow:0 4px 12px rgba(255,102,0,0.35);">
                                ${cfg.buttonLabel}
                            </button>
                        </div>
                    </div>
                `;
            }

            const cfg = this.config.lowTier;
            return `
                <div id="secret-reward-box" style="margin-top:8px;padding:8px 12px;border-radius:10px;background:rgba(148,163,184,0.12);border:1px solid #475569;text-align:center;color:#d1d5db;">
                    <div style="font-weight:700;color:#f3f4f6;font-size:0.88rem;margin-bottom:2px;">${cfg.title}</div>
                    <p style="margin:0;font-size:0.78rem;line-height:1.35;color:#cbd5e1;">${cfg.message}</p>
                </div>
            `;
        },

        openSecret() {
            const url = (unlockedData && unlockedData.videoUrl) ? unlockedData.videoUrl : "";
            const code = (unlockedData && unlockedData.secretCode) ? unlockedData.secretCode : "";

            const hostContainer =
                document.fullscreenElement ||
                document.webkitFullscreenElement ||
                document.getElementById("game-wrapper") ||
                document.body;

            let modal = document.getElementById("secret-reward-modal");
            if (!modal) {
                modal = document.createElement("div");
                modal.id = "secret-reward-modal";
                modal.style.cssText = [
                    "position:fixed", "inset:0", "z-index:2147483646",
                    "display:flex", "align-items:center", "justify-content:center",
                    "background:rgba(8, 10, 16, 0.90)", "backdrop-filter:blur(5px)",
                    "padding:16px"
                ].join(";");
            }

            if (modal.parentElement !== hostContainer) {
                hostContainer.appendChild(modal);
            }

            let bodyHTML = "";
            if (!url) {
                const codeLine = code
                    ? `<br><span style="font-size:0.85rem;color:#9ca3af;">Conserve précieusement ton code : <strong style="color:#ffd166;">${escapeHTML(code)}</strong></span>`
                    : "";
                bodyHTML = `
                    <h3 style="margin:0 0 10px;color:#ffd166;font-size:1.25rem;">🎬 Secret 2027</h3>
                    <p style="margin:0 0 18px;color:#e5e7eb;line-height:1.5;">
                        Teaser vidéo 2027 en cours de préparation...${codeLine}
                    </p>
                `;
            } else if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) {
                bodyHTML = `
                    <h3 style="margin:0 0 12px;color:#ffd166;font-size:1.2rem;">🎬 Exclusivité 2027</h3>
                    <video controls autoplay style="width:100%;max-height:60vh;border-radius:8px;background:#000;margin-bottom:14px;">
                        <source src="${escapeHTML(url)}">
                        Ton navigateur ne supporte pas la lecture vidéo.
                    </video>
                `;
            } else {
                window.open(url, "_blank", "noopener,noreferrer");
                return;
            }

            modal.innerHTML = `
                <div style="background:#151822;border:2px solid #ffbe0b;border-radius:14px;padding:22px;max-width:480px;width:100%;text-align:center;color:#f3f4f6;box-shadow:0 16px 40px rgba(0,0,0,0.75);">
                    ${bodyHTML}
                    <button id="secret-reward-close" type="button" style="padding:8px 20px;border-radius:8px;border:1px solid #4b5563;background:#262c3d;color:#f3f4f6;font-weight:600;cursor:pointer;">
                        Fermer
                    </button>
                </div>
            `;
            modal.style.display = "flex";

            const closeBtn = document.getElementById("secret-reward-close");
            const closeModal = () => {
                const video = modal.querySelector("video");
                if (video) video.pause();
                modal.style.display = "none";
            };
            closeBtn.onclick = closeModal;
            modal.onclick = (e) => {
                if (e.target === modal) closeModal();
            };
        }
    };

    window.SecretReward = SecretReward;
})();