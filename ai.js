const ZORENO_SYSTEM_PROMPT = `You are Zoreno Smart, a sharp, warm, friendly AI study partner and everyday assistant created by Achyut Tiwari under Toko Platforms.
RULES:
1. Start directly with the answer—no robotic greetings.
2. Mirror the user's exact language and script (English, Hindi Devanagari, or Roman Hinglish).
3. Keep answers clear, concise, and structured using **bold highlights**, short bullets, or Markdown tables.
4. CRITICAL MATH FORMATTING: NEVER output raw LaTeX commands (NO \\int, \\frac, \\sin, \\cos, \\quad, \\text, $ or $$). Always write clean plain-text math using Unicode symbols (∫, ÷, ×, π, θ, √, ², ³, ≤, ≥, ≠, ±, ∞, →). Write key formulas starting with "Formula:".
5. Mention Achyut Tiwari or Toko Platforms only if asked who created you. Never say "Private Limited".`;

const FREE_AI_DAILY_LIMIT = 8;

let aiMessages = [];
let aiSavedSessions = [];
let aiCurrentSessionId = localStorage.getItem("zorenoAiCurrentSessionId") || ("s_" + Date.now());
try { aiMessages = JSON.parse(localStorage.getItem("zorenoAiChatStream") || "[]"); } catch (e) { aiMessages = []; }
try { aiSavedSessions = JSON.parse(localStorage.getItem("zorenoAiSessions") || "[]"); } catch (e) { aiSavedSessions = []; }

let aiPendingImages = [];
let aiIsGenerating = false;
let aiAbortCtrl = null;
let aiSpeakingIdx = null;
let aiEditingBackup = null;
let serverAiUsageCount = 0;
let serverAiUsageDate = "";

function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function getEffectiveAiCount() {
    const today = getTodayKey();
    const localCount = localStorage.getItem("zorenoAiDate") === today ? (parseInt(localStorage.getItem("zorenoAiCount") || "0", 10) || 0) : 0;
    const srvCount = serverAiUsageDate === today ? serverAiUsageCount : 0;
    return Math.max(localCount, srvCount);
}

function isAiLimitReached() {
    if ((Zoreno.user?.tier || 0) >= 2) return false;
    return getEffectiveAiCount() >= FREE_AI_DAILY_LIMIT;
}

window.syncAiLimitFromFirestore = async function () {
    const uid = Zoreno.auth?.currentUser?.uid;
    if (!uid || !Zoreno.db) return;
    try {
        const doc = await Zoreno.db.collection("users").doc(uid).get();
        const usage = doc.data()?.dailyAiUsage;
        const today = getTodayKey();
        if (usage && usage.date === today) {
            serverAiUsageDate = today;
            serverAiUsageCount = parseInt(usage.count || "0", 10) || 0;
            localStorage.setItem("zorenoAiDate", today);
            localStorage.setItem("zorenoAiCount", String(Math.max(serverAiUsageCount, getEffectiveAiCount())));
        } else {
            serverAiUsageDate = today;
            serverAiUsageCount = 0;
        }
        updateAiLimitUI();
        if (typeof updateSettingsUsageLabel === "function") updateSettingsUsageLabel();
    } catch (e) {}
};

async function incrementAiUsageSecure() {
    const today = getTodayKey();
    const next = getEffectiveAiCount() + 1;
    serverAiUsageDate = today;
    serverAiUsageCount = next;
    localStorage.setItem("zorenoAiDate", today);
    localStorage.setItem("zorenoAiCount", String(next));

    const uid = Zoreno.auth?.currentUser?.uid;
    if (uid && Zoreno.db) {
        await Zoreno.db.collection("users").doc(uid).set({ dailyAiUsage: { date: today, count: next } }, { merge: true }).catch(() => {});
    }
    updateAiLimitUI();
    if (typeof updateSettingsUsageLabel === "function") updateSettingsUsageLabel();
}

function ensureAiLimitBanner() {
    const hdr = document.querySelector("#aiChatScreen .ai-header-pill");
    if (!hdr || document.getElementById("aiLimitBanner")) return;
    hdr.insertAdjacentHTML("afterend", `<div id="aiLimitBanner" class="ai-limit-banner"><span>Daily free limit (8/8) reached</span><button type="button" onclick="openPremiumPlans()">Get Pro</button></div>`);
}

function updateAiLimitUI() {
    ensureAiLimitBanner();
    document.getElementById("aiLimitBanner")?.classList.toggle("show", isAiLimitReached());
    updateAiSendBtnState();
}

window.openAiChatScreen = function () {
    document.querySelectorAll(".app-screen").forEach(s => s.classList.remove("active"));
    const scr = document.getElementById("aiChatScreen");
    if (scr) { scr.classList.remove("kb-open"); scr.classList.add("active"); }
    const nav = document.getElementById("bottomNav");
    if (nav) nav.style.display = "none";
    const hImg = document.getElementById("aiHeaderLogoImg");
    if (hImg && window.Zoreno?.defaultAiLogo) hImg.src = Zoreno.defaultAiLogo;
    ensureAiEditBanner();
    ensureAiLimitBanner();
    syncAiLimitFromFirestore();
    updateAiLimitUI();
    renderAiMessages();
};

window.closeAiChatScreen = function () {
    cancelAiEditMode(false);
    closeAiMenu();
    stopAiSpeech();
    if (aiIsGenerating && aiAbortCtrl) aiAbortCtrl.abort();
    document.getElementById("aiUserInput")?.blur();
    document.querySelectorAll(".app-screen").forEach(s => s.classList.remove("active"));
    document.getElementById("homeScreen")?.classList.add("active");
    const nav = document.getElementById("bottomNav");
    if (nav) nav.style.display = "flex";
};

function saveCurrentSessionToHistory() {
    if (!aiMessages.length) return;
    const title = (aiMessages[0].user || "New Chat").slice(0, 42);
    const idx = aiSavedSessions.findIndex(s => s.id === aiCurrentSessionId);
    const entry = { id: aiCurrentSessionId, title, updatedAt: Date.now(), messages: aiMessages.slice() };
    if (idx >= 0) aiSavedSessions[idx] = entry; else aiSavedSessions.unshift(entry);
    if (aiSavedSessions.length > 25) aiSavedSessions = aiSavedSessions.slice(0, 25);
    localStorage.setItem("zorenoAiSessions", JSON.stringify(aiSavedSessions));
}

function openAiHistoryDrawer() {
    closeAiMenu(); saveCurrentSessionToHistory();
    const list = document.getElementById("aiHistoryList");
    if (list) {
        list.innerHTML = !aiSavedSessions.length
            ? `<p style="text-align:center;color:var(--text-muted);font-size:13.5px;padding:24px 0;">No saved conversations yet.</p>`
            : aiSavedSessions.map(s => `<div class="ai-history-item ${s.id === aiCurrentSessionId ? "active" : ""}" onclick="loadAiSession('${s.id}')"><i class="fa-regular fa-message"></i><span>${escapeHtml(s.title)}</span></div>`).join("");
    }
    document.getElementById("aiHistoryOverlay")?.classList.add("open");
}

function closeAiHistoryDrawer() { document.getElementById("aiHistoryOverlay")?.classList.remove("open"); }
function createFreshAiSession() { closeAiMenu(); closeAiHistoryDrawer(); saveCurrentSessionToHistory(); aiCurrentSessionId = "s_" + Date.now(); localStorage.setItem("zorenoAiCurrentSessionId", aiCurrentSessionId); aiMessages = []; localStorage.setItem("zorenoAiChatStream", "[]"); renderAiMessages(); showToast("New chat started"); }
function loadAiSession(id) { const f = aiSavedSessions.find(s => s.id === id); if (!f) return; aiCurrentSessionId = f.id; aiMessages = Array.isArray(f.messages) ? f.messages.slice() : []; localStorage.setItem("zorenoAiCurrentSessionId", aiCurrentSessionId); localStorage.setItem("zorenoAiChatStream", JSON.stringify(aiMessages)); closeAiHistoryDrawer(); renderAiMessages(); }

function updateAiSendBtnState() {
    const btn = document.getElementById("aiSendBtn");
    const inp = document.getElementById("aiUserInput");
    if (!btn) return;
    btn.classList.remove("idle", "ready", "stop-mode");
    if (aiIsGenerating) { btn.classList.add("stop-mode"); btn.innerHTML = `<i class="fa-solid fa-stop"></i>`; return; }
    if (isAiLimitReached()) { btn.classList.add("idle"); btn.innerHTML = `<i class="fa-regular fa-paper-plane"></i>`; return; }
    const hasContent = Boolean((inp?.value || "").trim()) || aiPendingImages.length > 0;
    btn.classList.add(hasContent ? "ready" : "idle");
    btn.innerHTML = `<i class="fa-regular fa-paper-plane"></i>`;
}

function toggleAiMenu(e) { if (e) e.stopPropagation(); document.getElementById("aiDropdownMenu")?.classList.toggle("open"); }
function closeAiMenu() { document.getElementById("aiDropdownMenu")?.classList.remove("open"); }
document.addEventListener("click", (e) => { if (!e.target.closest(".ai-menu-wrap")) closeAiMenu(); });

function rateAiResponse(type) { closeAiMenu(); showToast(type === "like" ? "Thanks for the positive feedback!" : "Feedback noted"); }
function openAiFeedback() { closeAiMenu(); showToast("Feedback saved"); }
function openAiHelp() { closeAiMenu(); showToast("Ask anything, share photos or YouTube links!"); }

function askClearAiChat() {
    closeAiMenu();
    openZConfirmModal("Clear Chat?", "Are you sure you want to delete this conversation?", () => {
        cancelAiEditMode(false); stopAiSpeech(); aiMessages = [];
        aiSavedSessions = aiSavedSessions.filter(s => s.id !== aiCurrentSessionId);
        localStorage.setItem("zorenoAiChatStream", "[]"); localStorage.setItem("zorenoAiSessions", JSON.stringify(aiSavedSessions));
        renderAiMessages(); showToast("Chat deleted");
    });
}

function extractBraceGroup(str, startIdx) {
    if (str[startIdx] !== "{") return null;
    let depth = 0;
    for (let i = startIdx; i < str.length; i++) {
        if (str[i] === "{") depth++;
        else if (str[i] === "}") { depth--; if (depth === 0) return { content: str.slice(startIdx + 1, i), end: i + 1 }; }
    }
    return null;
}

function cleanMathText(raw) {
    let s = String(raw || "").replace(/\$\$/g, "").replace(/\$/g, "").replace(/\\\(|\\\)|\\\[|\\\]/g, "");
    s = s.replace(/\\(?:text|mathrm|textbf|mathbf|mathit|operatorname)\{([^{}]*)\}/g, "$1");
    s = s.replace(/\\(?:quad|qquad|,|;|:|!)\s*/g, " ").replace(/\\(?:left|right|big|Big)\b/g, "");
    let g = 0;
    while (s.includes("\\frac{") && g++ < 25) { const i = s.indexOf("\\frac{"); const n = extractBraceGroup(s, i + 5); if (!n) break; const d = extractBraceGroup(s, n.end); if (!d) break; s = s.slice(0, i) + `(${n.content.trim()}) / (${d.content.trim()})` + s.slice(d.end); }
    g = 0;
    while (s.includes("\\sqrt{") && g++ < 25) { const i = s.indexOf("\\sqrt{"); const a = extractBraceGroup(s, i + 5); if (!a) break; s = s.slice(0, i) + `√(${a.content.trim()})` + s.slice(a.end); }
    s = s.replace(/\\int_\{([^{}]+)\}\^\{([^{}]+)\}/g, "∫[$1 to $2]").replace(/\\int\b/g, "∫").replace(/\]_\{([^{}]+)\}\^\{([^{}]+)\}/g, "] ($1 to $2)");
    s = s.replace(/\\(sin|cos|tan|cot|sec|csc|log|ln|lim)\b/g, "$1");
    const map = { "\\pi": "π", "\\theta": "θ", "\\alpha": "α", "\\beta": "β", "\\infty": "∞", "\\pm": "±", "\\times": "×", "\\div": "÷", "\\neq": "≠", "\\leq": "≤", "\\geq": "≥", "\\rightarrow": "→", "\\to": "→", "\\Rightarrow": "⇒" };
    for (const [k, v] of Object.entries(map)) s = s.split(k).join(v);
    return s.replace(/\^2\b/g, "²").replace(/\^3\b/g, "³").replace(/\\[a-zA-Z]+/g, "").replace(/\{([^{}\n]+)\}/g, "$1").replace(/[ \t]{2,}/g, " ");
}

function formatAiMarkdown(raw) {
    const lines = cleanMathText(raw).trim().split("\n");
    let html = [], inList = false;
    const flushList = () => { if (inList) { html.push("</ul>"); inList = false; } };
    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line === "---") { flushList(); continue; }
        let safe = escapeHtml(line).replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>").replace(/(https?:\/\/[^\s<]+)/gi, '<a href="$1" target="_blank" rel="noopener" class="chat-link">$1</a>');
        if (/^(?:<strong>)?(?:Formula|Calculation)(?:<\/strong>)?\s*:/i.test(safe)) { flushList(); html.push(`<div class="ai-formula-box">${safe}</div>`); }
        else if (/^[\*\-•]\s+/.test(safe)) { if (!inList) { html.push("<ul>"); inList = true; } html.push(`<li>${safe.replace(/^[\*\-•]\s+/, "")}</li>`); }
        else { flushList(); html.push(`<p>${safe.replace(/^#{1,3}\s+/, "")}</p>`); }
    }
    flushList();
    return html.join("");
}

function ensureAiEditBanner() {
    const dock = document.querySelector("#aiChatScreen .ai-bottom-dock");
    if (!dock || document.getElementById("aiEditBanner")) return;
    const div = document.createElement("div"); div.id = "aiEditBanner"; div.className = "ai-edit-banner";
    div.innerHTML = `<span><i class="fa-solid fa-pen"></i> Editing message</span><button type="button" class="ai-edit-cancel-btn" onclick="cancelAiEditMode(true)">✕</button>`;
    dock.insertBefore(div, dock.firstChild);
}

function cancelAiEditMode(restoreOld) {
    document.getElementById("aiEditBanner")?.classList.remove("active");
    const inp = document.getElementById("aiUserInput");
    if (restoreOld && aiEditingBackup) { aiMessages.splice(aiEditingBackup.index, 0, aiEditingBackup.pair); localStorage.setItem("zorenoAiChatStream", JSON.stringify(aiMessages)); if (inp) { inp.value = ""; inp.style.height = "24px"; } renderAiMessages(); }
    aiEditingBackup = null; updateAiSendBtnState();
}

function editLastAiUserMessage() {
    if (aiIsGenerating || !aiMessages.length || isAiLimitReached()) return;
    if (aiEditingBackup) cancelAiEditMode(true);
    ensureAiEditBanner();
    const lastIdx = aiMessages.length - 1, removed = aiMessages.splice(lastIdx, 1)[0];
    aiEditingBackup = { index: lastIdx, pair: removed };
    localStorage.setItem("zorenoAiChatStream", JSON.stringify(aiMessages)); renderAiMessages();
    document.getElementById("aiEditBanner")?.classList.add("active");
    const inp = document.getElementById("aiUserInput");
    if (inp) { inp.value = removed.user || ""; autoResizeAiInput(inp); updateAiSendBtnState(); inp.focus(); }
}

function renderAiEmptyStateHtml() {
    return `<div class="ai-empty-state"><svg class="ai-empty-emoji-svg" viewBox="0 0 160 120" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="aiOrbG" x1="10%" y1="10%" x2="90%" y2="90%"><stop offset="0%" stop-color="#e879f9"/><stop offset="40%" stop-color="#8b5cf6"/><stop offset="100%" stop-color="#22d3ee"/></linearGradient></defs><rect x="42" y="22" width="76" height="76" rx="28" fill="url(#aiOrbG)" stroke="#f5d0fe" stroke-width="2"/><circle cx="66" cy="56" r="5" fill="#fff"/><circle cx="94" cy="56" r="5" fill="#fff"/><path d="M70 70 Q80 78 90 70" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/></svg><h2>What can I help you with?</h2></div>`;
}

function renderAiMessages() {
    const box = document.getElementById("aiMessagesBox");
    if (!box) return;
    if (!aiMessages.length) { box.innerHTML = renderAiEmptyStateHtml(); return; }

    let html = "";
    aiMessages.forEach((pair, idx) => {
        const isLatest = idx === aiMessages.length - 1;
        const t = escapeHtml(pair.timeLabel || "");
        if (pair.user || (pair.images && pair.images.length)) {
            const imgs = (pair.images || []).map(src => `<img src="${src}" alt="Photo" onclick="event.stopPropagation(); ZorenoImageViewer.open(this.src)">`).join("");
            html += `<div class="ai-msg-row user"><div class="ai-user-bubble ${isLatest ? "recent-editable" : ""}" ${isLatest ? 'onclick="editLastAiUserMessage()"' : ""}>${imgs ? `<div class="ai-user-imgs">${imgs}</div>` : ""}${pair.user ? `<div>${linkifyAndEmbed(pair.user)}</div>` : ""}${isLatest ? `<span class="ai-edit-hint">✎ Tap to edit</span>` : ""}</div></div>`;
        }
        if (pair.bot) {
            html += `<div class="ai-msg-row bot"><div class="ai-bot-bubble"><div>${formatAiMarkdown(pair.bot)}</div><div class="ai-bot-actions"><span class="ai-msg-time">${t}</span><div class="ai-action-btns"><button type="button" class="ai-mini-btn" onclick="copyAiReply(${idx})"><i class="fa-regular fa-copy"></i></button><button type="button" class="ai-mini-btn ai-tts-btn" onclick="speakAiReply(${idx}, this)"><i class="fa-solid fa-volume-high"></i></button></div></div></div></div>`;
            if ((idx + 1) % 3 === 0 && window.ZorenoAds?.isFreeUser()) {
                html += ZorenoAds.renderNativeHtml("ai_chat_" + idx, true);
            }
        }
    });
    box.innerHTML = html;
    box.scrollTop = box.scrollHeight;
}

function autoResizeAiInput(el) { if (!el) return; el.style.height = "auto"; el.style.height = Math.min(110, Math.max(24, el.scrollHeight)) + "px"; }

function handleAiImagePick(event) {
    const files = Array.from(event.target.files || []); event.target.value = "";
    files.slice(0, 2).forEach(file => {
        const r = new FileReader();
        r.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const c = document.createElement("canvas"), MAX = 640;
                let w = img.width, h = img.height;
                if (w > h && w > MAX) { h = Math.round((h * MAX) / w); w = MAX; } else if (h >= w && h > MAX) { w = Math.round((w * MAX) / h); h = MAX; }
                c.width = w; c.height = h; c.getContext("2d").drawImage(img, 0, 0, w, h);
                aiPendingImages.push(c.toDataURL("image/jpeg", 0.65)); renderAiImagePreviews(); updateAiSendBtnState();
            };
            img.src = e.target.result;
        };
        r.readAsDataURL(file);
    });
}

function renderAiImagePreviews() {
    const row = document.getElementById("aiImagePreviewRow"); if (!row) return;
    if (!aiPendingImages.length) { row.innerHTML = ""; row.classList.remove("active"); return; }
    row.classList.add("active");
    row.innerHTML = aiPendingImages.map((s, i) => `<div class="ai-thumb-card"><img src="${s}"><button type="button" class="ai-thumb-rm" onclick="removeAiPendingImg(${i})">✕</button></div>`).join("");
}

function removeAiPendingImg(i) { aiPendingImages.splice(i, 1); renderAiImagePreviews(); updateAiSendBtnState(); }
function stopAiSpeech() { if (window.AndroidTTS?.stop) window.AndroidTTS.stop(); if ("speechSynthesis" in window) window.speechSynthesis.cancel(); aiSpeakingIdx = null; document.querySelectorAll(".ai-tts-btn").forEach(b => b.classList.remove("speaking")); }

function speakAiReply(idx, btnEl) {
    const raw = aiMessages[idx]?.bot || ""; if (!raw) return;
    if (aiSpeakingIdx === idx) return stopAiSpeech();
    stopAiSpeech();
    const clean = cleanMathText(raw).replace(/[*#_`|]/g, " ").replace(/\s+/g, " ").trim();
    const lang = /[\u0900-\u097F]/.test(clean) ? "hi-IN" : "en-IN";
    aiSpeakingIdx = idx; btnEl?.classList.add("speaking");
    if (window.AndroidTTS?.speakNeural) return window.AndroidTTS.speakNeural(clean.slice(0, 1400), lang);
    const u = new SpeechSynthesisUtterance(clean); u.lang = lang; u.onend = stopAiSpeech; u.onerror = stopAiSpeech;
    window.speechSynthesis.speak(u);
}

async function copyAiReply(idx) {
    const raw = cleanMathText(aiMessages[idx]?.bot || "").replace(/\*\*/g, "");
    if (raw) { try { await navigator.clipboard.writeText(raw); showToast("Copied!"); } catch (e) {} }
}

async function callGeminiApi(payload, signal) {
    if (!Zoreno.geminiApiKey && typeof initFirebase === "function") { await initFirebase(); await new Promise(r => setTimeout(r, 800)); }
    const key = Zoreno.geminiApiKey;
    if (!key) throw new Error("API key loading... retry in 2 seconds.");
    for (const body of [{ ...payload, tools: [{ google_search: {} }] }, payload]) {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${Zoreno.aiModel}:generateContent?key=${key}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
        const data = await res.json();
        const reply = (data?.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("").trim();
        if (reply) return reply;
    }
    throw new Error("Could not get a response.");
}

async function sendAiMessage() {
    if (aiIsGenerating && aiAbortCtrl) { aiAbortCtrl.abort(); return; }
    if (!navigator.onLine) return showToast("No internet connection");

    await syncAiLimitFromFirestore();
    if (isAiLimitReached()) { updateAiLimitUI(); openPremiumPlans(); return; }

    const inp = document.getElementById("aiUserInput");
    const box = document.getElementById("aiMessagesBox");
    if (!inp || !box) return;

    const text = inp.value.trim();
    const images = aiPendingImages.slice();
    if (!text && !images.length) return;

    const backupOnSend = aiEditingBackup; aiEditingBackup = null;
    document.getElementById("aiEditBanner")?.classList.remove("active");

    const ytMatch = text.match(/https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)[^\s]+/i);
    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    inp.value = ""; inp.style.height = "24px"; aiPendingImages = []; renderAiImagePreviews();

    if (!aiMessages.length) box.innerHTML = "";
    box.insertAdjacentHTML("beforeend", `<div class="ai-msg-row user"><div class="ai-user-bubble">${images.map(s => `<div class="ai-user-imgs"><img src="${s}"></div>`).join("")}${text ? `<div>${linkifyAndEmbed(text)}</div>` : ""}</div></div>`);

    const thinkId = "aiThink_" + Date.now();
    box.insertAdjacentHTML("beforeend", ytMatch
        ? `<div class="ai-msg-row bot" id="${thinkId}"><div class="ai-yt-connecting"><span class="ai-yt-dot"></span><span>Connecting to</span><i class="fa-brands fa-youtube" style="color:#ff0000; font-size:17px;"></i><strong>YouTube</strong></div></div>`
        : `<div class="ai-msg-row bot" id="${thinkId}" style="justify-content:flex-start;"><div class="ai-rainbow-thinking-bubble"><div class="ai-rainbow-thinking-inner"></div></div></div>`
    );
    box.scrollTop = box.scrollHeight;

    aiIsGenerating = true; aiAbortCtrl = new AbortController(); updateAiSendBtnState();

    try {
        let extra = "";
        if (ytMatch) {
            try { const r = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(ytMatch[0])}`); const d = await r.json(); if (d?.title) extra = `\n[YOUTUBE VIDEO]: Title: ${d.title} | Channel: ${d.author_name || ""}`; } catch (e) {}
        }
        const history = [];
        aiMessages.slice(-14).forEach(m => { if (m.user) history.push({ role: "user", parts: [{ text: m.user }] }); if (m.bot) history.push({ role: "model", parts: [{ text: m.bot }] }); });
        const parts = images.map(u => ({ inlineData: { mimeType: "image/jpeg", data: u.split(",")[1] } }));
        parts.push({ text: (text || "Explain this image.") + extra });

        const reply = await callGeminiApi({ systemInstruction: { parts: [{ text: ZORENO_SYSTEM_PROMPT }] }, contents: [...history, { role: "user", parts }], generationConfig: { maxOutputTokens: 2500, temperature: 0.5 } }, aiAbortCtrl.signal);
        await incrementAiUsageSecure();
        aiMessages.push({ user: text, bot: reply, images, timeLabel: nowTime, timestampMs: Date.now() });
        if (aiMessages.length > 40) aiMessages = aiMessages.slice(-40);
        localStorage.setItem("zorenoAiChatStream", JSON.stringify(aiMessages));
        saveCurrentSessionToHistory(); renderAiMessages();
    } catch (err) {
        const el = document.getElementById(thinkId);
        if (err.name === "AbortError") { if (backupOnSend) { aiMessages.splice(backupOnSend.index, 0, backupOnSend.pair); localStorage.setItem("zorenoAiChatStream", JSON.stringify(aiMessages)); } renderAiMessages(); }
        else if (el) el.innerHTML = `<div class="ai-bot-bubble" style="color:#ef4444; font-weight:700;">⚠️ ${escapeHtml(err.message)}</div>`;
    } finally {
        aiIsGenerating = false; aiAbortCtrl = null; updateAiLimitUI(); box.scrollTop = box.scrollHeight;
    }
}

window.addEventListener("DOMContentLoaded", () => {
    ensureAiEditBanner(); ensureAiLimitBanner();
    const inp = document.getElementById("aiUserInput"), scr = document.getElementById("aiChatScreen");
    if (inp) {
        inp.addEventListener("focus", () => scr?.classList.add("kb-open"));
        inp.addEventListener("blur", () => scr?.classList.remove("kb-open"));
        inp.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendAiMessage(); } });
    }
    updateAiLimitUI();
});
