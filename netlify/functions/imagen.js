exports.handler = async function (event) {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  try {
    const { prompt, aspectRatio } = JSON.parse(event.body || '{}');
    const hfKey = process.env.HF_API_KEY;

    if (!hfKey) {
      return { statusCode: 500, body: JSON.stringify({ error: 'HF_API_KEY missing' }) };
    }

    let width = 768, height = 768;
    if (aspectRatio === '16:9') { width = 1024; height = 576; }
    if (aspectRatio === '9:16') { width = 576; height = 1024; }

    const response = await fetch(
      'https://huggingface.co',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${hfKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          inputs: `${prompt}, cinematic lighting, ultra detailed, high quality, no text watermark`,
          parameters: { width, height },
        }),
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      return { statusCode: response.status, body: JSON.stringify({ error: errText }) };
    }

    const arrayBuffer = await response.arrayBuffer();
    const base64Image = Buffer.from(arrayBuffer).toString('base64');

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageUrl: `data:image/jpeg;base64,${base64Image}` }),
    };
  } catch (error) {
    return { statusCode: 500, body: JSON.stringify({ error: error.message }) };
  }
};
