// --- Settings Logic ---
const statusDiv = document.getElementById('status');
const logDiv = document.getElementById('logs');

function log(msg, type = 'info') {
  const line = document.createElement('div');
  line.className = `log-${type}`;
  line.innerText = `> ${msg}`;
  logDiv.appendChild(line);
  logDiv.scrollTop = logDiv.scrollHeight;
}

document.getElementById('save').addEventListener('click', () => {
  const key = document.getElementById('apiKey').value;
  chrome.storage.sync.set({ apiKey: key }, () => {
    statusDiv.innerText = "Saved!";
    setTimeout(() => statusDiv.innerText = "", 1500);
  });
});

chrome.storage.sync.get(['apiKey'], (items) => {
  if (items.apiKey) document.getElementById('apiKey').value = items.apiKey;
});

// --- Debug Logic ---
document.getElementById('manualTrigger').addEventListener('click', async () => {
  log("Attempting to connect to page...", 'info');
  
  try {
    // 1. Get the current active tab
    const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
    
    if (!tab) {
      log("No active tab found.", 'error');
      return;
    }

    // 2. Send message to content script
    chrome.tabs.sendMessage(tab.id, { action: "MANUAL_TRIGGER" }, (response) => {
      // Check for connection errors (e.g., content script didn't load)
      if (chrome.runtime.lastError) {
        log("Connection failed. Refresh the page.", 'error');
        log(chrome.runtime.lastError.message, 'error');
        return;
      }

      if (response && response.status === "success") {
        log(response.message, 'success');
        if(response.details) log(response.details, 'info');
      } else {
        log(response ? response.message : "Unknown error", 'error');
      }
    });
  } catch (err) {
    log(err.message, 'error');
  }
});