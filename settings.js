// =========================================================
// [BOARD 1] PLAY STORE COUNTRIES & TRANSLATION
// =========================================================
const PLAY_COUNTRIES = [
    "India", "United States", "United Kingdom", "Canada", "Australia", "United Arab Emirates",
    "Saudi Arabia", "Singapore", "Germany", "France", "Italy", "Spain", "Netherlands", "Switzerland",
    "Japan", "South Korea", "Indonesia", "Malaysia", "Thailand", "Vietnam", "Philippines",
    "Bangladesh", "Nepal", "Sri Lanka", "Pakistan", "Brazil", "Mexico", "Argentina", "Colombia",
    "Chile", "Peru", "South Africa", "Nigeria", "Kenya", "Egypt", "Israel", "Qatar", "Kuwait",
    "Oman", "Bahrain", "Turkey", "Poland", "Sweden", "Norway", "Denmark", "Finland", "Ireland",
    "New Zealand", "Austria", "Belgium", "Portugal", "Greece", "Czech Republic", "Hungary",
    "Romania", "Ukraine", "Hong Kong", "Taiwan", "Kazakhstan", "Uzbekistan", "Morocco", "Ghana"
];

const ZORENO_I18N = {
    en: {
        tabAll: "All", tabUnread: "Unread", tabFriends: "Friends", tabGroups: "Groups",
        savedChats: "Saved Chats", newChat: "New Chat", goodResp: "Good Response", badResp: "Bad Response",
        feedback: "Feedback", help: "Help", clearChat: "Clear Chat",
        aiDisclaimer: "Zoreno AI can make mistakes. Verify important info.",
        block: "Block", report: "Report", shareProfile: "Share Profile", blockUser: "Block User",
        messageBtn: "Message", aboutLabel: "About", eduLabel: "Education & Role",
        appBlockerTitle: "App Blocker", appBlockerDesc: "Block distracting apps while studying",
        startBlock: "Start Block", blockList: "BLOCK LIST",
        strictLock: "Strict Lock Mode", strictLockDesc: "Cannot pause or turn off until timer ends",
        premDesc: "Unlock Pro features & unlimited tools",
        proEnergyTitle: "Usage Limit", proEnergyDesc: "Daily AI chats used",
        themeTitle: "Appearance & Chat Theme", themeDesc: "Light, Dark & Eye Care mode",
        notifTitle: "Notifications", notifDesc: "Push alerts & reminder updates",
        countryLangTitle: "Country & Language",
        clearHistoryTitle: "Clear AI Chat History", clearHistoryDesc: "Delete saved prompts & conversations",
        logoutTitle: "Log Out & Delete Account", logoutDesc: "Sign out or permanently delete account"
    },
    hi: {
        tabAll: "सभी", tabUnread: "अनरीड", tabFriends: "दोस्त", tabGroups: "ग्रुप्स",
        savedChats: "सेव्ड चैट्स", newChat: "नई चैट", goodResp: "अच्छा जवाब", badResp: "खराब जवाब",
        feedback: "फ़ीडबैक", help: "मदद", clearChat: "चैट साफ़ करें",
        aiDisclaimer: "Zoreno AI से गलती हो सकती है। ज़रूरी जानकारी खुद जांचें।",
        block: "ब्लॉक करें", report: "रिपोर्ट करें", shareProfile: "प्रोफ़ाइल शेयर करें", blockUser: "यूज़र ब्लॉक करें",
        messageBtn: "मैसेज करें", aboutLabel: "परिचय", eduLabel: "शिक्षा और भूमिका",
        appBlockerTitle: "ऐप ब्लॉकर", appBlockerDesc: "पढ़ाई के समय ध्यान भटकाने वाले ऐप ब्लॉक करें",
        startBlock: "ब्लॉक शुरू करें", blockList: "ब्लॉक लिस्ट",
        strictLock: "स्ट्रिक्ट लॉक मोड", strictLockDesc: "टाइमर खत्म होने तक बंद नहीं होगा",
        premDesc: "प्रो फ़ीचर्स और अनलिमिटेड टूल्स अनलॉक करें",
        proEnergyTitle: "Usage Limit", proEnergyDesc: "दैनिक AI चैट उपयोग देखें",
        themeTitle: "थीम और चैट रंग", themeDesc: "लाइट, डार्क और आई केयर मोड",
        notifTitle: "नोटिफ़िकेशन", notifDesc: "पुश अलर्ट और रिमाइंडर अपडेट",
        countryLangTitle: "देश और भाषा",
        clearHistoryTitle: "AI चैट हिस्ट्री मिटाएं", clearHistoryDesc: "सेव की गई पुरानी बातचीत हटाएं",
        logoutTitle: "लॉग आउट और अकाउंट हटाएं", logoutDesc: "साइन आउट करें या अकाउंट डिलीट करें"
    }
};

let currentAppLang = localStorage.getItem("zorenoUiLang") || "en";
let currentAppCountry = localStorage.getItem("zorenoCountry") || "India";

function applyAppLanguage(lang) {
    currentAppLang = lang === "hi" ? "hi" : "en";
    localStorage.setItem("zorenoUiLang", currentAppLang);
    localStorage.setItem("zorenoAppLangCode", currentAppLang === "hi" ? "hi-IN" : "en-IN");

    const dict = ZORENO_I18N[currentAppLang];
    document.querySelectorAll("[data-i18n]").forEach(el => {
        const key = el.getAttribute("data-i18n");
        if (dict[key]) el.textContent = dict[key];
    });
    document.getElementById("langBtnEn")?.classList.toggle("active", currentAppLang === "en");
    document.getElementById("langBtnHi")?.classList.toggle("active", currentAppLang === "hi");
    updateLangCountryPill();
    updateSettingsUsageLabel();
}

function updateSettingsUsageLabel() {
    const el = document.querySelector('[data-i18n="proEnergyDesc"]');
    if (!el) return;
    if ((Zoreno.user.tier || 0) >= 2) {
        el.textContent = "Pro Active • Unlimited AI chats";
    } else if (typeof getEffectiveAiCount === "function") {
        el.textContent = `${getEffectiveAiCount()} / 8 free AI chats used today`;
    }
}

function updateLangCountryPill() {
    const pill = document.getElementById("setLangPill");
    if (pill) pill.textContent = `${currentAppCountry} • ${currentAppLang.toUpperCase()}`;
}

function openLangCountryModal() {
    document.getElementById("countrySearchInput").value = "";
    renderCountryList("");
    document.getElementById("langCountryModal")?.classList.add("open");
}

function closeLangCountryModal() { document.getElementById("langCountryModal")?.classList.remove("open"); }
function selectAppLanguage(lang) { applyAppLanguage(lang); showToast(lang === "hi" ? "भाषा: हिन्दी" : "Language: English"); }

function renderCountryList(query) {
    const box = document.getElementById("countryListContainer");
    if (!box) return;
    const q = String(query || "").trim().toLowerCase();
    const list = q ? PLAY_COUNTRIES.filter(c => c.toLowerCase().includes(q)) : PLAY_COUNTRIES;
    box.innerHTML = list.map(c => `
        <div class="lc-country-item ${c === currentAppCountry ? "active" : ""}" onclick="selectAppCountry('${escapeHtml(c)}')">
            <span>${escapeHtml(c)}</span>
            ${c === currentAppCountry ? `<i class="fa-solid fa-check"></i>` : ""}
        </div>
    `).join("");
}

function selectAppCountry(country) {
    currentAppCountry = country;
    localStorage.setItem("zorenoCountry", country);
    updateLangCountryPill();
    if (typeof refreshPlanPrices === "function") refreshPlanPrices();
    closeLangCountryModal();
    showToast(`Country: ${country}`);
}

function updateSubscriptionBadges() {
    const isPro = (Zoreno.user.tier || 0) >= 2;
    document.querySelectorAll(".z-sub-badge").forEach(btn => { btn.textContent = isPro ? "Pro" : "Get Pro"; });
}

function cycleAppTheme() {
    if (document.body.classList.contains("dark-mode")) {
        document.body.classList.remove("dark-mode"); document.body.classList.add("eye-care-mode");
        localStorage.setItem("darkMode", "false"); localStorage.setItem("eyeCareMode", "true");
        showToast("Eye Care Mode");
    } else if (document.body.classList.contains("eye-care-mode")) {
        document.body.classList.remove("eye-care-mode"); localStorage.setItem("eyeCareMode", "false");
        showToast("Light Mode");
    } else {
        document.body.classList.add("dark-mode"); localStorage.setItem("darkMode", "true");
        showToast("Dark Mode");
    }
}

function toggleAppNotif(el) {
    localStorage.setItem("zorenoNotif", String(el.checked));
    showToast(el.checked ? "Notifications enabled" : "Notifications muted");
}

// =========================================================
// [BOARD 2] LOG OUT vs PASSWORD-PROTECTED DELETE ACCOUNT
// =========================================================
function mountAccountActionModalOnce() {
    if (document.getElementById("accActionModal")) return;
    document.body.insertAdjacentHTML("beforeend", `
        <div id="accActionModal" class="z-modal-overlay" onclick="closeAccActionModal()">
            <div class="z-modal-card" onclick="event.stopPropagation()">
                <h3 id="accActTitle">Account Options</h3>
                <p id="accActSub">Choose whether to sign out or permanently delete your account.</p>

                <div id="accChoiceBtns" style="display:flex; flex-direction:column; gap:10px;">
                    <button type="button" class="auth-email-btn" style="height:44px;" onclick="executeDirectLogout()">Log Out</button>
                    <button type="button" class="z-btn-danger" style="height:44px; flex:none;" onclick="showDeletePasswordStep()">Delete Account</button>
                    <button type="button" class="z-btn-cancel" style="height:40px; flex:none;" onclick="closeAccActionModal()">Cancel</button>
                </div>

                <div id="accDeletePassStep" style="display:none; flex-direction:column; gap:10px;">
                    <div class="auth-field-box">
                        <i class="fa-solid fa-lock"></i>
                        <input type="password" id="delAccPassInp" placeholder="Enter your account password">
                    </div>
                    <div class="z-modal-actions">
                        <button type="button" class="z-btn-cancel" onclick="closeAccActionModal()">Cancel</button>
                        <button type="button" class="z-btn-danger" onclick="executeDeleteAccount()">Confirm Delete</button>
                    </div>
                </div>
            </div>
        </div>
    `);
}

function confirmAppLogout() {
    mountAccountActionModalOnce();
    document.getElementById("accActTitle").textContent = "Account Options";
    document.getElementById("accActSub").textContent = "Choose whether to sign out or permanently delete your account.";
    document.getElementById("accChoiceBtns").style.display = "flex";
    document.getElementById("accDeletePassStep").style.display = "none";
    document.getElementById("accActionModal")?.classList.add("open");
}

function closeAccActionModal() {
    document.getElementById("accActionModal")?.classList.remove("open");
}

function showDeletePasswordStep() {
    document.getElementById("accActTitle").textContent = "Delete Account";
    document.getElementById("accActSub").textContent = "Enter the password you created to permanently delete your account.";
    document.getElementById("accChoiceBtns").style.display = "none";
    document.getElementById("accDeletePassStep").style.display = "flex";
    document.getElementById("delAccPassInp").value = "";
    setTimeout(() => document.getElementById("delAccPassInp")?.focus(), 100);
}

async function executeDirectLogout() {
    closeAccActionModal();
    try { if (Zoreno.auth) await Zoreno.auth.signOut(); } catch (e) {}
    showToast("Logged out");
    if (typeof showAuthScreen === "function") showAuthScreen();
}

async function executeDeleteAccount() {
    const pass = (document.getElementById("delAccPassInp")?.value || "").trim();
    const user = Zoreno.auth?.currentUser;
    if (!user) return closeAccActionModal();
    if (!pass) return showToast("Enter your password");

    try {
        const cred = firebase.auth.EmailAuthProvider.credential(user.email, pass);
        await user.reauthenticateWithCredential(cred);
        if (Zoreno.db) await Zoreno.db.collection("users").doc(user.uid).delete().catch(() => {});
        await user.delete();
        localStorage.clear();
        closeAccActionModal();
        showToast("Account deleted permanently");
        if (typeof showAuthScreen === "function") showAuthScreen();
    } catch (err) {
        showToast("Wrong password or re-login required");
    }
}

window.addEventListener("DOMContentLoaded", () => {
    applyAppLanguage(currentAppLang);
    updateSubscriptionBadges();
});
