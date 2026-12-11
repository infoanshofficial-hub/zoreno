let focusBlockActive = localStorage.getItem("zorenoFocusActive") === "true";
let focusWebBlockActive = localStorage.getItem("zorenoWebBlockActive") === "true";

let focusApps = [
    { pkg: "com.instagram.android", name: "Instagram", icon: "fa-brands fa-instagram", bg: "linear-gradient(135deg,#f59e0b,#ec4899,#7c3aed)", blocked: true },
    { pkg: "com.google.android.youtube", name: "YouTube", icon: "fa-brands fa-youtube", bg: "#ff0000", blocked: true },
    { pkg: "com.facebook.katana", name: "Facebook", icon: "fa-brands fa-facebook-f", bg: "#1877f2", blocked: true },
    { pkg: "com.games.bundle", name: "Games", icon: "fa-solid fa-gamepad", bg: "linear-gradient(135deg,#38bdf8,#8b5cf6)", blocked: true }
];

const PRO_BROWSER_PACKAGES = ["com.android.chrome", "org.mozilla.firefox", "com.opera.browser", "com.brave.browser"];
const PRO_BLOCKED_DOMAINS = ["youtube.com", "instagram.com", "facebook.com", "m.youtube.com"];

try { const s = JSON.parse(localStorage.getItem("zorenoFocusApps") || "null"); if (Array.isArray(s) && s.length) focusApps = s; } catch (e) {}

function syncWithAndroidBlocker() {
    if (window.AndroidBlocker?.getInstalledApps) {
        try {
            const det = JSON.parse(window.AndroidBlocker.getInstalledApps() || "[]");
            det.forEach(app => { if (!focusApps.some(a => a.pkg === app.pkg)) focusApps.push({ pkg: app.pkg, name: app.name, icon: "fa-solid fa-mobile-screen", bg: "#6366f1", blocked: true }); });
        } catch (e) {}
    }
    const pkgs = focusApps.filter(a => a.blocked).map(a => a.pkg);
    if (focusWebBlockActive && (Zoreno.user?.tier || 0) >= 2) pkgs.push(...PRO_BROWSER_PACKAGES);
    window.AndroidBlocker?.setBlockedApps?.(JSON.stringify(pkgs), focusBlockActive);
    window.AndroidBlocker?.setBlockedWebsites?.(JSON.stringify(focusWebBlockActive ? PRO_BLOCKED_DOMAINS : []), focusBlockActive && focusWebBlockActive);
}

function renderFocusApps() {
    const box = document.getElementById("focusAppsList");
    if (!box) return;
    box.innerHTML = focusApps.map((app, idx) => `
        <div class="focus-app-row">
            <div class="focus-app-icon" style="background:${app.bg};"><i class="${app.icon}"></i></div>
            <div class="focus-app-meta"><h4>${escapeHtml(app.name)}</h4><p>${app.blocked ? "Blocked" : "Allowed"}</p></div>
            <label class="z-switch"><input type="checkbox" ${app.blocked ? "checked" : ""} onchange="toggleFocusApp(${idx}, this.checked)"><span class="z-slider"></span></label>
        </div>
    `).join("") + (window.ZorenoAds?.isFreeUser() ? `
        <div class="z-reward-card">
            <div class="z-reward-ic"><i class="fa-solid fa-clapperboard"></i></div>
            <div class="focus-strict-left" style="flex:1;">
                <div class="focus-strict-title"><span>Unlock +2 More App Slots</span></div>
                <p>Watch a short video ad to block more apps today</p>
            </div>
            <button type="button" class="z-ad-cta" onclick="ZorenoAds.watchRewarded('focus_slots', () => showToast('+2 App Slots unlocked for today!'))">Watch Ad</button>
        </div>
    ` : "") + `
        <div class="focus-strict-card" style="margin-top:4px;">
            <div class="focus-strict-left">
                <div class="focus-strict-title"><span>Website &amp; Browser Blocker</span><span class="pro-mini-tag">Pro</span></div>
                <p>Blocks Chrome, youtube.com, instagram.com &amp; facebook.com</p>
            </div>
            <label class="z-switch"><input type="checkbox" id="webBlockToggle" ${focusWebBlockActive ? "checked" : ""} onchange="toggleWebBrowserBlocker(this)"><span class="z-slider"></span></label>
        </div>
    `;

    const btn = document.getElementById("focusStartBtn");
    if (btn) {
        btn.classList.toggle("active", focusBlockActive);
        btn.innerHTML = focusBlockActive ? `<i class="fa-solid fa-lock-open"></i> <span>Stop Block</span>` : `<i class="fa-solid fa-lock"></i> <span>Start Block</span>`;
    }
}

function toggleFocusApp(idx, b) { focusApps[idx].blocked = b; localStorage.setItem("zorenoFocusApps", JSON.stringify(focusApps)); renderFocusApps(); syncWithAndroidBlocker(); }
function toggleWebBrowserBlocker(el) { if ((Zoreno.user?.tier || 0) < 2) { el.checked = false; showToast("Requires Zoreno Pro"); openPremiumPlans?.(); return; } focusWebBlockActive = el.checked; localStorage.setItem("zorenoWebBlockActive", String(focusWebBlockActive)); syncWithAndroidBlocker(); showToast(focusWebBlockActive ? "Websites & Browsers Blocked" : "Website Blocker OFF"); }
function toggleFocusBlockSession() { focusBlockActive = !focusBlockActive; localStorage.setItem("zorenoFocusActive", String(focusBlockActive)); renderFocusApps(); syncWithAndroidBlocker(); showToast(focusBlockActive ? "App Blocker Active" : "App Blocker Stopped"); }
function toggleStrictLock(el) { if ((Zoreno.user?.tier || 0) < 2) { el.checked = false; showToast("Strict Lock Mode is a Pro feature"); openPremiumPlans?.(); } }

window.addEventListener("DOMContentLoaded", () => { syncWithAndroidBlocker(); renderFocusApps(); });
