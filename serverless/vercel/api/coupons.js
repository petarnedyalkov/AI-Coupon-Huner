export default async function handler(req, res) {
  // Basic CORS for extension requests
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { domain } = req.query || {};
  if (!domain || typeof domain !== 'string') {
    return res.status(400).json({ error: 'Missing domain' });
  }

  const MODEL_ID = 'gemini-2.0-flash';
  const prompt = `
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
  `.trim();

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Server not configured (missing GEMINI_API_KEY)' });
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_ID}:generateContent?key=${apiKey}`;
  const payload = { contents: [{ parts: [{ text: prompt }] }] };

  try {
    const upstream = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await upstream.json();

    if (data.error) {
      const msg = data.error.message || 'Upstream error';
      const code = data.error.code || 500;
      return res.status(code).json({ error: msg });
    }

    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const start = rawText.indexOf('[');
    const end = rawText.lastIndexOf(']');
    const jsonString = start !== -1 && end !== -1 ? rawText.substring(start, end + 1) : '[]';

    let codes = [];
    try {
      codes = JSON.parse(jsonString);
    } catch {
      codes = [];
    }

    return res.status(200).json({ codes });
  } catch (e) {
    return res.status(500).json({ error: 'Proxy error' });
  }
}


