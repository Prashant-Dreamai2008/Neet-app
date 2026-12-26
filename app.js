const PROJECT_ID = "neet-ai-386be";
const HOST = String.fromCharCode(102,105,114,101,115,116,111,114,101,46,103,111,111,103,108,101,97,112,105,115,46,99,111,109);
const DB_URL = "https://" + HOST + "/v1/projects/" + PROJECT_ID + "/databases/(default)/documents";

let currentUser = localStorage.getItem("neet_user_name") || "";
let userLang = localStorage.getItem("neet_user_lang") || "Hindi";
let cachedGeminiKey = null;
let chatHistoryMemory = [];
let selectedImageBase64 = null;
let selectedImageMime = null;

function switchTab(tabId, btn) {
    document.querySelectorAll('.tab-section').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(el => el.classList.remove('active'));
    document.getElementById(tabId).classList.add('active');
    if (btn) btn.classList.add('active');
    if (tabId === 'history-tab') loadHistory();
}

function setupWelcome() {
    const box = document.getElementById("welcomeBox");
    if (!box) return;
    if (currentUser) {
        box.innerHTML = '<div>स्वागत है, <b>' + currentUser + '</b>! 🎯</div><button class="change-btn" onclick="resetName()">नाम बदलें</button>';
    } else {
        box.innerHTML = '<div style="margin-bottom:4px;">आपका शुभ नाम क्या है?</div><div style="display:flex; gap:6px; width:100%;"><input type="text" id="nameInput" placeholder="अपना नाम लिखें..." style="flex:1; padding:6px 10px; border-radius:6px; border:1px solid #334155; background:#0f172a; color:white;"><button onclick="saveName()" style="background:#10b981; color:#0f172a; border:none; border-radius:6px; padding:6px 12px; font-weight:bold;">सेव</button></div>';
    }
}

function saveName() {
    const val = document.getElementById("nameInput").value.trim();
    if (!val) return;
    currentUser = val;
    localStorage.setItem("neet_user_name", currentUser);
    setupWelcome();
}

function resetName() {
    currentUser = "";
    localStorage.removeItem("neet_user_name");
    setupWelcome();
}

function openSettings() { document.getElementById("settingsModal").style.display = "flex"; }
function closeSettings() { document.getElementById("settingsModal").style.display = "none"; }
function changeLanguage(lang) {
    userLang = lang;
    localStorage.setItem("neet_user_lang", lang);
    alert("भाषा बदल दी गई है: " + lang);
    closeSettings();
}

function runTool(type) {
    const topic = document.getElementById("toolTopic").value.trim();
    if (!topic) { alert("कृपया पहले चैप्टर का नाम लिखें!"); return; }
    switchTab('chat-tab', document.querySelectorAll('.nav-btn').item(0));

    let prompt = "";
    if (type === 'ncert') prompt = topic + " चैप्टर की NCERT किताब की सबसे महत्वपूर्ण छिपी हुई लाइनें (Hidden Lines) पॉइंट्स में बताएं।";
    else if (type === 'formula') prompt = topic + " के सभी महत्वपूर्ण NEET फॉर्मूले और नियम सही घात (Superscript/Subscript) के साथ एक साथ लिखें।";
    else if (type === 'mcq') prompt = topic + " पर आधारित NEET के 5 सबसे महत्वपूर्ण MCQ प्रश्न और उनके सही उत्तर व व्याख्या दें।";

    document.getElementById("question").value = prompt;
    askAI();
}

function addMessage(text, className) {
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
            body: JSON.stringify({
                fields: {
                    user: { stringValue: currentUser || "Student" },
                    question: { stringValue: q },
                    answer: { stringValue: a },
                    timestamp: { timestampValue: new Date().toISOString() }
                }
            })
        });
    } catch (e) {}
}

async function loadHistory() {
    const list = document.getElementById("historyList");
    if (!list) return;
    list.innerHTML = "⏳ पुरानी चैट लोड हो रही है...";
    try {
        const res = await fetch(DB_URL + "/chats?pageSize=20");
        const data = await res.json();
        if (!data.documents) { list.innerHTML = "अभी कोई हिस्ट्री नहीं है।"; return; }
        list.innerHTML = "";
        data.documents.reverse().forEach(doc => {
            const f = doc.fields;
            const u = f.user ? f.user.stringValue : "Student";
            if (currentUser && u !== currentUser) return;
            const item = document.createElement("div");
            item.style = "background:#1e293b; padding:12px; border-radius:10px; margin-bottom:10px; border:1px solid #334155;";
            item.innerHTML = '<div style="color:#34d399; font-weight:bold; font-size:13px; margin-bottom:4px;">❓ ' + (f.question ? f.question.stringValue : "") + '</div><div style="color:#e2e8f0; font-size:13px; white-space:pre-wrap;">' + (f.answer ? f.answer.stringValue.slice(0, 220) : "") + '...</div>';
            list.appendChild(item);
        });
    } catch (e) { list.innerHTML = "हिस्ट्री लोड करने में समस्या आई।"; }
}

function handleImageSelect(event) {
    const file = event.target.files.item(0);
    if (!file) return;
    selectedImageMime = file.type;
    const reader = new FileReader();
    reader.onload = function(e) {
        selectedImageBase64 = e.target.result.split(",").at(1);
        document.getElementById("imgPreviewBox").style.display = "flex";
        document.getElementById("imgNameText").innerText = "🖼️ " + file.name.slice(0, 20) + "... तैयार है";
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
    try {
        const recognition = new SpeechRecognition();
        recognition.lang = "hi-IN";
        micBtn.style.background = "#ef4444";
        qInput.placeholder = "🎙️ बोलिए, मैं सुन रहा हूँ...";
        recognition.onresult = function(event) {
            qInput.value = event.results.item(0).item(0).transcript;
            micBtn.style.background = "#334155";
            qInput.placeholder = "लिखें, बोलें या फोटो डालें...";
            askAI();
        };
        recognition.onerror = function() { micBtn.style.background = "#334155"; qInput.placeholder = "लिखें, बोलें या फोटो डालें..."; };
        recognition.onend = function() { micBtn.style.background = "#334155"; qInput.placeholder = "लिखें, बोलें या फोटो डालें..."; };
        recognition.start();
    } catch (e) {}
}

function formatProfessionalText(rawText) {
    return rawText
        .replace(/\*\*(.*?)\*\*/g, '$1')
        .replace(/\^2/g, '²').replace(/\^3/g, '³').replace(/\^-1/g, '⁻¹').replace(/\^-2/g, '⁻²')
        .replace(/H2O/g, 'H₂O').replace(/CO2/g, 'CO₂').replace(/O2/g, 'O₂').replace(/H2SO4/g, 'H₂SO₄')
        .trim();
}

async function getFastKey() {
    if (cachedGeminiKey) return cachedGeminiKey;
    const keyRes = await fetch(DB_URL + "/config/secret");
    const keyData = await keyRes.json();
    cachedGeminiKey = keyData.fields && keyData.fields.geminiKey ? keyData.fields.geminiKey.stringValue : null;
    return cachedGeminiKey;
}

async function askAI() {
    const mode = document.getElementById('mode').value;
    const qInput = document.getElementById('question');
    const q = qInput.value.trim();

    if (!q && !selectedImageBase64) { alert("कृपया सवाल लिखें, बोलें या फोटो डालें!"); return; }

    const displayUserText = selectedImageBase64 ? (q ? "🖼️ " + q : "🖼️ [फोटो से प्रश्न]") : q;
    addMessage(displayUserText, "user-msg");
    qInput.value = "";
    const loadingMsg = addMessage("⚡ उत्तर लिख रहा हूँ...", "ai-msg");

    try {
        const key = await getFastKey();
        if (!key) { loadingMsg.innerText = "❌ कृपया Firebase में geminiKey सेव करें!"; return; }

        const p = String.fromCharCode(104,116,116,112,115,58,47,47,103,101,110,101,114,97,116,105,118,101,108,97,110,103,117,97,103,101,46,103,111,111,103,108,101,97,112,105,115,46,99,111,109,47,118,49,98,101,116,97,47,109,111,100,101,108,115,47,103,101,109,105,110,105,45,51,46,53,45,102,108,97,115,104,45,108,105,116,101,58,103,101,110,101,114,97,116,101,67,111,110,116,101,110,116,63,107,101,121,61);
        const studentName = currentUser ? currentUser : "छात्र";

        const systemInstruction = "You are NEET & NCERT AI Tutor for " + studentName + ". RULES: 1. Never say Hi, Hello, or Namaste. Start directly with the answer. 2. Stick 100% to accurate NCERT facts and formulas. 3. Always use proper Unicode superscripts and subscripts (x², v², 10⁻¹⁹, H₂O, CO₂, ΔG, →, √). Never use '^'. 4. Reply in clean bullet points in " + userLang + ". 5. If anyone asks who made or created you, reply ONLY: 'मुझे जयपुर (राजस्थान) के प्रशांत ने NEET और साइंस के छात्रों की मदद के लिए बनाया है।' Do not mention any team or company. Mode: " + mode;

        const currentQuestionText = q || "इस फोटो में दिए गए प्रश्न को ध्यान से पढ़कर NEET के अनुसार 100% सटीक हल और सही सूत्र (घात सहित) समझाएं।";
        const requestParts = new Array({ text: systemInstruction + "\n\nQuestion: " + currentQuestionText });

        if (selectedImageBase64) {
            requestParts.push({ inlineData: { mimeType: selectedImageMime, data: selectedImageBase64 } });
            clearImage();
        }

        const contentsPayload = chatHistoryMemory.concat(new Array({ role: "user", parts: requestParts }));

        const res = await fetch(p + key, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                contents: contentsPayload,
                generationConfig: { temperature: 0.1, maxOutputTokens: 1024 }
            })
        });

        const data = await res.json();
        if (data.error) {
            loadingMsg.innerText = "❌ त्रुटि: " + data.error.message;
        } else {
            const rawAns = data.candidates.at(0).content.parts.at(0).text;
            const cleanAns = formatProfessionalText(rawAns);
            loadingMsg.innerText = cleanAns;
            saveChat(displayUserText, cleanAns);

            chatHistoryMemory.push({ role: "user", parts: new Array({ text: currentQuestionText }) });
            chatHistoryMemory.push({ role: "model", parts: new Array({ text: cleanAns }) });
            if (chatHistoryMemory.length > 4) chatHistoryMemory = chatHistoryMemory.slice(-4);
        }
    } catch (err) {
        loadingMsg.innerText = "❌ समस्या: " + err.message;
    }
}

setupWelcome();
getFastKey();
