// content.js
console.log("✅ AI Coupon Hunter: Baldini/Shopify Fix Loaded");

let observer = null;
let isScanning = false;

// --- 1. HELPER FUNCTIONS ---

function findApplyButtonElement(input) {
  let context = input.parentElement;
  let attempts = 0;
  const applyKeywords = ['apply', 'redeem', 'submit', 'arrow', 'enter', 'ok'];
  
  while (context && attempts < 4) {
    const buttons = context.querySelectorAll('button, input[type="submit"], div[role="button"], span[role="button"]');
    for (let btn of buttons) {
      if (btn.offsetWidth > 300) continue; 
      const text = (btn.innerText || btn.value || '').toLowerCase();
      if (text.includes('calc') || text.includes('estimate')) continue;
      if (applyKeywords.some(k => text.includes(k))) return btn;
    }
    context = context.parentElement;
    attempts++;
  }
  return null;
}

function getLabelText(input) {
  let text = '';
  if (input.id) {
    const label = document.querySelector(`label[for="${input.id}"]`);
    if (label) text += label.innerText;
  }
  const parentLabel = input.closest('label');
  if (parentLabel) text += parentLabel.innerText;
  const aria = input.getAttribute('aria-label') || input.getAttribute('aria-labelledby') && document.getElementById(input.getAttribute('aria-labelledby'))?.innerText;
  if (aria) text += aria;
  
  return text.toLowerCase();
}

function findPromoInput() {
  const inputs = document.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"])');
  
  for (let input of inputs) {
    if (input.nextSibling && input.nextSibling.className === 'ai-coupon-btn') continue;

    // --- TECHNICAL CHECKS ---
    if (input.type === 'password') continue;
    // Check autocomplete for explicit payment fields
    const autocomplete = (input.getAttribute('autocomplete') || '').toLowerCase();
    if (autocomplete.includes('cc-') || autocomplete.includes('cvc') || autocomplete.includes('cvv')) continue;

    // --- TEXT ANALYSIS ---
    const attributes = (input.id + ' ' + input.name + ' ' + input.placeholder + ' ' + input.className).toLowerCase();
    const labelText = getLabelText(input);
    const fullContext = attributes + ' ' + labelText;

    // 1. Positive Keywords (Added 'reductions' for Shopify/Baldini)
    const hasPromoKeyword = 
      fullContext.includes('code') || 
      fullContext.includes('promo') || 
      fullContext.includes('coupon') || 
      fullContext.includes('discount') || 
      fullContext.includes('voucher') ||
      fullContext.includes('gift card') ||
      fullContext.includes('reductions'); // <--- NEW

    if (!hasPromoKeyword) continue;

    // 2. Negative Keywords (REMOVED generic "card", added specific "card number")
    const negativeKeywords = [
      'cvv', 'cvc', 'cvn', 'security', 'verification', 
      'card number', 'card #', 'credit card', 'debit', // <--- CHANGED
      'exp', 'date', 'csc',
      'partner', 'dealer', 'affiliate', 
      'zip', 'postal', 'search', 'query', 'phone', 'mobile', 'fax', 'email', 'name', 'city', 'state', 'address'
    ];

    // Exception: If it says "Gift Card", we allow it even if it might look like a card field
    const isGiftCard = fullContext.includes('gift card');
    
    if (!isGiftCard && negativeKeywords.some(neg => fullContext.includes(neg))) continue;

    // --- VISIBILITY CHECK ---
    if (input.offsetParent !== null) {
      return input;
    }
  }
  return null;
}

// --- 2. UI BUILDER ---

function showUI(input, codes) {
  if (input.parentElement.querySelector('.ai-coupon-btn')) return;

  const btn = document.createElement('button');
  btn.className = 'ai-coupon-btn';
  btn.innerText = `✨ ${codes.length} Codes`;
  
  btn.style.cssText = `
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    color: white; border: none; padding: 6px 14px; margin-left: 8px;
    border-radius: 20px; cursor: pointer; font-weight: bold; font-size: 13px;
    box-shadow: 0 4px 6px rgba(0,0,0,0.1); transition: all 0.2s;
    display: inline-block; vertical-align: middle; white-space: nowrap;
    z-index: 1000;
  `;

  btn.onmouseover = () => { btn.style.transform = "scale(1.05)"; btn.style.boxShadow = "0 6px 12px rgba(0,0,0,0.2)"; };
  btn.onmouseout = () => { btn.style.transform = "scale(1)"; btn.style.boxShadow = "0 4px 6px rgba(0,0,0,0.1)"; };

  btn.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation(); 
    toggleDropdown(btn, input, codes);
  };
  
  input.parentElement.insertBefore(btn, input.nextSibling);
}

function toggleDropdown(btn, input, codes) {
  const existing = document.getElementById('ai-coupon-dropdown');
  if (existing) {
    existing.remove();
    return;
  }

  const rect = btn.getBoundingClientRect();
  const scrollTop = window.scrollY || document.documentElement.scrollTop;
  const scrollLeft = window.scrollX || document.documentElement.scrollLeft;

  const list = document.createElement('div');
  list.id = 'ai-coupon-dropdown';
  
  list.style.cssText = `
    position: absolute;
    top: ${rect.bottom + scrollTop + 5}px;
    left: ${rect.left + scrollLeft}px;
    background: white; 
    border: 1px solid #e0e0e0;
    box-shadow: 0 15px 35px rgba(0,0,0,0.25);
    z-index: 2147483647; 
    min-width: 280px;
    border-radius: 12px; 
    overflow: hidden;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    animation: fadeIn 0.2s ease-out;
  `;

  const header = document.createElement('div');
  header.style.cssText = "background: #f8f9fa; padding: 10px; border-bottom: 1px solid #eee; color: #666; font-size: 12px; font-weight: 600; text-align: center;";
  header.innerText = "👇 Click a code to auto-apply";
  list.appendChild(header);

  codes.forEach(c => {
    const item = document.createElement('div');
    item.style.cssText = "padding: 12px 15px; border-bottom: 1px solid #f0f0f0; cursor: pointer; transition: background 0.1s; display: flex; justify-content: space-between; align-items: center;";
    
    item.innerHTML = `
      <div>
        <div style="color:#2c3e50; font-weight:bold; font-size:14px;">${c.code}</div>
        <div style="color:#888; font-size:11px; margin-top:2px;">${c.discount}</div>
      </div>
      <div style="background:#e8f5e9; color:#2e7d32; padding:2px 8px; border-radius:10px; font-size:10px; font-weight:bold;">APPLY</div>
    `;

    item.onmouseenter = () => item.style.backgroundColor = "#f0f7ff";
    item.onmouseleave = () => item.style.backgroundColor = "white";

    item.onclick = (e) => {
      e.stopPropagation();
      input.focus();
      input.value = c.code;
      const eventTypes = ['input', 'change', 'keydown', 'keyup', 'blur'];
      eventTypes.forEach(type => input.dispatchEvent(new Event(type, { bubbles: true })));
      list.remove();

      const applyBtn = findApplyButtonElement(input);
      if (applyBtn) {
        const originalText = applyBtn.innerText;
        applyBtn.innerText = "⚡ Applying...";
        setTimeout(() => {
          applyBtn.click();
          setTimeout(() => applyBtn.innerText = originalText, 1000);
        }, 200);
      }
    };
    list.appendChild(item);
  });
  
  document.body.appendChild(list);

  const closeHandler = (e) => {
    if (!list.contains(e.target) && e.target !== btn) {
      list.remove();
      document.removeEventListener('click', closeHandler);
    }
  };
  setTimeout(() => document.addEventListener('click', closeHandler), 100);
}

// --- 3. MAIN RUNNER ---

async function runDetection() {
  if (isScanning) return;
  isScanning = true;

  const input = findPromoInput();
  if (input) {
    if (observer) observer.disconnect();
    
    if (!input.dataset.hasAiCoupon) {
      input.dataset.hasAiCoupon = "true";
      try {
        const response = await new Promise((resolve) => {
          chrome.runtime.sendMessage({ action: "FETCH_CODES", url: window.location.href }, resolve);
        });
        if (response.codes && response.codes.length > 0) {
          showUI(input, response.codes);
        }
      } catch (e) {
        console.log("AI Coupon Error:", e);
      }
    }
  }
  isScanning = false;
}

observer = new MutationObserver((mutations) => {
  let shouldScan = false;
  for (const m of mutations) {
    if (m.addedNodes.length > 0) {
      shouldScan = true; 
      break;
    }
  }
  if (shouldScan) runDetection();
});

observer.observe(document.body, { childList: true, subtree: true });

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "MANUAL_TRIGGER") {
    runDetection().then(() => sendResponse({ status: "success" }));
  }
  return true;
});

runDetection();