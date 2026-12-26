const PROJECT_ID = "neet-ai-386be";
const DB_HOST = String.fromCharCode(102,105,114,101,115,116,111,114,101,46,103,111,111,103,108,101,97,112,105,115,46,99,111,109);
const API_HOST = String.fromCharCode(103,101,110,101,114,97,116,105,118,101,108,97,110,103,117,97,103,101,46,103,111,111,103,108,101,97,112,105,115,46,99,111,109);
const DB_URL = "https://" + DB_HOST + "/v1/projects/" + PROJECT_ID + "/databases/(default)/documents";

let currentUser = localStorage.getItem("neet_user_name") || "";
let userLang = localStorage.getItem("neet_user_lang") || "सरल हिंदी (Hindi)";
let cachedGeminiKey = null;
let selectedImageBase64 = null;
let selectedImageMime = null;

function switchTab(tabId, btn) {
    document.querySelectorAll('.tab-view').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.nav-tab').forEach(el => el.classList.remove('active'));
    const target = document.getElementById(tabId);
    if (target) target.classList.add('active');
    if (btn) btn.classList.add('active');
    if (tabId === 'historyView') loadHistory();
}

function setupWelcome() {
    const box = document.getElementById("welcomeSection");
    if (!box) return;
    if (currentUser) {
        box.innerHTML = '<div>स्वागत है, <b>' + currentUser + '</b>! 🎯</div><button class="change-btn" onclick="switchUser()">नाम बदलें</button>';
    } else {
        box.innerHTML = '<div style="display:flex; gap:6px; width:100%;"><input type="text" id="nameInput" placeholder="अपना नाम लिखें..." style="flex:1; padding:6px; border-radius:6px; border:1px solid #334155; background:#0f172a; color:white;"><button onclick="saveName()" style="background:#10b981; color:#0f172a; border:none; border-radius:6px; padding:6px 12px; font-weight:bold;">सेव</button></div>';
    }
}

function saveName() {
    const inp = document.getElementById("nameInput");
    if (!inp || !inp.value.trim()) return;
    currentUser = inp.value.trim();
    localStorage.setItem("neet_user_name", currentUser);
    setupWelcome();
}

function switchUser() {
    const newName = prompt("अपना नया नाम लिखें:", currentUser);
    if (newName && newName.trim()) {
        currentUser = newName.trim();
        localStorage.setItem("neet_user_name", currentUser);
        setupWelcome();
    }
}

function openSettings() { document.getElementById("settingsModal").style.display = "flex"; }
function closeSettings() { document.getElementById("settingsModal").style.display = "none"; }
function saveSettings() {
    const sel = document.getElementById("langSetting");
    if (sel) {
        userLang = sel.value;
        localStorage.setItem("neet_user_lang", userLang);
    }
}

function runSmartTool(type) {
    let topic = "";
    let prompt = "";
    if (type === 'ncert') {
        topic = document.getElementById("ncertTopic").value.trim();
        if (!topic) { alert("कृपया पहले चैप्टर का नाम लिखें!"); return; }
        prompt = topic + " चैप्टर की NCERT किताब की सबसे महत्वपूर्ण छिपी हुई लाइनें (Hidden Lines) और निचोड़ पॉइंट्स में बताएं।";
    } else if (type === 'formula') {
        topic = document.getElementById("formulaTopic").value.trim();
        if (!topic) { alert("कृपया पहले चैप्टर या टॉपिक का नाम लिखें!"); return; }
        prompt = topic + " के सभी महत्वपूर्ण NEET फॉर्मूले और नियम सही घात (Superscript: x², 10⁻¹⁹, H₂O) के साथ एक साथ लिखें।";
    }
    switchTab('chatView', document.querySelectorAll('.nav-tab').item(0));
    document.getElementById("question").value = prompt;
    askAI();
}
function addMessage(text, className) {
    const chips = document.getElementById("quickChips");
    if (chips) chips.style.display = "none";
    const box = document.getElementById("chatBox");
    const div = document.createElement("div");
    div.className = "msg " + className;
    div.innerText = text;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
    return div;
}

async function saveChat(q, a) {
    try {
        await fetch(DB_URL + "/chats", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ fields: { user: { stringValue: currentUser || "Student" }, question: { stringValue: q }, answer: { stringValue: a }, timestamp: { timestampValue: new Date().toISOString() } } })
        });
    } catch (e) {}
}

async function loadHistory() {
    const list = document.getElementById("historyList");
    if (!list) return;
    list.innerHTML = '<p style="text-align:center; color:#94a3b8; font-size:13px;">⏳ लोड हो रहा है...</p>';
    try {
        const res = await fetch(DB_URL + "/chats?pageSize=20");
        const data = await res.json();
        if (!data.documents) { list.innerHTML = '<p style="text-align:center; color:#94a3b8; font-size:13px;">अभी कोई हिस्ट्री नहीं है।</p>'; return; }
        list.innerHTML = "";
        data.documents.reverse().forEach(doc => {
            const f = doc.fields;
            const item = document.createElement("div");
            item.style = "background:#1e293b; padding:12px; border-radius:10px; margin-bottom:10px; border:1px solid #334155;";
            item.innerHTML = '<div style="color:#34d399; font-weight:bold; font-size:13px;">❓ ' + (f.question ? f.question.stringValue : "") + '</div><div style="color:#e2e8f0; font-size:13px; margin-top:4px; white-space:pre-wrap;">' + (f.answer ? f.answer.stringValue.slice(0, 220) : "") + '...</div>';
            list.appendChild(item);
        });
    } catch (e) { list.innerHTML = '<p style="text-align:center; color:#ef4444; font-size:13px;">हिस्ट्री लोड नहीं हो सकी।</p>'; }
}

function handleImageSelect(event) {
    const file = event.target.files.item(0);
    if (!file) return;
    selectedImageMime = file.type;
    const reader = new FileReader();
    reader.onload = function(e) {
        selectedImageBase64 = e.target.result.split(",").at(1);
        document.getElementById("imgPreviewBox").style.display = "flex";
        document.getElementById("imgNameText").innerText = "🖼️ फोटो तैयार है";
    };
    reader.readAsDataURL(file);
}

function clearImage() {
    selectedImageBase64 = null;
    selectedImageMime = null;
    document.getElementById("imageInput").value = "";
    document.getElementById("imgPreviewBox").style.display = "none";
}

function startVoiceInput() {
    const micBtn = document.getElementById("micBtn");
    const qInput = document.getElementById("question");
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { qInput.focus(); return; }
    const recognition = new SpeechRecognition();
    recognition.lang = "hi-IN";
    micBtn.style.background = "#ef4444";
    recognition.onresult = function(event) {
        qInput.value = event.results.item(0).item(0).transcript;
        micBtn.style.background = "#334155";
        askAI();
    };
    recognition.onend = function() { micBtn.style.background = "#334155"; };
    recognition.start();
}

function formatText(t) {
    return t
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/^###\s*(.*$)/gim, '<b style="font-size:15px; color:#34d399;">$1</b>')
        .replace(/^##\s*(.*$)/gim, '<b style="font-size:16px; color:#34d399;">$1</b>')
        .replace(/\*\*(.*?)\*\*/g, '<b style="color:#ffffff;">$1</b>')
        .replace(/^\*\s+/gm, '• ')
        .replace(/^-\s+/gm, '• ')
        .replace(/---/g, '')
        .replace(/\^2/g, '²').replace(/\^3/g, '³').replace(/\^-1/g, '⁻¹').replace(/\^-2/g, '⁻²')
        .replace(/H2O/g, 'H₂O').replace(/CO2/g, 'CO₂').replace(/O2/g, 'O₂')
        .trim();
}

async function askAI() {
    const qInput = document.getElementById('question');
    const q = qInput.value.trim();
    if (!q && !selectedImageBase64) return;

    const modeEl = document.getElementById('mode');
    const mode = modeEl ? modeEl.value : "NEET Teacher";
    const userText = selectedImageBase64 ? (q ? "🖼️ " + q : "🖼️ [फोटो]") : q;
    addMessage(userText, "user-msg");
    qInput.value = "";
    const loadingMsg = addMessage("⚡ उत्तर लिख रहा हूँ...", "ai-msg");

    try {
        if (!cachedGeminiKey) {
            const keyRes = await fetch(DB_URL + "/config/secret");
            const keyData = await keyRes.json();
            cachedGeminiKey = keyData.fields.geminiKey.stringValue;
        }
        const p = "https://" + API_HOST + "/v1beta/models/gemini-3.5-flash-lite:generateContent?key=";
        const rules = "You are NEET AI Tutor (" + mode + "). Answer naturally and accurately according to NCERT in " + userLang + ". Use Unicode powers (x², 10⁻¹⁹, H₂O) instead of '^'. For greetings like Hi, just greet back briefly and ask which topic to study. ONLY if specifically asked 'who made you' or 'kisne banaya', reply: 'मुझे जयपुर के प्रशांत ने बनाया है।' Question: " + (q || "इस फोटो को हल करें।");
        
        const parts = new Array({ text: rules });
        if (selectedImageBase64) {
            parts.push({ inlineData: { mimeType: selectedImageMime, data: selectedImageBase64 } });
            clearImage();
        }

        const res = await fetch(p + cachedGeminiKey, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contents: new Array({ role: "user", parts: parts }), generationConfig: { temperature: 0.2 } })
        });
        const data = await res.json();
        if (data.error) { loadingMsg.innerText = "❌ त्रुटि: " + data.error.message; return; }
              const ans = formatText(data.candidates.at(0).content.parts.at(0).text);
        loadingMsg.innerHTML = ans;
        saveChat(userText, ans);
    } catch (err) {
        loadingMsg.innerText = "❌ त्रुटि: " + err.message;
    }
}

// WhatsApp jaisa ungli se slide (swipe) karke tab badalne ka feature
// 1. Sirf seedha horizontal swipe karne par hi tab badlega (vertical scroll mein nahi)
let touchStartX = 0, touchStartY = 0;
document.addEventListener('touchstart', e => {
    touchStartX = e.changedTouches[0].screenX;
    touchStartY = e.changedTouches[0].screenY;
}, { passive: true });

document.addEventListener('touchend', e => {
    const diffX = e.changedTouches[0].screenX - touchStartX;
    const diffY = e.changedTouches[0].screenY - touchStartY;
    if (Math.abs(diffX) < 110 || Math.abs(diffX) < Math.abs(diffY) * 2) return;
    const tabs = Array.from(document.querySelectorAll('.nav-tab'));
    const idx = tabs.findIndex(t => t.classList.contains('active'));
    if (diffX < 0 && idx < tabs.length - 1) tabs[idx + 1].click();
    if (diffX > 0 && idx > 0) tabs[idx - 1].click();
}, { passive: true });

// 2. Daily Study Streak + Share Button (Students ko roz wapas laane ke liye)
function updateStreak() {
    const today = new Date().toDateString();
    const lastDay = localStorage.getItem("neet_last_day");
    let streak = parseInt(localStorage.getItem("neet_streak") || "0");
    if (lastDay !== today) {
        const yesterday = new Date(Date.now() - 86400000).toDateString();
        streak = (lastDay === yesterday) ? streak + 1 : 1;
        localStorage.setItem("neet_streak", streak);
        localStorage.setItem("neet_last_day", today);
    }
    const tag = document.getElementById("activeUserTag");
        const daysLeft = Math.max(0, Math.ceil((new Date("2027-05-02") - new Date()) / 86400000));
    if (tag) tag.innerHTML = '🔥 ' + streak + 'd • ⏳ ' + daysLeft + ' दिन बाकी • <span onclick="shareApp()" style="color:#047857; font-weight:bold; text-decoration:underline; cursor:pointer;">Share</span>';
    
function shareApp() {
    const appLink = "https://github.io";
    if (navigator.share) {
        navigator.share({
            title: 'NEET & NCERT AI Tutor',
            text: '📚 *NEET & NCERT AI Tutor*\nNCERT की छिपी हुई लाइनें और फॉर्मूले 1 सेकंड में निकालें 👇\n' + appLink
        });
    } else {
        navigator.clipboard.writeText(appLink);
        alert("NEET & NCERT AI Tutor का लिंक कॉपी हो गया है!");
    }
}


setupWelcome();
updateStreak();

