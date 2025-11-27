// background.js

// CONFIGURATION
const MODEL_ID = "gemini-2.0-flash"; 

const cache = {}; 

// Configure this to your deployed proxy base URL (no trailing slash), e.g.:
// https://your-domain.vercel.app
const PROXY_BASE_URL = "https://your-domain.vercel.app";

const createPrompt = (domain) => {
  return `
    You are a coupon code expert.
    Identify the online retailer for "${domain}".
    
    TASK: Generate a comprehensive list of active promotional codes for this retailer.
    
    INSTRUCTIONS:
    1. List ALL potential codes you know (e.g., "SAVE20", "WELCOME10", "SHIPFREE", "SPRING15").
    2. Do NOT limit yourself to just 3 codes. Provide 5-10 or more if possible.
    3. Include both specific codes (e.g. "BF2025") and evergreen codes (e.g. "WELCOME").
    4. OUTPUT: Return ONLY a JSON Array.
    
    Expected JSON Format:
    [
      { "code": "SAVE20", "discount": "20% off", "trust": 0.9 },
      { "code": "FREESHIP", "discount": "Free Shipping", "trust": 0.8 }
    ]

    If absolutely nothing exists, return [].
  `;
};

async function fetchCodesFromGemini(domain, apiKey) {
  // Check Cache
  if (cache[domain]) {
    console.log(`Serving ${domain} from cache.`);
    return cache[domain];
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_ID}:generateContent?key=${apiKey}`;

  const payload = {
    contents: [{ parts: [{ text: createPrompt(domain) }] }]
  };

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (data.error) {
      if (data.error.code === 429) throw new Error("Quota Limit. Wait 1 minute.");
      if (data.error.code === 404) throw new Error(`Model ${MODEL_ID} not found.`);
      throw new Error(data.error.message);
    }

    let rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    
    if (!rawText) return [];

    // Clean JSON
    const startIndex = rawText.indexOf('[');
    const endIndex = rawText.lastIndexOf(']');

    if (startIndex === -1 || endIndex === -1) {
      return [{ code: "TRY-MANUAL", discount: "AI format error", trust: 0 }];
    }

    const jsonString = rawText.substring(startIndex, endIndex + 1);
    const codes = JSON.parse(jsonString);

    if (codes.length > 0) cache[domain] = codes;

    return codes;

  } catch (error) {
    console.error("Fetch Logic Error:", error);
    throw error;
  }
}

async function fetchCodesViaProxy(domain) {
  if (cache[domain]) {
    console.log(`Serving ${domain} from cache.`);
    return cache[domain];
  }

  const url = `${PROXY_BASE_URL}/api/coupons?domain=${encodeURIComponent(domain)}`;

  try {
    const response = await fetch(url, { method: "GET" });
    const data = await response.json();

    if (data.error) {
      throw new Error(data.error);
    }

    const codes = Array.isArray(data.codes) ? data.codes : [];
    if (codes.length > 0) cache[domain] = codes;
    return codes;
  } catch (error) {
    console.error("Proxy Fetch Error:", error);
    throw error;
  }
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "FETCH_CODES") {
    const domain = new URL(request.url).hostname.replace(/^www\./, '');
    
    fetchCodesViaProxy(domain)
      .then(codes => sendResponse({ codes }))
      .catch(err => sendResponse({ error: err.message }));
      
    return true; 
  }
});