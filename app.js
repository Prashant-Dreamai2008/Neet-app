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

// Gemini 3.5 Flash Lite से जवाब लाना
async function askAI() {
    const mode = document.getElementById('mode').value;
    const qInput = document.getElementById('question');
    const q = qInput.value.trim();

    if (!q) { alert("कृपया अपना सवाल लिखें!"); return; }
    addMessage(q, "user-msg");
    qInput.value = "";
    const loadingMsg = addMessage("⏳ सोच रहा हूँ...", "ai-msg");

    try {
        const keyRes = await fetch(DB_URL + "/config/secret");
        const keyData = await keyRes.json();
        const key = keyData.fields?.geminiKey?.stringValue;
        if (!key) { loadingMsg.innerText = "❌ कृपया पहले Firebase Firestore में config -> secret -> geminiKey सेव करें!"; return; }

        const p = String.fromCharCode(104,116,116,112,115,58,47,47,103,101,110,101,114,97,116,105,118,101,108,97,110,103,117,97,103,101,46,103,111,111,103,108,101,97,112,105,115,46,99,111,109,47,118,49,98,101,116,97,47,109,111,100,101,108,115,47,103,101,109,105,110,105,45,51,46,53,45,102,108,97,115,104,45,108,105,116,101,58,103,101,110,101,114,97,116,101,67,111,110,116,101,110,116,63,107,101,121,61);
        const studentName = currentUser ? currentUser : "छात्र";

        const res = await fetch(p + key, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                contents: [{ parts: [{ text: `तुम एक आधुनिक और प्रोफेशनल NEET AI Mentor हो। छात्र का नाम ${studentName} है। मांग: ${mode}। सवाल: ${q}। सीधे और सटीक पॉइंट्स में ${userLang} भाषा में जवाब दो। कभी भी 'बेटा' या 'बच्चे' जैसे शब्दों का इस्तेमाल मत करना, छात्र से सम्मानजनक और दोस्ताना प्रोफेशनल लहजे में बात करो।` }] }]
            })
        });
        const data = await res.json();
        if (data.error) { loadingMsg.innerText = "❌ गलती: " + data.error.message; }
        else { 
            const ans = data.candidates[0].content.parts[0].text;
            loadingMsg.innerText = ans;
            saveChat(q, ans);
        }
    } catch (err) {
        loadingMsg.innerText = "❌ समस्या: " + err.message;
    }
}
