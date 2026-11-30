/* ==========================================================================
   SECRET_REWARD.JS — GESTIONNAIRE MODULAIRE DES RÉCOMPENSES & TEASER 2027
   ========================================================================== */

(function () {
    const REWARD_CONFIG = {
        lowTier: {
            title: "🗝️ Un secret sommeille encore dans le Manoir...",
            message: "Récolte au moins 50 % des pièces du jeu pour débloquer le premier indice secret, et 100 % pour révéler l'exclusivité 2027 !"
        },
        midTier: {
            title: "🕯️ Indice Secret Débloqué !",
            message: "Tu te rapproches de la vérité... Les murs du Manoir cachent un événement inédit prévu pour 2027. Trouve toutes les pièces restantes pour accéder à la révélation complète !",
            actionLabel: "", // Laisser vide pour masquer le bouton optionnel
            actionUrl: ""
        },
        maxTier: {
            title: "🏆 Maître du Manoir — Secret 2027 Débloqué !",
            message: "Incroyable ! Tu as récolté 100 % des pièces du Manoir. Voici ton accès exclusif au projet 2027 des Fantômes Ténébreux :",
            secretCode: "FANTOMES-2027-OR",
            buttonLabel: "🎬 Découvrir le secret 2027",
            // Renseigne ici un lien vidéo (.mp4, YouTube, etc.) dès qu'il sera prêt :
            videoUrl: ""
        }
    };

    const SecretReward = {
        config: REWARD_CONFIG,

        /**
         * Génère le bloc HTML stylisé selon le pourcentage de pièces récoltées.
         * @param {number} coinPercentage - Pourcentage de 0 à 100
         * @param {number} missingCoins - Nombre de pièces manquantes
         * @returns {string} HTML prêt à injecter dans #overlay-msg
         */
        renderTierHTML(coinPercentage, missingCoins) {
            const pct = Math.max(0, Math.min(100, Math.round(coinPercentage || 0)));
            const missing = Math.max(0, Math.floor(missingCoins || 0));

            // Palier 100 % : Teaser 2027 + Code Secret + Bouton Vidéo
            if (pct >= 100 && missing === 0) {
                const cfg = this.config.maxTier;
                return `
                    <div style="margin-top:12px;padding:12px 14px;border-radius:10px;background:rgba(255,193,7,0.12);border:1.5px solid #ffbe0b;text-align:center;color:#f3f4f6;">
                        <div style="font-weight:700;color:#ffd166;font-size:1rem;margin-bottom:6px;">${cfg.title}</div>
                        <p style="margin:0 0 8px;font-size:0.86rem;line-height:1.4;color:#e5e7eb;">${cfg.message}</p>
                        <div style="display:inline-block;padding:4px 12px;margin-bottom:10px;border-radius:6px;background:#111827;border:1px dashed #ffd166;color:#ffd166;font-family:monospace;font-weight:700;letter-spacing:1px;">
                            CODE : ${cfg.secretCode}
                        </div>
                        <div>
                            <button type="button" onclick="window.SecretReward.openSecret()" style="padding:8px 16px;border-radius:8px;border:none;background:linear-gradient(135deg,#ff6600,#ff9e00);color:#111;font-weight:700;cursor:pointer;box-shadow:0 4px 12px rgba(255,102,0,0.35);">
                                ${cfg.buttonLabel}
                            </button>
                        </div>
                    </div>
                `;
            }

            // Palier 50 % à 99 % : Indice secret + pièces manquantes
            if (pct >= 50) {
                const cfg = this.config.midTier;
                const optionalBtn = (cfg.actionLabel && cfg.actionUrl)
                    ? `<div style="margin-top:8px;"><a href="${cfg.actionUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:6px 12px;border-radius:6px;background:#ff6600;color:#111;font-weight:700;text-decoration:none;font-size:0.85rem;">${cfg.actionLabel}</a></div>`
                    : '';

                return `
                    <div style="margin-top:12px;padding:12px 14px;border-radius:10px;background:rgba(168,85,247,0.14);border:1.5px solid #a855f7;text-align:center;color:#f3f4f6;">
                        <div style="font-weight:700;color:#d8b4fe;font-size:0.98rem;margin-bottom:6px;">${cfg.title}</div>
                        <p style="margin:0 0 6px;font-size:0.85rem;line-height:1.4;color:#e5e7eb;">${cfg.message}</p>
                        <div style="font-size:0.82rem;color:#fcd34d;font-weight:600;">
                            🪙 Il te manque encore ${missing} pièce${missing > 1 ? 's' : ''} pour atteindre les 100 % !
                        </div>
                        ${optionalBtn}
                    </div>
                `;
            }

            // Palier < 50 % : Encouragement
            const cfg = this.config.lowTier;
            return `
                <div style="margin-top:12px;padding:10px 14px;border-radius:10px;background:rgba(148,163,184,0.12);border:1px solid #475569;text-align:center;color:#d1d5db;">
                    <div style="font-weight:700;color:#f3f4f6;font-size:0.95rem;margin-bottom:4px;">${cfg.title}</div>
                    <p style="margin:0;font-size:0.83rem;line-height:1.4;color:#cbd5e1;">${cfg.message}</p>
                </div>
            `;
        },

        /**
         * Ouvre la vidéo secrète 2027 (modale intégrée ou nouvel onglet) ou affiche le message teaser.
         */
        openSecret() {
            const url = (this.config.maxTier.videoUrl || "").trim();

            let modal = document.getElementById('secret-reward-modal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'secret-reward-modal';
                modal.style.cssText = [
                    'position:fixed', 'inset:0', 'z-index:10000',
                    'display:flex', 'align-items:center', 'justify-content:center',
                    'background:rgba(8, 10, 16, 0.90)', 'backdrop-filter:blur(5px)',
                    'padding:16px'
                ].join(';');
                document.body.appendChild(modal);
            }

            let bodyHTML = '';
            if (!url) {
                bodyHTML = `
                    <h3 style="margin:0 0 10px;color:#ffd166;font-size:1.25rem;">🎬 Secret 2027</h3>
                    <p style="margin:0 0 18px;color:#e5e7eb;line-height:1.5;">
                        Teaser vidéo 2027 en cours de préparation...<br>
                        <span style="font-size:0.85rem;color:#9ca3af;">Conserve précieusement ton code : <strong style="color:#ffd166;">${this.config.maxTier.secretCode}</strong></span>
                    </p>
                `;
            } else if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) {
                bodyHTML = `
                    <h3 style="margin:0 0 12px;color:#ffd166;font-size:1.2rem;">🎬 Exclusivité 2027</h3>
                    <video controls autoplay style="width:100%;max-height:60vh;border-radius:8px;background:#000;margin-bottom:14px;">
                        <source src="${url}">
                        Ton navigateur ne supporte pas la lecture vidéo.
                    </video>
                `;
            } else {
                // Lien externe (YouTube, Drive, page dédiée...)
                window.open(url, '_blank', 'noopener,noreferrer');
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
            modal.style.display = 'flex';

            const closeBtn = document.getElementById('secret-reward-close');
            const closeModal = () => {
                const video = modal.querySelector('video');
                if (video) video.pause();
                modal.style.display = 'none';
            };
            closeBtn.onclick = closeModal;
            modal.onclick = (e) => {
                if (e.target === modal) closeModal();
            };
        }
    };

    window.SecretReward = SecretReward;
})();
