// =========================================================
// [BOARD 1] FIREBASE CONFIG
// =========================================================
const FIREBASE_CONFIG = {
    apiKey: "AIzaSyCJDkWOq9LXX_zG5uPE60P_NiZ4r9wTUJM",
    authDomain: "zeraai-ans.firebaseapp.com",
    projectId: "zeraai-ans",
    storageBucket: "zeraai-ans.firebasestorage.app",
    messagingSenderId: "315803761947",
    appId: "1:315803761947:web:e9098ce69e48c56b78a7be",
    measurementId: "G-PS4DP24WBT"
};

// =========================================================
// [BOARD 2] GLOBAL ZORENO STATE
// =========================================================
window.Zoreno = {
    db: null,
    auth: null,
    firebaseReady: null,
    geminiApiKey: localStorage.getItem("zorenoCloudApiKey") || "",
    aiModel: "gemini-3.5-flash-lite",
    razorpayKey: "rzp_live_TYfeuDd2b9eh85",
    user: {
        uid: "",
        name: localStorage.getItem("userName") || "Achyut Tiwari",
        email: localStorage.getItem("userEmail") || "",
        username: localStorage.getItem("username") || "achyuttiwa_9345",
        avatar: localStorage.getItem("userAvatarUrl") || "",
        tier: parseInt(localStorage.getItem("userTier") || "0", 10) || 0
    },
    recentDms: [],
    friendsMap: {},
    groups: [],
    defaultAiLogo: "data:image/svg+xml;utf8," + encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
            <defs>
                <radialGradient id="bg" cx="35%" cy="30%" r="70%">
                    <stop offset="0%" stop-color="#f472b6"/>
                    <stop offset="45%" stop-color="#7c3aed"/>
                    <stop offset="100%" stop-color="#1e1b4b"/>
                </radialGradient>
                <linearGradient id="sw1" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#f0abfc"/>
                    <stop offset="55%" stop-color="#a855f7"/>
                    <stop offset="100%" stop-color="#38bdf8"/>
                </linearGradient>
                <linearGradient id="sw2" x1="1" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#22d3ee"/>
                    <stop offset="60%" stop-color="#3b82f6"/>
                    <stop offset="100%" stop-color="#7c3aed"/>
                </linearGradient>
            </defs>
            <circle cx="60" cy="60" r="58" fill="url(#bg)"/>
            <path d="M20,58 C24,24 62,14 88,30 C64,26 42,40 44,62 Z" fill="url(#sw1)"/>
            <path d="M100,62 C96,96 58,106 32,90 C56,94 78,80 76,58 Z" fill="url(#sw2)"/>
            <circle cx="60" cy="60" r="18" fill="#1e1b4b"/>
            <ellipse cx="46" cy="36" rx="18" ry="8" transform="rotate(-24 46 36)" fill="rgba(255,255,255,0.35)"/>
        </svg>`
    )
};

try { Zoreno.recentDms = JSON.parse(localStorage.getItem("zorenoRecentDms") || "[]"); } catch (e) { Zoreno.recentDms = []; }
try { Zoreno.friendsMap = JSON.parse(localStorage.getItem("zorenoFriendsMap") || "{}"); } catch (e) { Zoreno.friendsMap = {}; }

// =========================================================
// [BOARD 3] FIREBASE INIT & LIVE GEMINI KEY SYNC
// =========================================================
function loadScriptOnce(src, id) {
    return new Promise((resolve, reject) => {
        if (document.getElementById(id)) return resolve();
        const s = document.createElement("script");
        s.id = id; s.src = src; s.onload = resolve;
        s.onerror = () => reject(new Error("Failed: " + src));
        document.head.appendChild(s);
    });
}

async function initFirebase() {
    if (Zoreno.firebaseReady) return Zoreno.firebaseReady;
    Zoreno.firebaseReady = (async () => {
        try {
            if (!window.firebase?.initializeApp) {
                await loadScriptOnce("https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js", "zfb-app");
                await loadScriptOnce("https://www.gstatic.com/firebasejs/10.8.0/firebase-auth-compat.js", "zfb-auth");
                await loadScriptOnce("https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore-compat.js", "zfb-fs");
            }
            if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
            Zoreno.db = firebase.firestore();
            Zoreno.auth = firebase.auth();

            Zoreno.db.collection("appConfig").doc("aiSettings").onSnapshot(doc => {
                if (doc.exists && doc.data()?.geminiApiKey) {
                    Zoreno.geminiApiKey = String(doc.data().geminiApiKey).trim();
                    localStorage.setItem("zorenoCloudApiKey", Zoreno.geminiApiKey);
                }
            }, () => {});
            return true;
        } catch (err) { return false; }
    })();
    return Zoreno.firebaseReady;
}

// =========================================================
// [BOARD 4] NATIVE / BROWSER GOOGLE SPEECH-TO-TEXT (SAME BLUE WAVE BAR)
// =========================================================
window.ZorenoVoice = {
    rec: null,
    waveTimer: null,
    activeInputId: null,
    voiceBarEl: null,
    activePill: null,
    autoSendMode: false,

    toggle(inputId) {
        if (this.rec) { this.finish(false); return; }
        const inp = document.getElementById(inputId);
        if (!inp) return;

        // Native Android Bridge fallback
        if (window.AndroidSpeech?.startListening) {
            window.AndroidSpeech.startListening(inputId);
            return;
        }

        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) {
            showToast("Voice typing not supported on this browser");
            return;
        }

        try {
            const rec = new SR();
            rec.lang = localStorage.getItem("zorenoAppLangCode") || "en-IN";
            rec.interimResults = true;
            rec.continuous = true;

            this.rec = rec;
            this.activeInputId = inputId;
            this.autoSendMode = false;
            const baseText = inp.value ? inp.value.trim() + " " : "";

            this.mountVoiceBar(inp);

            rec.onresult = (ev) => {
                let transcript = "";
                for (let i = 0; i < ev.results.length; i++) {
                    transcript += ev.results[i][0].transcript;
                }
                inp.value = (baseText + transcript).trim();
                inp.dispatchEvent(new Event("input", { bubbles: true }));
            };

            rec.onerror = () => this.cleanup(false);
            rec.onend = () => this.cleanup(this.autoSendMode);
            rec.start();
        } catch (e) {
            this.cleanup(false);
        }
    },

    mountVoiceBar(inp) {
        this.activePill = inp.closest(".ai-input-pill");
        if (!this.activePill) return;

        const bar = document.createElement("div");
        bar.className = "z-voice-bar";
        bar.innerHTML = `
            <div class="z-voice-waves" id="zVoiceWaves">
                ${Array.from({ length: 16 }).map(() => `<span></span>`).join("")}
            </div>
            <div class="z-voice-actions">
                <button type="button" class="z-voice-stop-btn" onpointerdown="event.preventDefault()" onclick="ZorenoVoice.finish(false)" aria-label="Stop">
                    <i class="fa-solid fa-stop"></i>
                </button>
                <button type="button" class="z-voice-send-btn" onpointerdown="event.preventDefault()" onclick="ZorenoVoice.finish(true)" aria-label="Send">
                    <i class="fa-solid fa-arrow-up"></i>
                </button>
            </div>
        `;
        this.activePill.style.display = "none";
        this.activePill.insertAdjacentElement("afterend", bar);
        this.voiceBarEl = bar;

        const bars = Array.from(bar.querySelectorAll("#zVoiceWaves span"));
        this.waveTimer = setInterval(() => {
            bars.forEach(b => { b.style.height = (6 + Math.floor(Math.random() * 22)) + "px"; });
        }, 120);
    },

    finish(shouldSend) {
        this.autoSendMode = Boolean(shouldSend);
        if (this.rec) {
            try { this.rec.stop(); } catch (e) { this.cleanup(shouldSend); }
        } else {
            this.cleanup(shouldSend);
        }
    },

    cleanup(shouldSend) {
        if (this.waveTimer) { clearInterval(this.waveTimer); this.waveTimer = null; }
        if (this.voiceBarEl) { this.voiceBarEl.remove(); this.voiceBarEl = null; }
        if (this.activePill) { this.activePill.style.display = "flex"; this.activePill = null; }
        const inpId = this.activeInputId;
        this.rec = null;
        this.activeInputId = null;

        if (shouldSend && inpId) {
            if (inpId === "aiUserInput" && typeof sendAiMessage === "function") sendAiMessage();
            else if (inpId === "fcUserInput" && typeof sendFriendMessage === "function") sendFriendMessage();
        } else if (inpId) {
            document.getElementById(inpId)?.focus();
        }
    }
};

// =========================================================
// [BOARD 5] CLICKABLE LINKS, VIDEO EMBED & CONFIRM MODAL
// =========================================================
function escapeHtml(str) {
    return String(str || "").replace(/[&<>"']/g, c => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    }[c]));
}

function playInlineYt(cardEl, videoId) {
    cardEl.innerHTML = `<iframe src="https://www.youtube.com/embed/${videoId}?autoplay=1" style="width:100%;height:100%;border:none;" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
}

function linkifyAndEmbed(rawText) {
    const text = String(rawText || "");
    const ytMatch = text.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
    const linked = escapeHtml(text).replace(
        /(https?:\/\/[^\s<]+)/gi,
        '<a href="$1" target="_blank" rel="noopener" class="chat-link">$1</a>'
    );

    if (ytMatch && ytMatch[1]) {
        const vid = ytMatch[1];
        return `
            <div class="yt-frameless-card" onclick="event.stopPropagation(); playInlineYt(this, '${vid}')">
                <img src="https://img.youtube.com/vi/${vid}/hqdefault.jpg" alt="YouTube Video">
                <div class="yt-play-overlay"><i class="fa-brands fa-youtube"></i></div>
            </div>
            <div style="margin-top:6px;">${linked}</div>
        `;
    }
    return linked;
}

function makeInitialsAvatar(name) {
    const ch = (String(name || "Z").trim().charAt(0) || "Z").toUpperCase();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#7c3aed"/></linearGradient></defs><circle cx="50" cy="50" r="50" fill="url(#a)"/><text x="50" y="65" font-family="sans-serif" font-weight="800" font-size="42" fill="#fff" text-anchor="middle">${ch}</text></svg>`;
    return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}

function getSafeAvatar(url, name) {
    if (!url || url === "default_avatar.png" || url.includes("i.pravatar.cc")) return makeInitialsAvatar(name);
    return url;
}

function formatSmartTime(ms) {
    if (!ms || typeof ms !== "number") return "";
    const d = new Date(ms);
    const now = new Date();
    if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return d.toLocaleDateString([], { day: "2-digit", month: "short" });
}

let _toastTimer = null;
function showToast(msg) {
    const el = document.getElementById("zToast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(_toastTimer);
    _toastTimer = setTimeout(() => el.classList.remove("show"), 2000);
}

function openZConfirmModal(title, text, onConfirm) {
    document.getElementById("zConfirmTitle").textContent = title;
    document.getElementById("zConfirmText").textContent = text;
    const okBtn = document.getElementById("zConfirmOkBtn");
    okBtn.onclick = () => { closeZConfirmModal(); if (onConfirm) onConfirm(); };
    document.getElementById("zConfirmModal")?.classList.add("open");
}

function closeZConfirmModal() {
    document.getElementById("zConfirmModal")?.classList.remove("open");
}

function fixZorenoLogos() {
    ["aiHeaderLogoImg", "navAiLogoImg", "setAvatarImg"].forEach(id => {
        const img = document.getElementById(id);
        if (!img) return;
        const applyFallback = () => {
            img.src = id === "setAvatarImg" ? makeInitialsAvatar(Zoreno.user.name) : Zoreno.defaultAiLogo;
        };
        img.onerror = applyFallback;
        if (img.complete && img.naturalWidth === 0) applyFallback();
    });
}

window.addEventListener("DOMContentLoaded", () => {
    ["aiMicBtn", "fcMicBtn", "aiSendBtn", "fcSendBtn"].forEach(id => {
        const b = document.getElementById(id);
        if (b) {
            b.addEventListener("pointerdown", (e) => e.preventDefault());
            b.addEventListener("mousedown", (e) => e.preventDefault());
        }
    });
    fixZorenoLogos();
    setTimeout(fixZorenoLogos, 400);
});

if (localStorage.getItem("darkMode") === "true") document.body.classList.add("dark-mode");
else if (localStorage.getItem("eyeCareMode") === "true") document.body.classList.add("eye-care-mode");

// =========================================================
// [BOARD 6] OFFLINE DETECTOR & ADMOB NATIVE/REWARDED BRIDGE
// =========================================================
window.ZorenoAds = {
    isFreeUser() {
        return (Zoreno.user?.tier || 0) < 2;
    },
    renderNativeHtml(slotId, slim = false) {
        if (!this.isFreeUser()) return "";
        // Notify Android WebView AdMob Native Ad loader if running in APK
        if (window.AndroidAds?.requestNativeAd) {
            setTimeout(() => window.AndroidAds.requestNativeAd(slotId), 50);
        }
        return `
            <div class="z-native-ad-card ${slim ? "slim" : ""}" id="adSlot_${slotId}" data-ad-slot="${slotId}">
                <div class="z-ad-top-meta">
                    <span class="z-ad-badge">Ad</span>
                    <i class="fa-solid fa-circle-info z-ad-choices"></i>
                </div>
                <div class="z-ad-body">
                    <div class="z-ad-icon"><i class="fa-solid fa-sparkles"></i></div>
                    <div class="z-ad-txt">
                        <h4>Sponsored • Zoreno Partner</h4>
                        <p>Upgrade to Zoreno Pro for 100% Ad-Free study experience</p>
                    </div>
                    <button type="button" class="z-ad-cta" onclick="openPremiumPlans()">Ad-Free</button>
                </div>
            </div>
        `;
    },
    watchRewarded(rewardKey, onRewarded) {
        if (window.AndroidAds?.showRewardedAd) {
            window._pendingAdRewardCb = onRewarded;
            window.AndroidAds.showRewardedAd(rewardKey);
        } else {
            showToast("Watching short ad...");
            setTimeout(() => {
                if (typeof onRewarded === "function") onRewarded();
            }, 1500);
        }
    }
};

// Called by Android Kotlin AdMob SDK after user finishes Rewarded Video
window.onAndroidRewardEarned = function () {
    if (typeof window._pendingAdRewardCb === "function") {
        window._pendingAdRewardCb();
        window._pendingAdRewardCb = null;
    }
};

function setupOfflineBanner() {
    if (document.getElementById("zOfflineBar")) return;
    document.body.insertAdjacentHTML("afterbegin", `<div id="zOfflineBar" class="z-offline-bar"><i class="fa-solid fa-wifi"></i> No Internet Connection</div>`);
    const updateNet = () => {
        document.getElementById("zOfflineBar")?.classList.toggle("show", !navigator.onLine);
    };
    window.addEventListener("online", () => { updateNet(); showToast("Back online"); });
    window.addEventListener("offline", updateNet);
    updateNet();
}
window.addEventListener("DOMContentLoaded", setupOfflineBanner);

// =========================================================
// [BOARD 7] CUSTOM APP LOADER, IMAGE VIEWER & REAL ADMOB BRIDGE
// =========================================================
window.ZorenoLoader = {
    mount() {
        if (document.getElementById("zAppLoader")) return;
        document.body.insertAdjacentHTML("beforeend", `
            <div id="zAppLoader" class="z-app-loader">
                <div class="z-spinner-wrap">
                    <svg class="z-spinner-ring" viewBox="0 0 100 100">
                        <defs>
                            <linearGradient id="zArcG" x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stop-color="#9333ea"/>
                                <stop offset="50%" stop-color="#4f46e5"/>
                                <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.1"/>
                            </linearGradient>
                        </defs>
                        <circle cx="50" cy="50" r="42" fill="none" stroke="url(#zArcG)" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="110 45 75 40"/>
                    </svg>
                    <img class="z-spinner-logo" src="${Zoreno.defaultAiLogo}" alt="Zoreno">
                </div>
                <div id="zLoaderRetry" class="z-loader-retry">
                    <p>Slow or no internet connection</p>
                    <button type="button" onclick="location.reload()">Retry</button>
                </div>
            </div>
        `);
    },
    show() {
        this.mount();
        document.getElementById("zAppLoader")?.classList.remove("hidden");
    },
    hide() {
        document.getElementById("zAppLoader")?.classList.add("hidden");
    }
};

// Mount immediately on load & hide once Firebase/DOM is ready (or show Retry if offline)
window.addEventListener("DOMContentLoaded", () => {
    ZorenoLoader.show();
    const slowTimer = setTimeout(() => {
        if (!navigator.onLine) document.getElementById("zLoaderRetry")?.classList.add("show");
        else ZorenoLoader.hide();
    }, 3500);

    initFirebase().then(() => {
        clearTimeout(slowTimer);
        if (navigator.onLine) setTimeout(() => ZorenoLoader.hide(), 250);
        else document.getElementById("zLoaderRetry")?.classList.add("show");
    });
});

// Fullscreen Image Viewer (Cross + 3-Dot Download)
window.ZorenoImageViewer = {
    currentSrc: "",
    open(src) {
        if (!src) return;
        this.currentSrc = src;
        if (!document.getElementById("zImgViewer")) {
            document.body.insertAdjacentHTML("beforeend", `
                <div id="zImgViewer" class="z-img-viewer">
                    <div class="z-iv-top">
                        <button type="button" class="z-iv-btn" onclick="ZorenoImageViewer.close()"><i class="fa-solid fa-xmark"></i></button>
                        <button type="button" class="z-iv-btn" onclick="ZorenoImageViewer.toggleMenu(event)"><i class="fa-solid fa-ellipsis-vertical"></i></button>
                        <div id="zIvMenu" class="z-iv-menu">
                            <button type="button" onclick="ZorenoImageViewer.download()"><i class="fa-solid fa-download"></i> Download</button>
                        </div>
                    </div>
                    <div class="z-iv-stage" onclick="document.getElementById('zIvMenu')?.classList.remove('open')">
                        <img id="zIvImg" src="" alt="Preview">
                    </div>
                </div>
            `);
        }
        document.getElementById("zIvImg").src = src;
        document.getElementById("zIvMenu")?.classList.remove("open");
        document.getElementById("zImgViewer").classList.add("open");
    },
    close() { document.getElementById("zImgViewer")?.classList.remove("open"); },
    toggleMenu(e) { e?.stopPropagation(); document.getElementById("zIvMenu")?.classList.toggle("open"); },
    download() {
        document.getElementById("zIvMenu")?.classList.remove("open");
        saveFileSilently(this.currentSrc, `Zoreno_Photo_${Date.now()}.jpg`);
    }
};

// Silent Download Bridge (No Browser Popup inside Android APK)
function saveFileSilently(dataUrl, filename) {
    if (window.AndroidDownloader?.saveBase64) {
        window.AndroidDownloader.saveBase64(dataUrl, filename);
        showToast("Saved to Downloads");
        return;
    }
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
}

// Override Real AdMob Native Ad Renderer (No Fake Zoreno Partner Text)
window.ZorenoAds.renderNativeHtml = function (slotId, slim = false) {
    if (!this.isFreeUser()) return "";
    if (window.AndroidAds?.requestNativeAd) {
        setTimeout(() => window.AndroidAds.requestNativeAd(slotId), 60);
    }
    return `<div class="z-native-ad-card ${slim ? "slim" : ""}" id="adSlot_${slotId}" data-ad-slot="${slotId}"></div>`;
};

// Called by Android Kotlin AdMob SDK with real Native Ad JSON
window.onAdMobNativeLoaded = function (slotId, ad) {
    const el = document.getElementById("adSlot_" + slotId);
    if (!el || !ad) return;
    el.innerHTML = `
        <div class="z-ad-top-meta"><span class="z-ad-badge">Ad</span><i class="fa-solid fa-circle-info z-ad-choices"></i></div>
        <div class="z-ad-body">
            ${ad.icon ? `<img class="z-ad-icon" src="${ad.icon}" style="object-fit:cover;">` : `<div class="z-ad-icon"><i class="fa-solid fa-bullhorn"></i></div>`}
            <div class="z-ad-txt">
                <h4>${escapeHtml(ad.headline || "")}</h4>
                <p>${escapeHtml(ad.body || "")}</p>
            </div>
            <button type="button" class="z-ad-cta" onclick="window.AndroidAds?.clickNativeAd?.('${slotId}')">${escapeHtml(ad.cta || "Install")}</button>
        </div>
    `;
    el.classList.add("ad-loaded");
};
