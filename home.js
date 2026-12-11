let activeHomeFilter = "all";
let homeChatsUnsub = null;
let allUsersDirectoryCache = null;

function formatPreviewHtml(rawMsg) {
    const text = String(rawMsg || "").trim();
    const clean = text.replace(/^you:\s*/i, "").trim();
    if (!clean) return "";
    if (/location/i.test(clean) || /\[\[loc:/i.test(clean) || clean.includes("📍")) return `<span class="chat-preview-pill"><i class="fa-solid fa-location-dot" style="color:#ef4444;"></i> Location</span>`;
    if (/https?:\/\//i.test(clean)) return `<i class="fa-solid fa-link" style="color:#6d28d9; font-size:12px;"></i> <span>${escapeHtml(clean)}</span>`;
    return escapeHtml(text);
}

function renderEmptyHomeState() {
    const titles = { all: "No Conversations Yet!", unread: "All Caught Up!", friends: "No Friends Yet!", groups: "No Study Groups Yet!" };
    const subs = { all: "Start a new chat and<br>connect with others.", unread: "You have no unread<br>messages right now.", friends: "Search a @username and<br>add friends to chat.", groups: "Create or join a study<br>group to collaborate." };
    return `<div class="home-empty-state"><svg class="empty-bubble-svg" viewBox="0 0 200 165" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="bMain" x1="8%" y1="12%" x2="92%" y2="88%"><stop offset="0%" stop-color="#c084fc"/><stop offset="40%" stop-color="#8b5cf6"/><stop offset="100%" stop-color="#22d3ee"/></linearGradient></defs><path d="M84 40 H122 C144 40 156 54 156 76 C156 98 144 112 122 112 H88 L64 128 C61 130 58 128 59 124 L65 108 C53 102 46 90 46 76 C46 54 60 40 84 40 Z" fill="url(#bMain)" stroke="#f5d0fe" stroke-width="2.2"/><circle cx="80" cy="76" r="6" fill="#fff"/><circle cx="101" cy="76" r="6" fill="#fff"/><circle cx="122" cy="76" r="6" fill="#fff"/></svg><h2>${titles[activeHomeFilter] || titles.all}</h2><p>${subs[activeHomeFilter] || subs.all}</p><button type="button" class="empty-start-btn" onclick="openNewChatSearch()"><i class="fa-regular fa-pen-to-square"></i><span>Start Chat</span></button></div>`;
}

window.startMyHomeChatsListener = function () {
    const myUid = Zoreno.auth?.currentUser?.uid;
    if (homeChatsUnsub) { homeChatsUnsub(); homeChatsUnsub = null; }
    localStorage.removeItem("zorenoRecentDms");

    if (!myUid || !Zoreno.db) { Zoreno.recentDms = []; renderHomeChats(); return; }

    const userCacheKey = "zorenoRecentDms_" + myUid;
    try { Zoreno.recentDms = JSON.parse(localStorage.getItem(userCacheKey) || "[]"); } catch (e) { Zoreno.recentDms = []; }
    renderHomeChats();

    homeChatsUnsub = Zoreno.db.collection("chats").where("participants", "array-contains", myUid).onSnapshot(async (snap) => {
        if (snap.empty) { Zoreno.recentDms = []; localStorage.setItem(userCacheKey, "[]"); renderHomeChats(); return; }
        const rows = [], tasks = [];
        snap.forEach(doc => {
            const d = doc.data() || {};
            const otherUid = (d.participants || []).find(p => p !== myUid);
            if (!otherUid) return;
            const entry = { uid: otherUid, name: "Student", username: "", avatar: "", lastMsg: (d.lastSenderId === myUid ? "You: " : "") + (d.lastMessage || ""), lastMessageAtMs: d.lastMessageAtMs || 0, timeStr: d.timeLabel || "", unread: 0, isOnline: true };
            rows.push(entry);
            tasks.push(Zoreno.db.collection("users").doc(otherUid).get().then(uDoc => { if (uDoc.exists) { const u = uDoc.data() || {}; entry.name = u.name || u.username || "Student"; entry.username = u.username || ""; entry.avatar = u.avatar || ""; entry.bio = u.bio || ""; entry.role = u.edu || ""; } }).catch(() => {}));
        });
        await Promise.all(tasks);
        rows.sort((a, b) => (b.lastMessageAtMs || 0) - (a.lastMessageAtMs || 0));
        Zoreno.recentDms = rows;
        localStorage.setItem(userCacheKey, JSON.stringify(rows));
        renderHomeChats();
    }, () => {});
};

function renderHomeChats() {
    const container = document.getElementById("homeChatsContainer");
    if (!container) return;
    const blocked = JSON.parse(localStorage.getItem("zorenoBlockedUsers") || "{}");
    let list = (Array.isArray(Zoreno.recentDms) ? Zoreno.recentDms : []).filter(c => !blocked[c.uid]);

    if (activeHomeFilter === "unread") list = list.filter(c => (c.unread || 0) > 0);
    else if (activeHomeFilter === "friends") list = list.filter(c => Zoreno.friendsMap[c.uid] === true);
    else if (activeHomeFilter === "groups") list = Array.isArray(Zoreno.groups) ? Zoreno.groups : [];

    if (!list.length) {
        container.innerHTML = renderEmptyHomeState() + (window.ZorenoAds?.isFreeUser() ? ZorenoAds.renderNativeHtml("chats_empty") : "");
        return;
    }

    list.sort((a, b) => (b.lastMessageAtMs || 0) - (a.lastMessageAtMs || 0));
    container.innerHTML = list.map(item => `
        <div class="chat-row" onclick="openChatFromHome('${escapeHtml(item.uid)}')">
            <div class="chat-av-wrap"><img src="${escapeHtml(getSafeAvatar(item.avatar, item.name))}" alt="">${item.isOnline ? `<span class="chat-online-dot"></span>` : ""}</div>
            <div class="chat-row-body">
                <div class="chat-row-top"><h3 class="chat-row-name">${escapeHtml(item.name || "Student")}</h3><span class="chat-row-time">${escapeHtml(formatSmartTime(item.lastMessageAtMs) || item.timeStr || "")}</span></div>
                <div class="chat-row-bottom"><div class="chat-row-preview">${formatPreviewHtml(item.lastMsg || "")}</div>${(item.unread || 0) > 0 ? `<span class="chat-unread-badge">${item.unread}</span>` : ""}</div>
            </div>
        </div>
    `).join("") + (window.ZorenoAds?.isFreeUser() ? `<div style="margin-top:10px;">${ZorenoAds.renderNativeHtml("chats_list")}</div>` : "");
}

function switchHomeFilter(tabKey, btnEl) { activeHomeFilter = tabKey; document.querySelectorAll("#homeFilterTabs .home-tab").forEach(b => b.classList.remove("active")); btnEl?.classList.add("active"); renderHomeChats(); }
function switchMainTab(screenId, btnEl) { document.querySelectorAll(".app-screen").forEach(s => s.classList.remove("active")); document.getElementById(screenId)?.classList.add("active"); document.querySelectorAll("#bottomNav .nav-btn").forEach(b => b.classList.remove("active")); btnEl?.classList.add("active"); }
function openZorenoAI() { window.openAiChatScreen?.(); }
function openChatFromHome(uid) { window.openFriendChat?.(uid); }
function openShareProfileCard() { window.shareActiveProfile?.(); }

function mountGlobalSearchOnce() {
    if (document.getElementById("globalSearchOverlay")) return;
    document.body.insertAdjacentHTML("beforeend", `<div id="globalSearchOverlay" class="z-modal-overlay" style="padding:0;" onclick="closeGlobalSearch()"><div class="gsearch-sheet" onclick="event.stopPropagation()"><div class="yts-header" style="margin-bottom:0;"><button type="button" class="ai-circle-btn" onclick="closeGlobalSearch()"><i class="fa-solid fa-chevron-left"></i></button><div class="yts-input-wrap"><i class="fa-solid fa-magnifying-glass" style="color:#7c3aed;"></i><input type="text" id="gSearchInp" placeholder="Search @username, name, tools..." oninput="runGlobalSearch(this.value)"></div></div><div id="gSearchResults" class="gsearch-results"></div></div></div>`);
}

async function preloadUsersDirectory() {
    if (!Zoreno.db) await initFirebase();
    if (!Zoreno.db) return [];
    try {
        const snap = await Zoreno.db.collection("users").limit(120).get();
        const myUid = Zoreno.auth?.currentUser?.uid || "", list = [];
        snap.forEach(doc => { const u = doc.data() || {}; if (doc.id !== myUid) list.push({ uid: doc.id, name: u.name || u.username || "Student", username: String(u.username || "").replace(/^@/, ""), avatar: u.avatar || "", bio: u.bio || "", role: u.edu || "Student • CBSE Board" }); });
        allUsersDirectoryCache = list; return list;
    } catch (e) { return allUsersDirectoryCache || []; }
}

function openNewChatSearch() { mountGlobalSearchOnce(); document.getElementById("globalSearchOverlay")?.classList.add("open"); const inp = document.getElementById("gSearchInp"); if (inp) { inp.value = ""; inp.focus(); } preloadUsersDirectory().then(() => runGlobalSearch(document.getElementById("gSearchInp")?.value || "")); runGlobalSearch(""); }
function closeGlobalSearch() { document.getElementById("globalSearchOverlay")?.classList.remove("open"); }

function runGlobalSearch(raw) {
    const cleanQ = String(raw || "").trim().toLowerCase().replace(/^@/, "");
    const box = document.getElementById("gSearchResults"); if (!box) return;
    let usersHtml = "";
    if (cleanQ.length >= 1 && Array.isArray(allUsersDirectoryCache)) {
        const matched = allUsersDirectoryCache.filter(u => u.username.toLowerCase().includes(cleanQ) || u.name.toLowerCase().includes(cleanQ)).slice(0, 12);
        window._gFoundUsers = matched;
        usersHtml = matched.length ? `<div class="gsearch-sec">USERS</div>` + matched.map((u, i) => `<div class="gsearch-row" onclick="closeGlobalSearch(); openFriendChat('${u.uid}', window._gFoundUsers[${i}])"><img src="${escapeHtml(getSafeAvatar(u.avatar, u.name))}" alt=""><div class="gsearch-row-txt"><h4>${escapeHtml(u.name)}</h4><p>${u.username ? "@" + escapeHtml(u.username) : "Zoreno User"}</p></div></div>`).join("") : `<div class="gsearch-sec">USERS</div><p style="font-size:12.5px;color:var(--text-muted);margin:4px 6px;">No user found</p>`;
    }
    const tools = (typeof ZORENO_TOOLS !== "undefined" ? ZORENO_TOOLS : []).filter(t => !cleanQ || t.name.toLowerCase().includes(cleanQ));
    box.innerHTML = usersHtml + (tools.length ? `<div class="gsearch-sec">TOOLS</div>` + tools.slice(0, 6).map(t => `<div class="gsearch-row" onclick="closeGlobalSearch(); openZorenoTool('${t.id}')"><div class="gsearch-row-ic"><i class="${t.icon}"></i></div><div class="gsearch-row-txt"><h4>${escapeHtml(t.name)}</h4></div></div>`).join("") : "");
}

window.addEventListener("DOMContentLoaded", () => { renderHomeChats(); initFirebase(); });
