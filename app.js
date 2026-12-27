const PROJECT_ID = "neet-ai-386be";
const DB_HOST = String.fromCharCode(102,105,114,101,115,116,111,114,101,46,103,111,111,103,108,101,97,112,105,115,46,99,111,109);
const API_HOST = String.fromCharCode(103,101,110,101,114,97,116,105,118,101,108,97,110,103,117,97,103,101,46,103,111,111,103,108,101,97,112,105,115,46,99,111,109);
const DB_URL = "https://" + DB_HOST + "/v1/projects/" + PROJECT_ID + "/databases/(default)/documents";

let currentUser = localStorage.getItem("neet_user_name") || "";
let userLang = localStorage.getItem("neet_user_lang") || "सरल हिंदी (Hindi)";
let cachedGeminiKey = null;
let selectedImageBase64 = null;
let selectedImageMime = null;
let currentSessionId = Date.now().toString();
let currentMessages = [];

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

function addMessage(text, className, isHTML = false) {
    const chips = document.getElementById("quickChips");
    if (chips) chips.style.display = "none";
    const box = document.getElementById("chatBox");
    const div = document.createElement("div");
    div.className = "msg " + className;
    if (isHTML) div.innerHTML = text;
    else div.innerText = text;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
    return div;
}

function startNewChat() {
    currentSessionId = Date.now().toString();
    currentMessages = [];
    const box = document.getElementById("chatBox");
    box.innerHTML = '<div style="text-align:center; color:#047857; font-size:13px; margin:auto; padding:20px;">✨ नई चैट शुरू हो गई है! अपना सवाल पूछें या फोटो डालें।</div>';
    switchTab('chatView', document.querySelectorAll('.nav-tab').item(0));
}

function saveSession() {
    if (currentMessages.length === 0) return;
    let sessions = JSON.parse(localStorage.getItem("neet_chat_sessions") || "[]");
    const firstUserMsg = currentMessages.find(m => m.role === 'user');
    const title = firstUserMsg ? firstUserMsg.text.replace("🖼️ ", "").slice(0, 45) : "नई चैट";
    const idx = sessions.findIndex(s => s.id === currentSessionId);
    const sessionObj = { id: currentSessionId, title: title, messages: currentMessages, time: new Date().toLocaleDateString('hi-IN') };
    if (idx > -1) sessions[idx] = sessionObj;
    else sessions.push(sessionObj);
    if (sessions.length > 25) sessions.shift();
    localStorage.setItem("neet_chat_sessions", JSON.stringify(sessions));
}

function openSession(id) {
    let sessions = JSON.parse(localStorage.getItem("neet_chat_sessions") || "[]");
    const s = sessions.find(item => item.id === id);
    if (!s) return;
    currentSessionId = s.id;
    currentMessages = s.messages || [];
    const box = document.getElementById("chatBox");
    box.innerHTML = "";
    currentMessages.forEach(m => {
        if (m.role === 'user') addMessage(m.text, "user-msg", false);
        else addMessage(m.html || m.text, "ai-msg", true);
    });
    switchTab('chatView', document.querySelectorAll('.nav-tab').item(0));
}

function clearHistory() {
    if (confirm("क्या आप अपनी सारी पुरानी चैट मिटाना चाहते हैं?")) {
        localStorage.removeItem("neet_chat_sessions");
        localStorage.removeItem("neet_local_history");
        loadHistory();
    }
}

function loadHistory() {
    const list = document.getElementById("historyList");
    if (!list) return;
    let sessions = JSON.parse(localStorage.getItem("neet_chat_sessions") || "[]");
    list.innerHTML = '<div style="display:flex; gap:8px; margin-bottom:12px;">' +
        '<button onclick="startNewChat()" style="flex:1; padding:10px; background:#047857; color:white; border:none; border-radius:8px; font-weight:bold; font-size:13px;">➕ नई चैट शुरू करें</button>' +
        (sessions.length > 0 ? '<button onclick="clearHistory()" style="padding:10px; background:#fee2e2; color:#dc2626; border:1px solid #fecaca; border-radius:8px; font-weight:bold; font-size:12px;">🗑️ मिटाएं</button>' : '') +
        '</div>';

    if (sessions.length === 0) {
        list.innerHTML += '<p style="text-align:center; color:#64748b; font-size:13px;">अभी कोई सेव की गई चैट नहीं है।</p>';
        return;
    }
    sessions.slice().reverse().forEach(s => {
        const item = document.createElement("div");
        item.className = "smart-card";
        item.style.cursor = "pointer";
        item.onclick = () => openSession(s.id);
        const lastAi = s.messages.slice().reverse().find(m => m.role === 'ai');
        const preview = lastAi ? lastAi.text.slice(0, 110) + "..." : "";
        item.innerHTML = '<div style="display:flex; justify-content:space-between; align-items:center;">' +
            '<div style="color:#047857; font-weight:bold; font-size:14px;">💬 ' + s.title + '</div>' +
            '<span style="font-size:11px; color:#64748b;">' + (s.time || '') + '</span></div>' +
            '<div style="color:#475569; font-size:12px; margin-top:4px;">' + preview + '</div>' +
            '<div style="color:#047857; font-size:11px; font-weight:bold; margin-top:6px;">पूरी चैट खोलें और आगे पूछें →</div>';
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
    let s = t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    s = s.replace(/\$\$/g, '').replace(/\$/g, '');
    s = s.replace(/\\Delta/g, 'Δ').replace(/\\times/g, '×').replace(/\\div/g, '÷').replace(/\\rightarrow/g, '→');
    s = s.replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1/$2)').replace(/\\text\{([^}]*)\}/g, '$1').replace(/\\/g, '');
    s = s.replace(/^###\s*(.*$)/gim, '<b style="font-size:15px; color:#047857;">$1</b>');
    s = s.replace(/^##\s*(.*$)/gim, '<b style="font-size:16px; color:#047857;">$1</b>');
    s = s.replace(/\*\*(.*?)\*\*/g, '<b>$1</b>');
    s = s.replace(/^\*\s+/gm, '• ').replace(/^-\s+/gm, '• ').replace(/---/g, '');
    s = s.replace(/\^2/g, '²').replace(/\^3/g, '³').replace(/\^-1/g, '⁻¹').replace(/\^-2/g, '⁻²');
    s = s.replace(/H2O/g, 'H₂O').replace(/CO2/g, 'CO₂').replace(/O2/g, 'O₂');
    return s.trim();
}

async function askAI() {
    const qInput = document.getElementById('question');
    const q = qInput.value.trim();
    if (!q && !selectedImageBase64) return;

    const modeEl = document.getElementById('mode');
    const selectedMode = modeEl ? modeEl.value : "सवाल का आसान हल (Doubt Solver)";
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
        const rules = "You are a smart, friendly young Male AI NEET/NCERT Tutor (around 20 years old). Always speak in a respectful, peer-like friendly tone in " + userLang + " (in Hindi, strictly use masculine verbs like 'बताता हूँ', 'समझाता हूँ', and NEVER call the user 'beta', 'bacche', or 'child'—address them respectfully as 'आप' or 'दोस्त'). Selected Mode: [" + selectedMode + "]. Follow these strict rules: 1) If user says Hi/Hello, reply warmly in 1 short sentence and ask which NCERT topic or doubt they want to solve today. 2) If Selected Mode is MCQ OR user asks for MCQs/questions/quiz, DO NOT write theory—immediately give 5 numbered NEET-level MCQs with 4 options (A, B, C, D), followed by the Answer Key with 1-line NCERT explanation (if subject/class is unspecified, default to NCERT Class 11 Biology Chapter 1 and mention it). 3) If Selected Mode is Short Notes OR user asks for notes/revision/summary, give crisp NCERT exam-focused bullet points only. 4) If user asks for tricks/mnemonics, give easy memory tricks. 5) For normal doubts/numericals, NEVER introduce yourself—start the first sentence with the core answer in **bold**, show step-by-step formula if numerical, keep sentences short, and use clean spelling with textbook Unicode formulas (H₂O, CO₂, H₂SO₄, 10⁻¹⁹, x²). 6) End every study answer with 1 short helpful follow-up question. 7) ONLY if asked 'who made you' or 'kisne banaya', reply: 'मुझे जयपुर के प्रशांत ने बनाया है।'";

        const fullContext = currentMessages.map(m => (m.role === 'user' ? "Student: " : "Tutor: ") + m.text.slice(0, 500)).join("\n");
        const fullPrompt = rules + (fullContext ? "\n\nFull conversation history so far (keep all of this in memory when answering):\n" + fullContext : "") + "\n\nCurrent Student message: " + (q || "इस फोटो को हल करें।");

        const parts = new Array({ text: fullPrompt });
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
        const rawText = data.candidates.at(0).content.parts.at(0).text;
        const ansHtml = formatText(rawText);
        loadingMsg.innerHTML = ansHtml;

        currentMessages.push({ role: 'user', text: userText });
        currentMessages.push({ role: 'ai', text: rawText, html: ansHtml });
        saveSession();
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

document.querySelectorAll('.pro-card, .pro-btn').forEach(el => el.remove());
function clearHistory() {
    if (confirm("क्या आप अपनी सारी पुरानी चैट मिटाना चाहते हैं?")) {
        localStorage.removeItem("neet_chat_sessions");
        localStorage.removeItem("neet_local_history");
        currentMessages = [];
        currentSessionId = Date.now().toString();
        const box = document.getElementById("chatBox");
        if (box) {
            box.innerHTML = '<div id="quickChips" style="display:flex; flex-direction:column; gap:8px; margin:auto 0; padding:10px;">' +
                '<div style="text-align:center; color:#64748b; font-size:13px; margin-bottom:6px;">✨ तुरंत शुरू करने के लिए नीचे किसी एक पर टैप करें:</div>' +
                '<button onclick="quickAsk(\'Cell Cycle और Division की NCERT की सबसे महत्वपूर्ण छिपी हुई लाइनें बताएं।\')" style="background:#f8fafc; color:#0f172a; border:1px solid #cbd5e1; padding:10px 14px; border-radius:12px; text-align:left; font-size:13px;">🧬 Cell Cycle: NCERT की छिपी हुई लाइनें</button>' +
                '<button onclick="quickAsk(\'Electrostatics के सभी महत्वपूर्ण NEET फॉर्मूले एक साथ लिखें।\')" style="background:#f8fafc; color:#0f172a; border:1px solid #cbd5e1; padding:10px 14px; border-radius:12px; text-align:left; font-size:13px;">⚡ Electrostatics: सभी NEET फॉर्मूले</button>' +
                '<button onclick="quickAsk(\'Human Physiology से NEET लेवल के 5 कठिन MCQ और उनके सही उत्तर दें।\')" style="background:#f8fafc; color:#0f172a; border:1px solid #cbd5e1; padding:10px 14px; border-radius:12px; text-align:left; font-size:13px;">📝 Human Physiology: 5 प्रैक्टिस MCQ</button>' +
            '</div>';
        }
        loadHistory();
    }
}

document.querySelectorAll('.pro-card, .pro-btn').forEach(el => el.remove());
document.querySelectorAll('#settingsModal label').forEach(l => { if (l.innerText.includes('Pro')) l.remove(); });
document.querySelectorAll('#settingsModal button').forEach(b => { if (b.innerText.includes('सेव करें')) b.innerText = '✖ बंद करें'; });
const chipsContainer = document.getElementById("quickChips");
if (chipsContainer) {
    chipsContainer.innerHTML = '<div style="text-align:center; color:#64748b; font-size:13px; margin-bottom:6px;">✨ तुरंत शुरू करने के लिए नीचे किसी एक पर टैप करें:</div>' +
        '<button onclick="quickAsk(\'Cell Cycle और Division की NCERT की सबसे महत्वपूर्ण छिपी हुई लाइनें बताएं।\')" style="background:#f8fafc; color:#0f172a; border:1px solid #cbd5e1; padding:10px 14px; border-radius:12px; text-align:left; font-size:13px;">🧬 Cell Cycle: NCERT की छिपी हुई लाइनें</button>' +
        '<button onclick="quickAsk(\'Electrostatics के सभी महत्वपूर्ण NEET फॉर्मूले एक साथ लिखें।\')" style="background:#f8fafc; color:#0f172a; border:1px solid #cbd5e1; padding:10px 14px; border-radius:12px; text-align:left; font-size:13px;">⚡ Electrostatics: सभी NEET फॉर्मूले</button>' +
        '<button onclick="quickAsk(\'Human Physiology से NEET लेवल के 5 कठिन MCQ और उनके सही उत्तर दें।\')" style="background:#f8fafc; color:#0f172a; border:1px solid #cbd5e1; padding:10px 14px; border-radius:12px; text-align:left; font-size:13px;">📝 Human Physiology: 5 प्रैक्टिस MCQ</button>';
}
setupWelcome();
updateStreak();
