// =========================================================
// [BOARD 1] QUOTA ENGINE (5 EXPORTS/DAY PER TOOL + 2H/DAY YT)
// Line 4 par apni YouTube Data API v3 key paste karo.
// =========================================================
const YOUTUBE_API_KEY = "AIzaSyDmBB_qSIF2awGQ0-w9PtoLS0wcsnNkLfc";
const FREE_TOOL_DAILY_EXPORTS = 5;
const FREE_YT_DAILY_SECONDS = 7200; // 2 hours/day

function getToolTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function canExportTool(toolId) {
    if ((Zoreno.user?.tier || 0) >= 2) return true;
    const key = `zorenoExp_${getToolTodayKey()}_${toolId}`;
    const used = parseInt(localStorage.getItem(key) || "0", 10) || 0;
    if (used >= FREE_TOOL_DAILY_EXPORTS) {
        showToast("Daily free limit (5/5) reached. Upgrade to Pro!");
        if (typeof openPremiumPlans === "function") openPremiumPlans();
        return false;
    }
    return true;
}

function recordToolExport(toolId) {
    if ((Zoreno.user?.tier || 0) >= 2) return;
    const today = getToolTodayKey();
    const key = `zorenoExp_${today}_${toolId}`;
    const next = (parseInt(localStorage.getItem(key) || "0", 10) || 0) + 1;
    localStorage.setItem(key, String(next));
    if (Zoreno.db && Zoreno.auth?.currentUser) {
        Zoreno.db.collection("users").doc(Zoreno.auth.currentUser.uid).set(
            { toolExports: { [today]: { [toolId]: next } } },
            { merge: true }
        ).catch(() => {});
    }
}

function triggerFileDownload(url, filename) {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
}

// =========================================================
// [BOARD 2] 12-TOOLS GRID (44508.png PILL ROW + NATIVE AD)
// =========================================================
const ZORENO_TOOLS = [
    { id: "doc_scan", name: "Scan", icon: "fa-solid fa-expand" },
    { id: "pdf_sign", name: "PDF", icon: "fa-solid fa-pen-nib" },
    { id: "id_photo", name: "ID Scan", icon: "fa-solid fa-camera" },
    { id: "card_scan", name: "Card", icon: "fa-solid fa-id-card" },
    { id: "invoice", name: "Invoice", icon: "fa-solid fa-receipt" },
    { id: "yt_player", name: "YouTube", icon: "fa-brands fa-youtube" },
    { id: "timer", name: "Timer", icon: "fa-solid fa-stopwatch" },
    { id: "music", name: "Music", icon: "fa-solid fa-music" },
    { id: "img_pdf", name: "Image PDF", icon: "fa-solid fa-file-pdf" },
    { id: "comp_pdf", name: "Compress", icon: "fa-solid fa-sliders" },
    { id: "merge_pdf", name: "Merge PDF", icon: "fa-solid fa-copy" },
    { id: "img_comp", name: "Image Com.", icon: "fa-solid fa-down-left-and-up-right-to-center" }
];

function renderToolsGrid(query = "") {
    const box = document.getElementById("toolsGridContainer");
    if (!box) return;
    const q = String(query || "").trim().toLowerCase();
    const list = q ? ZORENO_TOOLS.filter(t => t.name.toLowerCase().includes(q)) : ZORENO_TOOLS;
    let html = "";
    list.forEach((t, idx) => {
        html += `
            <div class="tool-card" onclick="openZorenoTool('${t.id}', '${escapeHtml(t.name)}')">
                <div class="tool-icon-box"><i class="${t.icon}"></i></div>
                <h4>${escapeHtml(t.name)}</h4>
                <i class="fa-solid fa-chevron-right tool-card-arrow"></i>
            </div>
        `;
        if (!q && idx === 3 && window.ZorenoAds?.isFreeUser()) {
            html += `<div class="tool-ad-span">${ZorenoAds.renderNativeHtml("tools_mid")}</div>`;
        }
    });
    box.innerHTML = html;
}

function toggleToolsSearch() {
    const w = document.getElementById("toolsSearchWrap");
    if (!w) return;
    const show = w.style.display === "none";
    w.style.display = show ? "flex" : "none";
    if (show) document.getElementById("toolsSearchInput")?.focus();
}

function openZorenoTool(toolId) {
    const map = {
        doc_scan: openDocScanner,
        pdf_sign: openPdfESign,
        id_photo: openIdPhotoMaker,
        card_scan: openCardScanner,
        invoice: openInvoiceMaker,
        yt_player: () => openYtSearchScreen(""),
        timer: openPomodoroTool,
        music: openFocusMusicTool,
        img_pdf: openImageToPdfTool,
        img_comp: openImageCompressorTool,
        merge_pdf: openMergePdfTool,
        comp_pdf: openCompressPdfTool
    };
    if (map[toolId]) map[toolId]();
}

function showToolScreen(id) {
    document.querySelectorAll(".app-screen").forEach(s => s.classList.remove("active"));
    document.getElementById(id)?.classList.add("active");
    const nav = document.getElementById("bottomNav");
    if (nav) nav.style.display = "none";
}

function closeSubToolToTools() {
    stopScannerCamera();
    document.querySelectorAll(".app-screen").forEach(s => s.classList.remove("active"));
    document.getElementById("toolsScreen")?.classList.add("active");
    const nav = document.getElementById("bottomNav");
    if (nav) nav.style.display = "flex";
}

// =========================================================
// [BOARD 3] TOOL 1: LIVE IN-APP CAMERA SCANNER + ML KIT BRIDGE
// =========================================================
let scanStream = null, scanImgSrc = "", scanFilter = "contrast(125%) brightness(106%)";

async function openDocScanner() {
    if (window.AndroidMLKit?.startDocScanner) {
        window.AndroidMLKit.startDocScanner();
        return;
    }
    if (!document.getElementById("docScannerScreen")) {
        document.body.insertAdjacentHTML("beforeend", `
            <section id="docScannerScreen" class="app-screen">
                <div class="scan-top-bar">
                    <h1>Scanner</h1>
                    <div class="ztool-head-right">
                        <button type="button" class="ztool-save-btn" onclick="exportScannedDoc()"><i class="fa-solid fa-check"></i> Save</button>
                        <button type="button" class="ai-circle-btn" onclick="closeSubToolToTools()"><i class="fa-solid fa-chevron-left"></i></button>
                    </div>
                </div>
                <div class="scan-auto-pill"><span style="width:8px;height:8px;border-radius:50%;background:#10b981;"></span> Auto Scan</div>
                <div class="scan-preview-stage">
                    <video id="scanLiveVideo" autoplay playsinline muted></video>
                    <img id="scanPreviewImg" style="display:none;object-fit:contain;" alt="">
                    <div id="scanFrameOverlay" class="scan-corner-frame"></div>
                    <div id="scanHintChip" class="scan-hint-chip">Auto-detecting paper edges • Hold still</div>
                </div>
                <div class="scan-modes-row">
                    <span onclick="setScanMode(this)">BOOK</span>
                    <span class="active" onclick="setScanMode(this)">[ DOCUMENT ]</span>
                    <span onclick="setScanMode(this)">ID CARD</span>
                </div>
                <div class="scan-controls-bar">
                    <button type="button" class="scan-ctrl-btn" onclick="cycleScanFilter()"><i class="fa-solid fa-wand-magic-sparkles"></i><span>Filters</span></button>
                    <button type="button" class="scan-shutter-btn" onclick="captureLiveScanFrame()" aria-label="Capture"></button>
                    <button type="button" class="scan-ctrl-btn" onclick="startScannerLiveCamera()"><i class="fa-solid fa-rotate-right"></i><span>Retake</span></button>
                </div>
                <input type="file" id="scanFileInp" accept="image/*" hidden onchange="loadScanFile(event)">
            </section>
        `);
    }
    showToolScreen("docScannerScreen");
    startScannerLiveCamera();
}

async function startScannerLiveCamera() {
    scanImgSrc = "";
    const vid = document.getElementById("scanLiveVideo");
    const img = document.getElementById("scanPreviewImg");
    const frame = document.getElementById("scanFrameOverlay");
    const hint = document.getElementById("scanHintChip");
    if (img) img.style.display = "none";
    if (vid) vid.style.display = "block";
    if (frame) frame.style.display = "block";
    if (hint) hint.textContent = "Auto-detecting paper edges • Hold still";

    try {
        stopScannerCamera();
        scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (vid) vid.srcObject = scanStream;
    } catch (e) {
        if (hint) hint.textContent = "Tap shutter to pick photo from gallery";
    }
}

function stopScannerCamera() { if (scanStream) { scanStream.getTracks().forEach(t => t.stop()); scanStream = null; } }
function setScanMode(el) { el.parentElement.querySelectorAll("span").forEach(s => s.classList.remove("active")); el.classList.add("active"); }

function captureLiveScanFrame() {
    const vid = document.getElementById("scanLiveVideo");
    if (scanStream && vid && vid.videoWidth > 0) {
        const c = document.createElement("canvas");
        c.width = vid.videoWidth; c.height = vid.videoHeight;
        c.getContext("2d").drawImage(vid, 0, 0);
        scanImgSrc = c.toDataURL("image/jpeg", 0.92);
        stopScannerCamera();
        vid.style.display = "none";
        document.getElementById("scanFrameOverlay").style.display = "none";
        document.getElementById("scanHintChip").textContent = "Captured • Tap Save";
        const img = document.getElementById("scanPreviewImg");
        img.src = scanImgSrc; img.style.display = "block"; img.style.filter = scanFilter;
    } else {
        document.getElementById("scanFileInp")?.click();
    }
}

function loadScanFile(e) {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    const r = new FileReader();
    r.onload = ev => {
        scanImgSrc = ev.target.result;
        stopScannerCamera();
        document.getElementById("scanLiveVideo").style.display = "none";
        document.getElementById("scanFrameOverlay").style.display = "none";
        const img = document.getElementById("scanPreviewImg");
        img.src = scanImgSrc; img.style.display = "block"; img.style.filter = scanFilter;
    };
    r.readAsDataURL(f);
}

function cycleScanFilter() {
    if (!scanImgSrc) return showToast("Capture a document first");
    const list = ["none", "grayscale(100%) contrast(160%) brightness(108%)", "contrast(125%) brightness(106%)"];
    const names = ["Original", "B&W Sharp", "Magic Color"];
    const next = (list.indexOf(scanFilter) + 1) % list.length;
    scanFilter = list[next];
    document.getElementById("scanPreviewImg").style.filter = scanFilter;
    showToast("Filter: " + names[next]);
}

function exportScannedDoc() {
    if (!scanImgSrc) return showToast("Capture a document first");
    if (!canExportTool("doc_scan")) return;
    const img = new Image();
    img.onload = () => {
        const c = document.createElement("canvas");
        c.width = img.width; c.height = img.height;
        const ctx = c.getContext("2d"); ctx.filter = scanFilter; ctx.drawImage(img, 0, 0);
        triggerFileDownload(c.toDataURL("image/jpeg", 0.92), `Zoreno_Scan_${Date.now()}.jpg`);
        recordToolExport("doc_scan");
        showToast("Scanned document saved!");
    };
    img.src = scanImgSrc;
}

// =========================================================
// [BOARD 4] TOOL 2: PDF E-SIGN | TOOL 3: ID SCAN | TOOL 4: CARD | TOOL 5: INVOICE
// =========================================================
let esignDocImg = null, esignSigImg = null, esignStampOn = false, esignDateText = "";

function openPdfESign() {
    if (!document.getElementById("pdfESignScreen")) {
        document.body.insertAdjacentHTML("beforeend", `
            <section id="pdfESignScreen" class="app-screen ztool-screen">
                <header class="ztool-header"><h1 class="home-title">PDF E-Sign</h1><div class="ztool-head-right"><button type="button" class="ai-circle-btn" onclick="closeSubToolToTools()"><i class="fa-solid fa-chevron-left"></i></button><button type="button" class="ztool-save-btn" onclick="exportSignedDoc()"><i class="fa-solid fa-check"></i> Save</button></div></header>
                <div class="ztool-scroll">
                    <div class="esign-stage" onclick="if(!esignDocImg) document.getElementById('esignDocInp').click()"><canvas id="esignCanvas" style="display:none;"></canvas><div id="esignEmpty" style="text-align:center;color:var(--text-muted);padding:24px;"><i class="fa-solid fa-file-signature" style="font-size:32px;color:#7c3aed;margin-bottom:8px;display:block;"></i>Tap to upload document</div></div>
                    <input type="file" id="esignDocInp" accept="image/*" hidden onchange="loadEsignDoc(event)">
                    <div class="ztool-card"><div class="esign-tools-grid">
                        <button type="button" class="esign-tool-btn" onclick="document.getElementById('sigPadCard').style.display='block'"><i class="fa-solid fa-pen-nib"></i>Draw Sign</button>
                        <button type="button" class="esign-tool-btn" onclick="document.getElementById('esignDocInp').click()"><i class="fa-regular fa-image"></i>Change Doc</button>
                        <button type="button" class="esign-tool-btn" onclick="esignStampOn=!esignStampOn;renderEsignCanvas();"><i class="fa-solid fa-stamp"></i>Stamp</button>
                        <button type="button" class="esign-tool-btn" onclick="esignDateText=new Date().toLocaleDateString('en-IN');renderEsignCanvas();"><i class="fa-regular fa-calendar"></i>Date</button>
                    </div></div>
                    <div id="sigPadCard" class="ztool-card" style="display:none;"><span class="ztool-label">Draw Signature</span><canvas id="sigPadCanvas" class="sig-pad-canvas" width="320" height="150"></canvas><div style="display:flex;gap:8px;margin-top:10px;"><button type="button" class="z-btn-cancel" onclick="document.getElementById('sigPadCanvas').getContext('2d').clearRect(0,0,320,150)">Clear</button><button type="button" class="ztool-save-btn" style="flex:1;justify-content:center;" onclick="applyDrawnSig()">Apply</button></div></div>
                </div>
            </section>
        `);
        const c = document.getElementById("sigPadCanvas"), ctx = c.getContext("2d");
        ctx.strokeStyle = "#1e1b4b"; ctx.lineWidth = 3; ctx.lineCap = "round";
        let d = false;
        const pos = e => { const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) * (c.width / r.width), y: (e.clientY - r.top) * (c.height / r.height) }; };
        c.addEventListener("pointerdown", e => { d = true; const p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); });
        c.addEventListener("pointermove", e => { if (!d) return; const p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); });
        window.addEventListener("pointerup", () => { d = false; });
    }
    showToolScreen("pdfESignScreen");
}
function loadEsignDoc(e) { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; const r = new FileReader(); r.onload = ev => { const i = new Image(); i.onload = () => { esignDocImg = i; document.getElementById("esignEmpty").style.display = "none"; document.getElementById("esignCanvas").style.display = "block"; renderEsignCanvas(); }; i.src = ev.target.result; }; r.readAsDataURL(f); }
function applyDrawnSig() { const i = new Image(); i.onload = () => { esignSigImg = i; document.getElementById("sigPadCard").style.display = "none"; renderEsignCanvas(); }; i.src = document.getElementById("sigPadCanvas").toDataURL(); }
function renderEsignCanvas() { const c = document.getElementById("esignCanvas"); if (!c || !esignDocImg) return; const ctx = c.getContext("2d"), w = 600, h = Math.round((esignDocImg.height / esignDocImg.width) * 600); c.width = w; c.height = h; ctx.drawImage(esignDocImg, 0, 0, w, h); if (esignSigImg) ctx.drawImage(esignSigImg, w - 210, h - 110, 180, 80); if (esignStampOn) { ctx.strokeStyle = "#4f46e5"; ctx.fillStyle = "#4f46e5"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(95, h - 75, 42, 0, Math.PI * 2); ctx.stroke(); ctx.font = "bold 13px sans-serif"; ctx.textAlign = "center"; ctx.fillText("VERIFIED", 95, h - 71); } if (esignDateText) { ctx.fillStyle = "#1e1b4b"; ctx.font = "bold 15px sans-serif"; ctx.fillText("Date: " + esignDateText, 24, h - 20); } }
function exportSignedDoc() { if (!esignDocImg) return showToast("Upload document first"); if (!canExportTool("pdf_sign")) return; triggerFileDownload(document.getElementById("esignCanvas").toDataURL("image/jpeg", 0.92), `Zoreno_Signed_${Date.now()}.jpg`); recordToolExport("pdf_sign"); showToast("Signed document saved!"); }

let idPhotoImg = null, idBgColor = "#ffffff";
function openIdPhotoMaker() {
    if (!document.getElementById("idPhotoScreen")) {
        document.body.insertAdjacentHTML("beforeend", `
            <section id="idPhotoScreen" class="app-screen ztool-screen">
                <header class="ztool-header"><h1 class="home-title">ID Photo Maker</h1><div class="ztool-head-right"><button type="button" class="ai-circle-btn" onclick="closeSubToolToTools()"><i class="fa-solid fa-chevron-left"></i></button><button type="button" class="ztool-save-btn" onclick="exportIdPhoto()"><i class="fa-solid fa-check"></i> Save</button></div></header>
                <div class="ztool-scroll">
                    <div class="ztool-card id-preview-box"><div id="idFrameBox" class="id-frame" style="background:#fff;" onclick="document.getElementById('idPhotoInp').click()"><img id="idPreviewImg" style="display:none;"><span id="idEmptyTxt" style="font-size:12.5px;color:#64748b;">Tap to Upload</span></div><input type="file" id="idPhotoInp" accept="image/*" hidden onchange="loadIdPhotoFile(event)"></div>
                    <div class="ztool-card"><span class="ztool-label">Background Color</span><div class="id-bg-dots" style="margin-bottom:14px;"><span class="id-bg-dot active" style="background:#fff;" onclick="idBgColor='#fff';document.getElementById('idFrameBox').style.background='#fff';"></span><span class="id-bg-dot" style="background:#93c5fd;" onclick="idBgColor='#93c5fd';document.getElementById('idFrameBox').style.background='#93c5fd';"></span><span class="id-bg-dot" style="background:#2563eb;" onclick="idBgColor='#2563eb';document.getElementById('idFrameBox').style.background='#2563eb';"></span></div>
                    <div style="display:flex;align-items:center;justify-content:space-between;"><div><div style="font-size:14px;font-weight:800;">Print Sheet (4×6)</div><div style="font-size:11.8px;color:var(--text-muted);">8 copies on single page</div></div><label class="z-switch"><input type="checkbox" id="idPrintSheetToggle" checked><span class="z-slider"></span></label></div></div>
                </div>
            </section>
        `);
    }
    showToolScreen("idPhotoScreen");
}
function loadIdPhotoFile(e) { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; const r = new FileReader(); r.onload = ev => { const i = new Image(); i.onload = () => { idPhotoImg = i; const el = document.getElementById("idPreviewImg"); el.src = ev.target.result; el.style.display = "block"; document.getElementById("idEmptyTxt").style.display = "none"; }; i.src = ev.target.result; }; r.readAsDataURL(f); }
function exportIdPhoto() { if (!idPhotoImg) return showToast("Upload photo first"); if (!canExportTool("id_photo")) return; const sheet = document.getElementById("idPrintSheetToggle")?.checked, c = document.createElement("canvas"), ctx = c.getContext("2d"); if (sheet) { c.width = 1200; c.height = 1800; ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, 1200, 1800); for (let r = 0; r < 2; r++) for (let col = 0; col < 4; col++) { const x = 30 + col * 294, y = 120 + r * 410; ctx.fillStyle = idBgColor; ctx.fillRect(x, y, 270, 350); ctx.drawImage(idPhotoImg, x, y, 270, 350); } } else { c.width = 413; c.height = 531; ctx.fillStyle = idBgColor; ctx.fillRect(0, 0, 413, 531); ctx.drawImage(idPhotoImg, 0, 0, 413, 531); } triggerFileDownload(c.toDataURL("image/jpeg", 0.94), `Zoreno_ID_${Date.now()}.jpg`); recordToolExport("id_photo"); showToast("ID Photo saved!"); }

function openCardScanner() {
    if (!document.getElementById("cardScannerScreen")) {
        document.body.insertAdjacentHTML("beforeend", `
            <section id="cardScannerScreen" class="app-screen ztool-screen">
                <header class="ztool-header"><h1 class="home-title">Card Scanner</h1><div class="ztool-head-right"><button type="button" class="ai-circle-btn" onclick="closeSubToolToTools()"><i class="fa-solid fa-chevron-left"></i></button><button type="button" class="ztool-save-btn" onclick="saveScannedCard()"><i class="fa-solid fa-check"></i> Save</button></div></header>
                <div class="ztool-scroll">
                    <div class="ztool-card" style="text-align:center;"><button type="button" class="ztool-pill active" onclick="document.getElementById('cardFileInp').click()"><i class="fa-solid fa-camera"></i> Scan Card (AI OCR)</button><input type="file" id="cardFileInp" accept="image/*" hidden onchange="runCardAiOcr(event)"></div>
                    <div class="ztool-card"><span class="ztool-label">Contact Details</span><input id="csName" class="ep-input" placeholder="Full Name" style="margin-bottom:8px;"><input id="csCompany" class="ep-input" placeholder="Company" style="margin-bottom:8px;"><input id="csPhone" class="ep-input" placeholder="Phone Number" style="margin-bottom:8px;"><input id="csEmail" class="ep-input" placeholder="Email Address"></div>
                    <button type="button" class="ztool-cta" onclick="saveScannedCard()">Save Contact (.vcf)</button>
                </div>
            </section>
        `);
    }
    showToolScreen("cardScannerScreen");
}
function runCardAiOcr(e) { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; const r = new FileReader(); r.onload = async ev => { showToast("Reading card..."); try { const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${Zoreno.aiModel}:generateContent?key=${Zoreno.geminiApiKey}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ role: "user", parts: [{ inlineData: { mimeType: "image/jpeg", data: ev.target.result.split(",")[1] } }, { text: 'Extract strictly as JSON: {"name":"","company":"","phone":"","email":""}' }] }] }) }); const d = await res.json(); const obj = JSON.parse((d?.candidates?.[0]?.content?.parts?.[0]?.text || "{}").replace(/```json|```/g, "").trim()); document.getElementById("csName").value = obj.name || ""; document.getElementById("csCompany").value = obj.company || ""; document.getElementById("csPhone").value = obj.phone || ""; document.getElementById("csEmail").value = obj.email || ""; showToast("Extracted!"); } catch (err) { showToast("Edit fields manually"); } }; r.readAsDataURL(f); }
function saveScannedCard() { const n = document.getElementById("csName").value.trim(); if (!n) return showToast("Enter name"); if (!canExportTool("card_scan")) return; const vcf = `BEGIN:VCARD\nVERSION:3.0\nFN:${n}\nORG:${document.getElementById("csCompany").value}\nTEL:${document.getElementById("csPhone").value}\nEMAIL:${document.getElementById("csEmail").value}\nEND:VCARD`; triggerFileDownload("data:text/vcard;charset=utf-8," + encodeURIComponent(vcf), `${n}.vcf`); recordToolExport("card_scan"); showToast("Contact saved!"); }

let invItems = [{ name: "Design Service", qty: 1, price: 4500 }];
function openInvoiceMaker() {
    if (!document.getElementById("invoiceMakerScreen")) {
        document.body.insertAdjacentHTML("beforeend", `
            <section id="invoiceMakerScreen" class="app-screen ztool-screen">
                <header class="ztool-header"><h1 class="home-title">Invoice Maker</h1><div class="ztool-head-right"><button type="button" class="ai-circle-btn" onclick="closeSubToolToTools()"><i class="fa-solid fa-chevron-left"></i></button><button type="button" class="ztool-save-btn" onclick="exportInvoiceImage()"><i class="fa-solid fa-check"></i> Save</button></div></header>
                <div class="ztool-scroll">
                    <div class="ztool-card"><input id="invBizName" class="ep-input" value="Toko Platforms" style="margin-bottom:8px;"><input id="invClient" class="ep-input" placeholder="Client Name" value="Rahul Sharma"></div>
                    <div class="ztool-card"><div style="display:flex;justify-content:space-between;margin-bottom:8px;"><span class="ztool-label" style="margin:0;">Items</span><button type="button" class="ztool-pill" onclick="const n=prompt('Item:');const p=parseInt(prompt('Price ₹:','1000')||'0',10);if(n&&p){invItems.push({name:n,qty:1,price:p});renderInvoiceItems();}">+ Add</button></div><div id="invItemsList"></div><div class="inv-total-row"><span>Total (+18% GST)</span><span id="invTotalAmt" class="inv-total-amt">₹5,310</span></div></div>
                    <button type="button" class="ztool-cta" onclick="exportInvoiceImage()">Download Invoice</button>
                </div>
            </section>
        `);
    }
    renderInvoiceItems(); showToolScreen("invoiceMakerScreen");
}
function renderInvoiceItems() { const b = document.getElementById("invItemsList"); if (!b) return; let sub = 0; b.innerHTML = invItems.map((it, i) => { sub += it.price; return `<div class="inv-item-row"><span>${escapeHtml(it.name)}</span><strong>₹${it.price} <button type="button" style="border:none;background:transparent;color:#ef4444;" onclick="invItems.splice(${i},1);renderInvoiceItems();">✕</button></strong></div>`; }).join(""); document.getElementById("invTotalAmt").textContent = "₹" + Math.round(sub * 1.18).toLocaleString("en-IN"); }
function exportInvoiceImage() { if (!canExportTool("invoice")) return; const c = document.createElement("canvas"); c.width = 700; c.height = 800; const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, 700, 800); ctx.fillStyle = "#6d28d9"; ctx.fillRect(0, 0, 700, 110); ctx.fillStyle = "#fff"; ctx.font = "bold 30px sans-serif"; ctx.fillText(document.getElementById("invBizName").value, 30, 65); ctx.fillStyle = "#0f172a"; ctx.font = "bold 20px sans-serif"; ctx.fillText("Client: " + document.getElementById("invClient").value, 30, 160); let y = 220, sub = 0; invItems.forEach(it => { sub += it.price; ctx.fillText(it.name + " - ₹" + it.price, 30, y); y += 36; }); ctx.fillStyle = "#6d28d9"; ctx.font = "bold 24px sans-serif"; ctx.fillText("Total (incl. 18% GST): ₹" + Math.round(sub * 1.18), 30, y + 30); triggerFileDownload(c.toDataURL(), `Zoreno_Invoice_${Date.now()}.png`); recordToolExport("invoice"); showToast("Invoice downloaded!"); }

// =========================================================
// [BOARD 5] REMAINING 6 WORKING TOOLS (TIMER, MUSIC, IMG->PDF, IMG COMP, MERGE PDF, COMP PDF)
// =========================================================
// 7. POMODORO TIMER
let pomoSec = 1500, pomoInt = null, pomoRun = false;
function openPomodoroTool() {
    if (!document.getElementById("pomoToolScreen")) {
        document.body.insertAdjacentHTML("beforeend", `
            <section id="pomoToolScreen" class="app-screen ztool-screen">
                <header class="ztool-header"><h1 class="home-title">Pomodoro Timer</h1><button type="button" class="ai-circle-btn" onclick="closeSubToolToTools()"><i class="fa-solid fa-chevron-left"></i></button></header>
                <div class="ztool-scroll">
                    <div class="yt-timer-card running-box" style="text-align:center;padding:28px 16px;">
                        <span class="yt-timer-badge">DEEP FOCUS SESSION</span>
                        <div id="pomoClock" class="yt-timer-clock-big" style="font-size:48px;margin:14px 0;">25:00</div>
                        <div class="yt-timer-active-btns" style="grid-template-columns:1fr 1fr;">
                            <button type="button" id="pomoStartBtn" class="yt-tact-btn primary" onclick="togglePomoTimer()">Start</button>
                            <button type="button" class="yt-tact-btn ghost" onclick="setPomoPreset(25)">Reset</button>
                        </div>
                    </div>
                    <div class="ztool-card"><span class="ztool-label">Presets</span><div class="ztool-pill-row">
                        <button type="button" class="ztool-pill active" onclick="setPomoPreset(25)">25m Focus</button>
                        <button type="button" class="ztool-pill" onclick="setPomoPreset(50)">50m Deep</button>
                        <button type="button" class="ztool-pill" onclick="setPomoPreset(5)">5m Break</button>
                        <button type="button" class="ztool-pill" onclick="setPomoPreset(15)">15m Break</button>
                    </div></div>
                </div>
            </section>
        `);
    }
    showToolScreen("pomoToolScreen");
}
function setPomoPreset(m) { clearInterval(pomoInt); pomoRun = false; pomoSec = m * 60; document.getElementById("pomoClock").textContent = `${String(m).padStart(2, "0")}:00`; document.getElementById("pomoStartBtn").textContent = "Start"; }
function togglePomoTimer() {
    pomoRun = !pomoRun;
    document.getElementById("pomoStartBtn").textContent = pomoRun ? "Pause" : "Resume";
    if (pomoRun) {
        clearInterval(pomoInt);
        pomoInt = setInterval(() => {
            if (!pomoRun) return;
            if (pomoSec > 0) { pomoSec--; document.getElementById("pomoClock").textContent = `${String(Math.floor(pomoSec / 60)).padStart(2, "0")}:${String(pomoSec % 60).padStart(2, "0")}`; }
            else { clearInterval(pomoInt); pomoRun = false; showToast("Pomodoro Complete!"); }
        }, 1000);
    }
}

// 8. FOCUS MUSIC (REAL WEB AUDIO API SOUND GENERATOR — WORKS OFFLINE)
let focusAudioCtx = null, focusAudioNode = null, activeMusicMode = "";
function openFocusMusicTool() {
    if (!document.getElementById("focusMusicScreen")) {
        document.body.insertAdjacentHTML("beforeend", `
            <section id="focusMusicScreen" class="app-screen ztool-screen">
                <header class="ztool-header"><h1 class="home-title">Focus Music</h1><button type="button" class="ai-circle-btn" onclick="closeSubToolToTools()"><i class="fa-solid fa-chevron-left"></i></button></header>
                <div class="ztool-scroll">
                    <div class="ztool-card" style="text-align:center;">
                        <i class="fa-solid fa-headphones" style="font-size:38px;color:#7c3aed;margin-bottom:8px;"></i>
                        <h3 id="musicStatusTitle" style="margin:0 0 4px;">Select Ambient Sound</h3>
                        <p style="margin:0 0 14px;font-size:12.5px;color:var(--text-muted);">Works offline • Zero distractions</p>
                        <div class="ztool-pill-row" style="justify-content:center;">
                            <button type="button" class="ztool-pill" onclick="playFocusSound('rain')">🌧️ Rain Noise</button>
                            <button type="button" class="ztool-pill" onclick="playFocusSound('alpha')">🧠 40Hz Focus</button>
                            <button type="button" class="ztool-pill" onclick="stopFocusSound()" style="color:#ef4444;">⏹ Stop</button>
                        </div>
                    </div>
                </div>
            </section>
        `);
    }
    showToolScreen("focusMusicScreen");
}
function stopFocusSound() { try { focusAudioNode?.stop?.(); focusAudioCtx?.close(); } catch (e) {} focusAudioCtx = null; activeMusicMode = ""; const t = document.getElementById("musicStatusTitle"); if (t) t.textContent = "Stopped"; }
function playFocusSound(mode) {
    stopFocusSound();
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    focusAudioCtx = new AC();
    const gain = focusAudioCtx.createGain(); gain.gain.value = 0.08; gain.connect(focusAudioCtx.destination);
    if (mode === "rain") {
        const buf = focusAudioCtx.createBuffer(1, focusAudioCtx.sampleRate * 2, focusAudioCtx.sampleRate);
        const data = buf.getChannelData(0); let last = 0;
        for (let i = 0; i < data.length; i++) { const w = Math.random() * 2 - 1; data[i] = (last + 0.02 * w) / 1.02; last = data[i]; data[i] *= 2.5; }
        const src = focusAudioCtx.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(gain); src.start(); focusAudioNode = src;
        document.getElementById("musicStatusTitle").textContent = "Playing: Soft Rain Noise";
    } else {
        const osc = focusAudioCtx.createOscillator(); osc.type = "sine"; osc.frequency.value = 180; osc.connect(gain); osc.start(); focusAudioNode = osc;
        document.getElementById("musicStatusTitle").textContent = "Playing: Deep Focus Hum";
    }
    activeMusicMode = mode;
}

// 9. IMAGE TO PDF (USING PDF-LIB ON DEMAND)
async function loadPdfLib() {
    if (window.PDFLib) return window.PDFLib;
    await loadScriptOnce("https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js", "z-pdflib");
    return window.PDFLib;
}

let imgPdfFiles = [];
function openImageToPdfTool() {
    if (!document.getElementById("imgToPdfScreen")) {
        document.body.insertAdjacentHTML("beforeend", `
            <section id="imgToPdfScreen" class="app-screen ztool-screen">
                <header class="ztool-header"><h1 class="home-title">Image to PDF</h1><button type="button" class="ai-circle-btn" onclick="closeSubToolToTools()"><i class="fa-solid fa-chevron-left"></i></button></header>
                <div class="ztool-scroll">
                    <div class="ztool-card" style="text-align:center;">
                        <button type="button" class="ztool-pill active" onclick="document.getElementById('imgPdfInp').click()"><i class="fa-solid fa-images"></i> Select Photos</button>
                        <p id="imgPdfCount" style="font-size:12.5px;color:var(--text-muted);margin:10px 0 0;">No photos selected</p>
                        <input type="file" id="imgPdfInp" accept="image/jpeg,image/png" multiple hidden onchange="imgPdfFiles=Array.from(this.files||[]);document.getElementById('imgPdfCount').textContent=imgPdfFiles.length+' photo(s) ready';">
                    </div>
                    <button type="button" class="ztool-cta" onclick="exportImagesToPdf()">Convert &amp; Download PDF</button>
                </div>
            </section>
        `);
    }
    showToolScreen("imgToPdfScreen");
}
async function exportImagesToPdf() {
    if (!imgPdfFiles.length) return showToast("Select photos first");
    if (!canExportTool("img_pdf")) return;
    showToast("Creating PDF...");
    try {
        const { PDFDocument } = await loadPdfLib();
        const pdf = await PDFDocument.create();
        for (const f of imgPdfFiles) {
            const bytes = await f.arrayBuffer();
            const img = f.type.includes("png") ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
            const page = pdf.addPage([img.width, img.height]);
            page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
        }
        const out = await pdf.save();
        triggerFileDownload(URL.createObjectURL(new Blob([out], { type: "application/pdf" })), `Zoreno_Images_${Date.now()}.pdf`);
        recordToolExport("img_pdf"); showToast("PDF downloaded!");
    } catch (e) { showToast("PDF conversion failed"); }
}

// 10. IMAGE COMPRESSOR (LIVE SIZE REDUCTION)
let compImgFile = null;
function openImageCompressorTool() {
    if (!document.getElementById("imgCompScreen")) {
        document.body.insertAdjacentHTML("beforeend", `
            <section id="imgCompScreen" class="app-screen ztool-screen">
                <header class="ztool-header"><h1 class="home-title">Image Compressor</h1><button type="button" class="ai-circle-btn" onclick="closeSubToolToTools()"><i class="fa-solid fa-chevron-left"></i></button></header>
                <div class="ztool-scroll">
                    <div class="ztool-card" style="text-align:center;">
                        <button type="button" class="ztool-pill active" onclick="document.getElementById('imgCompInp').click()">Choose Photo</button>
                        <p id="imgCompInfo" style="font-size:12.5px;color:var(--text-muted);margin:10px 0 0;">No photo chosen</p>
                        <input type="file" id="imgCompInp" accept="image/*" hidden onchange="compImgFile=this.files?.[0];if(compImgFile)document.getElementById('imgCompInfo').textContent='Original: '+Math.round(compImgFile.size/1024)+' KB';">
                    </div>
                    <div class="ztool-card"><span class="ztool-label">Quality: <span id="compQVal">55%</span></span><input type="range" id="compQRange" min="15" max="90" value="55" style="width:100%;" oninput="document.getElementById('compQVal').textContent=this.value+'%'"></div>
                    <button type="button" class="ztool-cta" onclick="runImageCompressExport()">Compress &amp; Download</button>
                </div>
            </section>
        `);
    }
    showToolScreen("imgCompScreen");
}
function runImageCompressExport() {
    if (!compImgFile) return showToast("Choose a photo first");
    if (!canExportTool("img_comp")) return;
    const q = (parseInt(document.getElementById("compQRange").value, 10) || 55) / 100;
    const r = new FileReader();
    r.onload = ev => {
        const img = new Image();
        img.onload = () => {
            const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
            c.getContext("2d").drawImage(img, 0, 0);
            const out = c.toDataURL("image/jpeg", q);
            triggerFileDownload(out, `Zoreno_Compressed_${Date.now()}.jpg`);
            recordToolExport("img_comp");
            showToast(`Compressed to ~${Math.round((out.length * 0.75) / 1024)} KB!`);
        };
        img.src = ev.target.result;
    };
    r.readAsDataURL(compImgFile);
}

// 11. MERGE PDF & 12. COMPRESS PDF
let mergePdfFiles = [], compPdfFile = null;
function openMergePdfTool() {
    if (!document.getElementById("mergePdfScreen")) {
        document.body.insertAdjacentHTML("beforeend", `
            <section id="mergePdfScreen" class="app-screen ztool-screen">
                <header class="ztool-header"><h1 class="home-title">Merge PDF</h1><button type="button" class="ai-circle-btn" onclick="closeSubToolToTools()"><i class="fa-solid fa-chevron-left"></i></button></header>
                <div class="ztool-scroll">
                    <div class="ztool-card" style="text-align:center;">
                        <button type="button" class="ztool-pill active" onclick="document.getElementById('mergePdfInp').click()">Select 2+ PDFs</button>
                        <p id="mergePdfInfo" style="font-size:12.5px;color:var(--text-muted);margin:10px 0 0;">No PDFs selected</p>
                        <input type="file" id="mergePdfInp" accept="application/pdf" multiple hidden onchange="mergePdfFiles=Array.from(this.files||[]);document.getElementById('mergePdfInfo').textContent=mergePdfFiles.length+' PDF(s) ready';">
                    </div>
                    <button type="button" class="ztool-cta" onclick="runMergePdfExport()">Merge &amp; Download PDF</button>
                </div>
            </section>
        `);
    }
    showToolScreen("mergePdfScreen");
}
async function runMergePdfExport() {
    if (mergePdfFiles.length < 2) return showToast("Select at least 2 PDFs");
    if (!canExportTool("merge_pdf")) return;
    showToast("Merging PDFs...");
    try {
        const { PDFDocument } = await loadPdfLib();
        const merged = await PDFDocument.create();
        for (const f of mergePdfFiles) {
            const src = await PDFDocument.load(await f.arrayBuffer());
            const pages = await merged.copyPages(src, src.getPageIndices());
            pages.forEach(p => merged.addPage(p));
        }
        const out = await merged.save();
        triggerFileDownload(URL.createObjectURL(new Blob([out], { type: "application/pdf" })), `Zoreno_Merged_${Date.now()}.pdf`);
        recordToolExport("merge_pdf"); showToast("Merged PDF saved!");
    } catch (e) { showToast("Could not merge PDFs"); }
}

function openCompressPdfTool() {
    if (!document.getElementById("compPdfScreen")) {
        document.body.insertAdjacentHTML("beforeend", `
            <section id="compPdfScreen" class="app-screen ztool-screen">
                <header class="ztool-header"><h1 class="home-title">Compress PDF</h1><button type="button" class="ai-circle-btn" onclick="closeSubToolToTools()"><i class="fa-solid fa-chevron-left"></i></button></header>
                <div class="ztool-scroll">
                    <div class="ztool-card" style="text-align:center;">
                        <button type="button" class="ztool-pill active" onclick="document.getElementById('compPdfInp').click()">Choose PDF</button>
                        <p id="compPdfInfo" style="font-size:12.5px;color:var(--text-muted);margin:10px 0 0;">No PDF chosen</p>
                        <input type="file" id="compPdfInp" accept="application/pdf" hidden onchange="compPdfFile=this.files?.[0];if(compPdfFile)document.getElementById('compPdfInfo').textContent=compPdfFile.name+' ('+Math.round(compPdfFile.size/1024)+' KB)';">
                    </div>
                    <button type="button" class="ztool-cta" onclick="runCompressPdfExport()">Optimize &amp; Download PDF</button>
                </div>
            </section>
        `);
    }
    showToolScreen("compPdfScreen");
}
async function runCompressPdfExport() {
    if (!compPdfFile) return showToast("Choose a PDF first");
    if (!canExportTool("comp_pdf")) return;
    showToast("Optimizing PDF...");
    try {
        const { PDFDocument } = await loadPdfLib();
        const doc = await PDFDocument.load(await compPdfFile.arrayBuffer());
        doc.setTitle(""); doc.setAuthor(""); doc.setSubject(""); doc.setKeywords([]);
        const out = await doc.save({ useObjectStreams: true });
        triggerFileDownload(URL.createObjectURL(new Blob([out], { type: "application/pdf" })), `Zoreno_Optimized_${Date.now()}.pdf`);
        recordToolExport("comp_pdf"); showToast("Optimized PDF saved!");
    } catch (e) { showToast("Could not optimize PDF"); }
}

// =========================================================
// [BOARD 6] YOUTUBE PLAYER + 2H/DAY LIMIT + PERSISTENT TIMER
// =========================================================
const BLOCKED_YT_CATEGORIES = new Set(["1", "10", "17", "20", "23", "24"]);
const BLOCKED_DISTRACTION_WORDS = ["purav jha", "elvish", "carryminati", "bb ki vines", "bhuvan bam", "t-series", "red chillies", "oriental star", "aziz mian", "qawwali", "jawan", "trailer", "music video", "lyrics", "song", "remix", "full movie", "vlog", "comedy", "shorts", "gaming", "music"];
function isBlockedEntertainment(t) { const l = String(t || "").toLowerCase(); return BLOCKED_DISTRACTION_WORDS.some(w => l.includes(w)); }

let ytPlayerInstance = null, ytApiLoaded = false, ytCurrentVideo = null, ytSearchFilter = "all", ytUsageInt = null;
let ytLocalCache = {}; try { ytLocalCache = JSON.parse(localStorage.getItem("zorenoYtSearchCache") || "{}"); } catch (e) {}
let ytTimerTotal = 0, ytTimerRemaining = 0, ytTimerRunning = false, ytTimerInterval = null;

function getYtUsedSec() { return parseInt(localStorage.getItem("zorenoYtUsed_" + getToolTodayKey()) || "0", 10) || 0; }
function isYtLimitHit() { return (Zoreno.user?.tier || 0) < 2 && getYtUsedSec() >= FREE_YT_DAILY_SECONDS; }
function startYtUsageTracker() {
    clearInterval(ytUsageInt);
    ytUsageInt = setInterval(() => {
        if ((Zoreno.user?.tier || 0) >= 2) return;
        if (!document.getElementById("ytPlayerScreen")?.classList.contains("active")) return;
        const next = getYtUsedSec() + 1;
        localStorage.setItem("zorenoYtUsed_" + getToolTodayKey(), String(next));
        if (next >= FREE_YT_DAILY_SECONDS) { ytPlayerInstance?.pauseVideo?.(); showToast("2-hour daily free limit reached!"); openPremiumPlans?.(); }
    }, 1000);
}

function formatTimerClock(s) { return `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; }
function updateTimerUI() {
    const str = formatTimerClock(ytTimerRemaining);
    document.getElementById("ytTimerCard")?.classList.toggle("running-box", ytTimerRemaining > 0);
    const d = document.getElementById("ytTimerDisplay"); if (d) d.textContent = str;
    const f = document.getElementById("ytTimerProgFill"); if (f && ytTimerTotal > 0) f.style.width = Math.max(0, (ytTimerRemaining / ytTimerTotal) * 100) + "%";
    const p = document.getElementById("ytTimerPauseBtn"); if (p) p.innerHTML = ytTimerRunning ? `<i class="fa-solid fa-pause"></i> Pause` : `<i class="fa-solid fa-play"></i> Resume`;
    const sp = document.getElementById("ytsLiveTimerPill"), sc = document.getElementById("ytsLiveTimerClock");
    if (sp && sc) { sp.classList.toggle("show", ytTimerRemaining > 0); sc.textContent = str; }
}
function startStudyTimerPreset(m) { ytTimerTotal = m * 60; ytTimerRemaining = ytTimerTotal; ytTimerRunning = true; clearInterval(ytTimerInterval); ytTimerInterval = setInterval(() => { if (!ytTimerRunning) return; if (ytTimerRemaining > 0) { ytTimerRemaining--; updateTimerUI(); } else { clearInterval(ytTimerInterval); ytTimerRunning = false; ytTimerTotal = 0; updateTimerUI(); showToast("Study Session Complete!"); } }, 1000); updateTimerUI(); }
function toggleStudyTimerPause() { if (ytTimerRemaining > 0) { ytTimerRunning = !ytTimerRunning; updateTimerUI(); } }
function changeStudyTimerPreset() { document.getElementById("ytTimerCard")?.classList.remove("running-box"); }
function resetStudyTimer() { clearInterval(ytTimerInterval); ytTimerRemaining = 0; ytTimerTotal = 0; ytTimerRunning = false; updateTimerUI(); }

function mountYtScreensOnce() {
    if (document.getElementById("ytPlayerScreen")) return;
    document.body.insertAdjacentHTML("beforeend", `
        <section id="ytSearchScreen" class="app-screen">
            <header class="yts-header"><button type="button" class="ai-circle-btn" onclick="closeSubToolToTools()"><i class="fa-solid fa-chevron-left"></i></button><div class="yts-input-wrap"><button type="button" class="yts-icon-btn" onclick="runYtStudySearch()"><i class="fa-solid fa-magnifying-glass" style="color:#7c3aed;"></i></button><input type="text" id="ytsQueryInput" placeholder="Search..." onkeydown="if(event.key==='Enter') runYtStudySearch()"><button type="button" class="yts-icon-btn" onclick="document.getElementById('ytsQueryInput').value='';"><i class="fa-solid fa-circle-xmark"></i></button><button type="button" class="yts-icon-btn" onclick="pasteYtLinkFromClipboard()"><i class="fa-regular fa-paste" style="color:#7c3aed;"></i></button></div></header>
            <div id="ytsLiveTimerPill" class="yts-live-timer-pill" onclick="if(ytCurrentVideo) showToolScreen('ytPlayerScreen')"><span><i class="fa-solid fa-stopwatch"></i> Focus Timer Active</span><span id="ytsLiveTimerClock">00:00:00</span></div>
            <div class="yts-chips-row"><button type="button" class="yts-chip active" onclick="setYtsFilter('all', this)">All Videos</button><button type="button" class="yts-chip" onclick="setYtsFilter('full', this)">Full Chapters</button><button type="button" class="yts-chip" onclick="setYtsFilter('oneshot', this)">One-Shot</button></div>
            <div class="ztool-label">STUDY RESULTS</div><div id="ytsResultsList" class="yts-results-list"></div>
        </section>
        <section id="ytPlayerScreen" class="app-screen">
            <header class="yt-top-bar"><h1 class="home-title">Player</h1><div class="yt-top-actions"><button type="button" class="yt-change-btn" onclick="backToYtSearch()"><i class="fa-solid fa-magnifying-glass"></i> Change Video</button><button type="button" class="ai-circle-btn" onclick="backToYtSearch()"><i class="fa-solid fa-chevron-left"></i></button></div></header>
            <div id="ytVideoBox" class="yt-video-box"><div id="ytIframeMount"></div><div class="yt-top-shield"></div><button type="button" class="yt-fs-btn" onclick="toggleYtLandscape()"><i class="fa-solid fa-expand"></i></button></div>
            <div class="yt-content-body">
                <div class="yt-meta-block"><h2 id="ytVideoTitle">Study Video</h2><p id="ytVideoChannel">Channel</p></div>
                <div class="yt-card"><h4 class="yt-speed-title">Speed</h4><div class="yt-speed-row"><button type="button" class="yt-speed-btn active" onclick="setYtSpeed(1, this)">1.0x</button><button type="button" class="yt-speed-btn" onclick="setYtSpeed(1.25, this)">1.25x</button><button type="button" class="yt-speed-btn" onclick="setYtSpeed(1.5, this)">1.5x</button><button type="button" class="yt-speed-btn" onclick="setYtSpeed(2, this)">2.0x</button></div><div class="yt-shield-pill"><i class="fa-solid fa-circle-check" style="color:#10b981;"></i><span>Distractions &amp; Recommendations Blocked</span></div></div>
                <div id="ytTimerCard" class="yt-timer-card">
                    <div class="yt-timer-idle-view"><div class="yt-timer-idle-head"><span class="yt-timer-idle-title"><i class="fa-solid fa-stopwatch"></i> Study Timer</span><span class="yt-timer-idle-sub">Tap to start</span></div><div class="yt-timer-presets"><button type="button" class="yt-preset-btn" onclick="startStudyTimerPreset(25)">25m</button><button type="button" class="yt-preset-btn" onclick="startStudyTimerPreset(30)">30m</button><button type="button" class="yt-preset-btn" onclick="startStudyTimerPreset(45)">45m</button><button type="button" class="yt-preset-btn" onclick="startStudyTimerPreset(60)">1h</button><button type="button" class="yt-preset-btn" onclick="startStudyTimerPreset(120)">2h</button><button type="button" class="yt-preset-btn" onclick="startStudyTimerPreset(180)">3h</button><button type="button" class="yt-preset-btn" onclick="startStudyTimerPreset(360)">6h</button></div></div>
                    <div class="yt-timer-active-view"><span class="yt-timer-badge"><i class="fa-solid fa-bolt"></i> Focus Session Running</span><div id="ytTimerDisplay" class="yt-timer-clock-big">00:00:00</div><div class="yt-timer-prog-track"><div id="ytTimerProgFill" class="yt-timer-prog-fill"></div></div><div class="yt-timer-active-btns"><button type="button" id="ytTimerPauseBtn" class="yt-tact-btn primary" onclick="toggleStudyTimerPause()"><i class="fa-solid fa-pause"></i> Pause</button><button type="button" class="yt-tact-btn ghost" onclick="changeStudyTimerPreset()"><i class="fa-solid fa-clock"></i> Time</button><button type="button" class="yt-tact-btn stop" onclick="resetStudyTimer()"><i class="fa-solid fa-stop"></i> Stop</button></div></div>
                </div>
            </div>
        </section>
    `);
}

function extractYtId(s) { const m = String(s || "").match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i); return m ? m[1] : ""; }
function getYtApiKey() { return (YOUTUBE_API_KEY && YOUTUBE_API_KEY !== "YOUR_YOUTUBE_API_KEY") ? YOUTUBE_API_KEY : (localStorage.getItem("zorenoYtApiKey") || ""); }
async function openAndPlayYtVideo(v) {
    if (isYtLimitHit()) { showToast("2-hour daily free limit reached!"); openPremiumPlans?.(); return; }
    mountYtScreensOnce();
    if (isBlockedEntertainment((v.title || "") + " " + (v.channel || ""))) return showToast("Music & entertainment blocked");
    ytCurrentVideo = { id: v.id, title: v.title || "Study Video", channel: v.channel || "YouTube" };
    document.getElementById("ytVideoTitle").textContent = ytCurrentVideo.title;
    document.getElementById("ytVideoChannel").textContent = ytCurrentVideo.channel;
    showToolScreen("ytPlayerScreen"); updateTimerUI(); startYtUsageTracker();
    if (window.YT?.Player) { if (ytPlayerInstance?.loadVideoById) ytPlayerInstance.loadVideoById(v.id); else ytPlayerInstance = new YT.Player("ytIframeMount", { host: "https://www.youtube-nocookie.com", videoId: v.id, playerVars: { rel: 0, modestbranding: 1, playsinline: 1, fs: 0 } }); }
    else { window.onYouTubeIframeAPIReady = () => { ytPlayerInstance = new YT.Player("ytIframeMount", { host: "https://www.youtube-nocookie.com", videoId: ytCurrentVideo.id, playerVars: { rel: 0, modestbranding: 1, playsinline: 1, fs: 0 } }); }; if (!ytApiLoaded) { ytApiLoaded = true; const s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api"; document.head.appendChild(s); } }
}
function setYtSpeed(r, b) { document.querySelectorAll(".yt-speed-btn").forEach(x => x.classList.remove("active")); b?.classList.add("active"); ytPlayerInstance?.setPlaybackRate?.(r); }
async function toggleYtLandscape() { const b = document.getElementById("ytVideoBox"); try { if (!document.fullscreenElement) { await b.requestFullscreen(); screen.orientation?.lock?.("landscape").catch(() => {}); } else { await document.exitFullscreen(); } } catch (e) {} }
function openYtSearchScreen(q) { mountYtScreensOnce(); showToolScreen("ytSearchScreen"); updateTimerUI(); const i = document.getElementById("ytsQueryInput"); if (i) { i.value = q || ""; if (q) runYtStudySearch(); else document.getElementById("ytsResultsList").innerHTML = `<div class="yts-empty-box"><i class="fa-solid fa-graduation-cap"></i><h4>Focus Study Search</h4><p>Search any chapter or paste a study link.</p></div>`; } }
function backToYtSearch() { try { ytPlayerInstance?.pauseVideo?.(); } catch (e) {} showToolScreen("ytSearchScreen"); updateTimerUI(); }
async function pasteYtLinkFromClipboard() { try { const c = await navigator.clipboard.readText(); const id = extractYtId(c); if (id) openAndPlayYtVideo({ id }); else document.getElementById("ytsQueryInput").value = c || ""; } catch (e) {} }
function setYtsFilter(k, b) { ytSearchFilter = k; document.querySelectorAll(".yts-chip").forEach(x => x.classList.remove("active")); b?.classList.add("active"); if (document.getElementById("ytsQueryInput")?.value.trim()) runYtStudySearch(); }
async function runYtStudySearch() {
    const rawQ = (document.getElementById("ytsQueryInput")?.value || "").trim(); if (!rawQ) return;
    const directId = extractYtId(rawQ); if (directId) return openAndPlayYtVideo({ id: directId });
    if (isBlockedEntertainment(rawQ)) return showToast("Distraction blocked");
    const finalQ = (rawQ + (ytSearchFilter === "full" ? " full chapter" : ytSearchFilter === "oneshot" ? " one shot" : "")).trim();
    const cacheKey = "edu_" + finalQ.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 60);
    if (ytLocalCache[cacheKey]?.length) return renderYtsResults(ytLocalCache[cacheKey]);
    const key = getYtApiKey(); if (!key) return showToast("Add YouTube API key on line 4 of tools.js");
    try {
        const res = await fetch(`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=27&safeSearch=strict&videoEmbeddable=true&maxResults=10&q=${encodeURIComponent(finalQ)}&key=${key}`);
        const data = await res.json();
        const items = (data.items || []).map(it => ({ id: it.id?.videoId || "", title: it.snippet?.title || "Study Video", channel: it.snippet?.channelTitle || "YouTube" })).filter(x => x.id && !isBlockedEntertainment(x.title + " " + x.channel));
        ytLocalCache[cacheKey] = items; localStorage.setItem("zorenoYtSearchCache", JSON.stringify(ytLocalCache)); renderYtsResults(items);
    } catch (e) { showToast("Search failed"); }
}
function renderYtsResults(items) { const b = document.getElementById("ytsResultsList"); if (b) b.innerHTML = items.map(v => `<div class="yts-res-card" onclick="openAndPlayYtVideo({id:'${v.id}',title:'${escapeHtml(v.title).replace(/'/g,"\\'")}',channel:'${escapeHtml(v.channel).replace(/'/g,"\\'")}'})"><img class="yts-res-thumb" src="https://img.youtube.com/vi/${v.id}/mqdefault.jpg"><div class="yts-res-body"><h4>${escapeHtml(v.title)}</h4><p>${escapeHtml(v.channel)}</p><span class="yts-play-pill">Play</span></div></div>`).join(""); }

window.addEventListener("DOMContentLoaded", () => renderToolsGrid());
