let currentLang = 'en';
let uploadedImage = null;
let generatedScenes = [];
let selectedDurationSeconds = 30;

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
    document.getElementById('hero-subtitle').innerText = 'এআই মেন্টর, অটো সিভি, ওয়াটারমার্ক-মুক্ত এআই ছবি এবং ৫ সেকেন্ড থেকে ৫ মিনিটের ভিডিও মেকার—সবার জন্য ফ্রি।';
    document.getElementById('tab-mentor').innerText = '🧠 এআই স্কিল মেন্টর';
    document.getElementById('tab-autovid').innerText = '⚡ ভিডিও মেকার (৫সে–৫মি)';
    document.getElementById('tab-cv').innerText = '📄 অটো সিভি (CV)';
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
    document.getElementById('vid-heading').innerText = '⚡ এআই ভিডিও মেকার (৫ সেকেন্ড থেকে ৫ মিনিট)';
    document.getElementById('cv-heading').innerText = '📄 স্মার্ট অটো সিভি (CV) বিল্ডার';
  } else {
    langBtn.innerText = '🇧🇩 বাংলা';
    document.getElementById('hero-title').innerText = 'Master Any Skill & Create Content with AI';
    document.getElementById('hero-subtitle').innerText = 'Learn AI, Global English, Coding, build Auto CVs, generate watermark-free AI images & create 5s–5m videos—100% free.';
    document.getElementById('tab-mentor').innerText = '🧠 AI Skill Mentor';
    document.getElementById('tab-autovid').innerText = '⚡ AI Video Maker (5s–5m)';
    document.getElementById('tab-cv').innerText = '📄 Auto CV Builder';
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
    document.getElementById('vid-heading').innerText = '⚡ AI Video Maker (5 Seconds to 5 Minutes)';
    document.getElementById('cv-heading').innerText = '📄 Smart Auto CV Builder';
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

// Clean Watermark-Free Pollinations Image URL
function buildPollinationsUrl(prompt, width, height) {
  const encoded = encodeURIComponent(prompt + ', clean photography, no text, no watermark, no logo');
  const seed = Math.floor(Math.random() * 999999);
  return `https://pollinations.ai{encoded}?width=${width}&height=${height}&seed=${seed}&nologo=true&enhance=false`;
}

// 5 Seconds to 5 Minutes Auto Video Maker
async function createAutoShorts() {
  const topic = document.getElementById('shorts-topic-input').value.trim();
  const voiceLang = document.getElementById('voice-lang').value;
  selectedDurationSeconds = parseInt(document.getElementById('video-duration').value, 10);

  if (!topic) {
    alert('Please enter a video topic first!');
    return;
  }

  // Scene count scales cleanly with duration (5s -> 1 scene, 5m -> 15 scenes)
  let sceneCount = 3;
  if (selectedDurationSeconds === 5) sceneCount = 1;
  else if (selectedDurationSeconds === 15) sceneCount = 3;
  else if (selectedDurationSeconds === 30) sceneCount = 4;
  else if (selectedDurationSeconds === 60) sceneCount = 6;
  else if (selectedDurationSeconds === 180) sceneCount = 10;
  else if (selectedDurationSeconds === 300) sceneCount = 15;

  const statusBox = document.getElementById('auto-status');
  const statusText = document.getElementById('status-text');
  const progressFill = document.getElementById('progress-fill');
  const studio = document.getElementById('shorts-studio');

  statusBox.style.display = 'block';
  studio.style.display = 'none';
  progressFill.style.width = '20%';
  statusText.innerText = `⏳ Step 1/3: Writing ${sceneCount}-scene script for ${selectedDurationSeconds}s video...`;

  const scriptLang = voiceLang === 'bn-BD' ? 'Bengali (বাংলা)' : 'English';
  const wordsPerScene = selectedDurationSeconds >= 60 ? 22 : 12;

  const safePrompt = `Understand the user's topic: "${topic}".
Write a ${sceneCount}-scene video script about this topic for a ${selectedDurationSeconds}-second video.
Write exactly ${sceneCount} lines. Each line must follow this exact format:
Spoken narration in ${scriptLang} (around ${wordsPerScene} words) ||| Generic symbolic English visual scene description for clean background art (cinematic, 4k, no text)
Do not add numbers, bullets, or extra text. Just ${sceneCount} lines separated by |||.`;

  try {
    const data = await callGeminiAPI(safePrompt);
    if (!data || !data.candidates) {
      statusBox.style.display = 'none';
      if (data && data.error) alert('API Error: ' + data.error.message);
      return;
    }

    const rawText = data.candidates[0].content.parts[0].text.trim();
    const lines = rawText.split('\n').filter(line => line.includes('|||')).slice(0, sceneCount);

    if (lines.length === 0) {
      throw new Error('Could not format scenes properly. Please click Generate Video again.');
    }

    progressFill.style.width = '55%';
    statusText.innerText = `🎨 Step 2/3: Painting ${lines.length} watermark-free scenes...`;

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
    statusText.innerText = `✅ Step 3/3: ${selectedDurationSeconds}s Video Ready!`;
    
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

  const gradient = ctx.createLinearGradient(0, 520, 0, 960);
  gradient.addColorStop(0, 'rgba(0,0,0,0)');
  gradient.addColorStop(1, 'rgba(0,0,0,0.88)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 520, canvas.width, 440);

  ctx.font = 'bold 30px sans-serif';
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

  let startY = 740 - (lines.length * 18);
  lines.forEach((line, idx) => {
    const yPos = startY + (idx * 40);
    ctx.strokeText(line, canvas.width / 2, yPos);
    ctx.fillText(line, canvas.width / 2, yPos);
  });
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
      scale += 0.0015;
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

  exportBtn.innerText = `⏺️ Rendering (${selectedDurationSeconds}s)...`;
  exportBtn.disabled = true;

  const fps = 24;
  const stream = canvas.captureStream(fps);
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
    a.download = `SkillSphere-Video-${selectedDurationSeconds}s.webm`;
    a.click();
    exportBtn.innerText = '⬇️ Download Video';
    exportBtn.disabled = false;
  };

  recorder.start();

  let frame = 0;
  const totalFrames = selectedDurationSeconds * fps;
  const framesPerScene = Math.max(1, Math.floor(totalFrames / generatedScenes.length));

  const renderLoop = setInterval(() => {
    const sceneIdx = Math.min(generatedScenes.length - 1, Math.floor(frame / framesPerScene));
    const localFrame = frame % framesPerScene;
    const zoom = 1.0 + (localFrame * 0.0008);

    drawSceneOnCanvas(sceneIdx, zoom);
    frame++;

    if (frame >= totalFrames) {
      clearInterval(renderLoop);
      recorder.stop();
    }
  }, 1000 / fps);
}

// Auto CV Generator
async function generateAutoCV() {
  const name = document.getElementById('cv-name').value.trim();
  const role = document.getElementById('cv-role').value.trim();
  const contact = document.getElementById('cv-contact').value.trim();
  const education = document.getElementById('cv-education').value.trim();
  const skills = document.getElementById('cv-skills').value.trim();
  const experience = document.getElementById('cv-experience').value.trim();

  if (!name || !role) {
    alert('Please enter at least your Full Name and Target Job Title!');
    return;
  }

  const loader = document.getElementById('cv-loader');
  const wrapper = document.getElementById('cv-result-wrapper');
  const paper = document.getElementById('cv-preview-paper');

  loader.style.display = 'block';
  wrapper.style.display = 'none';

  const cvPrompt = `Create a clean, modern, ATS-friendly professional CV in English for:
Name: ${name}
Target Role: ${role}
Contact: ${contact || 'Available upon request'}
Education: ${education || 'Relevant Academic Background'}
Skills: ${skills || 'Communication, Problem Solving, Digital Tools'}
Projects & Experience: ${experience || 'Academic & Practical Projects'}

Format strictly with clean HTML tags:
- Use <h2> for the candidate's full name and a <p> below it for target role & contact details.
- Use <h3> for section headings: Professional Summary, Core Skills, Projects & Experience, Education.
- Write a strong 3-line Professional Summary tailored to the role.
- Use <ul> and <li> for clean bullet points.
- Do not include markdown backticks or extra commentary, only clean HTML.`;

  try {
    const data = await callGeminiAPI(cvPrompt);
    loader.style.display = 'none';

    if (data && data.candidates && data.candidates[0]) {
      let htmlOutput = data.candidates[0].content.parts[0].text.trim();
      htmlOutput = htmlOutput.replace(/```html|```/g, '');
      paper.innerHTML = htmlOutput;
      wrapper.style.display = 'block';
    } else {
      alert('Could not generate CV. Please try again.');
    }
  } catch (error) {
    loader.style.display = 'none';
    alert('Error generating CV: ' + error.message);
  }
}

function printOrSaveCV() {
  window.print();
}

function copyCVText() {
  const text = document.getElementById('cv-preview-paper').innerText;
  navigator.clipboard.writeText(text);
  alert('CV copied to clipboard!');
}

// Clean Watermark-Free Image Generator & Direct Blob Download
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

  const imageUrl = buildPollinationsUrl(promptText, 1024, 1024);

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

async function downloadGeneratedImage() {
  const img = document.getElementById('ai-generated-img');
  try {
    const response = await fetch(img.src);
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'SkillSphere-Clean-Art.png';
    link.click();
    URL.revokeObjectURL(url);
  } catch (e) {
    const link = document.createElement('a');
    link.href = img.src;
    link.target = '_blank';
    link.download = 'SkillSphere-Clean-Art.png';
    link.click();
  }
}

// Photo Editor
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
      <p style="margin-top: 10px;">It combines a 3-step AI Skill Mentor, a 5-second to 5-minute AI video creator, an Auto CV Builder, a watermark-free AI image generator, and a browser-based photo editor.</p>
    `;
  } else if (type === 'privacy') {
    title.innerText = '🔒 Privacy Policy';
    body.innerHTML = `
      <p>Your privacy is our top priority. All photos, CVs, and videos you process on <strong>SkillSphere AI</strong> remain locally inside your browser and are never stored on external servers.</p>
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
