const typingForm = document.querySelector(".typing-form");
const chatContainer = document.querySelector(".chat-list");
const suggestions = document.querySelectorAll(".suggestion");
const toggleThemeButton = document.querySelector("#theme-toggle-button");
const deleteChatButton = document.querySelector("#delete-chat-button");
const newChatButton = document.querySelector("#new-chat-button");
const deleteModal = document.querySelector("#delete-modal");
const cancelDeleteButton = document.querySelector("#cancel-delete-button");
const confirmDeleteButton = document.querySelector("#confirm-delete-button");
const authModal = document.querySelector("#auth-modal");
const authTabs = document.querySelectorAll(".auth-tab");
const authForms = document.querySelectorAll(".auth-form");
const loginForm = document.querySelector("#login-form");
const signupForm = document.querySelector("#signup-form");
const authError = document.querySelector("#auth-error");
const logoutButton = document.querySelector("#logout-button");
const typingArea = document.querySelector(".typing-area");
const userProfile = document.querySelector("#user-profile");
const profileUsername = document.querySelector("#profile-username");

// State variables
let userMessage = null;
let isResponseGenerating = false;
let messageHistory = []; // مصفوفة لتخزين الرسائل
let currentChatId = null;

// API configuration (FastAPI backend) — same origin, no port special-casing
const API_BASE = window.location.origin;

// Token helper
const getToken = () => localStorage.getItem("access_token");

// apiFetch: adds Authorization + JSON headers, throws on !ok
const apiFetch = async (url, options = {}) => {
  const token = getToken();
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const response = await fetch(url, { ...options, headers });
  let data = null;
  try { data = await response.json(); } catch { /* no body */ }
  if (!response.ok) {
    const detail = data && (data.detail || data.error || data.message);
    throw new Error(typeof detail === "string" ? detail : `Request failed (${response.status})`);
  }
  return data;
};

// api: path-based helper (all existing call sites keep working)
const api = (path, options = {}) => apiFetch(`${API_BASE}${path}`, options);

// ---- Auth ----

const getAuthUser = () => {
  try { return JSON.parse(localStorage.getItem("auth_user")); } catch { return null; }
};

const showAuthModal = () => {
  authModal.hidden = false;
  typingArea.style.display = "none";
  authError.textContent = "";
  if (userProfile) userProfile.hidden = true;
  if (newChatButton) newChatButton.hidden = true;
  if (logoutButton) logoutButton.hidden = true;
};

const showChatApp = () => {
  authModal.hidden = true;
  typingArea.style.display = "";
  const user = getAuthUser();
  if (user) document.querySelector(".subtitle").textContent = `Hello, ${user.username}`;
  if (userProfile) {
    userProfile.hidden = false;
    if (profileUsername) profileUsername.textContent = (user && user.username) || "";
  }
  if (newChatButton) newChatButton.hidden = false;
  if (logoutButton) logoutButton.hidden = false;
};

const handleLogout = () => {
  localStorage.removeItem("access_token");
  localStorage.removeItem("auth_user");
  currentChatId = null;
  messageHistory = [];
  chatContainer.innerHTML = "";
  document.body.classList.remove("hide-header");
  document.querySelector(".subtitle").textContent = "Hello, there";
  showAuthModal();
};

// Switch between Login and Sign Up tabs
authTabs.forEach(tab => {
  tab.addEventListener("click", () => {
    authTabs.forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    authForms.forEach(form => { form.hidden = form.id !== `${tab.dataset.tab}-form`; });
    authError.textContent = "";
  });
});

const handleAuthSuccess = async (data) => {
  localStorage.setItem("access_token", data.access_token);
  showChatApp();
  await loadChats(); // Load the user's existing chats
};

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  authError.textContent = "";
  const email = loginForm.querySelector("input[name=email]").value.trim();
  const password = loginForm.querySelector("input[name=password]").value;
  try {
    const data = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    await handleAuthSuccess(data);
  } catch (error) {
    authError.textContent = error.message;
  }
});

signupForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  authError.textContent = "";
  const username = signupForm.querySelector("input[name=username]").value.trim();
  const email = signupForm.querySelector("input[name=email]").value.trim();
  const password = signupForm.querySelector("input[name=password]").value;
  try {
    await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username, email, password }),
    });
    // Auto-login after successful registration
    const data = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    await handleAuthSuccess(data);
  } catch (error) {
    authError.textContent = error.message;
  }
});

logoutButton.addEventListener("click", handleLogout);

// ---- Chats ----

// Show an error bubble in the chat container
const showChatError = (message) => {
  const html = `<div class="message-content">
                  <img class="avatar" src="./assets/images/logo.png" alt="Agrichat avatar">
                  <div class="text-container">
                    <p class="text"></p>
                    <span class="timestamp"></span>
                  </div>
                </div>`;
  const div = createMessageElement(html, ["incoming", "error"], new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  div.querySelector(".text").innerText = message;
  chatContainer.appendChild(div);
  chatContainer.scrollTo(0, chatContainer.scrollHeight);
};

// Load the user's existing chats from the backend into the chat list
const loadChats = async () => {
  try {
    const chats = await api("/api/chats");
    if (!Array.isArray(chats) || chats.length === 0) return;
    // Load the most recent chat's messages
    const latest = chats[0];
    const full = await api(`/api/chats/${latest.id}`);
    currentChatId = full.id;
    chatContainer.innerHTML = "";
    document.body.classList.add("hide-header");
    full.messages.forEach(msg => {
      if (msg.role === "user") {
        const html = `<div class="message-content">
                        <img class="avatar" src="./assets/images/user.png" alt="User avatar">
                        <div class="text-container">
                          <p class="text"></p>
                          <span class="timestamp"></span>
                        </div>
                      </div>`;
        const div = createMessageElement(html, "outgoing", new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        div.querySelector(".text").innerText = msg.content;
        chatContainer.appendChild(div);
        messageHistory.push(msg.content);
      } else {
        const html = `<div class="message-content">
                        <img class="avatar" src="./assets/images/logo.png" alt="Agrichat avatar">
                        <div class="text-container">
                          <p class="text"></p>
                          <span class="timestamp"></span>
                        </div>
                      </div>
                      <span onClick="copyMessage(this)" class="icon material-symbols-rounded">content_copy</span>`;
        const div = createMessageElement(html, "incoming", new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        div.querySelector(".text").innerText = msg.content;
        chatContainer.appendChild(div);
        messageHistory.push(msg.content);
      }
    });
    chatContainer.scrollTo(0, chatContainer.scrollHeight);
  } catch (error) {
    if (error.message.includes("401") || /Not authenticated|credentials/i.test(error.message)) {
      handleLogout();
    } else {
      showChatError(error.message);
    }
  }
};

// Ensure a chat exists on the backend, creating one if needed
const ensureChat = async () => {
  if (currentChatId) return currentChatId;
  const chat = await api("/api/chats", {
    method: "POST",
    body: JSON.stringify({ title: userMessage.slice(0, 50) || "New Chat" }),
  });
  currentChatId = chat.id;
  return currentChatId;
};

// Load theme and chat data on page load
const loadDataFromLocalstorage = () => {
  const isLightMode = (localStorage.getItem("themeColor") === "light_mode");

  // Apply the stored theme
  document.body.classList.toggle("light_mode", isLightMode);
  toggleThemeButton.innerText = isLightMode ? "dark_mode" : "light_mode";

  // Update logo images based on the theme
  updateLogoImages(isLightMode);

  // Chats come from the API when authenticated; otherwise show the auth modal
  if (getToken()) {
    loadChats();
  } else {
    showAuthModal();
  }
};

// Update logo images based on the current theme
const updateLogoImages = (isLightMode) => {
  const logoDark = document.querySelector(".logo");
  const logoLight = document.querySelector(".logo_light");
  
  if (isLightMode) {
    logoDark.style.display = "none"; // Hide dark logo
    logoLight.style.display = "block"; // Show light logo
  } else {
    logoDark.style.display = "block"; // Show dark logo
    logoLight.style.display = "none"; // Hide light logo
  }
}

// Create a new message element and return it
const createMessageElement = (content, classes, timestamp = null) => {
  const div = document.createElement("div");
  const classList = Array.isArray(classes) ? classes : [classes];
  div.classList.add("message", ...classList);
  div.innerHTML = content;
  if (timestamp) {
    const timestampElement = div.querySelector(".timestamp");
    if (timestampElement) timestampElement.textContent = timestamp;
  }
  return div;
}

// Show typing effect by displaying words one by one
const showTypingEffect = (text, textElement, incomingMessageDiv) => {
  const words = text.split(' ');
  let currentWordIndex = 0;

  const typingInterval = setInterval(() => {
    // Append each word to the text element with a space
    textElement.innerText += (currentWordIndex === 0 ? '' : ' ') + words[currentWordIndex++];
    incomingMessageDiv.querySelector(".icon").classList.add("hide");

    // If all words are displayed
    if (currentWordIndex === words.length) {
      clearInterval(typingInterval);
      const timestampElement = incomingMessageDiv.querySelector(".timestamp");
      if (timestampElement && !timestampElement.textContent) {
        timestampElement.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }
      isResponseGenerating = false;
      incomingMessageDiv.querySelector(".icon").classList.remove("hide");
    }
    chatContainer.scrollTo(0, chatContainer.scrollHeight); // Scroll to the bottom
  }, 75);
}

// Fetch response from the backend based on user message
const generateAPIResponse = async (incomingMessageDiv) => {
  const textElement = incomingMessageDiv.querySelector(".text"); // Getting text element

  try {
    const chatId = await ensureChat(); // Create a chat on the backend if none exists
    // Send the user's message to the backend; the response contains the AI reply
    const data = await api(`/api/chats/${chatId}/messages`, {
      method: "POST",
      body: JSON.stringify({ content: userMessage }),
    });

    const apiResponse = data.content;
    showTypingEffect(apiResponse, textElement, incomingMessageDiv); // Show typing effect

    // تحديث سجل الرسائل بعد الحصول على الرد
    messageHistory.push(userMessage); // إضافة الرسالة الحالية
    messageHistory.push(apiResponse); // إضافة رد API
  } catch (error) { // Handle error
    isResponseGenerating = false;
    textElement.innerText = error.message;
    const timestampElement = incomingMessageDiv.querySelector(".timestamp");
    if (timestampElement && !timestampElement.textContent) {
      timestampElement.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    textElement.parentElement.closest(".message").classList.add("error");
  } finally {
    incomingMessageDiv.classList.remove("loading");
  }
}


// Show a loading animation while waiting for the API response
const showLoadingAnimation = () => {
  const html = `<div class="message-content">
                  <img class="avatar" src="./assets/images/logo.png" alt="Agrichat avatar">
                  <div class="text-container">
                    <p class="text"></p>
                    <span class="timestamp"></span>
                    <div class="typing-indicator"><span></span><span></span><span></span></div>
                  </div>
                </div>
                <span onClick="copyMessage(this)" class="icon material-symbols-rounded">content_copy</span>`;

  const incomingMessageDiv = createMessageElement(html, ["incoming", "loading"]);
  chatContainer.appendChild(incomingMessageDiv);

  chatContainer.scrollTo(0, chatContainer.scrollHeight); // Scroll to the bottom
  generateAPIResponse(incomingMessageDiv);
}

// Copy message text to the clipboard
const copyMessage = (copyButton) => {
  const messageText = copyButton.parentElement.querySelector(".text").innerText;

  navigator.clipboard.writeText(messageText);
  copyButton.innerText = "done"; // Show confirmation icon
  setTimeout(() => copyButton.innerText = "content_copy", 1000); // Revert icon after 1 second
}

// Handle sending outgoing chat messages
const handleOutgoingChat = () => {
  userMessage = typingForm.querySelector(".typing-input").value.trim() || userMessage;
  if (!userMessage || isResponseGenerating) return; // Exit if there is no message or response is generating

  isResponseGenerating = true;

  const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const html = `<div class="message-content">
                  <img class="avatar" src="./assets/images/user.png" alt="User avatar">
                  <div class="text-container">
                    <p class="text"></p>
                    <span class="timestamp"></span>
                  </div>
                </div>`;

  const outgoingMessageDiv = createMessageElement(html, "outgoing", currentTime);
  outgoingMessageDiv.querySelector(".text").innerText = userMessage;
  chatContainer.appendChild(outgoingMessageDiv);
  
  typingForm.reset(); // Clear input field
  document.body.classList.add("hide-header");
  chatContainer.scrollTo(0, chatContainer.scrollHeight); // Scroll to the bottom
  setTimeout(showLoadingAnimation, 500); // Show loading animation after a delay
}

// Toggle between light and dark themes
toggleThemeButton.addEventListener("click", () => {
  const isLightMode = document.body.classList.toggle("light_mode");
  localStorage.setItem("themeColor", isLightMode ? "light_mode" : "dark_mode");
  toggleThemeButton.innerText = isLightMode ? "dark_mode" : "light_mode";

  // Update logo images based on the new theme
  updateLogoImages(isLightMode);
});

// Show the delete confirmation modal when button is clicked
deleteChatButton.addEventListener("click", () => {
  deleteModal.hidden = false;
});

// New chat: create a fresh chat on the backend and show the empty chat
newChatButton.addEventListener("click", async () => {
  if (!getToken()) { showAuthModal(); return; }
  try {
    const chat = await api("/api/chats", {
      method: "POST",
      body: JSON.stringify({ title: "New Chat" }),
    });
    currentChatId = chat.id;
    chatContainer.innerHTML = "";
    messageHistory = [];
    document.body.classList.remove("hide-header");
  } catch (error) {
    isResponseGenerating = false;
    showChatError(error.message);
  }
});

// Cancel: hide the modal without deleting
cancelDeleteButton.addEventListener("click", () => {
  deleteModal.hidden = true;
});

// Confirm: delete the current chat on the backend and update the UI
confirmDeleteButton.addEventListener("click", async () => {
  if (currentChatId) {
    try {
      await api(`/api/chats/${currentChatId}`, { method: "DELETE" });
    } catch (error) {
      isResponseGenerating = false;
      showChatError(error.message);
      deleteModal.hidden = true;
      return;
    }
  }
  currentChatId = null;
  messageHistory = [];
  chatContainer.innerHTML = "";
  document.body.classList.remove("hide-header");
  deleteModal.hidden = true;
});

// Set userMessage and handle outgoing chat when a suggestion is clicked
suggestions.forEach(suggestion => {
  suggestion.addEventListener("click", () => {
    userMessage = suggestion.querySelector(".text").innerText;
    handleOutgoingChat();
  });
});

// Prevent default form submission and handle outgoing chat
typingForm.addEventListener("submit", (e) => {
  e.preventDefault(); 
  handleOutgoingChat();
});

// Load data on page load (theme + chats from API, or auth modal)
loadDataFromLocalstorage();

// On load: if no token, show the auth modal; otherwise show the chat app and load chats
if (!getToken()) {
  showAuthModal();
} else {
  showChatApp();
  loadChats();
}
