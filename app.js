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
        box.innerHTML = '<div style="display:flex; gap:6px; width:100%;"><input type="text" id="nameInput" placeholder="अपना नाम लिखें..." style="flex:1; padding:6px; border-radius:6px; border:1px solid #cbd5e1; background:#f8fafc; color:#111b21;"><button onclick="saveName()" style="background:#047857; color:white; border:none; border-radius:6px; padding:6px 12px; font-weight:bold;">सेव</button></div>';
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

 function openSettings() {
    const m = document.getElementById("settingsModal");
    if (m) m.style.display = "flex";
}
function closeSettings() {
    const m = document.getElementById("settingsModal");
    if (m) m.style.display = "none";
}
window.onclick = function(e) {
    const m = document.getElementById("settingsModal");
    if (e.target === m) closeSettings();
};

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

function saveChat(q, a) {
    let chats = JSON.parse(localStorage.getItem("neet_local_history") || "[]");
    chats.push({ q: q, a: a });
    if (chats.length > 30) chats.shift();
    localStorage.setItem("neet_local_history", JSON.stringify(chats));
}

function clearHistory() {
    if (confirm("क्या आप अपनी सारी चैट हिस्ट्री मिटाना चाहते हैं?")) {
        localStorage.removeItem("neet_local_history");
        loadHistory();
    }
}

function loadHistory() {
    const list = document.getElementById("historyList");
    if (!list) return;
    let chats = JSON.parse(localStorage.getItem("neet_local_history") || "[]");
    if (chats.length === 0) {
        list.innerHTML = '<p style="text-align:center; color:#64748b; font-size:13px;">अभी कोई हिस्ट्री नहीं है।</p>';
        return;
    }
    list.innerHTML = '<button onclick="clearHistory()" style="width:100%; margin-bottom:10px; padding:8px; background:#fee2e2; color:#dc2626; border:1px solid #fecaca; border-radius:8px; font-weight:bold; font-size:12px;">🗑️ सारी हिस्ट्री मिटाएं (Clear History)</button>';
    chats.reverse().forEach(c => {
        const item = document.createElement("div");
        item.className = "smart-card";
        item.innerHTML = '<div style="color:#047857; font-weight:bold; font-size:13px;">❓ ' + c.q + '</div><div style="color:#111b21; font-size:13px; margin-top:4px; white-space:pre-wrap;">' + c.a.replace(/<[^>]*>/g, '').slice(0, 220) + '...</div>';
        list.appendChild(item);
    });
}
 function handleImageSelect(event) {
    const file = event.target.files.item(0);
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement("canvas");
            const maxW = 900;
            const scale = img.width > maxW ? maxW / img.width : 1;
            canvas.width = img.width * scale;
            canvas.height = img.height * scale;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const compressedData = canvas.toDataURL("image/jpeg", 0.7);
            selectedImageMime = "image/jpeg";
            selectedImageBase64 = compressedData.split(",").at(1);
            document.getElementById("imgPreviewBox").style.display = "flex";
            document.getElementById("imgNameText").innerText = "🖼️ फोटो तैयार है";
        };
        img.src = e.target.result;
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
        micBtn.style.background = "#1e293b";
        askAI();
    };
    recognition.onend = function() { micBtn.style.background = "#1e293b"; };
    recognition.start();
}

function formatText(t) {
    return t
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/\$\$/g, '').replace(/\$/g, '')
        .replace(/\\Delta/g, 'Δ').replace(/\\times/g, '×').replace(/\\div/g, '÷')
        .replace(/\\rightarrow/g, '→').replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1/$2)')
        .replace(/\\text\{([^}]*)\}/g, '$1').replace(/\\/g, '')
        .replace(/^###\s*(.*$)/gim, '<b style="font-size:15px; color:#047857;">$1</b>')
        .replace(/^##\s*(.*$)/gim, '<b style="font-size:16px; color:#047857;">$1</b>')
        .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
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
        const rules = "You are a smart, empathetic, and crystal-clear Male AI NEET/NCERT Tutor. Always speak in a warm, natural Male tone in " + userLang + " (in Hindi, strictly use masculine verbs like 'बताता हूँ', 'समझाता हूँ', never 'बताती हूँ'). Follow these exact response rules: 1) If user says Hi/Hello, reply warmly in 1 short sentence and ask which NCERT topic or doubt they want to solve today. 2) For study questions, NEVER introduce yourself—start the very first sentence with the core answer in **bold**, keep sentences short, use simple everyday words, and organize details in clean bullet points. 3) Write clean spelling and strictly use textbook Unicode formulas (H₂O, CO₂, H₂SO₄, 10⁻¹⁹, x²). 4) End every study answer with 1 short helpful follow-up question offering next steps (like practice MCQs, short tricks, or related NCERT lines). 5) ONLY if asked 'who made you' or 'kisne banaya', reply: 'मुझे जयपुर के प्रशांत ने बनाया है।' User message: " + (q || "इस फोटो को हल करें।");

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

function quickAsk(text) {
    document.getElementById("question").value = text;
    askAI();
}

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
    const daysLeft = Math.max(0, Math.ceil((new Date("2027-05-02") - new Date()) / 86400000));
    const tag = document.getElementById("activeUserTag");
    if (tag) tag.innerHTML = '🔥 ' + streak + 'd • ⏳ ' + daysLeft + ' दिन बाकी • <span onclick="shareApp()" style="color:#047857; font-weight:bold; text-decoration:underline; cursor:pointer;">Share</span>';
}

function shareApp() {
    const appLink = window.location.origin + window.location.pathname;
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

let touchStartX = 0, touchStartY = 0;
document.addEventListener('touchstart', e => {
    touchStartX = e.changedTouches[0].screenX;
    touchStartY = e.changedTouches[0].screenY;
}, { passive: true });

document.addEventListener('touchend', e => {
    const diffX = e.changedTouches[0].screenX - touchStartX;
    const diffY = e.changedTouches[0].screenY - touchStartY;
    if (Math.abs(diffX) < 35 || Math.abs(diffX) < Math.abs(diffY)) return;
    const tabs = Array.from(document.querySelectorAll('.nav-tab'));
    const idx = tabs.findIndex(t => t.classList.contains('active'));
    if (diffX < 0 && idx < tabs.length - 1) tabs[idx + 1].click();
    if (diffX > 0 && idx > 0) tabs[idx - 1].click();
}, { passive: true });

history.pushState({ tab: 'chatView' }, '');
window.addEventListener('popstate', () => {
    const m = document.getElementById("settingsModal");
    if (m && m.style.display === "flex") {
        closeSettings();
        history.pushState({ tab: 'chatView' }, '');
        return;
    }
    const chatTab = document.querySelectorAll('.nav-tab').item(0);
    if (chatTab && !chatTab.classList.contains('active')) {
        switchTab('chatView', chatTab);
        history.pushState({ tab: 'chatView' }, '');
    }
});

setupWelcome();
updateStreak();
document.querySelectorAll('.pro-card, .pro-btn').forEach(el => el.remove());
