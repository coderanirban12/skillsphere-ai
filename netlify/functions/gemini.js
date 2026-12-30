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

    const host = "generativelanguage" + ".googleapis.com";
    const fullUrl = "https://" + host + "/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + apiKey.trim();

    let data = null;
    let response = null;

    for (let attempt = 1; attempt <= 2; attempt++) {
      response = await fetch(fullUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
          generationConfig: {
            maxOutputTokens: 700,
            temperature: 0.7
          }
        }),
      });

      const rawText = await response.text();
      try {
        data = JSON.parse(rawText);
      } catch (e) {
        data = { error: "Invalid response", raw: rawText.slice(0, 120) };
      }

      if (response.ok) {
        return {
          statusCode: 200,
          headers,
          body: JSON.stringify(data),
        };
      }

      if (response.status === 503 && attempt < 2) {
        await new Promise((r) => setTimeout(r, 400));
        continue;
      }
      break;
    }

    return {
      statusCode: response ? response.status : 500,
      headers,
      body: JSON.stringify({ error: "Gemini API Error", details: data }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: err.message }),
    };
  }
};
