// =========================================================
// [BOARD 1] AUTH STATE & SCREEN MOUNTING
// =========================================================
let authPendingEmail = "";
let authIsGoogleFlow = false;
let authGoogleUser = null;
let authStep2Avatar = "";
let authUsernameValid = false;
let authUserCheckTimer = null;

function mountAuthUIOnce() {
    const scr = document.getElementById("authScreen");
    if (!scr || scr.dataset.mounted === "1") return;
    scr.dataset.mounted = "1";

    scr.innerHTML = `
        <!-- STEP 1: WELCOME SCREEN -->
        <div id="authWelcomeView" class="auth-welcome-wrap">
            <div style="display:flex; flex-direction:column; align-items:center;">
                <div class="auth-logo-orb"><img id="authMainLogo" src="logo.png" alt="Zoreno"></div>
                <h1 class="auth-brand-h1">Zoreno</h1>
                <p class="auth-brand-sub">Learn. Create. Focus. Everyday.</p>
            </div>

            <div class="auth-hero-copy">
                <h2>Welcome to Zoreno</h2>
                <p>Your all-in-one AI study &amp; productivity companion</p>
            </div>

            <div class="auth-btn-card">
                <button type="button" class="auth-google-btn" onclick="startGoogleAuth()">
                    <i class="fa-brands fa-google" style="color:#ea4335; font-size:17px;"></i>
                    <span>Continue with Google</span>
                </button>
                <button type="button" class="auth-email-btn" onclick="openAuthEmailPopup(false)">
                    <i class="fa-solid fa-envelope"></i>
                    <span>Continue with Email</span>
                </button>
                <button type="button" class="auth-login-link-btn" onclick="openAuthEmailPopup(true)">
                    Already have an account? Login
                </button>
            </div>

            <div class="auth-terms-foot">
                By continuing, you agree to Zoreno's
                <a onclick="openPolicyWebsite()">Terms of Service</a> and
                <a onclick="openPolicyWebsite()">Privacy Policy</a>
            </div>
        </div>

        <!-- STEP 2: COMPLETE YOUR PROFILE -->
        <div id="authStep2View" class="auth-step2-wrap" style="display:none;">
            <div class="auth-step2-topbar">
                <button type="button" class="ai-circle-btn" onclick="backToAuthWelcome()" aria-label="Back">
                    <i class="fa-solid fa-chevron-left"></i>
                </button>
                <span class="auth-step2-compact-title">Complete Your Profile</span>
                <div style="width:36px;"></div>
            </div>

            <div class="auth-step2-hero">
                <div class="auth-logo-orb"><img id="authStep2Logo" src="logo.png" alt=""></div>
                <span class="auth-step2-step">Step 2 of 2 • Complete Profile</span>
                <h2>Complete Your Profile</h2>
                <p>Enter your details to finish setting up your account</p>

                <div class="prof-avatar-wrap" style="width:72px; height:72px; cursor:pointer;" onclick="document.getElementById('authStep2PhotoInp').click()">
                    <img id="authStep2AvPreview" src="logo.png" alt="">
                    <span class="ep-cam-badge" style="width:24px; height:24px; font-size:10px;"><i class="fa-solid fa-camera"></i></span>
                </div>
                <button type="button" class="ep-change-photo-link" style="font-size:12.5px;" onclick="document.getElementById('authStep2PhotoInp').click()">Add Profile Photo</button>
                <input type="file" id="authStep2PhotoInp" accept="image/*" hidden onchange="handleAuthStep2Photo(event)">
            </div>

            <div class="auth-step2-form">
                <label class="ep-label" style="margin-top:0;">Full Name</label>
                <input type="text" id="a2Name" class="ep-input" placeholder="e.g. Achyut Tiwari" maxlength="40">

                <label class="ep-label">Age (Minimum 13)</label>
                <input type="number" id="a2Age" class="ep-input" placeholder="e.g. 16" min="13" max="99">

                <label class="ep-label">Username</label>
                <input type="text" id="a2Username" class="ep-input" placeholder="@username" maxlength="24" oninput="checkAuthUsernameLive(this.value)">
                <div id="a2UserStatus" class="auth-status-msg"></div>

                <div id="a2PasswordWrap">
                    <label class="ep-label">Account Password (min 8 chars)</label>
                    <input type="password" id="a2Password" class="ep-input" placeholder="Create password">
                </div>

                <button type="button" id="a2FinishBtn" class="auth-email-btn" style="margin-top:10px;" onclick="finishProfileSetup()">
                    Finish Setup &amp; Continue
                </button>
            </div>
        </div>
    `;

    if (!document.getElementById("authEmailModal")) {
        document.body.insertAdjacentHTML("beforeend", `
            <div id="authEmailModal" class="z-modal-overlay" onclick="closeAuthEmailPopup()">
                <div class="auth-popup-card" onclick="event.stopPropagation()">
                    <div class="auth-pop-top">
                        <div class="auth-pop-icon"><i class="fa-solid fa-envelope"></i></div>
                        <button type="button" class="ai-edit-cancel-btn" onclick="closeAuthEmailPopup()">✕</button>
                    </div>
                    <h3 id="authPopTitle">Continue with Email</h3>
                    <p id="authPopSub">Enter your email address to get started</p>

                    <div class="auth-field-box">
                        <i class="fa-regular fa-envelope"></i>
                        <input type="email" id="authEmailInp" placeholder="you@example.com">
                    </div>

                    <div id="authLoginPassWrap" class="auth-field-box" style="display:none;">
                        <i class="fa-solid fa-lock"></i>
                        <input type="password" id="authLoginPassInp" placeholder="Enter your password">
                    </div>

                    <button type="button" id="authPopSubmitBtn" class="auth-email-btn" onclick="submitAuthEmailPopup()">Continue</button>
                </div>
            </div>
        `);
    }

    ["a2Name", "a2Age", "a2Username", "a2Password"].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener("focus", () => scr.classList.add("kb-active"));
            el.addEventListener("blur", () => setTimeout(() => {
                if (!document.activeElement || !["a2Name", "a2Age", "a2Username", "a2Password"].includes(document.activeElement.id)) {
                    scr.classList.remove("kb-active");
                }
            }, 120));
        }
    });

    ["authMainLogo", "authStep2Logo"].forEach(id => {
        const img = document.getElementById(id);
        if (img) {
            img.onerror = () => { img.src = Zoreno.defaultAiLogo; };
            if (img.complete && img.naturalWidth === 0) img.src = Zoreno.defaultAiLogo;
        }
    });
}

// =========================================================
// [BOARD 2] GOOGLE & EMAIL AUTH FLOWS
// =========================================================
let authPopupIsLoginMode = false;

function showAuthScreen() {
    mountAuthUIOnce();
    Zoreno.recentDms = [];
    if (typeof renderHomeChats === "function") renderHomeChats();
    document.querySelectorAll(".app-screen").forEach(s => s.classList.remove("active"));
    document.getElementById("authScreen")?.classList.add("active");
    const nav = document.getElementById("bottomNav");
    if (nav) nav.style.display = "none";
}

function enterAppHome(showUpgradePromo = false) {
    document.querySelectorAll(".app-screen").forEach(s => s.classList.remove("active"));
    document.getElementById("homeScreen")?.classList.add("active");
    const nav = document.getElementById("bottomNav");
    if (nav) nav.style.display = "flex";

    if (typeof syncMyProfileUI === "function") syncMyProfileUI();
    if (typeof updateSubscriptionBadges === "function") updateSubscriptionBadges();
    if (typeof syncAiLimitFromFirestore === "function") syncAiLimitFromFirestore();
    if (typeof startMyHomeChatsListener === "function") startMyHomeChatsListener();

    // First-time signup complete & not Pro -> show Upgrade to Pro banner automatically
    if (showUpgradePromo && (Zoreno.user.tier || 0) < 2 && typeof openPremiumPlans === "function") {
        setTimeout(() => openPremiumPlans(), 250);
    }
}

function openAuthEmailPopup(isLogin) {
    authPopupIsLoginMode = Boolean(isLogin);
    document.getElementById("authPopTitle").textContent = isLogin ? "Welcome Back" : "Continue with Email";
    document.getElementById("authPopSub").textContent = isLogin ? "Login with your email & password" : "Enter your email address to create an account";
    document.getElementById("authLoginPassWrap").style.display = isLogin ? "flex" : "none";
    document.getElementById("authPopSubmitBtn").textContent = isLogin ? "Login" : "Continue";
    document.getElementById("authEmailModal")?.classList.add("open");
    setTimeout(() => document.getElementById("authEmailInp")?.focus(), 100);
}

function closeAuthEmailPopup() {
    document.getElementById("authEmailModal")?.classList.remove("open");
}

async function submitAuthEmailPopup() {
    const email = (document.getElementById("authEmailInp")?.value || "").trim().toLowerCase();
    if (!email || !email.includes("@")) return showToast("Enter a valid email address");

    await initFirebase();

    if (authPopupIsLoginMode) {
        const pass = (document.getElementById("authLoginPassInp")?.value || "").trim();
        if (!pass) return showToast("Enter your password");
        try {
            const cred = await Zoreno.auth.signInWithEmailAndPassword(email, pass);
            closeAuthEmailPopup();
            await hydrateUserFromFirestore(cred.user);
            enterAppHome(false);
            showToast("Logged in!");
        } catch (err) {
            showToast(err.message || "Invalid email or password");
        }
        return;
    }

    authPendingEmail = email;
    authIsGoogleFlow = false;
    authGoogleUser = null;
    closeAuthEmailPopup();
    openAuthStep2("", "");
}

async function startGoogleAuth() {
    await initFirebase();
    if (!Zoreno.auth) return showToast("Firebase not ready");
    try {
        const provider = new firebase.auth.GoogleAuthProvider();
        const result = await Zoreno.auth.signInWithPopup(provider);
        const user = result.user;
        const doc = await Zoreno.db.collection("users").doc(user.uid).get();

        if (doc.exists && doc.data()?.username) {
            await hydrateUserFromFirestore(user);
            enterAppHome(false);
            showToast("Welcome back!");
        } else {
            authIsGoogleFlow = true;
            authGoogleUser = user;
            authPendingEmail = user.email || "";
            openAuthStep2(user.displayName || "", user.photoURL || "");
        }
    } catch (err) {
        showToast(err.message || "Google Sign-In cancelled");
    }
}

function openAuthStep2(defaultName, defaultPhoto) {
    document.getElementById("authWelcomeView").style.display = "none";
    document.getElementById("authStep2View").style.display = "flex";
    document.getElementById("a2Name").value = defaultName || "";
    document.getElementById("a2Age").value = "";
    document.getElementById("a2Username").value = "";
    document.getElementById("a2Password").value = "";
    document.getElementById("a2PasswordWrap").style.display = authIsGoogleFlow ? "none" : "block";
    authStep2Avatar = defaultPhoto || "";
    document.getElementById("authStep2AvPreview").src = getSafeAvatar(authStep2Avatar, defaultName || "Z");
    document.getElementById("a2UserStatus").textContent = "";
    authUsernameValid = false;
}

function backToAuthWelcome() {
    document.getElementById("authScreen")?.classList.remove("kb-active");
    document.getElementById("authStep2View").style.display = "none";
    document.getElementById("authWelcomeView").style.display = "flex";
}

function handleAuthStep2Photo(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const r = new FileReader();
    r.onload = (e) => {
        const img = new Image();
        img.onload = () => {
            const c = document.createElement("canvas");
            c.width = 256; c.height = 256;
            const m = Math.min(img.width, img.height);
            c.getContext("2d").drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, 256, 256);
            authStep2Avatar = c.toDataURL("image/jpeg", 0.72);
            document.getElementById("authStep2AvPreview").src = authStep2Avatar;
        };
        img.src = e.target.result;
    };
    r.readAsDataURL(file);
}

// =========================================================
// [BOARD 3] LIVE UNIQUE USERNAME CHECK & FIRST-TIME SETUP
// =========================================================
function checkAuthUsernameLive(rawVal) {
    const clean = String(rawVal || "").trim().toLowerCase().replace(/^@/, "").replace(/[^a-z0-9_]/g, "");
    const status = document.getElementById("a2UserStatus");
    authUsernameValid = false;
    clearTimeout(authUserCheckTimer);

    if (clean.length < 3) {
        status.className = "auth-status-msg err";
        status.textContent = "Username must be at least 3 characters";
        return;
    }

    status.className = "auth-status-msg";
    status.textContent = "Checking availability...";

    authUserCheckTimer = setTimeout(async () => {
        try {
            await initFirebase();
            const snap = await Zoreno.db.collection("users").where("username", "==", clean).limit(1).get();
            if (!snap.empty) {
                authUsernameValid = false;
                status.className = "auth-status-msg err";
                status.textContent = "✕ Username already taken";
            } else {
                authUsernameValid = true;
                status.className = "auth-status-msg ok";
                status.textContent = "✓ Username available";
            }
        } catch (e) {
            authUsernameValid = true;
            status.textContent = "";
        }
    }, 350);
}

async function finishProfileSetup() {
    const name = (document.getElementById("a2Name")?.value || "").trim();
    const age = parseInt(document.getElementById("a2Age")?.value || "0", 10);
    const username = (document.getElementById("a2Username")?.value || "").trim().toLowerCase().replace(/^@/, "").replace(/[^a-z0-9_]/g, "");
    const password = (document.getElementById("a2Password")?.value || "").trim();

    if (!name) return showToast("Enter your full name");
    if (!age || age < 13) return showToast("Minimum age is 13 years");
    if (username.length < 3) return showToast("Enter a valid username");
    if (!authUsernameValid) {
        const snap = await Zoreno.db.collection("users").where("username", "==", username).limit(1).get();
        if (!snap.empty) return showToast("Username already taken, choose another");
    }
    if (!authIsGoogleFlow && password.length < 8) return showToast("Password must be at least 8 characters");

    const btn = document.getElementById("a2FinishBtn");
    if (btn) { btn.disabled = true; btn.textContent = "Setting up..."; }

    try {
        await initFirebase();
        let uid = "";
        if (authIsGoogleFlow && authGoogleUser) {
            uid = authGoogleUser.uid;
        } else {
            const cred = await Zoreno.auth.createUserWithEmailAndPassword(authPendingEmail, password);
            uid = cred.user.uid;
        }

        const profileObj = {
            uid,
            name,
            email: authPendingEmail,
            username,
            age,
            avatar: authStep2Avatar || "",
            bio: "Learning. Creating. Improving. A better version, every day.",
            edu: "Student • CBSE Board",
            tags: ["Study", "AI"],
            visibility: "public",
            tier: 0,
            createdAtMs: Date.now()
        };

        await Zoreno.db.collection("users").doc(uid).set(profileObj, { merge: true });
        applyProfileToLocalState(profileObj);
        // Pass true -> triggers Upgrade to Pro banner for first-time free user
        enterAppHome(true);
        showToast("Account created!");
    } catch (err) {
        showToast(err.message || "Could not create account");
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = "Finish Setup & Continue"; }
    }
}

// =========================================================
// [BOARD 4] PERSISTENT USER HYDRATION
// =========================================================
function applyProfileToLocalState(d) {
    if (!d) return;
    Zoreno.user.uid = d.uid || Zoreno.auth?.currentUser?.uid || "";
    Zoreno.user.name = d.name || Zoreno.user.name;
    Zoreno.user.email = d.email || Zoreno.user.email;
    Zoreno.user.username = d.username || Zoreno.user.username;
    Zoreno.user.avatar = d.avatar !== undefined ? d.avatar : Zoreno.user.avatar;
    Zoreno.user.tier = typeof d.tier === "number" ? d.tier : Zoreno.user.tier;

    localStorage.setItem("userName", Zoreno.user.name);
    localStorage.setItem("userEmail", Zoreno.user.email);
    localStorage.setItem("username", Zoreno.user.username);
    localStorage.setItem("userAvatarUrl", Zoreno.user.avatar || "");
    localStorage.setItem("userTier", String(Zoreno.user.tier));
    if (d.bio) localStorage.setItem("userBio", d.bio);
    if (d.edu) localStorage.setItem("userEdu", d.edu);
    if (d.visibility) localStorage.setItem("userVisibility", d.visibility);
    if (Array.isArray(d.tags)) localStorage.setItem("userTags", JSON.stringify(d.tags));

    if (typeof myProfileData !== "undefined") {
        myProfileData.name = Zoreno.user.name;
        myProfileData.username = Zoreno.user.username;
        myProfileData.avatar = Zoreno.user.avatar;
        if (d.bio) myProfileData.bio = d.bio;
        if (d.edu) myProfileData.edu = d.edu;
        if (Array.isArray(d.tags)) myProfileData.tags = d.tags;
    }
}

async function hydrateUserFromFirestore(fbUser) {
    if (!fbUser || !Zoreno.db) return;
    try {
        const doc = await Zoreno.db.collection("users").doc(fbUser.uid).get();
        if (doc.exists) {
            applyProfileToLocalState({ ...doc.data(), uid: fbUser.uid, email: fbUser.email });
        }
    } catch (e) {}
}

window.addEventListener("DOMContentLoaded", async () => {
    await initFirebase();
    if (!Zoreno.auth) return;

    Zoreno.auth.onAuthStateChanged(async (user) => {
        if (user) {
            await hydrateUserFromFirestore(user);
            enterAppHome(false);
        } else {
            showAuthScreen();
        }
    });
});
