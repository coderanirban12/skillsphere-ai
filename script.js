let currentLang = 'en';
let uploadedImage = null;
let generatedScenes = [];

function toggleTheme() {
  document.body.classList.toggle('dark-mode');
  const isDark = document.body.classList.contains('dark-mode');
  document.getElementById('theme-btn').innerText = isDark ? '☀️ Light' : '🌙 Dark';
}

function switchTab(tabName, btnElement) {
  document.querySelectorAll('.tool-section').forEach(sec => sec.style.display = 'none');
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
  document.getElementById('section-' + tabName).style.display = 'block';
  btnElement.classList.add('active');
}

function toggleLanguage() {
  currentLang = currentLang === 'en' ? 'bn' : 'en';
  const langBtn = document.getElementById('lang-btn');
  
  if (currentLang === 'bn') {
    langBtn.innerText = '🇺🇸 English';
    document.getElementById('hero-title').innerText = 'এআই দিয়ে যেকোনো স্কিল শিখুন ও কনটেন্ট বানান';
    document.getElementById('hero-subtitle').innerText = 'এআই মেন্টর, ফ্রি এআই ছবি, ফটো এডিটর এবং এক ক্লিকে শর্টস ভিডিও মেকার—সবার জন্য সম্পূর্ণ ফ্রি।';
    document.getElementById('tab-mentor').innerText = '🧠 এআই স্কিল মেন্টর';
    document.getElementById('tab-autovid').innerText = '⚡ অটো শর্টস ভিডিও মেকার';
    document.getElementById('tab-img').innerText = '🎨 ফ্রি এআই ছবি তৈরি';
    document.getElementById('tab-edit').innerText = '✂️ ফটো এডিটর';
    document.getElementById('cat1-title').innerText = 'এআই ও প্রোডাক্টিভিটি';
    document.getElementById('cat1-desc').innerText = 'স্মার্ট এআই ব্যবহার করে ১০ গুণ দ্রুত কাজ করুন';
    document.getElementById('cat2-title').innerText = 'গ্লোবাল ইংরেজি';
    document.getElementById('cat2-desc').innerText = 'আন্তর্জাতিক চাকরি ও ফ্রিল্যান্সিংয়ের ইংরেজি শিখুন';
    document.getElementById('cat3-title').innerText = 'ক্যারিয়ার ও রিমোট জব';
    document.getElementById('cat3-desc').innerText = 'সিভি তৈরি, ফ্রিল্যান্সিং ও ইন্টারভিউ প্রস্তুতি';
    document.getElementById('cat4-title').innerText = 'টেক ও প্রোগ্রামিং';
    document.getElementById('cat4-desc').innerText = 'একদম শুরু থেকে প্র্যাকটিক্যাল কোডিং শিখুন';
    document.getElementById('mentor-heading').innerText = 'স্মার্ট ৩-ধাপের এআই মেন্টর (ব্যাখ্যা + উদাহরণ + কুইজ)';
    document.getElementById('ask-btn').innerText = 'শিখুন ✨';
  } else {
    langBtn.innerText = '🇧🇩 বাংলা';
    document.getElementById('hero-title').innerText = 'Master Any Skill & Create Content with AI';
    document.getElementById('hero-subtitle').innerText = 'Learn AI, Global English, Coding, generate AI images, edit photos & auto-create Shorts videos—100% free for everyone.';
    document.getElementById('tab-mentor').innerText = '🧠 AI Skill Mentor';
    document.getElementById('tab-autovid').innerText = '⚡ Auto Shorts Video Maker';
    document.getElementById('tab-img').innerText = '🎨 Free AI Image Creator';
    document.getElementById('tab-edit').innerText = '✂️ Photo Editor';
    document.getElementById('cat1-title').innerText = 'AI & Productivity';
    document.getElementById('cat1-desc').innerText = 'Work 10x faster using smart AI workflows';
    document.getElementById('cat2-title').innerText = 'Global English';
    document.getElementById('cat2-desc').innerText = 'Speak and write confidently for global jobs';
    document.getElementById('cat3-title').innerText = 'Career & Remote Work';
    document.getElementById('cat3-desc').innerText = 'CV building, freelancing & interview prep';
    document.getElementById('cat4-title').innerText = 'Tech & Coding';
    document.getElementById('cat4-desc').innerText = 'Learn programming from scratch practically';
    document.getElementById('mentor-heading').innerText = 'Smart 3-Step AI Mentor (Concept + Example + Quiz)';
    document.getElementById('ask-btn').innerText = 'Teach Me ✨';
  }
}

async function callGeminiAPI(promptText) {
  const response = await fetch('/.netlify/functions/gemini', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: promptText })
  });
  return await response.json();
}

function selectTopic(topicText) {
  document.getElementById('topic-input').value = topicText;
  askSmartMentor();
}

function handleEnter(event) {
  if (event.key === 'Enter') askSmartMentor();
}

function formatCleanText(rawText) {
  return rawText
    .replace(/### (.*)/g, '<h3>$1</h3>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');
}

async function askSmartMentor() {
  const topic = document.getElementById('topic-input').value.trim();
  if (!topic) return;

  const loader = document.getElementById('loading-spinner');
  const outputCard = document.getElementById('ai-output');
  loader.style.display = 'block';
  outputCard.style.display = 'none';

  const languageInstruction = currentLang === 'bn' 
    ? "সম্পূর্ণ উত্তরটি সহজ ও প্রাঞ্জল বাংলা ভাষায় দাও।" 
    : "Provide the entire response in clear, simple, international English.";

  const systemPrompt = `You are a world-class Global Skill Mentor. ${languageInstruction}
Teach the user about: "${topic}" using this exact 3-step structure:
### 1. 💡 Simple Concept
(Clear explanation in 3-4 lines)
### 2. 🌍 Real-World Example
(Practical everyday or professional example)
### 3. 🎯 Quick Challenge / Quiz
(1 multiple-choice question with the correct answer at the bottom)`;

  try {
    const data = await callGeminiAPI(systemPrompt);
    loader.style.display = 'none';
    if (!data) return;

    outputCard.style.display = 'block';
    if (data.candidates && data.candidates[0] && data.candidates[0].content.parts[0].text) {
      outputCard.innerHTML = formatCleanText(data.candidates[0].content.parts[0].text);
    } else if (data.error) {
      outputCard.innerText = '❌ API Error: ' + data.error.message;
    }
  } catch (error) {
    loader.style.display = 'none';
    outputCard.style.display = 'block';
    outputCard.innerText = '❌ Network Error: ' + error.message;
  }
}

function buildPollinationsUrl(prompt, width, height) {
  const host = 'image.pollinations.ai';
  const encoded = encodeURIComponent(prompt);
  const seed = Math.floor(Math.random() * 99999);
  return 'https://' + host + '/prompt/' + encoded + '?width=' + width + '&height=' + height + '&seed=' + seed + '&nologo=true';
}

async function createAutoShorts() {
  const topic = document.getElementById('shorts-topic-input').value.trim();
  const voiceLang = document.getElementById('voice-lang').value;
  if (!topic) {
    alert('Please enter a video topic first!');
    return;
  }

  const statusBox = document.getElementById('auto-status');
  const statusText = document.getElementById('status-text');
  const progressFill = document.getElementById('progress-fill');
  const studio = document.getElementById('shorts-studio');

  statusBox.style.display = 'block';
  studio.style.display = 'none';
  progressFill.style.width = '25%';
  statusText.innerText = '⏳ Step 1/3: AI is writing 3 viral scenes...';

  const scriptLang = voiceLang === 'bn-BD' ? 'Bengali (বাংলা)' : 'English';

  const safePrompt = `Understand the user's topic: "${topic}".
Write a 3-scene short video script about this topic.
Write exactly 3 lines. Each line must follow this exact format:
Spoken subtitle in ${scriptLang} (max 12 words) ||| Generic symbolic English visual scene description for AI background art (cinematic, 4k)
Do not add numbers, bullets, or extra text. Just 3 lines separated by |||.`;

  try {
    const data = await callGeminiAPI(safePrompt);
    if (!data || !data.candidates) {
      statusBox.style.display = 'none';
      if (data && data.error) alert('API Error: ' + data.error.message);
      return;
    }

    const rawText = data.candidates[0].content.parts[0].text.trim();
    const lines = rawText.split('\n').filter(line => line.includes('|||')).slice(0, 3);

    if (lines.length === 0) {
      throw new Error('Could not format scenes properly. Please click Generate Video again.');
    }

    progressFill.style.width = '60%';
    statusText.innerText = '🎨 Step 2/3: AI is painting 3 vertical scenes...';

    generatedScenes = [];
    const scenesListDiv = document.getElementById('scenes-list');
    scenesListDiv.innerHTML = '';

    for (let i = 0; i < lines.length; i++) {
      const parts = lines[i].split('|||');
      const subtitle = parts[0].trim();
      const imagePrompt = parts[1] ? parts[1].trim() : 'cinematic dramatic background 4k';

      const imgUrl = buildPollinationsUrl(imagePrompt, 540, 960);
      const imgObj = await loadImageAsync(imgUrl);

      generatedScenes.push({
        subtitle: subtitle,
        imagePrompt: imagePrompt,
        img: imgObj
      });

      scenesListDiv.innerHTML += `
        <div class="scene-item">
          <strong>Scene ${i + 1}:</strong>
          <p style="margin-bottom: 8px;">${subtitle}</p>
          <label style="font-size: 12px; color: #10b981; cursor: pointer; font-weight: bold;">
            📁 Change Photo: <input type="file" accept="image/*" style="font-size: 11px;" onchange="replaceSceneImage(${i}, event)">
          </label>
        </div>
      `;
    }

    progressFill.style.width = '100%';
    statusText.innerText = '✅ Step 3/3: Video Ready!';
    
    setTimeout(() => {
      statusBox.style.display = 'none';
      studio.style.display = 'grid';
      drawSceneOnCanvas(0, 1.0);
    }, 500);

  } catch (error) {
    statusBox.style.display = 'none';
    alert('Error: ' + error.message);
  }
}

function replaceSceneImage(sceneIndex, event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const customImg = new Image();
    customImg.onload = () => {
      generatedScenes[sceneIndex].img = customImg;
      drawSceneOnCanvas(sceneIndex, 1.0);
      alert('Scene ' + (sceneIndex + 1) + ' photo updated!');
    };
    customImg.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function loadImageAsync(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      const fallbackCanvas = document.createElement('canvas');
      fallbackCanvas.width = 540;
      fallbackCanvas.height = 960;
      const fctx = fallbackCanvas.getContext('2d');
      const grad = fctx.createLinearGradient(0, 0, 540, 960);
      grad.addColorStop(0, '#1e3a8a');
      grad.addColorStop(1, '#0f172a');
      fctx.fillStyle = grad;
      fctx.fillRect(0, 0, 540, 960);
      resolve(fallbackCanvas);
    };
    img.src = url;
  });
}

function drawSceneOnCanvas(sceneIndex, zoomScale) {
  const canvas = document.getElementById('shorts-canvas');
  const ctx = canvas.getContext('2d');
  const scene = generatedScenes[sceneIndex];
  if (!scene) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const w = canvas.width * zoomScale;
  const h = canvas.height * zoomScale;
  const offsetX = (canvas.width - w) / 2;
  const offsetY = (canvas.height - h) / 2;
  ctx.drawImage(scene.img, offsetX, offsetY, w, h);

  const gradient = ctx.createLinearGradient(0, 550, 0, 960);
  gradient.addColorStop(0, 'rgba(0,0,0,0)');
  gradient.addColorStop(1, 'rgba(0,0,0,0.88)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 550, canvas.width, 410);

  ctx.font = 'bold 34px sans-serif';
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 6;
  ctx.textAlign = 'center';

  const words = scene.subtitle.split(' ');
  let lines = [];
  let currentLine = '';

  for (let word of words) {
    let testLine = currentLine + word + ' ';
    if (ctx.measureText(testLine).width > 460 && currentLine !== '') {
      lines.push(currentLine.trim());
      currentLine = word + ' ';
    } else {
      currentLine = testLine;
    }
  }
  lines.push(currentLine.trim());

  let startY = 760 - (lines.length * 20);
  lines.forEach((line, idx) => {
    const yPos = startY + (idx * 44);
    ctx.strokeText(line, canvas.width / 2, yPos);
    ctx.fillText(line, canvas.width / 2, yPos);
  });

  ctx.font = 'bold 18px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText('SkillSphere AI', canvas.width / 2, 50);
}

function playPreviewWithVoice() {
  if (generatedScenes.length === 0) return;
  const voiceLang = document.getElementById('voice-lang').value;
  window.speechSynthesis.cancel();

  let currentScene = 0;

  function playNextScene() {
    if (currentScene >= generatedScenes.length) return;

    const scene = generatedScenes[currentScene];
    let scale = 1.0;

    const animInterval = setInterval(() => {
      scale += 0.002;
      drawSceneOnCanvas(currentScene, scale);
    }, 30);

    const utterance = new SpeechSynthesisUtterance(scene.subtitle);
    utterance.lang = voiceLang;
    utterance.rate = 0.95;

    utterance.onend = () => {
      clearInterval(animInterval);
      currentScene++;
      playNextScene();
    };

    window.speechSynthesis.speak(utterance);
  }

  playNextScene();
}

function exportAutoShortsVideo() {
  if (generatedScenes.length === 0) return;
  const canvas = document.getElementById('shorts-canvas');
  const exportBtn = document.getElementById('export-shorts-btn');

  exportBtn.innerText = '⏺️ Rendering Video (9s)...';
  exportBtn.disabled = true;

  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
  const chunks = [];

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  recorder.onstop = () => {
    const blob = new Blob(chunks, { type: 'video/webm' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'SkillSphere-Auto-Shorts.webm';
    a.click();
    exportBtn.innerText = '⬇️ Download Video';
    exportBtn.disabled = false;
  };

  recorder.start();

  let frame = 0;
  const totalFrames = generatedScenes.length * 90;

  const renderLoop = setInterval(() => {
    const sceneIdx = Math.min(generatedScenes.length - 1, Math.floor(frame / 90));
    const localFrame = frame % 90;
    const zoom = 1.0 + (localFrame * 0.0015);

    drawSceneOnCanvas(sceneIdx, zoom);
    frame++;

    if (frame >= totalFrames) {
      clearInterval(renderLoop);
      recorder.stop();
    }
  }, 1000 / 30);
}

function generateFreeImage() {
  const promptText = document.getElementById('image-prompt-input').value.trim();
  if (!promptText) {
    alert('Please describe the image you want to create!');
    return;
  }

  const imgLoader = document.getElementById('img-loader');
  const previewBox = document.getElementById('generated-image-box');
  const imgElement = document.getElementById('ai-generated-img');

  imgLoader.style.display = 'block';
  previewBox.style.display = 'none';

  const imageUrl = buildPollinationsUrl(promptText, 800, 500);

  imgElement.onload = () => {
    imgLoader.style.display = 'none';
    previewBox.style.display = 'block';
  };

  imgElement.onerror = () => {
    imgLoader.style.display = 'none';
    alert('Image server is busy. Please click Generate again!');
  };

  imgElement.src = imageUrl;
}

function downloadGeneratedImage() {
  const img = document.getElementById('ai-generated-img');
  const link = document.createElement('a');
  link.href = img.src;
  link.target = '_blank';
  link.download = 'SkillSphere-AI-Art.png';
  link.click();
}

function loadImageToEditor(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    uploadedImage = new Image();
    uploadedImage.onload = () => {
      document.getElementById('editor-workspace').style.display = 'grid';
      applyFilters();
    };
    uploadedImage.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function applyFilters() {
  if (!uploadedImage) return;
  const canvas = document.getElementById('editor-canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = uploadedImage.width;
  canvas.height = uploadedImage.height;

  const bright = document.getElementById('brightness').value;
  const contrast = document.getElementById('contrast').value;
  const text = document.getElementById('overlay-text').value;

  document.getElementById('bright-val').innerText = bright;
  document.getElementById('contrast-val').innerText = contrast;

  ctx.filter = `brightness(${bright}%) contrast(${contrast}%)`;
  ctx.drawImage(uploadedImage, 0, 0, canvas.width, canvas.height);

  if (text.trim() !== '') {
    ctx.filter = 'none';
    const fontSize = Math.max(28, Math.floor(canvas.width / 15));
    ctx.font = `bold ${fontSize}px sans-serif`;
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = 'black';
    ctx.lineWidth = Math.max(4, Math.floor(fontSize / 9));
    ctx.textAlign = 'center';
    ctx.strokeText(text, canvas.width / 2, canvas.height - fontSize);
    ctx.fillText(text, canvas.width / 2, canvas.height - fontSize);
  }
}

function resetEditor() {
  document.getElementById('brightness').value = 100;
  document.getElementById('contrast').value = 100;
  document.getElementById('overlay-text').value = '';
  applyFilters();
}

function downloadEditedPhoto() {
  const canvas = document.getElementById('editor-canvas');
  const link = document.createElement('a');
  link.download = 'SkillSphere-Photo.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function showInfo(type) {
  const modal = document.getElementById('info-modal');
  const title = document.getElementById('modal-title');
  const body = document.getElementById('modal-body');

  if (type === 'founder') {
    title.innerText = '👨‍💻 Founder & Lead Developer';
    body.innerHTML = `
      <p><strong>Name:</strong> Anirban Mallick</p>
      <p><strong>Background:</strong> Computer Science and Engineering (CSE)</p>
      <p style="margin-top: 10px;"><strong>Mission:</strong> To make AI education, content creation, and productivity tools 100% free and accessible to learners and creators worldwide.</p>
    `;
  } else if (type === 'about') {
    title.innerText = '🌐 About SkillSphere AI';
    body.innerHTML = `
      <p><strong>SkillSphere AI</strong> is an all-in-one global learning and content creation platform founded by <strong>Anirban Mallick</strong>.</p>
      <p style="margin-top: 10px;">It combines a 3-step AI Skill Mentor, an automated Shorts/Reels video creator, a free AI image generator, and a browser-based photo editor—all in one place.</p>
    `;
  } else if (type === 'privacy') {
    title.innerText = '🔒 Privacy Policy';
    body.innerHTML = `
      <p>Your privacy is our top priority. All photos and videos you process on <strong>SkillSphere AI</strong> remain 100% locally inside your own browser and are never stored on any external server.</p>
    `;
  } else if (type === 'contact') {
    title.innerText = '📩 Contact Us';
    body.innerHTML = `
      <p>Have feedback, partnership ideas, or questions?</p>
      <p style="margin-top: 10px;"><strong>Founder:</strong> Anirban Mallick (CSE)</p>
      <p><strong>Email:</strong> support@skillsphereai.com</p>
    `;
  }

  modal.style.display = 'flex';
}

function closeModal(event) {
  if (event.target.id === 'info-modal') {
    document.getElementById('info-modal').style.display = 'none';
  }
}
