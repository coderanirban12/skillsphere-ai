let currentLang = 'en';
let uploadedImage = null;
let generatedScenes = [];
let selectedDurationSeconds = 30;
let cvPhotoDataUrl = null;

// Playback & Voice States
let isPlaying = false;
let isPaused = false;
let currentPlaySceneIndex = 0;
let activePlaybackInterval = null;
let sceneTimeoutId = null;

let customVoiceBlobUrl = null;
let customVoiceAudio = null;
let mediaRecorderVoice = null;
let voiceChunks = [];
let isRecordingVoice = false;

if ('speechSynthesis' in window) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices();
  };
}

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
    document.getElementById('hero-title').innerText = 'এআই দিয়ে যেকোনো স্কিল শিখুন ও প্রো কনটেন্ট বানান';
    document.getElementById('hero-subtitle').innerText = 'এআই বা নিজের ভয়েস দিয়ে ৫সে–৫মি কপিরাইট-মুক্ত ভিডিও, প্রো ফটো এডিটর, অটো সিভি এবং ওয়াটারমার্ক-মুক্ত এআই ছবি—সব একদম ফ্রি।';
    document.getElementById('tab-mentor').innerText = '🧠 এআই স্কিল মেন্টর';
    document.getElementById('tab-autovid').innerText = '🎬 এআই ও কাস্টম ভিডিও মেকার';
    document.getElementById('tab-edit').innerText = '🎛️ প্রো ফটো স্টুডিও';
    document.getElementById('tab-cv').innerText = '📄 অটো সিভি (CV)';
    document.getElementById('tab-img').innerText = '🎨 ফ্রি এআই ছবি তৈরি';
    document.getElementById('ask-btn').innerText = 'শিখুন ✨';
  } else {
    langBtn.innerText = '🇧🇩 বাংলা';
    document.getElementById('hero-title').innerText = 'Master Any Skill & Create Content with AI';
    document.getElementById('hero-subtitle').innerText = 'Create 5s–5m copyright-safe videos with AI or your own voice, edit photos like a pro, build CVs & generate clean AI art—100% free.';
    document.getElementById('tab-mentor').innerText = '🧠 AI Skill Mentor';
    document.getElementById('tab-autovid').innerText = '🎬 AI & Custom Video Maker';
    document.getElementById('tab-edit').innerText = '🎛️ Pro Photo & Frame Studio';
    document.getElementById('tab-cv').innerText = '📄 Auto CV Builder';
    document.getElementById('tab-img').innerText = '🎨 Free AI Image Creator';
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

// 1. Smart AI Mentor + Audio & Copy
async function askSmartMentor() {
  const topic = document.getElementById('topic-input').value.trim();
  if (!topic) return;

  const loader = document.getElementById('loading-spinner');
  const wrapper = document.getElementById('ai-output-wrapper');
  const outputCard = document.getElementById('ai-output');
  loader.style.display = 'block';
  wrapper.style.display = 'none';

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

    wrapper.style.display = 'block';
    if (data.candidates && data.candidates[0] && data.candidates[0].content.parts[0].text) {
      outputCard.innerHTML = formatCleanText(data.candidates[0].content.parts[0].text);
    } else if (data.error) {
      outputCard.innerText = '❌ API Error: ' + data.error.message;
    }
  } catch (error) {
    loader.style.display = 'none';
    wrapper.style.display = 'block';
    outputCard.innerText = '❌ Network Error: ' + error.message;
  }
}

function speakMentorOutput() {
  const text = document.getElementById('ai-output').innerText;
  if (!text) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = currentLang === 'bn' ? 'bn-BD' : 'en-US';
  window.speechSynthesis.speak(utterance);
}

function copyMentorOutput() {
  const text = document.getElementById('ai-output').innerText;
  navigator.clipboard.writeText(text);
  alert('Lesson copied to clipboard!');
}

// FIXED Pollinations Endpoint (Built safely so copy-paste never strips /prompt/)
function buildPollinationsUrl(prompt, width, height) {
  const base = 'https://pollinations.ai';
  const path = '/prompt/';
  const cleanPrompt = prompt + ', realistic photography, cinematic lighting, 4k, no text, no watermark';
  const encoded = encodeURIComponent(cleanPrompt);
  const seed = Math.floor(Math.random() * 999999);
  return base + path + encoded + '?width=' + width + '&height=' + height + '&seed=' + seed + '&nologo=true';
}

// Create Rich Custom Illustrated Scene Canvas (Guarantees Real Visuals Even If External Server Is Slow)
function createDynamicSceneGraphic(promptTitle, sceneIndex, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const palettes = [
    ['#0f172a', '#1d4ed8', '#38bdf8'],
    ['#1e1b4b', '#6d28d9', '#c084fc'],
    ['#064e3b', '#059669', '#34d399'],
    ['#31102f', '#be185d', '#fb7185'],
    ['#172554', '#0284c7', '#7dd3fc']
  ];
  const pal = palettes[sceneIndex % palettes.length];

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, pal[0]);
  grad.addColorStop(0.55, pal[1]);
  grad.addColorStop(1, pal[0]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Decorative glowing studio orbs & geometric depth
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = pal[2];
  ctx.beginPath();
  ctx.arc(w * 0.22, h * 0.28, Math.min(w, h) * 0.28, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(w * 0.82, h * 0.65, Math.min(w, h) * 0.34, 0, Math.PI * 2);
  ctx.fill();

  // Subtle grid lines for modern creator studio aesthetic
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.08;
  for (let x = 0; x < w; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();

  // Center Topic Visual Badge
  const badgeY = h * 0.34;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.beginPath();
  ctx.arc(w / 2, badgeY, 54, 0, Math.PI * 2);
  ctx.fill();

  const icons = ['🎙️', '🌍', '💡', '🚀', '📚', '✨', '🎯', '🎬'];
  ctx.font = '48px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(icons[sceneIndex % icons.length], w / 2, badgeY + 16);

  ctx.font = 'bold ' + (w > 600 ? '26px' : '20px') + ' sans-serif';
  ctx.fillStyle = '#e0f2fe';
  const shortLabel = promptTitle.length > 42 ? promptTitle.substring(0, 42) + '...' : promptTitle;
  ctx.fillText(shortLabel.toUpperCase(), w / 2, badgeY + 95);

  return c;
}

function autoAdjustRatioByDuration() {
  const dur = parseInt(document.getElementById('video-duration').value, 10);
  const ratioSelect = document.getElementById('video-aspect');
  if (dur > 60) {
    ratioSelect.value = '16:9';
  } else {
    ratioSelect.value = '9:16';
  }
  setupVideoCanvasDimensions();
  if (generatedScenes.length > 0) {
    drawSceneOnCanvas(0, 1.0, 0);
  }
}

function setupVideoCanvasDimensions() {
  const ratio = document.getElementById('video-aspect').value;
  const canvas = document.getElementById('shorts-canvas');
  if (ratio === '16:9') {
    canvas.width = 960;
    canvas.height = 540;
    canvas.style.maxWidth = '100%';
  } else {
    canvas.width = 540;
    canvas.height = 960;
    canvas.style.maxWidth = '280px';
  }
}

// Record User's Own Voice via Microphone
async function toggleVoiceRecording() {
  const btn = document.getElementById('record-voice-btn');
  const statusSpan = document.getElementById('voice-record-status');

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    alert('Microphone recording requires HTTPS or localhost.');
    return;
  }

  if (!isRecordingVoice) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderVoice = new MediaRecorder(stream);
      voiceChunks = [];

      mediaRecorderVoice.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) voiceChunks.push(e.data);
      };

      mediaRecorderVoice.onstop = () => {
        const blob = new Blob(voiceChunks, { type: 'audio/webm' });
        if (customVoiceBlobUrl) URL.revokeObjectURL(customVoiceBlobUrl);
        customVoiceBlobUrl = URL.createObjectURL(blob);
        customVoiceAudio = new Audio(customVoiceBlobUrl);
        customVoiceAudio.preload = 'auto';
        statusSpan.innerHTML = '✅ Own Voice Active! <button class="control-btn" style="padding:2px 8px; font-size:12px;" onclick="clearCustomVoice()">❌ Switch to AI Voice</button>';
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorderVoice.start(200);
      isRecordingVoice = true;
      btn.innerText = '⏹️ Stop Recording';
      btn.style.backgroundColor = '#ef4444';
      btn.style.color = '#ffffff';
      statusSpan.innerText = '🔴 Recording... Speak into your mic now!';
    } catch (err) {
      alert('Please allow microphone access in your browser: ' + err.message);
    }
  } else {
    if (mediaRecorderVoice && mediaRecorderVoice.state !== 'inactive') {
      mediaRecorderVoice.stop();
    }
    isRecordingVoice = false;
    btn.innerText = '🎤 Re-Record Voice';
    btn.style.backgroundColor = '';
    btn.style.color = '';
  }
}

function clearCustomVoice() {
  if (customVoiceAudio) {
    customVoiceAudio.pause();
    customVoiceAudio = null;
  }
  customVoiceBlobUrl = null;
  document.getElementById('voice-record-status').innerText = '🎙️ Switched back to AI Voice!';
}

// 2A. Generate AI Video from Prompt (5s to 5m)
async function createAutoShorts() {
  const topic = document.getElementById('shorts-topic-input').value.trim();
  const voiceLang = document.getElementById('voice-lang').value;
  selectedDurationSeconds = parseInt(document.getElementById('video-duration').value, 10);

  if (!topic) {
    alert('Please describe your video topic first!');
    return;
  }

  stopVideoPlayback();
  setupVideoCanvasDimensions();
  const canvas = document.getElementById('shorts-canvas');

  let sceneCount = 3;
  if (selectedDurationSeconds === 5) sceneCount = 1;
  else if (selectedDurationSeconds === 15) sceneCount = 3;
  else if (selectedDurationSeconds === 30) sceneCount = 4;
  else if (selectedDurationSeconds === 60) sceneCount = 5;
  else if (selectedDurationSeconds === 180) sceneCount = 7;
  else if (selectedDurationSeconds === 300) sceneCount = 9;

  const statusBox = document.getElementById('auto-status');
  const statusText = document.getElementById('status-text');
  const progressFill = document.getElementById('progress-fill');
  const studio = document.getElementById('shorts-studio');

  statusBox.style.display = 'block';
  studio.style.display = 'none';
  progressFill.style.width = '20%';
  statusText.innerText = '⏳ Step 1/3: Writing ' + sceneCount + ' original scenes for "' + topic + '"...';

  const scriptLang = voiceLang === 'bn-BD' ? 'Bengali (বাংলা)' : 'English';
  const wordsPerScene = selectedDurationSeconds >= 60 ? 16 : 11;

  const safePrompt = `Create a ${sceneCount}-scene educational/story video script specifically about: "${topic}".
Write exactly ${sceneCount} lines. Each line must follow this exact format:
Spoken narration in ${scriptLang} (around ${wordsPerScene} words) ||| Concrete English visual scene description showing people, objects, or action (cinematic photo, 4k)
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
      throw new Error('Could not format scenes properly. Please click Create AI Video again.');
    }

    progressFill.style.width = '50%';
    statusText.innerText = '🎨 Step 2/3: Painting ' + lines.length + ' unique visuals for your video...';

    generatedScenes = [];

    for (let i = 0; i < lines.length; i++) {
      const parts = lines[i].split('|||');
      const subtitle = parts[0].trim();
      const imagePrompt = parts[1] ? parts[1].trim() : (topic + ', cinematic visual scene');

      const imgUrl = buildPollinationsUrl(imagePrompt, canvas.width, canvas.height);
      const mediaObj = await loadImageWithSmartFallback(imgUrl, imagePrompt, i, canvas.width, canvas.height);

      generatedScenes.push({
        type: 'image',
        subtitle: subtitle,
        media: mediaObj
      });
    }

    renderScenesTimelineUI();
    progressFill.style.width = '100%';
    statusText.innerText = '✅ Step 3/3: Copyright-Safe Video Ready!';
    
    setTimeout(() => {
      statusBox.style.display = 'none';
      studio.style.display = 'grid';
      drawSceneOnCanvas(0, 1.0, 0);
    }, 400);

  } catch (error) {
    statusBox.style.display = 'none';
    alert('Error: ' + error.message);
  }
}

// 2B. Upload User's Own Phone Videos & Photos Directly
async function handleUserMediaUpload(event) {
  const files = Array.from(event.target.files);
  if (files.length === 0) return;

  stopVideoPlayback();
  setupVideoCanvasDimensions();
  selectedDurationSeconds = parseInt(document.getElementById('video-duration').value, 10);

  const statusBox = document.getElementById('auto-status');
  const statusText = document.getElementById('status-text');
  const progressFill = document.getElementById('progress-fill');
  const studio = document.getElementById('shorts-studio');

  statusBox.style.display = 'block';
  studio.style.display = 'none';
  progressFill.style.width = '40%';
  statusText.innerText = '📹 Loading ' + files.length + ' clip(s) from your device...';

  generatedScenes = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const objectUrl = URL.createObjectURL(file);

    if (file.type.startsWith('video/')) {
      const videoEl = await loadVideoClipAsync(objectUrl);
      generatedScenes.push({
        type: 'video',
        subtitle: 'Clip ' + (i + 1) + ': Write your narration or subtitle here',
        media: videoEl
      });
    } else if (file.type.startsWith('image/')) {
      const imgEl = await loadImageWithSmartFallback(objectUrl, 'Custom Photo', i, 540, 960);
      generatedScenes.push({
        type: 'image',
        subtitle: 'Scene ' + (i + 1) + ': Write your narration or subtitle here',
        media: imgEl
      });
    }
  }

  renderScenesTimelineUI();
  progressFill.style.width = '100%';
  statusBox.style.display = 'none';
  studio.style.display = 'grid';
  drawSceneOnCanvas(0, 1.0, 0);
}

function loadVideoClipAsync(url) {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.src = url;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.onloadeddata = () => {
      video.currentTime = 0.1;
      resolve(video);
    };
  });
}

function renderScenesTimelineUI() {
  const scenesListDiv = document.getElementById('scenes-list');
  scenesListDiv.innerHTML = '';

  generatedScenes.forEach((scene, i) => {
    const safeSub = scene.subtitle.replace(/"/g, '&quot;');
    const typeLabel = scene.type === 'video' ? '🎬 Video Clip' : '🖼️ Visual Scene';
    scenesListDiv.innerHTML +=
      '<div class="scene-item">' +
        '<strong>Clip / Scene ' + (i + 1) + ' (' + typeLabel + '):</strong>' +
        '<input type="text" class="scene-subtitle-edit" value="' + safeSub + '" oninput="updateSceneSubtitle(' + i + ', this.value)">' +
        '<div style="display: flex; gap: 12px; align-items: center;">' +
          '<label style="font-size: 12.5px; color: #10b981; cursor: pointer; font-weight: bold;">' +
            '📂 Replace with Phone Video/Photo:' +
            '<input type="file" accept="video/*,image/*" style="display: none;" onchange="replaceSceneMedia(' + i + ', event)">' +
          '</label>' +
          '<button class="control-btn" style="padding: 4px 10px; font-size: 12px;" onclick="drawSceneOnCanvas(' + i + ', 1.0, 0)">👁️ Preview</button>' +
        '</div>' +
      '</div>';
  });
}

function updateSceneSubtitle(index, newText) {
  generatedScenes[index].subtitle = newText;
  drawSceneOnCanvas(index, 1.0, 0);
}

async function replaceSceneMedia(sceneIndex, event) {
  const file = event.target.files[0];
  if (!file) return;
  const objectUrl = URL.createObjectURL(file);

  if (file.type.startsWith('video/')) {
    const videoEl = await loadVideoClipAsync(objectUrl);
    generatedScenes[sceneIndex].type = 'video';
    generatedScenes[sceneIndex].media = videoEl;
  } else {
    const imgEl = await loadImageWithSmartFallback(objectUrl, 'Custom Scene', sceneIndex, 540, 960);
    generatedScenes[sceneIndex].type = 'image';
    generatedScenes[sceneIndex].media = imgEl;
  }

  renderScenesTimelineUI();
  drawSceneOnCanvas(sceneIndex, 1.0, 0);
}

// Loads AI Image with 12-second timeout & rich graphic fallback so it NEVER gets stuck
function loadImageWithSmartFallback(url, promptTitle, sceneIndex, w, h) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(createDynamicSceneGraphic(promptTitle, sceneIndex, w, h));
      }
    }, 12000);

    img.onload = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(img);
      }
    };

    img.onerror = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(createDynamicSceneGraphic(promptTitle, sceneIndex, w, h));
      }
    };

    img.src = url;
  });
}

// Renders Dynamic Motion Video Frame (Zoom + Pan + Live Floating Motion Particles + Progress Bar)
function drawSceneOnCanvas(sceneIndex, zoomScale, frameTick) {
  const canvas = document.getElementById('shorts-canvas');
  const ctx = canvas.getContext('2d');
  const scene = generatedScenes[sceneIndex];
  if (!scene) return;

  const tick = frameTick || 0;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (scene.type === 'video') {
    ctx.drawImage(scene.media, 0, 0, canvas.width, canvas.height);
  } else {
    const w = canvas.width * zoomScale;
    const h = canvas.height * zoomScale;
    const panX = Math.sin(tick * 0.04) * 12;
    const offsetX = ((canvas.width - w) / 2) + panX;
    const offsetY = (canvas.height - h) / 2;
    ctx.drawImage(scene.media, offsetX, offsetY, w, h);
  }

  // Subtle floating light particles so video always has natural motion
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  for (let p = 0; p < 8; p++) {
    const px = ((p * 137 + tick * 1.4) % canvas.width);
    const py = canvas.height - ((p * 93 + tick * 2.2) % canvas.height);
    ctx.beginPath();
    ctx.arc(px, py, 3 + (p % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Bottom Subtitle Gradient
  const shadowStart = canvas.height * 0.55;
  const gradient = ctx.createLinearGradient(0, shadowStart, 0, canvas.height);
  gradient.addColorStop(0, 'rgba(0,0,0,0)');
  gradient.addColorStop(1, 'rgba(0,0,0,0.88)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, shadowStart, canvas.width, canvas.height - shadowStart);

  // Crisp Subtitle Text
  if (scene.subtitle && scene.subtitle.trim() !== '') {
    const fontSize = canvas.width > 600 ? 32 : 26;
    ctx.font = 'bold ' + fontSize + 'px sans-serif';
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 6;
    ctx.textAlign = 'center';

    const maxTextWidth = canvas.width - 70;
    const words = scene.subtitle.split(' ');
    let lines = [];
    let currentLine = '';

    for (let word of words) {
      let testLine = currentLine + word + ' ';
      if (ctx.measureText(testLine).width > maxTextWidth && currentLine !== '') {
        lines.push(currentLine.trim());
        currentLine = word + ' ';
      } else {
        currentLine = testLine;
      }
    }
    lines.push(currentLine.trim());

    let startY = (canvas.height * 0.78) - (lines.length * (fontSize * 0.5));
    lines.forEach((line, idx) => {
      const yPos = startY + (idx * (fontSize + 10));
      ctx.strokeText(line, canvas.width / 2, yPos);
      ctx.fillText(line, canvas.width / 2, yPos);
    });
  }

  // Top Scene Progress Bar
  const barWidth = (canvas.width - 40) / generatedScenes.length;
  for (let b = 0; b < generatedScenes.length; b++) {
    ctx.fillStyle = b <= sceneIndex ? '#38bdf8' : 'rgba(255,255,255,0.3)';
    ctx.fillRect(20 + (b * barWidth) + 2, 14, barWidth - 6, 5);
  }
}

// Play / Pause / Stop Controls (AI Voice OR Custom Recorded Voice)
function togglePlayPauseVideo() {
  if (generatedScenes.length === 0) return;
  const playBtn = document.getElementById('play-pause-btn');

  if (!isPlaying) {
    isPlaying = true;
    isPaused = false;
    playBtn.innerText = '⏸️ Pause';

    if (customVoiceAudio) {
      customVoiceAudio.currentTime = 0;
      customVoiceAudio.play().catch(err => console.log('Audio play error:', err));
    }
    playSceneSequence(currentPlaySceneIndex);
  } else if (!isPaused) {
    isPaused = true;
    playBtn.innerText = '▶️ Resume';
    clearInterval(activePlaybackInterval);
    clearTimeout(sceneTimeoutId);
    if ('speechSynthesis' in window) window.speechSynthesis.pause();
    if (customVoiceAudio) customVoiceAudio.pause();
    generatedScenes.forEach(s => { if (s.type === 'video') s.media.pause(); });
  } else {
    isPaused = false;
    playBtn.innerText = '⏸️ Pause';
    if (customVoiceAudio) {
      customVoiceAudio.play();
    } else if ('speechSynthesis' in window && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
    playSceneSequence(currentPlaySceneIndex);
  }
}

function stopVideoPlayback() {
  isPlaying = false;
  isPaused = false;
  currentPlaySceneIndex = 0;
  clearInterval(activePlaybackInterval);
  clearTimeout(sceneTimeoutId);
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  if (customVoiceAudio) {
    customVoiceAudio.pause();
    customVoiceAudio.currentTime = 0;
  }
  generatedScenes.forEach(s => {
    if (s.type === 'video') {
      s.media.pause();
      s.media.currentTime = 0;
    }
  });
  const playBtn = document.getElementById('play-pause-btn');
  if (playBtn) playBtn.innerText = '▶️ Play';
  if (generatedScenes.length > 0) drawSceneOnCanvas(0, 1.0, 0);
}

function playSceneSequence(sceneIdx) {
  if (!isPlaying || isPaused) return;
  if (sceneIdx >= generatedScenes.length) {
    stopVideoPlayback();
    return;
  }

  currentPlaySceneIndex = sceneIdx;
  const scene = generatedScenes[sceneIdx];
  const voiceLang = document.getElementById('voice-lang').value;

  if (scene.type === 'video') {
    scene.media.play().catch(() => {});
  }

  let scale = 1.0;
  let tick = 0;
  clearInterval(activePlaybackInterval);
  activePlaybackInterval = setInterval(() => {
    if (!isPaused) {
      scale += 0.0012;
      tick++;
      drawSceneOnCanvas(sceneIdx, scale, tick);
    }
  }, 33);

  const fallbackDurationMs = Math.max(3000, (selectedDurationSeconds * 1000) / generatedScenes.length);

  if (customVoiceAudio) {
    sceneTimeoutId = setTimeout(() => {
      if (isPlaying && !isPaused && currentPlaySceneIndex === sceneIdx) {
        clearInterval(activePlaybackInterval);
        if (scene.type === 'video') scene.media.pause();
        playSceneSequence(sceneIdx + 1);
      }
    }, fallbackDurationMs);
  } else if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(scene.subtitle);
    utterance.lang = voiceLang;
    utterance.rate = 0.95;

    const voices = window.speechSynthesis.getVoices();
    const matchedVoice = voices.find(v => v.lang.toLowerCase().includes(voiceLang.split('-')[0].toLowerCase()));
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    let sceneFinished = false;
    const advanceScene = () => {
      if (sceneFinished) return;
      sceneFinished = true;
      clearTimeout(sceneTimeoutId);
      if (isPlaying && !isPaused && currentPlaySceneIndex === sceneIdx) {
        clearInterval(activePlaybackInterval);
        if (scene.type === 'video') scene.media.pause();
        playSceneSequence(sceneIdx + 1);
      }
    };

    utterance.onend = advanceScene;
    utterance.onerror = advanceScene;

    window.speechSynthesis.speak(utterance);

    const estimatedSpeechMs = Math.max(3500, scene.subtitle.split(' ').length * 520);
    sceneTimeoutId = setTimeout(advanceScene, estimatedSpeechMs);
  } else {
    sceneTimeoutId = setTimeout(() => {
      clearInterval(activePlaybackInterval);
      playSceneSequence(sceneIdx + 1);
    }, fallbackDurationMs);
  }
}

// Reliable Video Export & Download
async function exportAutoShortsVideo() {
  if (generatedScenes.length === 0) return;
  stopVideoPlayback();

  const canvas = document.getElementById('shorts-canvas');
  const exportBtn = document.getElementById('export-shorts-btn');

  drawSceneOnCanvas(0, 1.0, 0);

  const exportDurationSec = Math.min(selectedDurationSeconds, 60);
  if (selectedDurationSeconds > 60) {
    alert('Rendering a 60-second highlight video file so your device memory stays fast and smooth!');
  }

  exportBtn.innerText = '⏺️ Rendering (' + exportDurationSec + 's)... Please wait';
  exportBtn.disabled = true;

  generatedScenes.forEach(s => {
    if (s.type === 'video') {
      s.media.currentTime = 0;
      s.media.play().catch(() => {});
    }
  });

  const fps = 24;
  const canvasStream = canvas.captureStream(fps);
  let combinedStream = canvasStream;

  let exportAudioEl = null;
  if (customVoiceBlobUrl) {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      exportAudioEl = new Audio(customVoiceBlobUrl);
      const source = audioCtx.createMediaElementSource(exportAudioEl);
      const dest = audioCtx.createMediaStreamDestination();
      source.connect(dest);
      source.connect(audioCtx.destination);
      combinedStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...dest.stream.getAudioTracks()
      ]);
      exportAudioEl.play();
    } catch (e) {
      console.log('Audio merge fallback:', e);
    }
  }

  let mimeType = '';
  const possibleTypes = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4'
  ];
  for (const t of possibleTypes) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)) {
      mimeType = t;
      break;
    }
  }

  let recorder;
  try {
    recorder = mimeType ? new MediaRecorder(combinedStream, { mimeType: mimeType }) : new MediaRecorder(combinedStream);
  } catch (err) {
    alert('Video export is not supported on this browser. Please use Chrome or Edge.');
    exportBtn.innerText = '⬇️ Export & Download Video';
    exportBtn.disabled = false;
    return;
  }

  const chunks = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      chunks.push(e.data);
    }
  };

  recorder.onstop = () => {
    generatedScenes.forEach(s => { if (s.type === 'video') s.media.pause(); });
    if (exportAudioEl) exportAudioEl.pause();

    const finalType = mimeType || 'video/webm';
    const ext = finalType.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(chunks, { type: finalType });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = url;
    a.download = 'SkillSphere-Video-' + exportDurationSec + 's.' + ext;
    document.body.appendChild(a);
    a.click();

    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1000);

    exportBtn.innerText = '⬇️ Export & Download Video';
    exportBtn.disabled = false;
  };

  recorder.start(250);

  let frame = 0;
  const totalFrames = exportDurationSec * fps;
  const framesPerScene = Math.max(1, Math.floor(totalFrames / generatedScenes.length));

  const renderLoop = setInterval(() => {
    const sceneIdx = Math.min(generatedScenes.length - 1, Math.floor(frame / framesPerScene));
    const localFrame = frame % framesPerScene;
    const zoom = 1.0 + (localFrame * 0.0008);

    drawSceneOnCanvas(sceneIdx, zoom, frame);
    frame++;

    if (frame >= totalFrames) {
      clearInterval(renderLoop);
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
    }
  }, 1000 / fps);
}

// 3. Pro Photo & Frame Studio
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

function applyPreset(type) {
  if (type === 'vivid') {
    document.getElementById('brightness').value = 108;
    document.getElementById('contrast').value = 122;
    document.getElementById('saturation').value = 145;
    document.getElementById('hue').value = 0;
  } else if (type === 'bw') {
    document.getElementById('brightness').value = 105;
    document.getElementById('contrast').value = 130;
    document.getElementById('saturation').value = 0;
    document.getElementById('hue').value = 0;
  } else if (type === 'vintage') {
    document.getElementById('brightness').value = 105;
    document.getElementById('contrast').value = 95;
    document.getElementById('saturation').value = 75;
    document.getElementById('hue').value = 25;
  } else if (type === 'warm') {
    document.getElementById('brightness').value = 106;
    document.getElementById('contrast').value = 110;
    document.getElementById('saturation').value = 125;
    document.getElementById('hue').value = 350;
  }
  applyFilters();
}

function applyFilters() {
  if (!uploadedImage) return;
  const canvas = document.getElementById('editor-canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = uploadedImage.width;
  canvas.height = uploadedImage.height;

  const bright = document.getElementById('brightness').value;
  const contrast = document.getElementById('contrast').value;
  const sat = document.getElementById('saturation').value;
  const blur = document.getElementById('blur').value;
  const hue = document.getElementById('hue').value;
  const border = parseInt(document.getElementById('frame-border').value, 10);
  const text = document.getElementById('overlay-text').value;
  const textColor = document.getElementById('text-color').value;

  document.getElementById('bright-val').innerText = bright;
  document.getElementById('contrast-val').innerText = contrast;
  document.getElementById('sat-val').innerText = sat;
  document.getElementById('blur-val').innerText = blur;
  document.getElementById('hue-val').innerText = hue;
  document.getElementById('border-val').innerText = border;

  ctx.filter = 'brightness(' + bright + '%) contrast(' + contrast + '%) saturate(' + sat + '%) blur(' + blur + 'px) hue-rotate(' + hue + 'deg)';
  ctx.drawImage(uploadedImage, 0, 0, canvas.width, canvas.height);
  ctx.filter = 'none';

  if (border > 0) {
    const scaledBorder = Math.floor((border / 400) * canvas.width);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = scaledBorder * 2;
    ctx.strokeRect(0, 0, canvas.width, canvas.height);
  }

  if (text.trim() !== '') {
    const fontSize = Math.max(30, Math.floor(canvas.width / 14));
    ctx.font = 'bold ' + fontSize + 'px sans-serif';
    ctx.fillStyle = textColor;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = Math.max(5, Math.floor(fontSize / 8));
    ctx.textAlign = 'center';
    ctx.strokeText(text, canvas.width / 2, canvas.height - fontSize);
    ctx.fillText(text, canvas.width / 2, canvas.height - fontSize);
  }
}

function resetEditor() {
  document.getElementById('brightness').value = 100;
  document.getElementById('contrast').value = 100;
  document.getElementById('saturation').value = 100;
  document.getElementById('blur').value = 0;
  document.getElementById('hue').value = 0;
  document.getElementById('frame-border').value = 0;
  document.getElementById('overlay-text').value = '';
  document.getElementById('text-color').value = '#facc15';
  applyFilters();
}

function downloadEditedPhoto() {
  const canvas = document.getElementById('editor-canvas');
  const link = document.createElement('a');
  link.download = 'SkillSphere-Pro-Photo.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
}

// 4. Auto CV Builder with Photo & Theme
function loadCVPhoto(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    cvPhotoDataUrl = e.target.result;
    alert('Profile photo attached to CV!');
  };
  reader.readAsDataURL(file);
}

async function generateAutoCV() {
  const name = document.getElementById('cv-name').value.trim();
  const role = document.getElementById('cv-role').value.trim();
  const contact = document.getElementById('cv-contact').value.trim();
  const education = document.getElementById('cv-education').value.trim();
  const skills = document.getElementById('cv-skills').value.trim();
  const experience = document.getElementById('cv-experience').value.trim();
  const themeColor = document.getElementById('cv-theme').value;

  if (!name || !role) {
    alert('Please enter your Full Name and Target Job Title!');
    return;
  }

  const loader = document.getElementById('cv-loader');
  const wrapper = document.getElementById('cv-result-wrapper');
  const paper = document.getElementById('cv-preview-paper');

  loader.style.display = 'block';
  wrapper.style.display = 'none';

  const cvPrompt = `Write the body sections for a modern ATS-friendly professional CV in English for:
Name: ${name}, Role: ${role}, Education: ${education || 'Relevant Academic Background'}, Skills: ${skills || 'Communication, Digital Tools'}, Projects/Experience: ${experience || 'Practical Projects'}.
Format strictly with clean HTML tags:
- Use <h3 style="color:${themeColor};"> for headings: Professional Summary, Core Skills, Projects & Experience, Education.
- Write a compelling 3-line Professional Summary.
- Use <ul> and <li> for clean bullet points.
- Do not include markdown backticks or header name/contact (header is rendered separately).`;

  try {
    const data = await callGeminiAPI(cvPrompt);
    loader.style.display = 'none';

    if (data && data.candidates && data.candidates[0]) {
      let bodyHtml = data.candidates[0].content.parts[0].text.trim().replace(/```html|```/g, '');
      const photoHtml = cvPhotoDataUrl
        ? '<img src="' + cvPhotoDataUrl + '" class="cv-photo-preview" style="border-color:' + themeColor + ';">'
        : '';

      paper.innerHTML =
        '<div class="cv-header-flex" style="border-color:' + themeColor + ';">' +
          '<div>' +
            '<h2 style="color:' + themeColor + '; font-size:26px;">' + name + '</h2>' +
            '<p style="font-weight:700; font-size:16px;">' + role + '</p>' +
            '<p style="font-size:13.5px; color:#475569;">' + (contact || '') + '</p>' +
          '</div>' +
          photoHtml +
        '</div>' +
        bodyHtml;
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

// 5. Watermark-Free AI Image Generator
async function generateFreeImage() {
  const promptText = document.getElementById('image-prompt-input').value.trim();
  const styleText = document.getElementById('img-style').value;
  const ratioVal = document.getElementById('img-ratio').value.split('x');
  const width = parseInt(ratioVal[0], 10);
  const height = parseInt(ratioVal[1], 10);

  if (!promptText) {
    alert('Please describe the image you want to create!');
    return;
  }

  const imgLoader = document.getElementById('img-loader');
  const previewBox = document.getElementById('generated-image-box');
  const imgElement = document.getElementById('ai-generated-img');

  imgLoader.style.display = 'block';
  previewBox.style.display = 'none';

  let englishSubject = promptText;
  try {
    const transData = await callGeminiAPI('Translate or rewrite this image idea into a clear, descriptive 10-word English visual prompt (return ONLY the English prompt, nothing else): "' + promptText + '"');
    if (transData && transData.candidates && transData.candidates[0]) {
      englishSubject = transData.candidates[0].content.parts[0].text.trim();
    }
  } catch (e) {
    englishSubject = promptText;
  }

  const fullPrompt = englishSubject + ', ' + styleText;
  const imageUrl = buildPollinationsUrl(fullPrompt, width, height);

  imgElement.onload = () => {
    imgLoader.style.display = 'none';
    previewBox.style.display = 'block';
  };

  imgElement.onerror = () => {
    imgLoader.style.display = 'none';
    alert('Image server is temporarily busy. Please click Generate Image again!');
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

function showInfo(type) {
  const modal = document.getElementById('info-modal');
  const title = document.getElementById('modal-title');
  const body = document.getElementById('modal-body');

  if (type === 'founder') {
    title.innerText = '👨‍💻 Founder & Lead Developer';
    body.innerHTML =
      '<p><strong>Name:</strong> Anirban Mallick</p>' +
      '<p><strong>Background:</strong> Computer Science and Engineering (CSE)</p>' +
      '<p style="margin-top: 10px;"><strong>Mission:</strong> To make AI education, video/photo creation, and career tools 100% free and accessible worldwide.</p>';
  } else if (type === 'about') {
    title.innerText = '🌐 About SkillSphere AI';
    body.innerHTML =
      '<p><strong>SkillSphere AI</strong> is an all-in-one learning and content creation studio founded by <strong>Anirban Mallick</strong>.</p>';
  } else if (type === 'privacy') {
    title.innerText = '🔒 Privacy Policy';
    body.innerHTML =
      '<p>Your privacy comes first. All uploaded phone videos, photos, and CVs are processed directly inside your browser and are never saved on external servers.</p>';
  } else if (type === 'contact') {
    title.innerText = '📩 Contact Us';
    body.innerHTML =
      '<p><strong>Founder:</strong> Anirban Mallick (CSE)</p>' +
      '<p><strong>Email:</strong> support@skillsphereai.com</p>';
  }

  modal.style.display = 'flex';
}

function closeModal(event) {
  if (event.target.id === 'info-modal') {
    document.getElementById('info-modal').style.display = 'none';
  }
}
