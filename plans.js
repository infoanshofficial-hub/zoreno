// =========================================================
// [BOARD 1] DYNAMIC COUNTRY PRICING (INDIA ₹ vs GLOBAL $)
// =========================================================
const ZORENO_PRICING = {
    IN: {
        weekly: { price: "₹99", per: "/wk", full: "₹99/wk", sku: "zoreno_pro_weekly" },
        monthly: { price: "₹249", per: "/mo", full: "₹249/mo", sku: "zoreno_pro_monthly" },
        yearly: { price: "₹1,999", per: "/yr", full: "₹1,999/yr", sku: "zoreno_pro_yearly" }
    },
    GLOBAL: {
        weekly: { price: "$1.99", per: "/wk", full: "$1.99/wk", sku: "zoreno_pro_weekly" },
        monthly: { price: "$9.99", per: "/mo", full: "$9.99/mo", sku: "zoreno_pro_monthly" },
        yearly: { price: "$79.99", per: "/yr", full: "$79.99/yr", sku: "zoreno_pro_yearly" }
    }
};

let selectedPlanKey = "yearly";
let plansReturnScreen = "settingsScreen";

function getActiveRegionPricing() {
    const country = localStorage.getItem("zorenoCountry") || "India";
    return country === "India" ? ZORENO_PRICING.IN : ZORENO_PRICING.GLOBAL;
}

window.refreshPlanPrices = function () {
    const p = getActiveRegionPricing();
    ["weekly", "monthly", "yearly"].forEach(key => {
        const el = document.getElementById("price_" + key);
        if (el) el.textContent = p[key].price;
    });
    const btn = document.getElementById("planContinueBtn");
    if (btn) btn.textContent = `Continue with Pro - ${p[selectedPlanKey].full}`;
};

window.openPremiumPlans = function () {
    const active = document.querySelector(".app-screen.active");
    if (active && active.id !== "plansScreen") plansReturnScreen = active.id;
    refreshPlanPrices();
    document.querySelectorAll(".app-screen").forEach(s => s.classList.remove("active"));
    document.getElementById("plansScreen")?.classList.add("active");
    const nav = document.getElementById("bottomNav");
    if (nav) nav.style.display = "none";
};

window.closePremiumPlans = function () {
    document.querySelectorAll(".app-screen").forEach(s => s.classList.remove("active"));
    document.getElementById(plansReturnScreen)?.classList.add("active");
    if (["homeScreen", "focusModeScreen", "toolsScreen", "settingsScreen"].includes(plansReturnScreen)) {
        const nav = document.getElementById("bottomNav");
        if (nav) nav.style.display = "flex";
    }
};

function selectPlanCard(key, cardEl) {
    selectedPlanKey = key;
    document.querySelectorAll(".plan-card").forEach(c => c.classList.remove("selected"));
    if (cardEl) cardEl.classList.add("selected");
    refreshPlanPrices();
}

// =========================================================
// [BOARD 2] GOOGLE PLAY BILLING + ACKNOWLEDGEMENT BRIDGE
// =========================================================
function proceedWithSelectedPlan() {
    const p = getActiveRegionPricing();
    const sku = p[selectedPlanKey].sku;

    if (window.AndroidBilling?.purchase) {
        window.AndroidBilling.purchase(sku);
    } else {
        showToast(`Google Play Billing: ${p[selectedPlanKey].full}`);
    }
}

// Called by Android Kotlin WebView after Google Play payment succeeds
window.onPlayPurchaseSuccess = function (sku, purchaseToken) {
    Zoreno.user.tier = 2;
    localStorage.setItem("userTier", "2");

    if (Zoreno.db && Zoreno.auth?.currentUser) {
        Zoreno.db.collection("users").doc(Zoreno.auth.currentUser.uid).set({
            tier: 2,
            activeSku: sku,
            purchaseToken: purchaseToken || "",
            updatedAtMs: Date.now()
        }, { merge: true }).catch(() => {});
    }

    // Acknowledge purchase immediately so Google Play does not auto-refund after 3 days
    if (purchaseToken && window.AndroidBilling?.acknowledgePurchase) {
        window.AndroidBilling.acknowledgePurchase(purchaseToken);
    }

    if (typeof updateSubscriptionBadges === "function") updateSubscriptionBadges();
    showToast("Zoreno Pro Activated!");
    closePremiumPlans();
};

function restorePlayPurchases() {
    if (window.AndroidBilling?.restorePurchases) {
        window.AndroidBilling.restorePurchases();
        showToast("Checking Google Play subscriptions...");
    } else {
        window.open("https://play.google.com/store/account/subscriptions", "_blank");
    }
}

function openPolicyWebsite() {
    window.open("https://tokoplatforms.in/privacy-policy", "_blank", "noopener");
}

window.addEventListener("DOMContentLoaded", () => refreshPlanPrices());
