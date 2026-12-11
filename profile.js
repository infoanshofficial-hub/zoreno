// =========================================================
// [BOARD 1] FRIEND PROFILE SCREEN LOGIC
// =========================================================
let activeViewedProfile = null;
let profileReturnScreen = "friendChatScreen";
let myProfileReturnScreen = "homeScreen";

// Local editable user profile data
let myProfileData = {
    name: localStorage.getItem("userName") || "Achyut Tiwari",
    username: localStorage.getItem("username") || "achyuttiwa_9345",
    bio: localStorage.getItem("userBio") || "Learning. Creating. Improving. A better version, every day.",
    edu: localStorage.getItem("userEdu") || "Student • CBSE Board",
    avatar: localStorage.getItem("userAvatarUrl") || "",
    visibility: localStorage.getItem("userVisibility") || "public",
    tags: ["Study", "AI"]
};
try {
    const t = JSON.parse(localStorage.getItem("userTags") || "null");
    if (Array.isArray(t) && t.length) myProfileData.tags = t;
} catch (e) {}

let epDraftTags = [];
let epDraftAvatar = "";
let epDraftVisibility = "public";

window.openUserProfileScreen = function (profileData, returnTo = "friendChatScreen") {
    activeViewedProfile = profileData || {};
    profileReturnScreen = returnTo;

    const name = profileData.name || "Student";
    const handle = profileData.username
        ? `@${profileData.username.replace(/^@/, "")}`
        : `@${name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 10) || "zoreno"}_user`;
    const bio = profileData.bio || "Learning. Creating. Improving. A better version, every day.";
    const role = profileData.role || "Student • CBSE Board";
    const tags = Array.isArray(profileData.tags) && profileData.tags.length ? profileData.tags : ["Study", "AI"];

    document.getElementById("profAvatarImg").src = getSafeAvatar(profileData.avatar, name);
    document.getElementById("profDisplayName").textContent = name;
    document.getElementById("profHandle").textContent = handle;
    document.getElementById("profBioTop").textContent = bio;
    document.getElementById("profAboutText").textContent = bio;
    document.getElementById("profEduText").textContent = role;
    document.getElementById("profTagsRow").innerHTML = tags.map(t => `<span class="prof-tag">${escapeHtml(t)}</span>`).join("");

    document.querySelectorAll(".app-screen").forEach(s => s.classList.remove("active"));
    document.getElementById("profileScreen")?.classList.add("active");
    const nav = document.getElementById("bottomNav");
    if (nav) nav.style.display = "none";
};

window.closeProfileScreen = function () {
    document.getElementById("profDropdownMenu")?.classList.remove("open");
    document.querySelectorAll(".app-screen").forEach(s => s.classList.remove("active"));
    document.getElementById(profileReturnScreen)?.classList.add("active");
    if (["homeScreen", "settingsScreen"].includes(profileReturnScreen)) {
        const nav = document.getElementById("bottomNav");
        if (nav) nav.style.display = "flex";
    }
};

function toggleProfMenu(e) { if (e) e.stopPropagation(); document.getElementById("profDropdownMenu")?.classList.toggle("open"); }
document.addEventListener("click", (e) => { if (!e.target.closest(".fc-menu-wrap")) document.getElementById("profDropdownMenu")?.classList.remove("open"); });

function messageFromProfile() {
    if (activeViewedProfile?.uid && typeof window.openFriendChat === "function") {
        window.openFriendChat(activeViewedProfile.uid, activeViewedProfile);
    } else {
        closeProfileScreen();
    }
}

function showProfileQr() {
    showToast(`Profile ID: ${document.getElementById("profHandle")?.textContent || "@zoreno"}`);
}

async function shareActiveProfile() {
    document.getElementById("profDropdownMenu")?.classList.remove("open");
    const name = document.getElementById("profDisplayName")?.textContent || myProfileData.name;
    const handle = document.getElementById("profHandle")?.textContent || `@${myProfileData.username}`;
    const txt = `Connect with ${name} (${handle}) on Zoreno!`;
    if (navigator.share) { try { await navigator.share({ title: name, text: txt }); return; } catch (e) {} }
    try { await navigator.clipboard.writeText(txt); showToast("Profile link copied"); } catch (e) {}
}

function blockActiveProfile() {
    document.getElementById("profDropdownMenu")?.classList.remove("open");
    if (typeof blockCurrentFriend === "function") blockCurrentFriend();
}

// =========================================================
// [BOARD 2] MY PROFILE SCREEN (43616.png)
// =========================================================
function syncMyProfileUI() {
    const av = getSafeAvatar(myProfileData.avatar, myProfileData.name);
    const handle = `@${myProfileData.username.replace(/^@/, "")}`;
    const isPro = (Zoreno.user.tier || 0) >= 2;

    const el = id => document.getElementById(id);
    if (el("myProfAvatarImg")) el("myProfAvatarImg").src = av;
    if (el("myProfName")) el("myProfName").textContent = myProfileData.name;
    if (el("myProfHandle")) el("myProfHandle").textContent = handle;
    if (el("myProfBio")) el("myProfBio").textContent = myProfileData.bio;
    if (el("myProfEdu")) el("myProfEdu").textContent = myProfileData.edu;
    if (el("myProfTags")) el("myProfTags").innerHTML = myProfileData.tags.map(t => `<span class="prof-tag">${escapeHtml(t)}</span>`).join("");

    if (el("myProfPlanTitle")) el("myProfPlanTitle").textContent = isPro ? "Zoreno Pro Active" : "Zoreno Free Plan";
    if (el("myProfPlanDesc")) el("myProfPlanDesc").textContent = isPro ? "Premium features unlocked" : "Upgrade to unlock all Pro features";
    if (el("myProfPlanBadge")) el("myProfPlanBadge").textContent = isPro ? "Pro Plan" : "Get Pro";

    el("myVisPublic")?.classList.toggle("active", myProfileData.visibility === "public");
    el("myVisPrivate")?.classList.toggle("active", myProfileData.visibility === "private");

    // Also sync Settings profile card
    if (el("setAvatarImg")) el("setAvatarImg").src = av;
    if (el("setUserName")) el("setUserName").textContent = myProfileData.name;
    if (el("setUserHandle")) el("setUserHandle").textContent = handle;
}

window.openMyProfile = function (returnTo = "homeScreen") {
    myProfileReturnScreen = returnTo;
    syncMyProfileUI();
    document.querySelectorAll(".app-screen").forEach(s => s.classList.remove("active"));
    document.getElementById("myProfileScreen")?.classList.add("active");
    const nav = document.getElementById("bottomNav");
    if (nav) nav.style.display = "none";
};

window.closeMyProfile = function () {
    document.querySelectorAll(".app-screen").forEach(s => s.classList.remove("active"));
    document.getElementById(myProfileReturnScreen)?.classList.add("active");
    const nav = document.getElementById("bottomNav");
    if (nav) nav.style.display = "flex";
};

function setProfileVisibility(mode) {
    myProfileData.visibility = mode;
    localStorage.setItem("userVisibility", mode);
    syncMyProfileUI();
    showToast(`Profile set to ${mode === "public" ? "Public" : "Private"}`);
}

// =========================================================
// [BOARD 3] EDIT PROFILE SCREEN & PHOTO UPLOAD (43617.png)
// =========================================================
window.openEditProfile = function () {
    epDraftTags = myProfileData.tags.slice();
    epDraftAvatar = myProfileData.avatar;
    epDraftVisibility = myProfileData.visibility;

    document.getElementById("epAvatarPreview").src = getSafeAvatar(epDraftAvatar, myProfileData.name);
    document.getElementById("epNameInput").value = myProfileData.name;
    document.getElementById("epUsernameInput").value = `@${myProfileData.username.replace(/^@/, "")}`;
    document.getElementById("epBioInput").value = myProfileData.bio;
    document.getElementById("epEduInput").value = myProfileData.edu;

    setEditVisibility(epDraftVisibility);
    renderEditTags();

    document.querySelectorAll(".app-screen").forEach(s => s.classList.remove("active"));
    document.getElementById("editProfileScreen")?.classList.add("active");
};

window.closeEditProfile = function () {
    document.querySelectorAll(".app-screen").forEach(s => s.classList.remove("active"));
    document.getElementById("myProfileScreen")?.classList.add("active");
};

function renderEditTags() {
    const box = document.getElementById("epTagsContainer");
    if (!box) return;
    box.innerHTML = epDraftTags.map((t, i) => `
        <span class="ep-tag-chip">${escapeHtml(t)} <button type="button" onclick="removeEditTag(${i})">×</button></span>
    `).join("") + `<button type="button" class="ep-tag-add-btn" onclick="addEditTag()">+ Add</button>`;
}

function removeEditTag(i) {
    epDraftTags.splice(i, 1);
    renderEditTags();
}

function addEditTag() {
    if (epDraftTags.length >= 6) return showToast("Max 6 tags allowed");
    const val = prompt("Add an interest or hobby (e.g. Coding, Cricket):");
    if (val && val.trim()) {
        epDraftTags.push(val.trim().slice(0, 20));
        renderEditTags();
    }
}

function setEditVisibility(mode) {
    epDraftVisibility = mode;
    document.getElementById("epVisPublic")?.classList.toggle("active", mode === "public");
    document.getElementById("epVisPrivate")?.classList.toggle("active", mode === "private");
}

function handleEditProfilePhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const r = new FileReader();
    r.onload = (e) => {
        const img = new Image();
        img.onload = () => {
            const c = document.createElement("canvas");
            const SIZE = 256;
            c.width = SIZE; c.height = SIZE;
            const minSide = Math.min(img.width, img.height);
            const sx = (img.width - minSide) / 2;
            const sy = (img.height - minSide) / 2;
            c.getContext("2d").drawImage(img, sx, sy, minSide, minSide, 0, 0, SIZE, SIZE);
            epDraftAvatar = c.toDataURL("image/jpeg", 0.72);
            document.getElementById("epAvatarPreview").src = epDraftAvatar;
        };
        img.src = e.target.result;
    };
    r.readAsDataURL(file);
}

function saveMyProfileChanges() {
    const name = (document.getElementById("epNameInput")?.value || "").trim() || "Student";
    const username = (document.getElementById("epUsernameInput")?.value || "").trim().replace(/^@/, "").replace(/[^a-zA-Z0-9_]/g, "") || "zoreno_user";
    const bio = (document.getElementById("epBioInput")?.value || "").trim();
    const edu = (document.getElementById("epEduInput")?.value || "").trim();

    myProfileData = {
        name,
        username,
        bio: bio || "Learning. Creating. Improving. A better version, every day.",
        edu: edu || "Student • CBSE Board",
        avatar: epDraftAvatar,
        visibility: epDraftVisibility,
        tags: epDraftTags.length ? epDraftTags : ["Study", "AI"]
    };

    Zoreno.user.name = myProfileData.name;
    Zoreno.user.username = myProfileData.username;
    Zoreno.user.avatar = myProfileData.avatar;

    localStorage.setItem("userName", myProfileData.name);
    localStorage.setItem("username", myProfileData.username);
    localStorage.setItem("userBio", myProfileData.bio);
    localStorage.setItem("userEdu", myProfileData.edu);
    localStorage.setItem("userAvatarUrl", myProfileData.avatar);
    localStorage.setItem("userVisibility", myProfileData.visibility);
    localStorage.setItem("userTags", JSON.stringify(myProfileData.tags));

    if (Zoreno.db && Zoreno.auth?.currentUser) {
        Zoreno.db.collection("users").doc(Zoreno.auth.currentUser.uid).set({
            name: myProfileData.name,
            username: myProfileData.username,
            bio: myProfileData.bio,
            edu: myProfileData.edu,
            avatar: myProfileData.avatar,
            visibility: myProfileData.visibility,
            tags: myProfileData.tags
        }, { merge: true }).catch(() => {});
    }

    syncMyProfileUI();
    closeEditProfile();
    showToast("Profile updated!");
}

window.addEventListener("DOMContentLoaded", () => syncMyProfileUI());
