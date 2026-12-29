// API Key নিরাপদ রাখতে Netlify Environment Variables ব্যবহার করা হয়েছে
const GEMINI_API_KEY = "";
const HF_API_KEY = "";

let currentLang = 'en';
let uploadedImage = null;
let generatedScenes = [];
let selectedDurationSeconds = 30;
let cvPhotoDataUrl = null;
let refImageBase64 = null;

let isPlaying = false;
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
  window.speechSynthesis.onvoiceschanged = function() {
    window.speechSynthesis.getVoices();
  };
}

function toggleTheme() {
  document.body.classList.toggle('dark-mode');
  const isDark = document.body.classList.contains('dark-mode');
  const btn = document.getElementById('theme-btn');
  if (btn) btn.innerText = isDark ? '☀️ Light' : '🌙 Dark';
}

function switchTab(tabName, btnElement) {
  document.querySelectorAll('.tool-section').forEach(function(sec) {
    sec.style.display = 'none';
  });
  document.querySelectorAll('.tab-btn').forEach(function(btn) {
    btn.classList.remove('active');
  });
  const target = document.getElementById('section-' + tabName);
  if (target) target.style.display = 'block';
  if (btnElement) btnElement.classList.add('active');
}

function toggleLanguage() {
  currentLang = currentLang === 'en' ? 'bn' : 'en';
  const langBtn = document.getElementById('lang-btn');
  
  if (currentLang === 'bn') {
    if (langBtn) langBtn.innerText = '🇺🇸 English';
    if (document.getElementById('hero-title')) document.getElementById('hero-title').innerText = 'এআই দিয়ে যেকোনো স্কিল শিখুন ও প্রো ভিডিও এডিট করুন';
    if (document.getElementById('hero-subtitle')) document.getElementById('hero-subtitle').innerText = 'প্রম্পট দিয়ে এআই ভিডিও তৈরি, ৫–১৫ মিনিটের ক্লাস ভিডিও কাট ও এডিট, নিজের ভয়েসওভার, অটো সিভি এবং ফ্রি এআই ছবি—সব একদম ফ্রি।';
    if (document.getElementById('tab-mentor')) document.getElementById('tab-mentor').innerText = '🧠 এআই স্কিল মেন্টর';
    if (document.getElementById('tab-autovid')) document.getElementById('tab-autovid').innerText = '🎬 এআই ও ক্লাস ভিডিও এডিটর';
    if (document.getElementById('tab-edit')) document.getElementById('tab-edit').innerText = '🎛️ প্রো ফটো স্টুডিও';
    if (document.getElementById('tab-cv')) document.getElementById('tab-cv').innerText = '📄 অটো সিভি (CV)';
    if (document.getElementById('tab-img')) document.getElementById('tab-img').innerText = '🎨 ফ্রি এআই ছবি তৈরি';
    if (document.getElementById('ask-btn')) document.getElementById('ask-btn').innerText = 'শিখুন ✨';
  } else {
    if (langBtn) langBtn.innerText = '🇧🇩 বাংলা';
    if (document.getElementById('hero-title')) document.getElementById('hero-title').innerText = 'Master Any Skill & Create Content with AI';
    if (document.getElementById('hero-subtitle')) document.getElementById('hero-subtitle').innerText = 'Generate real AI videos from Bangla/English prompts, edit 5–15 min class videos with pro controls, record voiceovers, build CVs & generate clean AI art.';
    if (document.getElementById('tab-mentor')) document.getElementById('tab-mentor').innerText = '🧠 AI Skill Mentor';
    if (document.getElementById('tab-autovid')) document.getElementById('tab-autovid').innerText = '🎬 AI & Pro Video Editor (5s–15m)';
    if (document.getElementById('tab-edit')) document.getElementById('tab-edit').innerText = '🎛️ Pro Photo Studio';
    if (document.getElementById('tab-cv')) document.getElementById('tab-cv').innerText = '📄 Auto CV Builder';
    if (document.getElementById('tab-img')) document.getElementById('tab-img').innerText = '🎨 Free AI Image Creator';
    if (document.getElementById('ask-btn')) document.getElementById('ask-btn').innerText = 'Teach Me ✨';
  }
}

/* =========================================================
   ১. প্রম্পট অনুযায়ী AI ছবি তৈরি (NETLIFY FUNCTION + FALLBACK)
   ========================================================= */
async function generateGoogleImagen(promptText, aspectRatio, refBase64) {
  let w = 768, h = 768;
  if (aspectRatio === '16:9') { w = 1024; h = 576; }
  if (aspectRatio === '9:16') { w = 576; h = 1024; }

  try {
    const response = await fetch('/.netlify/functions/imagen', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: promptText,
        aspectRatio: aspectRatio || '1:1',
        referenceImageBase64: refBase64 || null
      })
    });
    if (response.ok) {
      const data = await response.json();
      if (data && data.imageUrl) return data.imageUrl;
    }
  } catch (e) {
    console.error("Imagen Function Error:", e);
  }

  // ব্যাকআপ ক্যানভাস (যদি সার্ভার রেসপন্স না করে)
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText((promptText || 'AI VISUAL').substring(0, 36).toUpperCase(), w / 2, h / 2);
  return canvas.toDataURL('image/jpeg');
}

/* =========================================================
   ২. GEMINI API কল (যেকোনো প্রম্পট ও ভাষা বুঝতে সক্ষম)
   ========================================================= */
async function callGeminiAPI(promptText) {
  try {
    const response = await fetch('/.netlify/functions/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: promptText })
    });
    if (!response.ok) return null;
    return await response.json();
  } catch (e) {
    return null;
  }
}

function selectTopic(topicText) {
  const input = document.getElementById('topic-input');
  if (input) input.value = topicText;
  askSmartMentor();
}

function handleEnter(event) {
  if (event.key === 'Enter') askSmartMentor();
}

/* =========================================================
   ৩. 3-STEP VISUAL & BILINGUAL AI MENTOR
   ========================================================= */
async function askSmartMentor() {
  const inputEl = document.getElementById('topic-input');
  const topic = inputEl ? inputEl.value.trim() : '';
  const modeEl = document.getElementById('mentor-mode');
  const mode = modeEl ? modeEl.value : 'both';

  if (!topic) {
    alert('দয়া করে একটি টপিক লিখুন! (Please enter a topic)');
    return;
  }

  const loader = document.getElementById('loading-spinner');
  const wrapper = document.getElementById('ai-output-wrapper');
  const outputCard = document.getElementById('ai-output');

  loader.style.display = 'block';
  wrapper.style.display = 'none';

  let langRule = 'Write EACH step clearly in BOTH English AND Bengali (বাংলা) so the learner understands deeply.';
  if (mode === 'bn') langRule = 'Write the entire explanation clearly in simple Bengali (বাংলা).';
  if (mode === 'en') langRule = 'Write the entire explanation clearly in simple English.';

  const systemPrompt = 'You are an expert Visual Skill Mentor. Teach about "' + topic + '" (understand English, Bengali, or Banglish) in 3 clear steps. ' + langRule + '\n' +
    'Format your answer strictly using these exact separators:\n' +
    'STEP1_TITLE: Step 1: 💡 Simple Concept (মূল ধারণা)\n' +
    'STEP1_TEXT: [Write clear concept here]\n' +
    'STEP1_IMG: [Detailed English AI image prompt describing this concept visually]\n' +
    'STEP2_TITLE: Step 2: 🌍 Real-World Example (বাস্তব উদাহরণ)\n' +
    'STEP2_TEXT: [Write practical example here]\n' +
    'STEP2_IMG: [Detailed English AI image prompt describing this example visually]\n' +
    'STEP3_TITLE: Step 3: 🎯 Quick Challenge / Quiz (কুইজ ও অনুশীলন)\n' +
    'STEP3_TEXT: [Write 1 MCQ question and the correct answer here]\n' +
    'STEP3_IMG: [Detailed English AI image prompt describing this quiz visually]';

  let steps = [];
  const data = await callGeminiAPI(systemPrompt);

  if (data && data.candidates && data.candidates[0]) {
    const rawText = data.candidates[0].content.parts[0].text;
    for (let i = 1; i <= 3; i++) {
      const titleMatch = rawText.match(new RegExp('STEP' + i + '_TITLE:\\s*(.*)'));
      const textMatch = rawText.match(new RegExp('STEP' + i + '_TEXT:\\s*([\\s\\S]*?)(?=STEP' + i + '_IMG:)'));
      const imgMatch = rawText.match(new RegExp('STEP' + i + '_IMG:\\s*(.*)'));
      if (titleMatch && textMatch) {
        steps.push({
          title: titleMatch[1].trim(),
          text: textMatch[1].trim(),
          imgPrompt: imgMatch ? imgMatch[1].trim() : topic
        });
      }
    }
  }

  if (steps.length === 0) {
    steps = [
      {
        title: 'Step 1: 💡 Simple Concept (মূল ধারণা)',
        text: '<strong>English:</strong> ' + topic + ' is an essential skill that helps you understand and apply key concepts effectively.<br><br><strong>বাংলা:</strong> ' + topic + ' হলো একটি গুরুত্বপূর্ণ বিষয়, যা আপনাকে সঠিকভাবে শিখতে ও বাস্তবে প্রয়োগ করতে সাহায্য করবে।',
        imgPrompt: 'modern clean educational concept illustration about ' + topic
      },
      {
        title: 'Step 2: 🌍 Real-World Example (বাস্তব উদাহরণ)',
        text: '<strong>English:</strong> Applying ' + topic + ' step-by-step ensures clear, reliable, and practical results in daily life.<br><br><strong>বাংলা:</strong> বাস্তব ক্ষেত্রে প্রতিটি ধাপ সঠিকভাবে অনুসরণ করলে ' + topic + ' খুব সহজেই আয়ত্ত করা যায়।',
        imgPrompt: 'practical real world demonstration of ' + topic
      },
      {
        title: 'Step 3: 🎯 Quick Challenge / Quiz (কুইজ ও অনুশীলন)',
        text: '<strong>Question:</strong> What is the best way to master ' + topic + '?<br>A) Skipping basics<br>B) Regular practical practice ✅<br><br><strong>সঠিক উত্তর:</strong> B) নিয়মিত হাতে-কলমে অনুশীলন করা।',
        imgPrompt: 'student solving quiz with glowing lightbulb'
      }
    ];
  }

  outputCard.innerHTML = '';

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const cleanImgData = await generateGoogleImagen(step.imgPrompt, '16:9', null);
    const formattedExp = step.text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');

    outputCard.innerHTML +=
      '<div class="mentor-step-card">' +
        '<div class="mentor-step-text">' +
          '<h3>' + step.title + '</h3>' +
          '<p>' + formattedExp + '</p>' +
        '</div>' +
        '<img src="' + cleanImgData + '" alt="Step Visual" class="mentor-step-img">' +
      '</div>';
  }

  loader.style.display = 'none';
  wrapper.style.display = 'block';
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

/* =========================================================
   ৪. AI VIDEO GENERATOR & PRO TIMELINE VIDEO EDITOR
   ========================================================= */
async function loadGoogleSceneImage(keywords, sceneIndex, w, h) {
  const ratio = w > h ? '16:9' : '9:16';
  const imgDataUrl = await generateGoogleImagen(keywords, ratio, null);

  return new Promise(function(resolve) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function() { resolve(img); };
    img.onerror = function() { resolve(createIllustratedSceneCanvas(keywords, sceneIndex, w, h)); };
    img.src = imgDataUrl;
  });
}

function createIllustratedSceneCanvas(titleText, sceneIndex, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const palettes = [
    ['#0f172a', '#1d4ed8', '#38bdf8'],
    ['#1e1b4b', '#6d28d9', '#c084fc'],
    ['#064e3b', '#059669', '#34d399'],
    ['#31102f', '#be185d', '#fb7185']
  ];
  const pal = palettes[sceneIndex % palettes.length];
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, pal[0]);
  grad.addColorStop(0.5, pal[1]);
  grad.addColorStop(1, pal[0]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(titleText.substring(0, 34).toUpperCase(), w / 2, h / 2);
  return c;
}

function autoAdjustRatioByDuration() {
  const dur = parseInt(document.getElementById('video-duration').value, 10);
  const ratioSelect = document.getElementById('video-aspect');
  ratioSelect.value = dur > 60 ? '16:9' : '9:16';
  setupVideoCanvasDimensions();
  if (generatedScenes.length > 0) drawSceneOnCanvas(0, 1.0, 0);
}

function setupVideoCanvasDimensions() {
  const ratio = document.getElementById('video-aspect').value;
  const canvas = document.getElementById('shorts-canvas');
  if (!canvas) return;
  if (ratio === '16:9') {
    canvas.width = 960;
    canvas.height = 540;
    canvas.style.maxWidth = '100%';
  } else {
    canvas.width = 540;
    canvas.height = 960;
    canvas.style.maxWidth = '290px';
  }
}

async function toggleVoiceRecording() {
  const btn = document.getElementById('record-voice-btn');
  const statusSpan = document.getElementById('voice-record-status');

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    alert('Microphone recording requires HTTPS.');
    return;
  }

  if (!isRecordingVoice) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderVoice = new MediaRecorder(stream);
      voiceChunks = [];

      mediaRecorderVoice.ondataavailable = function(e) {
        if (e.data && e.data.size > 0) voiceChunks.push(e.data);
      };

      mediaRecorderVoice.onstop = function() {
        const blob = new Blob(voiceChunks, { type: 'audio/webm' });
        if (customVoiceBlobUrl) URL.revokeObjectURL(customVoiceBlobUrl);
        customVoiceBlobUrl = URL.createObjectURL(blob);
        customVoiceAudio = new Audio(customVoiceBlobUrl);
        statusSpan.innerHTML = '✅ Voice Saved! <button class="mini-btn" onclick="clearCustomVoice()">❌ Reset</button>';
        stream.getTracks().forEach(function(track) { track.stop(); });
      };

      mediaRecorderVoice.start(200);
      isRecordingVoice = true;
      btn.innerText = '⏹️ Stop Recording';
      btn.style.backgroundColor = '#ef4444';
      btn.style.color = '#ffffff';
      statusSpan.innerText = '🔴 Recording...';
    } catch (err) {
      alert('Microphone permission denied: ' + err.message);
    }
  } else {
    if (mediaRecorderVoice && mediaRecorderVoice.state !== 'inactive') mediaRecorderVoice.stop();
    isRecordingVoice = false;
    btn.innerText = '🎤 Re-Record Voice';
    btn.style.backgroundColor = '';
    btn.style.color = '';
  }
}

function clearCustomVoice() {
  if (customVoiceAudio) { customVoiceAudio.pause(); customVoiceAudio = null; }
  customVoiceBlobUrl = null;
  document.getElementById('voice-record-status').innerText = '🎙️ Using AI Voice';
}

async function createAutoShorts() {
  const topic = document.getElementById('shorts-topic-input').value.trim();
  const voiceLang = document.getElementById('voice-lang').value;
  selectedDurationSeconds = parseInt(document.getElementById('video-duration').value, 10);

  if (!topic) {
    alert('দয়া করে ভিডিওর বিষয় (Prompt) লিখুন!');
    return;
  }

  stopVideoPlayback();
  setupVideoCanvasDimensions();
  const canvas = document.getElementById('shorts-canvas');

  let sceneCount = 4;
  if (selectedDurationSeconds === 5) sceneCount = 2;
  else if (selectedDurationSeconds === 15) sceneCount = 3;
  else if (selectedDurationSeconds === 30) sceneCount = 4;
  else if (selectedDurationSeconds >= 60) sceneCount = 5;

  const statusBox = document.getElementById('auto-status');
  const statusText = document.getElementById('status-text');
  const progressFill = document.getElementById('progress-fill');
  const studio = document.getElementById('shorts-studio');

  statusBox.style.display = 'block';
  studio.style.display = 'none';
  progressFill.style.width = '25%';
  statusText.innerText = '⏳ Step 1/3: Creating ' + sceneCount + ' scenes for "' + topic + '"...';

  const scriptLang = voiceLang === 'bn-BD' ? 'Bengali (বাংলা)' : 'English';
  const safePrompt = `Create a ${sceneCount}-scene video script on ANY topic the user asked: "${topic}" (User may write in Bengali, English, or Banglish).
Write exactly ${sceneCount} lines. Each line must follow this exact format:
Engaging spoken narration about "${topic}" in ${scriptLang} (10-14 words) ||| Detailed English AI image generation prompt describing the exact scene visually
Rules:
- Strictly match the user's topic "${topic}" (whether it is a story, fantasy, nature, tech, sports, food, or study).
- The English prompt after ||| MUST be a rich visual description for an AI image generator.
- Do NOT write generic filler lines. Do NOT add numbers or bullets. Just ${sceneCount} lines separated by |||.`;

  let lines = [];
  const data = await callGeminiAPI(safePrompt);
  if (data && data.candidates && data.candidates[0]) {
    const rawText = data.candidates[0].content.parts[0].text.trim();
    lines = rawText.split('\n').filter(function(l) { return l.indexOf('|||') !== -1; }).slice(0, sceneCount);
  }

  if (lines.length === 0) {
    const isBn = voiceLang === 'bn-BD';
    lines = [
      (isBn ? topic + ' সম্পর্কে আজ আমরা বিস্তারিত জানব' : 'Welcome to our story on ' + topic) + ' ||| ' + topic + ' cinematic scene',
      (isBn ? 'এর মূল বিষয়গুলো খুব সহজে বুঝে নিন' : 'Discover the key moments of ' + topic) + ' ||| ' + topic + ' detailed illustration',
      (isBn ? 'নতুন কিছু জানুন এবং এগিয়ে যান' : 'Keep exploring and learning every day') + ' ||| ' + topic + ' dramatic lighting',
      (isBn ? 'ভিডিওটি দেখার জন্য অনেক ধন্যবাদ' : 'Thank you for watching') + ' ||| ' + topic + ' sunset view'
    ].slice(0, sceneCount);
  }

  progressFill.style.width = '60%';
  statusText.innerText = '🎨 Step 2/3: Drawing ' + lines.length + ' AI visuals from your prompt...';

  generatedScenes = [];
  const clipSec = Math.max(3, Math.round(selectedDurationSeconds / lines.length));

  for (let i = 0; i < lines.length; i++) {
    const parts = lines[i].split('|||');
    const subtitle = parts[0].trim();
    const keywords = parts[1] ? parts[1].trim() : topic;
    const mediaObj = await loadGoogleSceneImage(keywords, i, canvas.width, canvas.height);

    generatedScenes.push({
      type: 'image',
      subtitle: subtitle,
      media: mediaObj,
      trimStart: 0,
      trimEnd: clipSec
    });
  }

  renderScenesTimelineUI();
  progressFill.style.width = '100%';
  statusText.innerText = '✅ Step 3/3: Video Ready! Playing now...';
  
  setTimeout(function() {
    statusBox.style.display = 'none';
    studio.style.display = 'grid';
    currentPlaySceneIndex = 0;
    drawSceneOnCanvas(0, 1.0, 0);
    togglePlayPauseVideo();
  }, 300);
}

async function handleUserMediaUpload(event) {
  const files = Array.from(event.target.files);
  if (files.length === 0) return;

  stopVideoPlayback();
  document.getElementById('video-aspect').value = '16:9';
  setupVideoCanvasDimensions();

  const statusBox = document.getElementById('auto-status');
  const statusText = document.getElementById('status-text');
  const progressFill = document.getElementById('progress-fill');
  const studio = document.getElementById('shorts-studio');

  statusBox.style.display = 'block';
  studio.style.display = 'none';
  progressFill.style.width = '50%';
  statusText.innerText = '📹 Loading clips into Timeline Editor...';

  generatedScenes = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const objectUrl = URL.createObjectURL(file);

    if (file.type.indexOf('video/') === 0) {
      const videoEl = await loadVideoClipAsync(objectUrl);
      const vidDur = Math.round(videoEl.duration) || 10;
      generatedScenes.push({ type: 'video', objectUrl: objectUrl, subtitle: '', media: videoEl, trimStart: 0, trimEnd: vidDur, fullDuration: vidDur });
    } else if (file.type.indexOf('image/') === 0) {
      const imgEl = await loadDirectFileImage(objectUrl);
      generatedScenes.push({ type: 'image', subtitle: '', media: imgEl, trimStart: 0, trimEnd: 5 });
    }
  }

  renderScenesTimelineUI();
  progressFill.style.width = '100%';
  statusBox.style.display = 'none';
  studio.style.display = 'grid';
  drawSceneOnCanvas(0, 1.0, 0);
}

async function appendMoreUserMedia(event) {
  const files = Array.from(event.target.files);
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const objectUrl = URL.createObjectURL(file);
    if (file.type.indexOf('video/') === 0) {
      const videoEl = await loadVideoClipAsync(objectUrl);
      const vidDur = Math.round(videoEl.duration) || 10;
      generatedScenes.push({ type: 'video', objectUrl: objectUrl, subtitle: '', media: videoEl, trimStart: 0, trimEnd: vidDur, fullDuration: vidDur });
    } else if (file.type.indexOf('image/') === 0) {
      const imgEl = await loadDirectFileImage(objectUrl);
      generatedScenes.push({ type: 'image', subtitle: '', media: imgEl, trimStart: 0, trimEnd: 5 });
    }
  }
  renderScenesTimelineUI();
}

function loadDirectFileImage(url) {
  return new Promise(function(resolve) {
    const img = new Image();
    img.onload = function() { resolve(img); };
    img.src = url;
  });
}

function loadVideoClipAsync(url) {
  return new Promise(function(resolve) {
    const video = document.createElement('video');
    video.src = url;
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.onloadedmetadata = function() { video.currentTime = 0.1; };
    video.onseeked = function() { resolve(video); };
  });
}

function renderScenesTimelineUI() {
  const scenesListDiv = document.getElementById('scenes-list');
  if (!scenesListDiv) return;
  scenesListDiv.innerHTML = '';

  generatedScenes.forEach(function(scene, i) {
    const safeSub = (scene.subtitle || '').replace(/"/g, '&quot;');
    const typeLabel = scene.type === 'video' ? '🎬 Video Clip' : '🖼️ Slide ' + (i + 1);

    let trimHtml = '';
    if (scene.type === 'video') {
      trimHtml =
        '<div class="trim-controls-row">' +
          '<span>✂️ Cut (Sec):</span>' +
          '<label>Start: <input type="number" class="trim-input" min="0" max="' + (scene.fullDuration || 900) + '" value="' + scene.trimStart + '" onchange="updateClipTrim(' + i + ', \'start\', this.value)"></label>' +
          '<label>End: <input type="number" class="trim-input" min="1" max="' + (scene.fullDuration || 900) + '" value="' + scene.trimEnd + '" onchange="updateClipTrim(' + i + ', \'end\', this.value)"></label>' +
          '<button class="mini-btn" onclick="splitVideoClip(' + i + ')">🔪 Split</button>' +
        '</div>';
    }

    scenesListDiv.innerHTML +=
      '<div class="scene-item">' +
        '<div class="scene-header-row">' +
          '<strong>#' + (i + 1) + ' ' + typeLabel + '</strong>' +
          '<div class="scene-order-btns">' +
            '<button class="mini-btn" onclick="moveSceneOrder(' + i + ', -1)">⬆️</button>' +
            '<button class="mini-btn" onclick="moveSceneOrder(' + i + ', 1)">⬇️</button>' +
            '<button class="mini-btn" style="color:#ef4444;" onclick="deleteSceneClip(' + i + ')">🗑️</button>' +
          '</div>' +
        '</div>' +
        trimHtml +
        '<input type="text" class="scene-subtitle-edit" placeholder="Type subtitle or voiceover script..." value="' + safeSub + '" oninput="updateSceneSubtitle(' + i + ', this.value)">' +
        '<div style="display: flex; gap: 12px; align-items: center;">' +
          '<label style="font-size: 12.5px; color: #10b981; cursor: pointer; font-weight: bold;">' +
            '📂 Replace Media:' +
            '<input type="file" accept="video/*,image/*" style="display: none;" onchange="replaceSceneMedia(' + i + ', event)">' +
          '</label>' +
          '<button class="mini-btn" onclick="previewSpecificClip(' + i + ')">👁️ Preview</button>' +
        '</div>' +
      '</div>';
  });
}

function updateClipTrim(index, bound, val) {
  const num = Math.max(0, parseFloat(val) || 0);
  if (bound === 'start') {
    generatedScenes[index].trimStart = num;
    if (generatedScenes[index].type === 'video') generatedScenes[index].media.currentTime = num;
  } else {
    generatedScenes[index].trimEnd = Math.max(generatedScenes[index].trimStart + 1, num);
  }
  drawSceneOnCanvas(index, 1.0, 0);
}

async function splitVideoClip(index) {
  const scene = generatedScenes[index];
  if (scene.type !== 'video') return;
  const mid = Math.floor((scene.trimStart + scene.trimEnd) / 2);
  if (mid <= scene.trimStart || mid >= scene.trimEnd) {
    alert('Clip is too short to split!');
    return;
  }
  const secondVid = await loadVideoClipAsync(scene.objectUrl);
  secondVid.currentTime = mid;
  const secondPart = {
    type: 'video',
    objectUrl: scene.objectUrl,
    subtitle: scene.subtitle,
    media: secondVid,
    trimStart: mid,
    trimEnd: scene.trimEnd,
    fullDuration: scene.fullDuration
  };
  scene.trimEnd = mid;
  generatedScenes.splice(index + 1, 0, secondPart);
  renderScenesTimelineUI();
}

function moveSceneOrder(index, dir) {
  const target = index + dir;
  if (target < 0 || target >= generatedScenes.length) return;
  const temp = generatedScenes[index];
  generatedScenes[index] = generatedScenes[target];
  generatedScenes[target] = temp;
  renderScenesTimelineUI();
  drawSceneOnCanvas(target, 1.0, 0);
}

function deleteSceneClip(index) {
  if (generatedScenes.length <= 1) {
    alert('At least 1 clip is required!');
    return;
  }
  generatedScenes.splice(index, 1);
  renderScenesTimelineUI();
  drawSceneOnCanvas(0, 1.0, 0);
}

function updateSceneSubtitle(index, newText) {
  generatedScenes[index].subtitle = newText;
  if (!isPlaying) drawSceneOnCanvas(index, 1.0, 0);
}

async function replaceSceneMedia(index, event) {
  const file = event.target.files[0];
  if (!file) return;
  const objectUrl = URL.createObjectURL(file);
  if (file.type.indexOf('video/') === 0) {
    const videoEl = await loadVideoClipAsync(objectUrl);
    const vidDur = Math.round(videoEl.duration) || 10;
    generatedScenes[index] = { type: 'video', objectUrl: objectUrl, subtitle: generatedScenes[index].subtitle, media: videoEl, trimStart: 0, trimEnd: vidDur, fullDuration: vidDur };
  } else {
    const imgEl = await loadDirectFileImage(objectUrl);
    generatedScenes[index] = { type: 'image', subtitle: generatedScenes[index].subtitle, media: imgEl, trimStart: 0, trimEnd: 5 };
  }
  renderScenesTimelineUI();
  drawSceneOnCanvas(index, 1.0, 0);
}

function previewSpecificClip(index) {
  stopVideoPlayback();
  currentPlaySceneIndex = index;
  drawSceneOnCanvas(index, 1.0, 0);
}

function drawSceneOnCanvas(index, scale, alpha) {
  const canvas = document.getElementById('shorts-canvas');
  if (!canvas || !generatedScenes[index]) return;
  const ctx = canvas.getContext('2d');
  const scene = generatedScenes[index];
  const w = canvas.width;
  const h = canvas.height;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  const media = scene.media;
  if (media) {
    const mw = media.videoWidth || media.width || w;
    const mh = media.videoHeight || media.height || h;
    const ratio = Math.max(w / mw, h / mh) * (scale || 1.0);
    const dw = mw * ratio;
    const dh = mh * ratio;
    const dx = (w - dw) / 2;
    const dy = (h - dh) / 2;
    ctx.drawImage(media, dx, dy, dw, dh);
  }

  if (scene.subtitle) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    const boxHeight = 95;
    ctx.fillRect(20, h - boxHeight - 25, w - 40, boxHeight);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    wrapCanvasText(ctx, scene.subtitle, w / 2, h - boxHeight + 10, w - 70, 28);
  }
}

function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' ';
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && n > 0) {
      ctx.fillText(line, x, y);
      line = words[n] + ' ';
      y += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line, x, y);
}

function togglePlayPauseVideo() {
  if (isPlaying) {
    stopVideoPlayback();
  } else {
    if (generatedScenes.length === 0) return;
    isPlaying = true;
    const playBtn = document.getElementById('play-pause-btn');
    if (playBtn) playBtn.innerText = '⏸️ Pause';

    if (customVoiceAudio) {
      customVoiceAudio.currentTime = 0;
      customVoiceAudio.play().catch(function() {});
    }
    playSceneSequence(currentPlaySceneIndex);
  }
}

function stopVideoPlayback() {
  isPlaying = false;
  clearInterval(activePlaybackInterval);
  clearTimeout(sceneTimeoutId);
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  if (customVoiceAudio) customVoiceAudio.pause();
  generatedScenes.forEach(function(s) {
    if (s.type === 'video' && s.media) s.media.pause();
  });
  const playBtn = document.getElementById('play-pause-btn');
  if (playBtn) playBtn.innerText = '▶️ Play Video';
}

function playSceneSequence(index) {
  if (!isPlaying) return;
  if (index >= generatedScenes.length) {
    currentPlaySceneIndex = 0;
    stopVideoPlayback();
    drawSceneOnCanvas(0, 1.0, 0);
    return;
  }

  currentPlaySceneIndex = index;
  const scene = generatedScenes[index];
  const durationMs = Math.max(2, (scene.trimEnd - scene.trimStart)) * 1000;

  if (!customVoiceAudio && scene.subtitle && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(scene.subtitle);
    const voiceLangEl = document.getElementById('voice-lang');
    utter.lang = voiceLangEl ? voiceLangEl.value : 'bn-BD';
    window.speechSynthesis.speak(utter);
  }

  if (scene.type === 'video' && scene.media) {
    scene.media.currentTime = scene.trimStart;
    scene.media.play().catch(function() {});
  }

  let startTime = Date.now();
  clearInterval(activePlaybackInterval);
  activePlaybackInterval = setInterval(function() {
    if (!isPlaying) return;
    const elapsed = Date.now() - startTime;
    const progress = Math.min(1, elapsed / durationMs);
    const zoom = scene.type === 'image' ? 1.0 + progress * 0.08 : 1.0;
    drawSceneOnCanvas(index, zoom, 0);
  }, 40);

  clearTimeout(sceneTimeoutId);
  sceneTimeoutId = setTimeout(function() {
    if (scene.type === 'video' && scene.media) scene.media.pause();
    playSceneSequence(index + 1);
  }, durationMs);
}

function downloadRenderedVideo() {
  const canvas = document.getElementById('shorts-canvas');
  if (!canvas || generatedScenes.length === 0) {
    alert('আগে একটি ভিডিও তৈরি বা আপলোড করুন!');
    return;
  }
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
  const chunks = [];
  recorder.ondataavailable = function(e) { if (e.data.size > 0) chunks.push(e.data); };
  recorder.onstop = function() {
    const blob = new Blob(chunks, { type: 'video/webm' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'SkillSphere-AI-Video.webm';
    a.click();
  };

  alert('ভিডিও রেন্ডার শুরু হচ্ছে... শেষ না হওয়া পর্যন্ত অপেক্ষা করুন।');
  recorder.start();
  currentPlaySceneIndex = 0;
  togglePlayPauseVideo();

  const totalSec = generatedScenes.reduce(function(acc, s) { return acc + Math.max(2, s.trimEnd - s.trimStart); }, 0);
  setTimeout(function() {
    recorder.stop();
    stopVideoPlayback();
  }, totalSec * 1000 + 500);
}

/* =========================================================
   ৫. PRO PHOTO STUDIO
   ========================================================= */
function loadPhotoToStudio(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      uploadedImage = img;
      const workspace = document.getElementById('studio-workspace');
      if (workspace) workspace.style.display = 'grid';
      applyStudioFilters();
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function applyStudioFilters() {
  const canvas = document.getElementById('photo-canvas');
  if (!canvas || !uploadedImage) return;
  const ctx = canvas.getContext('2d');
  canvas.width = uploadedImage.width;
  canvas.height = uploadedImage.height;

  const br = (document.getElementById('filter-brightness') || { value: 100 }).value;
  const ct = (document.getElementById('filter-contrast') || { value: 100 }).value;
  const st = (document.getElementById('filter-saturate') || { value: 100 }).value;
  const bl = (document.getElementById('filter-blur') || { value: 0 }).value;

  ctx.filter = `brightness(${br}%) contrast(${ct}%) saturate(${st}%) blur(${bl}px)`;
  ctx.drawImage(uploadedImage, 0, 0, canvas.width, canvas.height);
}

function resetStudioFilters() {
  if (document.getElementById('filter-brightness')) document.getElementById('filter-brightness').value = 100;
  if (document.getElementById('filter-contrast')) document.getElementById('filter-contrast').value = 100;
  if (document.getElementById('filter-saturate')) document.getElementById('filter-saturate').value = 100;
  if (document.getElementById('filter-blur')) document.getElementById('filter-blur').value = 0;
  applyStudioFilters();
}

function downloadEditedPhoto() {
  const canvas = document.getElementById('photo-canvas');
  if (!canvas) return;
  const a = document.createElement('a');
  a.download = 'SkillSphere-Edited-Photo.png';
  a.href = canvas.toDataURL('image/png');
  a.click();
}

/* =========================================================
   ৬. AUTO CV BUILDER
   ========================================================= */
function previewCvPhoto(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    cvPhotoDataUrl = e.target.result;
    generateLiveCV();
  };
  reader.readAsDataURL(file);
}

function generateLiveCV() {
  const name = (document.getElementById('cv-name') || { value: 'Your Name' }).value || 'Your Name';
  const title = (document.getElementById('cv-title') || { value: 'Professional Title' }).value || 'Professional Title';
  const email = (document.getElementById('cv-email') || { value: '' }).value;
  const phone = (document.getElementById('cv-phone') || { value: '' }).value;
  const summary = (document.getElementById('cv-summary') || { value: '' }).value;
  const skills = (document.getElementById('cv-skills') || { value: '' }).value;
  const exp = (document.getElementById('cv-exp') || { value: '' }).value;
  const edu = (document.getElementById('cv-edu') || { value: '' }).value;

  const preview = document.getElementById('cv-preview-box');
  if (!preview) return;

  const photoHtml = cvPhotoDataUrl ? `<img src="${cvPhotoDataUrl}" style="width:90px;height:90px;border-radius:50%;object-fit:cover;border:3px solid #2563eb;">` : '';

  preview.innerHTML = `
    <div style="display:flex;align-items:center;gap:18px;border-bottom:2px solid #2563eb;padding-bottom:15px;margin-bottom:15px;">
      ${photoHtml}
      <div>
        <h2 style="margin:0;color:#0f172a;">${name}</h2>
        <p style="margin:4px 0;color:#2563eb;font-weight:bold;">${title}</p>
        <p style="margin:0;font-size:13px;color:#475569;">${email} ${phone ? '| ' + phone : ''}</p>
      </div>
    </div>
    ${summary ? `<h4>Profile Summary</h4><p style="font-size:14px;">${summary}</p>` : ''}
    ${skills ? `<h4>Key Skills</h4><p style="font-size:14px;">${skills}</p>` : ''}
    ${exp ? `<h4>Experience</h4><p style="font-size:14px;white-space:pre-line;">${exp}</p>` : ''}
    ${edu ? `<h4>Education</h4><p style="font-size:14px;white-space:pre-line;">${edu}</p>` : ''}
  `;
}

/* =========================================================
   ৭. FREE AI IMAGE CREATOR
   ========================================================= */
async function generateStandaloneAiImage() {
  const promptInput = document.getElementById('img-gen-prompt');
  const ratioSelect = document.getElementById('img-gen-ratio');
  const resultBox = document.getElementById('img-gen-result');
  const loader = document.getElementById('img-gen-loading');

  const prompt = promptInput ? promptInput.value.trim() : '';
  const ratio = ratioSelect ? ratioSelect.value : '1:1';

  if (!prompt) {
    alert('দয়া করে ছবির বর্ণনা (Prompt) লিখুন!');
    return;
  }

  if (loader) loader.style.display = 'block';
  if (resultBox) resultBox.innerHTML = '';

  // বাংলা বা বাংলিশ প্রম্পট হলে Gemini দিয়ে ইংরেজিতে অনুবাদ করে নেওয়া
  let finalEnglishPrompt = prompt;
  const transData = await callGeminiAPI(`Translate and expand this image prompt into a detailed, vivid English AI art prompt (15-25 words only, no extra commentary): "${prompt}"`);
  if (transData && transData.candidates && transData.candidates[0]) {
    finalEnglishPrompt = transData.candidates[0].content.parts[0].text.trim();
  }

  const imageUrl = await generateGoogleImagen(finalEnglishPrompt, ratio, refImageBase64);

  if (loader) loader.style.display = 'none';
  if (resultBox) {
    resultBox.innerHTML = `
      <div style="text-align:center;margin-top:15px;">
        <img src="${imageUrl}" style="max-width:100%;border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,0.2);">
        <br><br>
        <a href="${imageUrl}" download="SkillSphere-AI-Art.jpg" class="primary-btn" style="text-decoration:none;display:inline-block;">⬇️ Download HD Image</a>
      </div>
    `;
  }
}
