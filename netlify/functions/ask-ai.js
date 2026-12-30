exports.handler = async function (event) {
  // শুধুমাত্র POST রিকোয়েস্ট গ্রহণ করবে
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  try {
    const { topic, language } = JSON.parse(event.body);
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "API Key সেট করা নেই!" }),
      };
    }

    // আসল AI-কে আপনার ওয়েবসাইটের ৩টি ধাপ অনুযায়ী উত্তর দেওয়ার নির্দেশ
    const prompt = `You are a smart, helpful AI Mentor. The user asked about: "${topic}".
Provide a real, specific, and practical answer (no generic templates).
Return ONLY a valid JSON object with this exact structure (no markdown backticks):
{
  "step1_en": "Clear simple concept explanation in English (2-3 sentences)",
  "step1_bn": "সহজ বাংলায় মূল ধারণা (২-৩ বাক্য)",
  "step2_en": "Concrete real-world example or platform names in English (2-3 sentences)",
  "step2_bn": "বাস্তব উদাহরণ বা প্ল্যাটফর্মের নাম বাংলায় (২-৩ বাক্য)",
  "step3_en": "A quick practical tip or mini quiz question with answer in English",
  "step3_bn": "একটি ছোট কুইজ বা কার্যকরী টিপস বাংলায়",
  "image_keyword": "2-3 simple English keywords for searching a relevant photo (e.g., online business laptop)"
}`;

    const response = await fetch(
      `https://googleapis.com{apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );

    const data = await response.json();
    let aiText = data.candidates[0].content.parts[0].text;

    // JSON পরিষ্কার করা
    aiText = aiText.replace(/```json|```/g, "").trim();
    const parsedData = JSON.parse(aiText);

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsedData),
    };
  } catch (error) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "AI উত্তর আনতে সমস্যা হয়েছে", details: error.message }),
    };
  }
};
