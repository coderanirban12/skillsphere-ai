exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  try {
    const { prompt, aspectRatio, referenceImageBase64 } = JSON.parse(event.body);
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "GEMINI_API_KEY is missing in Netlify." })
      };
    }

    // ১. ইউজার রেফারেন্স ছবি আপলোড করলে (Image-to-Image)
    if (referenceImageBase64) {
      const base64Data = referenceImageBase64.split(",")[1];
      const mimeType = referenceImageBase64.split(";")[0].split(":")[1] || "image/jpeg";

      const geminiImgUrl = ["https://", "googleapis.com", "/v1beta/models/gemini-2.5-flash-image:generateContent?key="].join("") + apiKey;
      const res = await fetch(geminiImgUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: "Transform or edit this image based on the user's instruction: " + prompt },
              { inline_data: { mime_type: mimeType, data: base64Data } }
            ]
          }]
        })
      });

      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const imgPart = parts.find(p => p.inlineData || p.inline_data);

      if (imgPart) {
        const b64 = imgPart.inlineData ? imgPart.inlineData.data : imgPart.inline_data.data;
        const mType = imgPart.inlineData ? imgPart.inlineData.mimeType : imgPart.inline_data.mime_type;
        return {
          statusCode: 200,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageUrl: `data:${mType};base64,${b64}` })
        };
      }
    }

    // ২. সাধারণ টেক্সট প্রম্পট থেকে ছবি তৈরি (Text-to-Image)
    const imagenUrl = ["https://", "googleapis.com", "/v1beta/models/imagen-3.0-generate-002:predict?key="].join("") + apiKey;
    const response = await fetch(imagenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        instances: [{ prompt: prompt }],
        parameters: {
          sampleCount: 1,
          aspectRatio: aspectRatio || "1:1"
        }
      })
    });

    const data = await response.json();

    if (data.predictions && data.predictions[0] && data.predictions[0].bytesBase64Encoded) {
      const base64Img = "data:image/jpeg;base64," + data.predictions[0].bytesBase64Encoded;
      return {
        statusCode: 200,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl: base64Img })
      };
    } else {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: data.error ? data.error.message : "Could not generate image." })
      };
    }
  } catch (error) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: error.message })
    };
  }
};
