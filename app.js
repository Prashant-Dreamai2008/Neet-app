const PROJECT_ID = "neet-ai-386be";
const fBase = String.fromCharCode(104,116,116,112,115,58,47,47,102,105,114,101,115,116,111,114,101,46,103,111,111,103,108,101,97,112,105,115,46,99,111,109,47,118,49,47,112,114,111,106,101,99,116,115,47);
const DB_URL = fBase + PROJECT_ID + "/databases/(default)/documents";

let currentUser = localStorage.getItem("neet_user_name") || "";
let userLang = localStorage.getItem("neet_lang") || "सरल हिंदी (Hindi)";
document.getElementById("langSetting").value = userLang;

// टैब्स बदलने का फंक्शन
function switchTab(viewId, tabEl) {
    document.querySelectorAll(".tab-view").forEach(v => v.classList.remove("active"));
    document.querySelectorAll(".nav-tab").forEach(t => t.classList.remove("active"));
    document.getElementById(viewId).classList.add("active");
    tabEl.classList.add("active");
    if (viewId === "historyView") loadHistory();
}

// Settings पॉप-अप कंट्रोल
function openSettings() { document.getElementById("settingsModal").style.display = "flex"; }
function closeSettings() { document.getElementById("settingsModal").style.display = "none"; }
function saveSettings() {
    userLang = document.getElementById("langSetting").value;
    localStorage.setItem("neet_lang", userLang);
}

// आपका कल वाला यूजर वेलकम और नाम सेव सिस्टम
function setupWelcome() {
    const box = document.getElementById("welcomeSection");
    const tag = document.getElementById("activeUserTag");

    if (!currentUser) {
        box.style.display = "block";
        box.innerHTML = `
            <b>👋 स्वागत है! आपका शुभ नाम क्या है?</b>
            <div class="welcome-btns">
                <input type="text" id="newNameInput" placeholder="अपना नाम लिखें..." style="margin:0; padding:8px 12px;">
                <button class="small-btn btn-yes" onclick="saveName()">सेव करें</button>
            </div>`;
    } else {
        tag.innerText = "छात्र: " + currentUser + " • क्लाउड सेव चालू";
        box.innerHTML = `
            <div>👋 नमस्ते <b>${currentUser}</b>! क्या आप ही पढ़ रहे हैं?</div>
            <div class="welcome-btns">
                <button class="small-btn btn-yes" onclick="confirmUser()">हाँ, मैं ${currentUser} हूँ</button>
                <button class="small-btn btn-no" onclick="switchUser()">कोई और हूँ</button>
            </div>`;
        loadHistory();
    }
}

function saveName() {
    const val = document.getElementById("newNameInput").value.trim();
    if (!val) return;
    currentUser = val;
    localStorage.setItem("neet_user_name", val);
    setupWelcome();
    addMessage(`स्वागत है ${currentUser}! आज हम कौन सा टॉपिक पढ़ें?`, "ai-msg");
}

function confirmUser() { document.getElementById("welcomeSection").style.display = "none"; }

function switchUser() {
    localStorage.removeItem("neet_user_name");
    currentUser = "";
    document.getElementById("chatBox").innerHTML = `<div class="msg ai-msg">नमस्ते! अपना नाम लिखें और पढ़ाई शुरू करें।</div>`;
    setupWelcome();
}

function addMessage(text, className) {
    const chat = document.getElementById("chatBox");
    const div = document.createElement("div");
    div.className = "msg " + className;
    div.innerText = text;
    chat.appendChild(div);
    chat.scrollTop = chat.scrollHeight;
    return div;
}

// Firebase (neet-ai-386be) से History लोड करना
async function loadHistory() {
    const histContainer = document.getElementById("historyList");
    if (!currentUser) {
        histContainer.innerHTML = `<p style="text-align:center; color:#94a3b8;">इतिहास देखने के लिए पहले अपना नाम सेव करें।</p>`;
        return;
    }
    try {
        const res = await fetch(DB_URL + "/chats");
        const data = await res.json();
        if (!data.documents) {
            histContainer.innerHTML = `<p style="text-align:center; color:#94a3b8;">अभी तक कोई सवाल सेव नहीं है।</p>`;
            return;
        }
        const userChats = data.documents
            .filter(d => d.fields.user?.stringValue === currentUser)
            .sort((a, b) => (b.fields.time?.integerValue || 0) - (a.fields.time?.integerValue || 0));

        if (userChats.length === 0) {
            histContainer.innerHTML = `<p style="text-align:center; color:#94a3b8;">${currentUser}, आपकी अभी कोई पुरानी चैट नहीं मिली।</p>`;
            return;
        }

        histContainer.innerHTML = "";
        userChats.forEach(c => {
            const item = document.createElement("div");
            item.className = "hist-item";
            item.innerHTML = `
                <div class="hist-q">❓ ${c.fields.question.stringValue}</div>
                <div class="hist-a">${c.fields.answer.stringValue}</div>
            `;
            histContainer.appendChild(item);
        });
    } catch (e) {
        histContainer.innerHTML = `<p style="text-align:center; color:#f87171;">हिस्ट्री लोड करने में समस्या आई।</p>`;
    }
}

async function saveChat(q, ans) {
    try {
        await fetch(DB_URL + "/chats", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                fields: {
                    user: { stringValue: currentUser || "Guest" },
                    question: { stringValue: q },
                    answer: { stringValue: ans },
                    time: { integerValue: Date.now() }
                }
            })
        });
    } catch (e) {}
}

// NCERT और फॉर्मूला स्मार्ट टूल्स
function runSmartTool(type) {
    let promptText = "";
    if (type === "ncert") {
        const t = document.getElementById("ncertTopic").value.trim();
        if (!t) { alert("कृपया चैप्टर का नाम लिखें!"); return; }
        promptText = `NCERT के चैप्टर "${t}" से NEET परीक्षा के लिए 10 सबसे महत्वपूर्ण और छिपी हुई लाइनें (Hidden Lines) बताएं।`;
    } else if (type === "formula") {
        const t = document.getElementById("formulaTopic").value.trim();
        if (!t) { alert("कृपया टॉपिक का नाम लिखें!"); return; }
        promptText = `टॉपिक "${t}" के सभी जरूरी NEET फॉर्मूले और मुख्य रिएक्शन एक शॉर्ट शीट के रूप में दें।`;
    }
    switchTab("chatView", document.querySelectorAll(".nav-tab")[0]);
    document.getElementById("question").value = promptText;
    askAI();
}

setupWelcome();

// --- फोटो/स्क्रीनशॉट + इंसानी आवाज़ + बीच में टोकने (Barge-in) सिस्टम ---
let selectedImageBase64 = null;
let selectedImageMime = null;

function handleImageSelect(event) {
    const file = event.target.files[0];
    if (!file) return;
    selectedImageMime = file.type;
    const reader = new FileReader();
    reader.onload = function(e) {
        selectedImageBase64 = e.target.result.split(",")[1];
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

function stopSpeaking() {
    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
    }
}

function speakHumanVoice(text) {
    stopSpeaking();
    if (!('speechSynthesis' in window)) return;

    const cleanText = text.replace(/[*#_`~•]/g, "").replace(/[\u{1F600}-\u{1F6FF}]/gu, "");
    const utterance = new SpeechSynthesisUtterance(cleanText);
    
    const voices = window.speechSynthesis.getVoices();
    const naturalVoice = voices.find(v => v.lang === "hi-IN" && !v.localService)
                      || voices.find(v => v.lang === "hi-IN" && (v.name.includes("Google") || v.name.includes("Swara") || v.name.includes("Madhur")))
                      || voices.find(v => v.lang === "en-IN" && !v.localService)
                      || voices.find(v => v.lang.includes("hi-IN"));
    
    if (naturalVoice) utterance.voice = naturalVoice;
    utterance.lang = "hi-IN";
    utterance.rate = 0.94;
    utterance.pitch = 0.88;
    window.speechSynthesis.speak(utterance);
}


if ('speechSynthesis' in window) {
    window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
}

function startVoiceInput() {
    stopSpeaking(); // दबाते ही AI तुरंत चुप हो जाएगा!
    const micBtn = document.getElementById("micBtn");
    const qInput = document.getElementById("question");
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        // अगर फोन के वेब-व्यू में माइक API बंद है, तो सीधे टाइपिंग बॉक्स और कीबोर्ड खोल देगा
        qInput.focus();
        alert("इस ऐप मोड में सीधा माइक सपोर्ट नहीं है—नीचे कीबोर्ड वाले माइक 🎙️ से बोलकर लिखें!");
        return;
    }

    try {
        const recognition = new SpeechRecognition();
        recognition.lang = "hi-IN";
        recognition.interimResults = false;

        micBtn.style.background = "#ef4444"; // लाल रंग = सुन रहा है
        qInput.placeholder = "🎙️ बोलिए, मैं सुन रहा हूँ...";

        recognition.onresult = function(event) {
            const spokenText = event.results[0][0].transcript;
            qInput.value = spokenText;
            micBtn.style.background = "#334155";
            qInput.placeholder = "लिखें, बोलें या फोटो डालें...";
            askAI(); // बोलते ही सीधे जवाब भेजेगा
        };

        recognition.onerror = function(e) {
            micBtn.style.background = "#334155";
            qInput.placeholder = "लिखें, बोलें या फोटो डालें...";
            alert("माइक चालू नहीं हो पाया (" + e.error + ")। कृपया कीबोर्ड के माइक से बोलें।");
        };

        recognition.onend = function() {
            micBtn.style.background = "#334155";
            qInput.placeholder = "लिखें, बोलें या फोटो डालें...";
        };

        recognition.start();
    } catch (err) {
        alert("माइक एरर: " + err.message);
    }
}




// --- PRO ENGINE: सुपरफास्ट स्पीड + ऑटो-फॉर्मेटिंग + 100% सटीक गणित/साइंस ---
let cachedGeminiKey = null; // चाबी को मेमोरी में सेव रखेगा ताकि बार-बार Firebase से न मांगना पड़े (2x तेज़ स्पीड!)
let chatHistoryMemory = [];

// पाठ को सुंदर और प्रोफेशनल बनाना (बड़े ऐप्स जैसा फॉर्मेटिंग)
function formatProfessionalText(rawText) {
    return rawText
        .replace(/\*\*(.*?)\*\*/g, '$1') // अनावश्यक ** हटाकर साफ रखें
        .replace(/\^2/g, '²').replace(/\^3/g, '³').replace(/\^-1/g, '⁻¹').replace(/\^-2/g, '⁻²')
        .replace(/H2O/g, 'H₂O').replace(/CO2/g, 'CO₂').replace(/O2/g, 'O₂').replace(/H2SO4/g, 'H₂SO₄')
        .trim();
}

async function getFastKey() {
    if (cachedGeminiKey) return cachedGeminiKey;
    const keyRes = await fetch(DB_URL + "/config/secret");
    const keyData = await keyRes.json();
    cachedGeminiKey = keyData.fields?.geminiKey?.stringValue || null;
    return cachedGeminiKey;
}

// ऐप खुलते ही बैकग्राउंड में चाबी तैयार रखें
getFastKey();

async function askAI() {
    stopSpeaking();
    const mode = document.getElementById('mode').value;
    const qInput = document.getElementById('question');
    const q = qInput.value.trim();

    if (!q && !selectedImageBase64) {
        alert("कृपया सवाल लिखें, बोलें या फोटो डालें!");
        return;
    }

    const displayUserText = selectedImageBase64 ? (q ? `🖼️ ${q}` : "🖼️ [फोटो से प्रश्न]") : q;
    addMessage(displayUserText, "user-msg");
    qInput.value = "";
    
    // प्रोफेशनल टाइपिंग इंडिकेटर
    const loadingMsg = addMessage("⚡ उत्तर लिख रहा हूँ...", "ai-msg");

    try {
        const key = await getFastKey();
        if (!key) { loadingMsg.innerText = "❌ कृपया Firebase में geminiKey सेव करें!"; return; }

        const p = String.fromCharCode(104,116,116,112,115,58,47,47,103,101,110,101,114,97,116,105,118,101,108,97,110,103,117,97,103,101,46,103,111,111,103,108,101,97,112,105,115,46,99,111,109,47,118,49,98,101,116,97,47,109,111,100,101,108,115,47,103,101,109,105,110,105,45,51,46,53,45,102,108,97,115,104,45,108,105,116,101,58,103,101,110,101,114,97,116,101,67,111,110,116,101,110,116,63,107,101,121,61);
        const studentName = currentUser ? currentUser : "छात्र";

        const systemInstruction = `You are a top-tier, ultra-accurate NEET & Science AI Tutor for ${studentName}.
CRITICAL RULES:
1. NEVER say Hi, Hello, or Namaste. Start directly with the answer.
2. NEVER hallucinate or give wrong facts. Verify every Physics, Chemistry, and Biology concept strictly against NCERT.
3. ALWAYS format powers and formulas properly using Unicode superscripts and subscripts (e.g., x², v², a³, 10⁻¹⁹, 10⁶, H₂O, CO₂, ΔH, →, √). NEVER use '^'.
4. Write crisp, high-value, well-structured bullet points in ${userLang}.
Mode: ${mode}`;
5. IDENTITY RULE: If anyone asks "Who made you?", "Tumhe kisne banaya hai?", or about your creator/owner, proudly reply that you are "NEET & NCERT AI Tutor", created by PRASHANT from Jaipur (Rajasthan) to help NEET and Science students succeed (powered by Google Gemini AI technology).


        const currentQuestionText = q || "इस फोटो में दिए गए प्रश्न या नोट्स को ध्यान से पढ़कर NEET के अनुसार 100% सटीक हल और सही सूत्र (घात सहित) समझाएं।";

        const requestParts = [{ text: `${systemInstruction}\n\nQuestion: ${currentQuestionText}` }];
        if (selectedImageBase64) {
            requestParts.push({
                inlineData: { mimeType: selectedImageMime, data: selectedImageBase64 }
            });
            clearImage();
        }

        const contentsPayload = [
            ...chatHistoryMemory,
            { role: "user", parts: requestParts }
        ];

        const res = await fetch(p + key, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                contents: contentsPayload,
                generationConfig: { 
                    temperature: 0.1, // लगभग शून्य गलती की गुंजाइश (100% सटीक तथ्य)
                    maxOutputTokens: 1024
                }
            })
        });

        const data = await res.json();
        if (data.error) { loadingMsg.innerText = "❌ त्रुटि: " + data.error.message; }
        else { 
            const rawAns = data.candidates[0].content.parts[0].text;
            const cleanAns = formatProfessionalText(rawAns);
            loadingMsg.innerText = cleanAns;
            saveChat(displayUserText, cleanAns);

            chatHistoryMemory.push({ role: "user", parts: [{ text: currentQuestionText }] });
            chatHistoryMemory.push({ role: "model", parts: [{ text: cleanAns }] });
            if (chatHistoryMemory.length > 4) chatHistoryMemory = chatHistoryMemory.slice(-4);
        }
    } catch (err) {
        loadingMsg.innerText = "❌ नेटवर्क समस्या: " + err.message;
    }
}
