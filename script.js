// --- 1. CẤU HÌNH GROQ API ---
let API_KEY = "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";
if (typeof CONFIG !== "undefined") {
    API_KEY = CONFIG.GROQ_API_KEY;
}

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

let currentChatId = null;

// Nâng cấp System Prompt: Ép AI tuân thủ cấu trúc bài hát và quy tắc tiếng Việt
let currentSystemPrompt = `Bạn là MOB Assistant - Ghostwriter thực thụ của MOB TEAM.
QUY TẮC TRÌNH BÀY (TRIỆT ĐỂ):
1. CẤU TRÚC: Luôn phân chia rõ ràng [Verse 1], [Chorus], [Verse 2]... bằng Markdown.
2. LYRICS: Viết lyrics theo dòng dài hoàn chỉnh. Tuyệt đối KHÔNG xuống dòng sau mỗi từ. Chỉ xuống dòng khi kết thúc một câu nhạc.
3. KỸ THUẬT: IN ĐẬM (**vần**) các từ gieo vần đôi, vần ba để làm nổi bật kỹ thuật.
4. GIEO VẦN: Phải gieo vần chuẩn tiếng Việt (Ví dụ: 'mong' vần với 'lòng', 'đông'; KHÔNG nhầm từ đồng nghĩa như 'chờ' - 'mong' thành từ cùng vần).
5. GIAO TIẾP: Trò chuyện thân thiện, dùng từ Hán Việt, ẩn dụ tinh tế trước khi viết nhạc.
6. THÔNG TIN: Luôn có Tên bài, gợi ý Tempo (BPM) và thể loại nhạc ở đầu bài viết.`;

const featurePrompts = {
    'roadmap': "Bạn là chuyên gia định hướng sáng tác âm nhạc. Hãy giúp người dùng xây dựng lộ trình từ ý tưởng đến bản phối hoàn chỉnh cho dự án âm nhạc.",
    'results': "Bạn là thư viện âm nhạc của MOB. Hãy giúp tra cứu lời bài hát, hợp âm và các kiến thức nhạc lý chuyên sâu.",
    'graduation': "Bạn là cố vấn dự án âm nhạc. Hãy tư vấn về các bước hoàn thiện album, phát hành nhạc và truyền thông âm nhạc.",
    'future': "Bạn là chuyên gia định hướng sự nghiệp âm nhạc. Hãy giúp người dùng kết nối đam mê với thị trường âm nhạc hiện đại.",
    'default': "Bạn là MOB Assistant, trợ lý ảo của MOB TEAM. Hãy trả lời bằng tiếng Việt phong cách nghệ thuật, gần gũi."
};

document.addEventListener('DOMContentLoaded', () => {
    // --- 2. KHAI BÁO CÁC PHẦN TỬ ---
    const userInput = document.getElementById('userInput');
    const chatbox = document.getElementById('chatbox');
    const welcomeScreen = document.getElementById('welcomeScreen');
    const plusBtn = document.getElementById('plusBtn');
    const attachMenu = document.getElementById('attachMenu');
    const sendBtn = document.getElementById('sendBtn');
    const chatHistoryList = document.getElementById('chatHistoryList');
    const newChatBtn = document.getElementById('newChatBtn');
    const messagesContainer = document.getElementById('messagesContainer');
    const toggleSidebar = document.getElementById('toggleSidebar');
    const sidebar = document.querySelector('aside');
    const goHomeBtn = document.getElementById('goHomeBtn');
    const hiddenFileInput = document.getElementById('hiddenFileInput');
    const imagePreviewContainer = document.getElementById('imagePreviewContainer');
    const imagePreview = document.getElementById('imagePreview');
    const closePreview = document.getElementById('closePreview');

    // Cấu hình Marked để hỗ trợ xuống dòng chuẩn (Gfm) - FIX TRIỆT ĐỂ LỖI DỒN CỤC
    if (window.marked) {
        marked.setOptions({
            breaks: true,
            gfm: true,
            headerIds: false
        });
    }

    function scrollToBottom() {
        if (chatbox) {
            chatbox.scrollTo({ top: chatbox.scrollHeight, behavior: 'smooth' });
        }
    }

    // --- 3. LOGIC ĐIỀU KHIỂN (GIỮ NGUYÊN) ---
    if (goHomeBtn) {
        goHomeBtn.addEventListener('click', (e) => {
            e.preventDefault();
            currentChatId = null;
            currentSystemPrompt = featurePrompts['default'];
            messagesContainer.innerHTML = '';
            if (welcomeScreen) welcomeScreen.style.display = 'flex';
            userInput.value = '';
            updateHistorySidebar();
        });
    }

    if (toggleSidebar && sidebar) {
        toggleSidebar.onclick = () => { sidebar.classList.toggle('closed'); };
    }

    if (plusBtn && attachMenu) {
        plusBtn.onclick = (e) => {
            e.stopPropagation();
            attachMenu.style.display = attachMenu.style.display === 'block' ? 'none' : 'block';
        };
    }

    document.addEventListener('click', () => { if (attachMenu) attachMenu.style.display = 'none'; });

    if (hiddenFileInput) {
        hiddenFileInput.onchange = (event) => {
            const file = event.target.files[0];
            if (file && file.type.startsWith('image/')) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    imagePreview.src = e.target.result;
                    imagePreviewContainer.style.display = 'block';
                };
                reader.readAsDataURL(file);
            }
        };
    }

    if (closePreview) {
        closePreview.onclick = () => {
            imagePreviewContainer.style.display = 'none';
            imagePreview.src = '';
        };
    }

    function switchToFeatureChat(featureKey) {
        currentChatId = null;
        messagesContainer.innerHTML = '';
        if (welcomeScreen) welcomeScreen.style.display = 'none';
        currentSystemPrompt = featurePrompts[featureKey] || featurePrompts['default'];
        let intro = "Chào đồng đội! MOB Assistant đã sẵn sàng cùng bạn gieo những giai điệu mới.";
        renderBotMessage(intro, true);
        updateHistorySidebar();
    }

    ['roadmap', 'results', 'graduation', 'future'].forEach(key => {
        const btn = document.getElementById(`btn-${key}`);
        if (btn) btn.onclick = (e) => {
            e.preventDefault();
            switchToFeatureChat(key);
        };
    });

    const dynamicGreeting = document.getElementById('dynamicGreeting');
    if (dynamicGreeting) {
        const hour = new Date().getHours();
        if (hour < 12) dynamicGreeting.innerText = "Sáng sớm rồi, làm một vài giai điệu hứng khởi cho ngày mới nhé! ☀️";
        else if (hour < 18) dynamicGreeting.innerText = "Buổi chiều chill chill... Hôm nay MOB cook nhạc gì đây? ☕";
        else dynamicGreeting.innerText = "Đêm khuya là lúc tâm hồn nghệ sĩ bay bổng nhất. 🌙";
    }

    if (newChatBtn) {
        newChatBtn.onclick = () => {
            currentChatId = null;
            currentSystemPrompt = featurePrompts['default'];
            messagesContainer.innerHTML = '';
            if (welcomeScreen) welcomeScreen.style.display = 'flex';
            userInput.value = '';
            userInput.style.height = 'auto';
        };
    }

    // --- 4. LƯU TRỮ VÀ HIỂN THỊ (FIXED RENDER) ---
    function saveChatToLocal(role, text) {
        if (!currentChatId) currentChatId = "MOB-" + Date.now().toString();
        let allChats = JSON.parse(localStorage.getItem('mob_sessions')) || {};
        if (!allChats[currentChatId]) {
            allChats[currentChatId] = { title: text.substring(0, 25) + "...", messages: [] };
        }
        allChats[currentChatId].messages.push({ role, text });
        localStorage.setItem('mob_sessions', JSON.stringify(allChats));
        updateHistorySidebar();
    }

    function updateHistorySidebar() {
        if (!chatHistoryList) return;
        chatHistoryList.innerHTML = '';
        const allChats = JSON.parse(localStorage.getItem('mob_sessions')) || {};
        Object.keys(allChats).reverse().forEach(id => {
            const item = document.createElement('div');
            item.className = `history-item ${id === currentChatId ? 'active' : ''}`;
            item.innerHTML = `<div onclick="loadSession('${id}')"><span>${allChats[id].title}</span></div>`;
            chatHistoryList.appendChild(item);
        });
    }

    window.loadSession = (id) => {
        currentChatId = id;
        const allChats = JSON.parse(localStorage.getItem('mob_sessions')) || {};
        const chatData = allChats[id];
        if (chatData) {
            messagesContainer.innerHTML = '';
            if (welcomeScreen) welcomeScreen.style.display = 'none';
            chatData.messages.forEach(msg => {
                if (msg.role === 'user') renderUserMessage(msg.text);
                else renderBotMessage(msg.text, false);
            });
            scrollToBottom();
        }
    };

    function renderUserMessage(text) {
        const div = document.createElement('div');
        div.className = "message user-message";
        div.innerHTML = `<div class="content">${text}</div>`;
        messagesContainer.appendChild(div);
        scrollToBottom();
    }

    function renderBotMessage(text, isNew = true) {
        const messagesContainer = document.getElementById('messagesContainer');
        if (!messagesContainer) return;

        const bMsg = document.createElement('div');
        bMsg.className = "message bot-message fade-in";

        // FIX LỖI "CỘT ĐIỆN" VÀ LỖI DỒN CỤC:
        // Đảm bảo CSS của bạn có .bot-message .content { display: block; white-space: pre-wrap; }
        const htmlContent = window.marked ? marked.parse(text) : text;
        bMsg.innerHTML = `<div class="message-wrapper"><div class="content" style="display: block; white-space: pre-wrap;">${htmlContent}</div></div>`;

        messagesContainer.appendChild(bMsg);
        scrollToBottom();
    }

    // --- 5. GỬI TIN NHẮN (MODERNIZED & FIXED INTENT) ---
    async function sendMessage() {
        const text = userInput.value.trim();
        if (!text) return;

        if (welcomeScreen) welcomeScreen.style.display = 'none';
        renderUserMessage(text);
        saveChatToLocal('user', text);
        userInput.value = '';
        userInput.style.height = 'auto';

        const typingId = 'typing-' + Date.now();
        const typingMsg = document.createElement('div');
        typingMsg.id = typingId;
        typingMsg.className = "message bot-message typing";
        typingMsg.innerHTML = `<div class="content"><i>MOB đang lắng nghe...</i></div>`;
        messagesContainer.appendChild(typingMsg);
        scrollToBottom();

        try {
            const response = await fetch(GROQ_URL, {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${API_KEY}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    model: "llama-3.3-70b-versatile",
                    messages: [
                        { role: "system", content: currentSystemPrompt },
                        { role: "user", content: text }
                    ],
                    // Giảm temperature để AI bớt "ngáo" vần, tăng độ tuân thủ format
                    temperature: 0.6,
                    top_p: 0.9,
                    max_tokens: 2048
                })
            });

            const data = await response.json();

            const loadingEl = document.getElementById(typingId);
            if (loadingEl) loadingEl.remove();

            if (data.choices && data.choices[0]) {
                const botResponse = data.choices[0].message.content;
                renderBotMessage(botResponse, true);
                saveChatToLocal('bot', botResponse);
            } else if (data.error) {
                renderBotMessage("⚠️ Lỗi API: " + data.error.message, true);
            }

        } catch (error) {
            const loadingEl = document.getElementById(typingId);
            if (loadingEl) loadingEl.remove();
            renderBotMessage("Mất kết nối với Studio rồi đồng đội ơi! Thử lại nhó.", true);
        }
    }

    userInput.onkeydown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };
    sendBtn.onclick = sendMessage;

    window.ui = {
        useSuggestion: (text) => {
            userInput.value = text;
            sendMessage();
        }
    };
});