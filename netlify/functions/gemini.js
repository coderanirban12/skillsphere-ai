exports.handler = async function (event) {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json",
  };

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 200, headers, body: "" };
  }

  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers, body: JSON.stringify({ error: "Method Not Allowed" }) };
  }

  try {
    const body = JSON.parse(event.body || "{}");
    const promptText = body.prompt || body.topic || "";
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({ error: "GEMINI_API_KEY missing in Netlify!" }),
      };
    }

    // একটি মডেল ব্যস্ত থাকলে স্বয়ংক্রিয়ভাবে পরের মডেল থেকে উত্তর আনবে
    const models = [
      "gemini-3.5-flash-lite",
      "gemini-3.5-flash",
      "gemini-2.5-flash-lite"
    ];

    const host = "generativelanguage" + ".googleapis.com";
    let lastError = null;

    for (let i = 0; i < models.length; i++) {
      const fullUrl = "https://" + host + "/v1beta/models/" + models[i] + ":generateContent?key=" + apiKey.trim();

      const response = await fetch(fullUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
        }),
      });

      const data = await response.json();

      if (response.ok) {
        return {
          statusCode: 200,
          headers,
          body: JSON.stringify(data),
        };
      }

      lastError = data;
    }

    return {
      statusCode: 503,
      headers,
      body: JSON.stringify({ error: "All models busy, try again in 5 seconds", details: lastError }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: err.message }),
    };
  }
};
