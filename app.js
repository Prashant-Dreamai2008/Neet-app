const PROJECT_ID = "neet-ai-386be";
const DB_HOST = String.fromCharCode(102,105,114,101,115,116,111,114,101,46,103,111,111,103,108,101,97,112,105,115,46,99,111,109);
const API_HOST = String.fromCharCode(103,101,110,101,114,97,116,105,118,101,108,97,110,103,117,97,103,101,46,103,111,111,103,108,101,97,112,105,115,46,99,111,109);
const DB_URL = "https://" + DB_HOST + "/v1/projects/" + PROJECT_ID + "/databases/(default)/documents";

let currentUser = localStorage.getItem("neet_user_name") || "";
let userLang = localStorage.getItem("neet_user_lang") || "सरल हिंदी (Hindi)";
let cachedGeminiKey = localStorage.getItem("neet_cached_key") || null;
let selectedImageBase64 = null;
let selectedImageMime = null;
let currentSessionId = Date.now().toString();
let currentMessages = [];

function fetchWithTimeout(url, options = {}, timeout = 15000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
}

function trackStats(type) {
    if (!navigator.onLine) return;
    fetch("https://" + DB_HOST + "/v1/projects/" + PROJECT_ID + "/databases/(default)/documents:commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            writes: [{
                transform: {
                    document: "projects/" + PROJECT_ID + "/databases/(default)/documents/stats/live",
                    fieldTransforms: [{ fieldPath: type, increment: { integerValue: "1" } }]
                }
            }]
        })
    }).catch(() => {});
}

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
    box.textContent = "";
    if (currentUser) {
        const d = document.createElement("div");
        d.textContent = "स्वागत है, " + currentUser + "! 🎯";
        d.style.fontWeight = "bold";
        const b = document.createElement("button");
        b.className = "change-btn";
        b.textContent = "नाम बदलें";
        b.onclick = switchUser;
        box.append(d, b);
    } else {
        const wrap = document.createElement("div");
        wrap.style.cssText = "display:flex; gap:6px; width:100%;";
        const inp = document.createElement("input");
        inp.id = "nameInput";
        inp.placeholder = "अपना नाम लिखें...";
        inp.style.cssText = "flex:1; padding:6px; border-radius:6px; border:1px solid #cbd5e1; background:#f8fafc; color:#111b21;";
        const btn = document.createElement("button");
        btn.textContent = "सेव";
        btn.style.cssText = "background:#047857; color:white; border:none; border-radius:6px; padding:6px 12px; font-weight:bold;";
        btn.onclick = saveName;
        wrap.append(inp, btn);
        box.appendChild(wrap);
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
    if (isHTML) {
        div.innerHTML = text;
    } else {
        const span = document.createElement("div");
        span.innerText = text;
        div.appendChild(span);
        if (className === "user-msg" && !text.startsWith("🖼️ [फोटो]")) {
            const cleanText = text.replace(/^🖼️\s*/, "");
            const actions = document.createElement("div");
            actions.style.cssText = "display:flex; gap:10px; justify-content:flex-end; margin-top:5px; font-size:11px; opacity:0.85;";
            const editBtn = document.createElement("span");
            editBtn.textContent = "✏️ एडिट";
            editBtn.style.cursor = "pointer";
            editBtn.onclick = () => { const qIn = document.getElementById("question"); qIn.value = cleanText; qIn.focus(); };
            const retryBtn = document.createElement("span");
            retryBtn.textContent = "🔄 दोबारा भेजें";
            retryBtn.style.cursor = "pointer";
            retryBtn.onclick = () => { document.getElementById("question").value = cleanText; askAI(); };
            actions.append(editBtn, retryBtn);
            div.appendChild(actions);
        }
    }
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
    return div;
}

function startNewChat() {
    currentSessionId = Date.now().toString();
    currentMessages = [];
    const box = document.getElementById("chatBox");
    box.textContent = "";
    const msg = document.createElement("div");
    msg.style.cssText = "text-align:center; color:#047857; font-size:13px; margin:auto; padding:20px;";
    msg.textContent = "✨ नई चैट शुरू हो गई है! अपना सवाल पूछें या फोटो डालें।";
    box.appendChild(msg);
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
    box.textContent = "";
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
        currentMessages = [];
        currentSessionId = Date.now().toString();
        renderDefaultChips();
        loadHistory();
    }
}

function loadHistory() {
    const list = document.getElementById("historyList");
    if (!list) return;
    list.textContent = "";
    let sessions = JSON.parse(localStorage.getItem("neet_chat_sessions") || "[]");

    const topRow = document.createElement("div");
    topRow.style.cssText = "display:flex; gap:8px; margin-bottom:12px;";
    const newBtn = document.createElement("button");
    newBtn.textContent = "➕ नई चैट शुरू करें";
    newBtn.style.cssText = "flex:1; padding:10px; background:#047857; color:white; border:none; border-radius:8px; font-weight:bold; font-size:13px;";
    newBtn.onclick = startNewChat;
    topRow.appendChild(newBtn);

    if (sessions.length > 0) {
        const delBtn = document.createElement("button");
        delBtn.textContent = "🗑️ मिटाएं";
        delBtn.style.cssText = "padding:10px; background:#fee2e2; color:#dc2626; border:1px solid #fecaca; border-radius:8px; font-weight:bold; font-size:12px;";
        delBtn.onclick = clearHistory;
        topRow.appendChild(delBtn);
    }
    list.appendChild(topRow);

    if (sessions.length === 0) {
        const emptyP = document.createElement("p");
        emptyP.style.cssText = "text-align:center; color:#64748b; font-size:13px;";
        emptyP.textContent = "अभी कोई सेव की गई चैट नहीं है।";
        list.appendChild(emptyP);
        return;
    }

    sessions.slice().reverse().forEach(s => {
        const item = document.createElement("div");
        item.className = "smart-card";
        item.style.cursor = "pointer";
        item.onclick = () => openSession(s.id);

        const head = document.createElement("div");
        head.style.cssText = "display:flex; justify-content:space-between; align-items:center;";
        const titleDiv = document.createElement("div");
        titleDiv.style.cssText = "color:#047857; font-weight:bold; font-size:14px;";
        titleDiv.textContent = "💬 " + s.title;
        const timeSpan = document.createElement("span");
        timeSpan.style.cssText = "font-size:11px; color:#64748b;";
        timeSpan.textContent = s.time || "";
        head.append(titleDiv, timeSpan);

        const lastAi = s.messages.slice().reverse().find(m => m.role === 'ai');
        const prevDiv = document.createElement("div");
        prevDiv.style.cssText = "color:#475569; font-size:12px; margin-top:4px;";
        prevDiv.textContent = lastAi ? lastAi.text.slice(0, 110) + "..." : "";

        const linkDiv = document.createElement("div");
        linkDiv.style.cssText = "color:#047857; font-size:11px; font-weight:bold; margin-top:6px;";
        linkDiv.textContent = "पूरी चैट खोलें और आगे पूछें →";

        item.append(head, prevDiv, linkDiv);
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
    const oldPlaceholder = qInput.placeholder;
    micBtn.style.background = "#ef4444";
    qInput.placeholder = "🎙️ सुन रहा हूँ... बोलिए (रुकने पर अपने आप भेज देगा)";
    recognition.onresult = function(event) {
        qInput.value = event.results.item(0).item(0).transcript;
        micBtn.style.background = "#1e293b";
        qInput.placeholder = oldPlaceholder;
        askAI();
    };
    recognition.onerror = function() {
        micBtn.style.background = "#1e293b";
        qInput.placeholder = oldPlaceholder;
    };
    recognition.onend = function() {
        micBtn.style.background = "#1e293b";
        qInput.placeholder = oldPlaceholder;
    };
    recognition.start();
}

function formatText(t) {
    let s = t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    s = s.replace(/\$\$/g, '').replace(/\$/g, '');
    s = s.replace(/\\Delta/g, 'Δ').replace(/\\times/g, '×').replace(/\\div/g, '÷').replace(/\\rightarrow/g, '→');
    s = s.replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1/$2)').replace(/\\text\{([^}]*)\}/g, '$1').replace(/\\/g, '');
    s = s.replace(/^###\s*(.*$)/gim, '<div style="font-size:15px; font-weight:800; color:#047857; margin:8px 0 4px;">$1</div>');
    s = s.replace(/^##\s*(.*$)/gim, '<div style="font-size:16px; font-weight:800; color:#064e3b; margin:10px 0 4px;">$1</div>');
    s = s.replace(/\*\*(.*?)\*\*/g, '<strong style="color:#0f172a; font-weight:800;">$1</strong>');
    s = s.replace(/^\*\s+/gm, '• ').replace(/^-\s+/gm, '• ').replace(/---/g, '');
    const sup = {'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','-':'⁻','+':'⁺'};
    const sub = {'0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉'};
    s = s.replace(/\^([+-]?\d+)/g, (_, m) => m.split('').map(c => sup[c] || c).join(''));
    s = s.replace(/([A-Za-z\)])(\d+)/g, (_, p1, p2) => p1 + p2.split('').map(c => sub[c] || c).join(''));
    return s.trim();
}

async function askAI() {
    const qInput = document.getElementById('question');
    const q = qInput.value.trim();
    if (!q && !selectedImageBase64) return;

    if (!navigator.onLine) {
        addMessage("📴 आप अभी ऑफलाइन हैं। आप ऊपर से अपनी पुरानी चैट और हिस्ट्री देख सकते हैं—नया सवाल पूछने के लिए कृपया इंटरनेट चालू करें।", "ai-msg");
        return;
    }

    const modeEl = document.getElementById('mode');
    const selectedMode = modeEl ? modeEl.value : "सवाल का आसान हल (Doubt Solver)";
    const userText = selectedImageBase64 ? (q ? "🖼️ " + q : "🖼️ [फोटो]") : q;
    addMessage(userText, "user-msg");
    qInput.value = "";
    const loadingMsg = addMessage("⚡ उत्तर लिख रहा हूँ...", "ai-msg");

    try {
        if (!cachedGeminiKey) {
            const keyRes = await fetchWithTimeout(DB_URL + "/config/secret", {}, 8000);
            const keyData = await keyRes.json();
            cachedGeminiKey = keyData.fields.geminiKey.stringValue;
            localStorage.setItem("neet_cached_key", cachedGeminiKey);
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

        const res = await fetchWithTimeout(p + cachedGeminiKey, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contents: new Array({ role: "user", parts: parts }), generationConfig: { temperature: 0.2 } })
        }, 15000);
        const data = await res.json();
        if (data.error) { loadingMsg.innerText = "❌ त्रुटि: " + data.error.message; return; }
        const rawText = data.candidates.at(0).content.parts.at(0).text;
        const ansHtml = formatText(rawText);
        loadingMsg.innerHTML = ansHtml;

        currentMessages.push({ role: 'user', text: userText });
        currentMessages.push({ role: 'ai', text: rawText, html: ansHtml });
        saveSession();
        trackStats("questions");
    } catch (err) {
        if (err.name === "AbortError") {
            loadingMsg.innerText = "🐢 इंटरनेट बहुत धीमा (3G/कमज़ोर सिग्नल) है। कृपया थोड़ा इंतज़ार करके दोबारा भेजें।";
        } else {
            loadingMsg.innerText = "❌ कनेक्शन त्रुटि: कृपया इंटरनेट चेक करके दोबारा प्रयास करें।";
        }
    }
}
function quickAsk(text) {
    document.getElementById("question").value = text;
    askAI();
}

function sendFeedback() {
    const msg = prompt("ऐप में क्या कमी लगी या आप क्या नया जुड़वाना चाहते हैं? यहाँ लिखें:");
    if (!msg || !msg.trim()) return;
    if (navigator.onLine) {
        fetch(DB_URL + "/feedback", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                fields: {
                    user: { stringValue: currentUser || "Student" },
                    message: { stringValue: msg.trim() },
                    time: { stringValue: new Date().toLocaleString('hi-IN') }
                }
            })
        }).catch(() => {});
    }
    alert("✅ धन्यवाद! आपका सुझाव सीधे ऐप निर्माता (प्रशांत) तक पहुँच गया है।");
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
    if (tag) {
        tag.textContent = "🔥 " + streak + "d • ⏳ " + daysLeft + " दिन • ";
        const sh = document.createElement("span");
        sh.textContent = "Share";
        sh.style.cssText = "color:#047857; font-weight:bold; text-decoration:underline; cursor:pointer;";
        sh.onclick = shareApp;
        const sep = document.createTextNode(" • ");
        const fb = document.createElement("span");
        fb.textContent = "💬 सुझाव दें";
        fb.style.cssText = "color:#0369a1; font-weight:bold; text-decoration:underline; cursor:pointer;";
        fb.onclick = sendFeedback;
        tag.append(sh, sep, fb);
    }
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

function renderDefaultChips() {
    const box = document.getElementById("chatBox");
    if (!box) return;
    box.textContent = "";
    const wrap = document.createElement("div");
    wrap.id = "quickChips";
    wrap.style.cssText = "display:flex; flex-direction:column; gap:8px; margin:auto 0; padding:10px;";

    const head = document.createElement("div");
    head.style.cssText = "text-align:center; color:#64748b; font-size:13px; margin-bottom:6px;";
    head.textContent = "✨ तुरंत शुरू करने के लिए नीचे किसी एक पर टैप करें:";
    wrap.appendChild(head);

    const items = [
        ["🧬 Cell Cycle: NCERT की छिपी हुई लाइनें", "Cell Cycle और Division की NCERT की सबसे महत्वपूर्ण छिपी हुई लाइनें बताएं।"],
        ["⚡ Electrostatics: सभी NEET फॉर्मूले", "Electrostatics के सभी महत्वपूर्ण NEET फॉर्मूले एक साथ लिखें।"],
        ["📝 Human Physiology: 5 प्रैक्टिस MCQ", "Human Physiology से NEET लेवल के 5 कठिन MCQ और उनके सही उत्तर दें।"]
    ];
    items.forEach(([label, promptText]) => {
        const b = document.createElement("button");
        b.textContent = label;
        b.style.cssText = "background:#f8fafc; color:#0f172a; border:1px solid #cbd5e1; padding:10px 14px; border-radius:12px; text-align:left; font-size:13px;";
        b.onclick = () => quickAsk(promptText);
        wrap.appendChild(b);
    });
    box.appendChild(wrap);
}

document.querySelectorAll('.pro-card, .pro-btn').forEach(el => el.remove());
document.querySelectorAll('#settingsModal label').forEach(l => { if (l.innerText.includes('Pro')) l.remove(); });
document.querySelectorAll('#settingsModal button').forEach(b => { if (b.innerText.includes('सेव करें')) b.innerText = '✖ बंद करें'; });
if (document.getElementById("quickChips")) renderDefaultChips();
setupWelcome();
updateStreak();
trackStats("opens");

const splash = document.createElement("div");
splash.style.cssText = "position:fixed; inset:0; background:#ffffff; z-index:99999; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:18px; font-family:system-ui,sans-serif; transition:opacity 0.4s ease;";
splash.innerHTML = '<svg width="96" height="96" viewBox="0 0 100 100" fill="none" style="filter:drop-shadow(0 16px 28px rgba(6,78,59,0.32));"><defs><radialGradient id="bgGlow" cx="75%" cy="80%" r="85%"><stop offset="0%" stop-color="#065f46"/><stop offset="55%" stop-color="#0f172a"/><stop offset="100%" stop-color="#090d16"/></radialGradient><linearGradient id="dNeon" x1="20" y1="20" x2="80" y2="80" gradientUnits="userSpaceOnUse"><stop stop-color="#34d399"/><stop offset="1" stop-color="#10b981"/></linearGradient><linearGradient id="beam" x1="18" y1="82" x2="82" y2="18" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#0284c7" stop-opacity="0.2"/><stop offset="50%" stop-color="#e0f2fe"/><stop offset="100%" stop-color="#38bdf8" stop-opacity="0.3"/></linearGradient><filter id="neonGlow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.5" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><rect x="4" y="4" width="92" height="92" rx="24" fill="url(#bgGlow)"/><g filter="url(#neonGlow)"><path d="M32 28H48C63 28 72 37 72 50C72 63 63 72 48 72H32V28Z" stroke="url(#dNeon)" stroke-width="5.5" stroke-linejoin="round"/><path d="M40 36H48C58 36 64 41.5 64 50C64 58.5 58 64 48 64H40V36Z" stroke="#6ee7b7" stroke-width="2.5" stroke-opacity="0.85"/><path d="M22 78L78 22" stroke="#090d16" stroke-width="7" stroke-linecap="round"/><path d="M20 80L80 20" stroke="url(#beam)" stroke-width="3.2" stroke-linecap="round"/><circle cx="50" cy="50" r="4.8" fill="#ffffff"/></g></svg><div style="color:#0f172a; font-weight:900; font-size:30px; letter-spacing:0.6px;">Dream<span style="color:#059669;">AI</span></div>';
document.body.appendChild(splash);
setTimeout(() => { splash.style.opacity = "0"; setTimeout(() => splash.remove(), 400); }, 2500);
