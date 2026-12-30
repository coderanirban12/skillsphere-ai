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
    const topic = body.topic || body.prompt || body.query || "";

    if (!topic) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: "No topic provided" }) };
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return { statusCode: 500, headers, body: JSON.stringify({ error: "GEMINI_API_KEY missing in Netlify" }) };
    }

    const systemPrompt = `You are a smart, practical AI Mentor for SkillSphere AI. The user asked about: "${topic}".
Give a real, accurate, and helpful answer (never use generic placeholder templates).
Return ONLY a raw JSON object (no markdown formatting or backticks) with these exact keys:
{
  "step1_en": "Clear simple concept explanation in English (2-3 sentences)",
  "step1_bn": "সহজ বাংলায় মূল ধারণা (২-৩ বাক্য)",
  "step2_en": "Real-world example, specific platforms, or actionable steps in English (2-3 sentences)",
  "step2_bn": "বাস্তব উদাহরণ বা নির্দিষ্ট প্ল্যাটফর্মের নাম বাংলায় (২-৩ বাক্য)",
  "step3_en": "A practical tip or mini quiz question with answer in English",
  "step3_bn": "একটি ছোট কুইজ বা কার্যকরী টিপস বাংলায়",
  "image_keyword": "2-3 simple English keywords for searching a relevant photo"
}`;

    const apiUrl = `https://googleapis.com{apiKey}`;

    const response = await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: systemPrompt }] }],
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return {
        statusCode: response.status,
        headers,
        body: JSON.stringify({ error: "Gemini API Error", details: data }),
      };
    }

    let rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    rawText = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();

    const parsed = JSON.parse(rawText);

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        ...parsed,
        text: rawText,
        reply: parsed.step1_en,
      }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: "Server Error", message: err.message }),
    };
  }
};
