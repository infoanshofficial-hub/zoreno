let activeFriendUid = null;
let activeFriendMeta = null;
let activeFriendUnsub = null;
let fcPendingImage = "";
let fcPendingSizeLabel = "";

function getChatCacheKey(uid) { return "zorenoFcCache_" + uid; }

window.openFriendChat = function (uid, metaOverride) {
    activeFriendUid = uid;
    const saved = (Zoreno.recentDms || []).find(u => u.uid === uid) || {};
    activeFriendMeta = metaOverride || {
        uid,
        name: saved.name || "Friend",
        username: saved.username || "",
        avatar: getSafeAvatar(saved.avatar, saved.name || "Friend"),
        lastSeen: saved.lastSeen || "Online",
        bio: saved.bio || "Learning. Creating. Improving. A better version, every day.",
        role: saved.role || "Student • CBSE Board"
    };

    document.getElementById("fcFriendName").textContent = activeFriendMeta.name;
    document.getElementById("fcFriendStatus").textContent = activeFriendMeta.lastSeen || "Online";
    document.getElementById("fcAvatarImg").src = activeFriendMeta.avatar;

    document.querySelectorAll(".app-screen").forEach(s => s.classList.remove("active"));
    const scr = document.getElementById("friendChatScreen");
    if (scr) { scr.classList.remove("kb-open"); scr.classList.add("active"); }
    const nav = document.getElementById("bottomNav");
    if (nav) nav.style.display = "none";

    const cachedHtml = localStorage.getItem(getChatCacheKey(uid));
    const box = document.getElementById("fcMessagesBox");
    if (box) {
        box.innerHTML = cachedHtml || renderFriendEmptyState(activeFriendMeta.name);
        box.scrollTop = box.scrollHeight;
    }
    listenFriendMessages(uid);
};

window.closeFriendChat = function () {
    document.getElementById("fcDropdownMenu")?.classList.remove("open");
    document.getElementById("fcUserInput")?.blur();
    if (activeFriendUnsub) { activeFriendUnsub(); activeFriendUnsub = null; }
    activeFriendUid = null;
    document.querySelectorAll(".app-screen").forEach(s => s.classList.remove("active"));
    document.getElementById("homeScreen")?.classList.add("active");
    const nav = document.getElementById("bottomNav");
    if (nav) nav.style.display = "flex";
};

function toggleFcMenu(e) { if (e) e.stopPropagation(); document.getElementById("fcDropdownMenu")?.classList.toggle("open"); }
document.addEventListener("click", (e) => { if (!e.target.closest(".fc-menu-wrap")) document.getElementById("fcDropdownMenu")?.classList.remove("open"); });

function openFriendProfileFromChat() {
    if (typeof window.openUserProfileScreen === "function" && activeFriendMeta) {
        window.openUserProfileScreen(activeFriendMeta, "friendChatScreen");
    }
}

function renderFriendEmptyState(name) {
    const first = escapeHtml((name || "Friend").split(" ")[0]);
    return `<div class="home-empty-state"><h2>No Conversation Yet!</h2><p>Say hi to ${first} to start chatting.</p></div>`;
}

function estimateDataUrlSize(dataUrl) {
    const kb = Math.max(1, Math.round((String(dataUrl || "").length * 0.75) / 1024));
    return kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
}

function buildFriendMessageHtml(m, isMe) {
    const side = isMe ? "me" : "them";
    const time = escapeHtml(m.timeLabel || "");

    if (m.imageData) {
        const sizeBadge = escapeHtml(m.sizeLabel || estimateDataUrlSize(m.imageData));
        return `
            <div class="fc-photo-card ${side}">
                <div style="position:relative;">
                    <img src="${m.imageData}" alt="Photo" onclick="ZorenoImageViewer.open(this.src)" style="cursor:pointer;">
                    <span class="fc-photo-size-badge">${sizeBadge}</span>
                    ${!m.text ? `<span class="fc-photo-time-pill">${time}</span>` : ""}
                </div>
                ${m.text ? `<div class="fc-photo-caption">${linkifyAndEmbed(m.text)}<span class="fc-bubble-time">${time}</span></div>` : ""}
            </div>
        `;
    }

    return `
        <div class="${isMe ? "fc-bubble-me" : "fc-bubble-them"}">
            <div>${linkifyAndEmbed(m.text || "")}</div>
            <span class="fc-bubble-time">${time}</span>
        </div>
    `;
}

function listenFriendMessages(targetUid) {
    const box = document.getElementById("fcMessagesBox");
    if (!box) return;
    if (activeFriendUnsub) { activeFriendUnsub(); activeFriendUnsub = null; }
    const myUid = Zoreno.auth?.currentUser?.uid;
    if (!Zoreno.db || !myUid) return;

    const chatId = myUid < targetUid ? `${myUid}_${targetUid}` : `${targetUid}_${myUid}`;
    activeFriendUnsub = Zoreno.db.collection("chats").doc(chatId).collection("messages")
        .orderBy("timestampMs", "asc")
        .limitToLast(60)
        .onSnapshot(snap => {
            if (snap.empty) {
                box.innerHTML = renderFriendEmptyState(activeFriendMeta?.name);
                localStorage.removeItem(getChatCacheKey(targetUid));
                return;
            }
            let html = "";
            snap.forEach(doc => {
                const m = doc.data();
                if (!m.deleted) html += buildFriendMessageHtml(m, m.senderId === myUid);
            });
            const finalHtml = html || renderFriendEmptyState(activeFriendMeta?.name);
            box.innerHTML = finalHtml;
            localStorage.setItem(getChatCacheKey(targetUid), finalHtml);
            box.scrollTop = box.scrollHeight;
        }, () => {});
}

function autoResizeFcInput(el) {
    if (!el) return;
    el.style.whiteSpace = el.value ? "pre-wrap" : "nowrap";
    el.style.height = "auto";
    el.style.height = Math.min(110, Math.max(24, el.scrollHeight)) + "px";
}

function insertFriendQuickEmoji() {
    const inp = document.getElementById("fcUserInput");
    if (inp) { inp.value += "😊"; autoResizeFcInput(inp); inp.focus(); }
}

function handleFcImagePick(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const r = new FileReader();
    r.onload = (e) => {
        const img = new Image();
        img.onload = () => {
            const c = document.createElement("canvas");
            const MAX = 520;
            let w = img.width, h = img.height;
            if (w > h && w > MAX) { h = Math.round((h * MAX) / w); w = MAX; }
            else if (h >= w && h > MAX) { w = Math.round((w * MAX) / h); h = MAX; }
            c.width = w; c.height = h;
            c.getContext("2d").drawImage(img, 0, 0, w, h);
            fcPendingImage = c.toDataURL("image/jpeg", 0.58);
            fcPendingSizeLabel = estimateDataUrlSize(fcPendingImage);
            const row = document.getElementById("fcImagePreviewRow");
            if (row) {
                row.classList.add("active");
                row.innerHTML = `<div class="ai-thumb-card"><img src="${fcPendingImage}"><button type="button" class="ai-thumb-rm" onclick="clearFcImg()">✕</button></div>`;
            }
        };
        img.src = e.target.result;
    };
    r.readAsDataURL(file);
}

function clearFcImg() {
    fcPendingImage = ""; fcPendingSizeLabel = "";
    const row = document.getElementById("fcImagePreviewRow");
    if (row) { row.innerHTML = ""; row.classList.remove("active"); }
}

async function sendFriendMessage() {
    if (!navigator.onLine) return showToast("No internet connection");
    const inp = document.getElementById("fcUserInput");
    const box = document.getElementById("fcMessagesBox");
    const text = (inp?.value || "").trim();
    const imgData = fcPendingImage;
    const sizeLabel = fcPendingSizeLabel;
    if ((!text && !imgData) || !activeFriendUid) return;

    const myUid = Zoreno.auth?.currentUser?.uid;
    if (!Zoreno.db || !myUid) return showToast("Sign in to send messages");

    const chatId = myUid < activeFriendUid ? `${myUid}_${activeFriendUid}` : `${activeFriendUid}_${myUid}`;
    const nowMs = Date.now();
    const nowTime = new Date(nowMs).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    inp.value = ""; inp.style.height = "24px"; inp.style.whiteSpace = "nowrap";
    clearFcImg();

    if (box) {
        if (box.querySelector(".home-empty-state")) box.innerHTML = "";
        box.insertAdjacentHTML("beforeend", buildFriendMessageHtml({ text, imageData: imgData, sizeLabel, timeLabel: nowTime }, true));
        box.scrollTop = box.scrollHeight;
    }

    await Zoreno.db.collection("chats").doc(chatId).collection("messages").add({
        senderId: myUid, text, imageData: imgData, sizeLabel, timeLabel: nowTime, timestampMs: nowMs
    }).catch(() => {});

    await Zoreno.db.collection("chats").doc(chatId).set({
        participants: [myUid, activeFriendUid],
        lastMessage: imgData ? (text ? `📷 ${text}` : "📷 Photo") : text,
        lastSenderId: myUid, lastSenderName: Zoreno.user.name || "Student",
        lastMessageAtMs: nowMs, timeLabel: nowTime
    }, { merge: true }).catch(() => {});
}

function blockCurrentFriend() {
    document.getElementById("fcDropdownMenu")?.classList.remove("open");
    if (!activeFriendUid) return;
    const blocked = JSON.parse(localStorage.getItem("zorenoBlockedUsers") || "{}");
    blocked[activeFriendUid] = !blocked[activeFriendUid];
    localStorage.setItem("zorenoBlockedUsers", JSON.stringify(blocked));
    showToast(blocked[activeFriendUid] ? "User blocked" : "User unblocked");
    if (blocked[activeFriendUid]) {
        closeFriendChat();
        if (typeof renderHomeChats === "function") renderHomeChats();
    }
}

function reportCurrentFriend() {
    document.getElementById("fcDropdownMenu")?.classList.remove("open");
    showToast("Report submitted");
}

function clearCurrentFriendChat() {
    document.getElementById("fcDropdownMenu")?.classList.remove("open");
    openZConfirmModal("Clear Chat?", "Are you sure you want to clear this chat?", () => {
        if (!activeFriendUid) return;
        localStorage.removeItem(getChatCacheKey(activeFriendUid));
        const box = document.getElementById("fcMessagesBox");
        if (box) box.innerHTML = renderFriendEmptyState(activeFriendMeta?.name);
        showToast("Chat cleared");
    });
}

window.addEventListener("DOMContentLoaded", () => {
    const inp = document.getElementById("fcUserInput");
    const scr = document.getElementById("friendChatScreen");
    if (inp) {
        inp.addEventListener("focus", () => scr?.classList.add("kb-open"));
        inp.addEventListener("blur", () => scr?.classList.remove("kb-open"));
        inp.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendFriendMessage(); } });
    }
});
