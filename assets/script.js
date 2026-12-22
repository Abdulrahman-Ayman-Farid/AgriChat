const typingForm = document.querySelector(".typing-form");
const chatContainer = document.querySelector(".chat-list");
const suggestions = document.querySelectorAll(".suggestion");
const toggleThemeButton = document.querySelector("#theme-toggle-button");
const deleteChatButton = document.querySelector("#delete-chat-button");
const newChatButton = document.querySelector("#new-chat-button");
const deleteModal = document.querySelector("#delete-modal");
const cancelDeleteButton = document.querySelector("#cancel-delete-button");
const confirmDeleteButton = document.querySelector("#confirm-delete-button");

// State variables
let userMessage = null;
let isResponseGenerating = false;
let messageHistory = []; // مصفوفة لتخزين الرسائل

// API configuration
const API_KEY = "AIzaSyBQVJNOfm8f3sp_tEEjrbSIW-FC4aibJKM"; // Your API key here
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${API_KEY}`;

// Load theme and chat data from local storage on page load
const loadDataFromLocalstorage = () => {
  const savedChats = localStorage.getItem("saved-chats");
  const isLightMode = (localStorage.getItem("themeColor") === "light_mode");

  // Apply the stored theme
  document.body.classList.toggle("light_mode", isLightMode);
  toggleThemeButton.innerText = isLightMode ? "dark_mode" : "light_mode";

  // Update logo images based on the theme
  updateLogoImages(isLightMode);

  // Restore saved chats or clear the chat container
  chatContainer.innerHTML = savedChats || '';
  document.body.classList.toggle("hide-header", savedChats);

  chatContainer.scrollTo(0, chatContainer.scrollHeight); // Scroll to the bottom
}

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
      localStorage.setItem("saved-chats", chatContainer.innerHTML); // Save chats to local storage
    }
    chatContainer.scrollTo(0, chatContainer.scrollHeight); // Scroll to the bottom
  }, 75);
}

// Fetch response from the API based on user message
const generateAPIResponse = async (incomingMessageDiv) => {
  const textElement = incomingMessageDiv.querySelector(".text"); // Getting text element

  // بروميت مخصص للتنبؤات الزراعية المتعلقة بالجفاف والفيضانات ورطوبة التربة
  const farmingPrompt = "You are AgriChat, an advanced agricultural assistant. Your expertise lies in analyzing extensive climate data to provide accurate predictions and recommendations regarding climate impacts on agriculture, specifically concerning droughts, floods, and soil moisture levels. You should respond as if you're thoughtfully considering the data, offering deep insights and logical conclusions. Always provide detailed analysis and precise predictions, reflecting a careful assessment of the risks involved. Respond in both Arabic and English in a friendly, informative manner.";

    
    
  // دمج الرسائل السابقة مع الرسالة الحالية
  const history = messageHistory.map(msg => `User: ${msg}`).join("\n");
  const userPrompt = `${farmingPrompt}\nPrevious Messages:\n${history}\nUser Question: ${userMessage}`;

  try {
    // Send a POST request to the API with the user's message
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ 
        contents: [{ 
          role: "user", 
          parts: [{ text: userPrompt }] 
        }] 
      }),
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error.message);

    // Get the API response text and remove asterisks from it
    const apiResponse = data?.candidates[0].content.parts[0].text.replace(/\*\*(.*?)\*\*/g, '$1');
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

// Delete all chats from local storage when button is clicked
// Show the delete confirmation modal when button is clicked
deleteChatButton.addEventListener("click", () => {
  deleteModal.hidden = false;
});

// New chat: clear chats, history and local storage, then reload data
newChatButton.addEventListener("click", () => {
  chatContainer.innerHTML = "";
  messageHistory = []; // Reset message history
  localStorage.removeItem("saved-chats");
  loadDataFromLocalstorage();
  deleteModal.hidden = true;
});

// Cancel: hide the modal without deleting
cancelDeleteButton.addEventListener("click", () => {
  deleteModal.hidden = true;
});

// Confirm: delete all chats and hide the modal
confirmDeleteButton.addEventListener("click", () => {
  localStorage.removeItem("saved-chats");
  messageHistory = []; // Reset message history
  deleteModal.hidden = true;
  loadDataFromLocalstorage();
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

// Load data from local storage on page load
loadDataFromLocalstorage();
