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
    document.getElementById('hero-title').innerText = 'এআই দিয়ে যেকোনো স্কিল শিখুন ও প্রো ভিডিও এডিট করুন';
    document.getElementById('hero-subtitle').innerText = 'প্রম্পট দিয়ে এআই ভিডিও তৈরি, ৫–১৫ মিনিটের ক্লাস ভিডিও কাট ও এডিট, নিজের ভয়েসওভার, অটো সিভি এবং ফ্রি এআই ছবি—সব একদম ফ্রি।';
    document.getElementById('tab-mentor').innerText = '🧠 এআই স্কিল মেন্টর';
    document.getElementById('tab-autovid').innerText = '🎬 এআই ও ক্লাস ভিডিও এডিটর';
    document.getElementById('tab-edit').innerText = '🎛️ প্রো ফটো স্টুডিও';
    document.getElementById('tab-cv').innerText = '📄 অটো সিভি (CV)';
    document.getElementById('tab-img').innerText = '🎨 ফ্রি এআই ছবি তৈরি';
    document.getElementById('ask-btn').innerText = 'শিখুন ✨';
  } else {
    if (langBtn) langBtn.innerText = '🇧🇩 বাংলা';
    document.getElementById('hero-title').innerText = 'Master Any Skill & Create Content with AI';
    document.getElementById('hero-subtitle').innerText = 'Generate real AI videos from Bangla/English prompts, edit 5–15 min class videos with pro controls, record voiceovers, build CVs & generate clean AI art.';
    document.getElementById('tab-mentor').innerText = '🧠 AI Skill Mentor';
    document.getElementById('tab-autovid').innerText = '🎬 AI & Pro Video Editor (5s–15m)';
    document.getElementById('tab-edit').innerText = '🎛️ Pro Photo Studio';
    document.getElementById('tab-cv').innerText = '📄 Auto CV Builder';
    document.getElementById('tab-img').innerText = '🎨 Free AI Image Creator';
    document.getElementById('ask-btn').innerText = 'Teach Me ✨';
  }
}

/* =========================================================
   GOOGLE IMAGEN + SMART KEYWORD PHOTO FALLBACK
   ========================================================= */
async function generateGoogleImagen(promptText, aspectRatio, refBase64) {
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
    const data = await response.json();
    if (data && data.imageUrl) {
      return data.imageUrl;
    }
  } catch (e) {}

  return await fetchUnlimitedRealPhoto(promptText, aspectRatio);
}

async function fetchUnlimitedRealPhoto(promptText, aspectRatio) {
  let w = 800, h = 800;
  if (aspectRatio === '16:9') { w = 960; h = 540; }
  if (aspectRatio === '9:16') { w = 540; h = 960; }

  const mainKeyword = (promptText || 'nature')
    .split(',')[0]
    .replace(/picture|photo|image|realistic|8k|detailed|masterpiece|clean|generate|give|me|a|an|the/gi, '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim() || 'nature';

  try {
    const wikiDomain = ['https://', 'commons.wikimedia.org'].join('');
    const api = wikiDomain + '/w/api.php?action=query&generator=search&gsrsearch=' +
      encodeURIComponent(mainKeyword + ' filetype:bitmap') +
      '&gsrnamespace=6&gsrlimit=8&prop=imageinfo&iiprop=url&iiurlwidth=' + w + '&format=json&origin=*';
    const res = await fetch(api);
    const data = await res.json();
    if (data && data.query && data.query.pages) {
      const pages = Object.values(data.query.pages);
      const valid = pages.filter(function(p) {
        return p.imageinfo && p.imageinfo[0] && (p.imageinfo[0].thumburl || p.imageinfo[0].url);
      });
      if (valid.length > 0) {
        const randomPick = valid[Math.floor(Math.random() * valid.length)];
        return randomPick.imageinfo[0].thumburl || randomPick.imageinfo[0].url;
      }
    }
  } catch (e) {}

  const flickrBase = ['https://', 'loremflickr.com', '/'].join('');
  return flickrBase + w + '/' + h + '/' + encodeURIComponent(mainKeyword);
}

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
   1. 3-STEP VISUAL & BILINGUAL AI MENTOR
   ========================================================= */
async function askSmartMentor() {
  if (!checkAndDeductCredit()) return;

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

  const systemPrompt = 'You are an expert Visual Skill Mentor. Teach about "' + topic + '" in 3 clear steps. ' + langRule + '\n' +
    'Format your answer strictly using these exact separators:\n' +
    'STEP1_TITLE: Step 1: 💡 Simple Concept (মূল ধারণা)\n' +
    'STEP1_TEXT: [Write clear concept here]\n' +
    'STEP1_IMG: [2 English keywords for clean visual illustration]\n' +
    'STEP2_TITLE: Step 2: 🌍 Real-World Example (বাস্তব উদাহরণ)\n' +
    'STEP2_TEXT: [Write practical example here]\n' +
    'STEP2_IMG: [2 English keywords for clean visual illustration]\n' +
    'STEP3_TITLE: Step 3: 🎯 Quick Challenge / Quiz (কুইজ ও অনুশীলন)\n' +
    'STEP3_TEXT: [Write 1 MCQ question and the correct answer here]\n' +
    'STEP3_IMG: [2 English keywords for clean visual illustration]';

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
        text: '<strong>English:</strong> ' + topic + ' is an essential modern skill that helps you work smarter and solve real-world problems efficiently.<br><br><strong>বাংলা:</strong> ' + topic + ' হলো একটি অত্যন্ত কার্যকর দক্ষতা, যা আপনাকে কম সময়ে স্মার্টভাবে কাজ করতে এবং ক্যারিয়ারে এগিয়ে থাকতে সাহায্য করবে।',
        imgPrompt: 'technology workspace'
      },
      {
        title: 'Step 2: 🌍 Real-World Example (বাস্তব উদাহরণ)',
        text: '<strong>English:</strong> In daily professional tasks, applying ' + topic + ' step-by-step ensures clean, reliable, and fast results.<br><br><strong>বাংলা:</strong> বাস্তব কর্মক্ষেত্রে প্রতিটি ধাপ সঠিকভাবে অনুসরণ করে ' + topic + ' প্রয়োগ করলে কাজের মান অনেক উন্নত হয়।',
        imgPrompt: 'office team laptop'
      },
      {
        title: 'Step 3: 🎯 Quick Challenge / Quiz (কুইজ ও অনুশীলন)',
        text: '<strong>Question:</strong> What is the key to mastering ' + topic + '?<br>A) Memorizing definitions<br>B) Hands-on daily practice ✅<br><br><strong>সঠিক উত্তর:</strong> B) প্রতিদিন হাতে-কলমে অনুশীলন করা।',
        imgPrompt: 'education library books'
      }
    ];
  }

  outputCard.innerHTML = '';

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const cleanImgData = await generateGoogleImagen(step.imgPrompt + ', clean educational illustration', '16:9', null);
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
   2. AI VIDEO GENERATOR & PRO TIMELINE VIDEO EDITOR
   ========================================================= */
async function loadGoogleSceneImage(keywords, sceneIndex, w, h) {
  const ratio = w > h ? '16:9' : '9:16';
  const imgDataUrl = await generateGoogleImagen(keywords + ', cinematic scene, high quality', ratio, null);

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

  ctx.font = 'bold 28px sans-serif';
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
  if (!checkAndDeductCredit()) return;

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
  const safePrompt = 'Create a ' + sceneCount + '-scene video script about: "' + topic + '".\n' +
    'Write exactly ' + sceneCount + ' lines. Each line must follow this exact format:\n' +
    'Spoken subtitle in ' + scriptLang + ' (8-12 words) ||| 2 English visual keywords\n' +
    'Do not add numbers or bullets. Just ' + sceneCount + ' lines separated by |||.';

  let lines = [];
  const data = await callGeminiAPI(safePrompt);
  if (data && data.candidates && data.candidates[0]) {
    const rawText = data.candidates[0].content.parts[0].text.trim();
    lines = rawText.split('\n').filter(function(l) { return l.indexOf('|||') !== -1; }).slice(0, sceneCount);
  }

  if (lines.length === 0) {
    const isBn = voiceLang === 'bn-BD';
    lines = [
      (isBn ? topic + ' সম্পর্কে আজ আমরা জানব' : 'Welcome to our video on ' + topic) + ' ||| nature sky',
      (isBn ? 'এটি আপনার কাজকে আরও সহজ ও সুন্দর করবে' : 'Discover the key facts about ' + topic) + ' ||| modern technology',
      (isBn ? 'নতুন কিছু শিখুন এবং এগিয়ে যান' : 'Keep learning and growing every day') + ' ||| education books',
      (isBn ? 'ভিডিওটি দেখার জন্য ধন্যবাদ' : 'Thank you for watching') + ' ||| sunrise mountain'
    ].slice(0, sceneCount);
  }

  progressFill.style.width = '60%';
  statusText.innerText = '🎨 Step 2/3: Generating ' + lines.length + ' clean visuals...';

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
  const start = scene.trimStart || 0;
  const end = scene.trimEnd || scene.fullDuration || 10;
  if (end - start < 2) return alert('Clip is too short to split!');

  const mid = Math.floor((start + end) / 2);
  const secondHalfVideo = await loadVideoClipAsync(scene.objectUrl);
  secondHalfVideo.currentTime = mid;
  scene.trimEnd = mid;

  generatedScenes.splice(index + 1, 0, {
    type: 'video', objectUrl: scene.objectUrl, subtitle: scene.subtitle,
    media: secondHalfVideo, trimStart: mid, trimEnd: end, fullDuration: scene.fullDuration
  });
  renderScenesTimelineUI();
}

function moveSceneOrder(index, direction) {
  const newIndex = index + direction;
  if (newIndex < 0 || newIndex >= generatedScenes.length) return;
  const temp = generatedScenes[index];
  generatedScenes[index] = generatedScenes[newIndex];
  generatedScenes[newIndex] = temp;
  renderScenesTimelineUI();
  drawSceneOnCanvas(newIndex, 1.0, 0);
}

function deleteSceneClip(index) {
  if (generatedScenes.length <= 1) return alert('At least 1 clip must remain.');
  generatedScenes.splice(index, 1);
  renderScenesTimelineUI();
  drawSceneOnCanvas(0, 1.0, 0);
}

function previewSpecificClip(index) {
  stopVideoPlayback();
  const scene = generatedScenes[index];
  if (scene.type === 'video') scene.media.currentTime = scene.trimStart || 0;
  drawSceneOnCanvas(index, 1.0, 0);
}

function updateSceneSubtitle(index, newText) {
  generatedScenes[index].subtitle = newText;
  drawSceneOnCanvas(index, 1.0, 0);
}

async function replaceSceneMedia(sceneIndex, event) {
  const file = event.target.files[0];
  if (!file) return;
  const objectUrl = URL.createObjectURL(file);

  if (file.type.indexOf('video/') === 0) {
    const videoEl = await loadVideoClipAsync(objectUrl);
    const dur = Math.round(videoEl.duration) || 10;
    generatedScenes[sceneIndex] = { type: 'video', objectUrl: objectUrl, subtitle: generatedScenes[sceneIndex].subtitle, media: videoEl, trimStart: 0, trimEnd: dur, fullDuration: dur };
  } else {
    const imgEl = await loadDirectFileImage(objectUrl);
    generatedScenes[sceneIndex] = { type: 'image', subtitle: generatedScenes[sceneIndex].subtitle, media: imgEl, trimStart: 0, trimEnd: 5 };
  }
  renderScenesTimelineUI();
  drawSceneOnCanvas(sceneIndex, 1.0, 0);
}

function applyVideoPreset(preset) {
  const b = document.getElementById('vid-brightness');
  const c = document.getElementById('vid-contrast');
  const s = document.getElementById('vid-saturation');
  if (preset === 'normal') { b.value = 100; c.value = 100; s.value = 100; }
  if (preset === 'cinema') { b.value = 95; c.value = 125; s.value = 85; }
  if (preset === 'vivid') { b.value = 108; c.value = 115; s.value = 145; }
  if (preset === 'bw') { b.value = 100; c.value = 120; s.value = 0; }
  refreshCurrentVideoFrame();
}

function updateVideoSpeed() {
  document.getElementById('vid-speed-val').innerText = document.getElementById('vid-speed').value;
}

function refreshCurrentVideoFrame() {
  if (generatedScenes.length > 0) drawSceneOnCanvas(currentPlaySceneIndex, 1.0, 0);
}

function drawSceneOnCanvas(sceneIndex, zoomScale, frameTick) {
  const canvas = document.getElementById('shorts-canvas');
  const ctx = canvas.getContext('2d');
  const scene = generatedScenes[sceneIndex];
  if (!scene) return;

  const tick = frameTick || 0;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const bright = document.getElementById('vid-brightness').value;
  const contrast = document.getElementById('vid-contrast').value;
  const sat = document.getElementById('vid-saturation').value;
  const userZoom = (document.getElementById('vid-zoom').value / 100);
  const subColor = document.getElementById('vid-text-color').value;
  const textPos = document.getElementById('vid-text-pos').value;

  document.getElementById('vid-bright-val').innerText = bright;
  document.getElementById('vid-contrast-val').innerText = contrast;
  document.getElementById('vid-sat-val').innerText = sat;
  document.getElementById('vid-zoom-val').innerText = document.getElementById('vid-zoom').value;

  ctx.filter = 'brightness(' + bright + '%) contrast(' + contrast + '%) saturate(' + sat + '%)';

  const totalZoom = zoomScale * userZoom;
  const w = canvas.width * totalZoom;
  const h = canvas.height * totalZoom;
  const panX = scene.type === 'image' ? Math.sin(tick * 0.04) * 12 : 0;
  const offsetX = ((canvas.width - w) / 2) + panX;
  const offsetY = (canvas.height - h) / 2;

  ctx.drawImage(scene.media, offsetX, offsetY, w, h);
  ctx.filter = 'none';

  if (scene.subtitle && scene.subtitle.trim() !== '') {
    const fontSize = canvas.width > 600 ? 30 : 25;
    ctx.font = 'bold ' + fontSize + 'px sans-serif';
    ctx.fillStyle = subColor;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 6;
    ctx.textAlign = 'center';

    const maxTextWidth = canvas.width - 70;
    const words = scene.subtitle.split(' ');
    let lines = [];
    let currentLine = '';

    for (let i = 0; i < words.length; i++) {
      let testLine = currentLine + words[i] + ' ';
      if (ctx.measureText(testLine).width > maxTextWidth && currentLine !== '') {
        lines.push(currentLine.trim());
        currentLine = words[i] + ' ';
      } else {
        currentLine = testLine;
      }
    }
    lines.push(currentLine.trim());

    let baseRatio = 0.80;
    if (textPos === 'top') baseRatio = 0.18;
    else if (textPos === 'center') baseRatio = 0.50;

    let startY = (canvas.height * baseRatio) - (lines.length * (fontSize * 0.5));
    lines.forEach(function(line, idx) {
      const yPos = startY + (idx * (fontSize + 10));
      ctx.strokeText(line, canvas.width / 2, yPos);
      ctx.fillText(line, canvas.width / 2, yPos);
    });
  }
}

function togglePlayPauseVideo() {
  if (generatedScenes.length === 0) return;
  const playBtn = document.getElementById('play-pause-btn');

  if (!isPlaying) {
    isPlaying = true;
    playBtn.innerText = '⏸️ Pause';
    if (customVoiceAudio) {
      customVoiceAudio.currentTime = 0;
      customVoiceAudio.play();
    }
    playSceneSequence(currentPlaySceneIndex);
  } else {
    stopVideoPlayback();
  }
}

function playSceneSequence(index) {
  if (!isPlaying) return;
  if (index >= generatedScenes.length) {
    stopVideoPlayback();
    currentPlaySceneIndex = 0;
    drawSceneOnCanvas(0, 1.0, 0);
    return;
  }

  currentPlaySceneIndex = index;
  const scene = generatedScenes[index];
  const speed = parseFloat(document.getElementById('vid-speed').value) || 1.0;

  if (!customVoiceAudio && scene.subtitle) {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(scene.subtitle);
    utter.lang = document.getElementById('voice-lang').value;
    utter.rate = speed;
    window.speechSynthesis.speak(utter);
  }

  if (scene.type === 'video') {
    scene.media.currentTime = scene.trimStart || 0;
    scene.media.playbackRate = speed;
    scene.media.play();
  }

  let tick = 0;
  let zoom = 1.0;
  clearInterval(activePlaybackInterval);
  activePlaybackInterval = setInterval(function() {
    tick++;
    zoom += 0.002;
    drawSceneOnCanvas(index, zoom, tick);
  }, 40);

  const clipDurationMs = ((scene.trimEnd - scene.trimStart) * 1000) / speed;
  clearTimeout(sceneTimeoutId);
  sceneTimeoutId = setTimeout(function() {
    if (scene.type === 'video') scene.media.pause();
    playSceneSequence(index + 1);
  }, clipDurationMs);
}

function stopVideoPlayback() {
  isPlaying = false;
  clearInterval(activePlaybackInterval);
  clearTimeout(sceneTimeoutId);
  window.speechSynthesis.cancel();
  if (customVoiceAudio) customVoiceAudio.pause();
  generatedScenes.forEach(function(s) { if (s.type === 'video') s.media.pause(); });
  document.getElementById('play-pause-btn').innerText = '▶️ Play';
}

function exportAutoShortsVideo() {
  if (generatedScenes.length === 0) return;
  const canvas = document.getElementById('shorts-canvas');
  const exportBtn = document.getElementById('export-shorts-btn');
  exportBtn.innerText = '⏳ Exporting Video...';

  const stream = canvas.captureStream(25);
  const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
  let chunks = [];

  recorder.ondataavailable = function(e) { if (e.data.size > 0) chunks.push(e.data); };
  recorder.onstop = function() {
    const blob = new Blob(chunks, { type: 'video/webm' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'SkillSphere-AI-Video.webm';
    a.click();
    exportBtn.innerText = '⬇️ Export & Download Video';
  };

  recorder.start();
  currentPlaySceneIndex = 0;
  togglePlayPauseVideo();

  const totalSec = generatedScenes.reduce(function(acc, s) { return acc + (s.trimEnd - s.trimStart); }, 0);
  setTimeout(function() {
    stopVideoPlayback();
    recorder.stop();
  }, totalSec * 1000);
}

/* =========================================================
   3. PRO PHOTO & THUMBNAIL STUDIO
   ========================================================= */
function loadImageToEditor(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    uploadedImage = new Image();
    uploadedImage.onload = function() {
      document.getElementById('editor-workspace').style.display = 'grid';
      applyFilters();
    };
    uploadedImage.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function applyPreset(type) {
  const b = document.getElementById('brightness');
  const c = document.getElementById('contrast');
  const s = document.getElementById('saturation');
  const h = document.getElementById('hue');
  if (type === 'vivid') { b.value = 110; c.value = 120; s.value = 150; h.value = 0; }
  if (type === 'bw') { b.value = 105; c.value = 130; s.value = 0; h.value = 0; }
  if (type === 'vintage') { b.value = 105; c.value = 90; s.value = 70; h.value = 25; }
  if (type === 'warm') { b.value = 108; c.value = 110; s.value = 125; h.value = 15; }
  applyFilters();
}

function applyFilters() {
  if (!uploadedImage) return;
  const canvas = document.getElementById('editor-canvas');
  const ctx = canvas.getContext('2d');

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

  canvas.width = uploadedImage.width;
  canvas.height = uploadedImage.height;

  ctx.filter = 'brightness(' + bright + '%) contrast(' + contrast + '%) saturate(' + sat + '%) blur(' + blur + 'px) hue-rotate(' + hue + 'deg)';
  ctx.drawImage(uploadedImage, 0, 0);
  ctx.filter = 'none';

  if (border > 0) {
    ctx.strokeStyle = textColor;
    ctx.lineWidth = border * 2;
    ctx.strokeRect(0, 0, canvas.width, canvas.height);
  }

  if (text.trim() !== '') {
    const fontSize = Math.max(36, Math.floor(canvas.width / 15));
    ctx.font = 'bold ' + fontSize + 'px sans-serif';
    ctx.fillStyle = textColor;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = Math.max(6, fontSize / 8);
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
  applyFilters();
}

function downloadEditedPhoto() {
  const canvas = document.getElementById('editor-canvas');
  const link = document.createElement('a');
  link.download = 'SkillSphere-Edited-Photo.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
}

/* =========================================================
   4. AUTO CV BUILDER
   ========================================================= */
function loadCVPhoto(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) { cvPhotoDataUrl = e.target.result; };
  reader.readAsDataURL(file);
}

function generateAutoCV() {
  const name = document.getElementById('cv-name').value.trim() || 'Your Full Name';
  const role = document.getElementById('cv-role').value.trim() || 'Professional Title';
  const contact = document.getElementById('cv-contact').value.trim() || 'email@example.com | +8801XXXXXXXXX | Bangladesh';
  const edu = document.getElementById('cv-education').value.trim() || 'Bachelor Degree / Higher Secondary';
  const skills = document.getElementById('cv-skills').value.trim() || 'Communication, Problem Solving, Digital Tools';
  const exp = document.getElementById('cv-experience').value.trim() || 'Developed practical projects & collaborative work';
  const themeColor = document.getElementById('cv-theme').value;

  const photoHtml = cvPhotoDataUrl ? '<img src="' + cvPhotoDataUrl + '" class="cv-photo-preview" style="border-color:' + themeColor + ';">' : '';

  const paper = document.getElementById('cv-preview-paper');
  paper.innerHTML =
    '<div class="cv-header-flex" style="border-bottom-color:' + themeColor + ';">' +
      '<div>' +
        '<h1 style="color:' + themeColor + '; font-size:26px;">' + name + '</h1>' +
        '<p style="font-weight:bold; font-size:16px; color:#334155;">' + role + '</p>' +
        '<p style="font-size:13.5px; color:#64748b;">' + contact + '</p>' +
      '</div>' +
      photoHtml +
    '</div>' +
    '<h3 style="color:' + themeColor + ';">PROFESSIONAL SUMMARY</h3>' +
    '<p>Dedicated and detail-oriented ' + role + ' with strong expertise in ' + skills + '. Passionate about delivering high-quality results and continuous growth.</p>' +
    '<h3 style="color:' + themeColor + ';">KEY SKILLS</h3>' +
    '<p>' + skills + '</p>' +
    '<h3 style="color:' + themeColor + ';">EXPERIENCE & PROJECTS</h3>' +
    '<p>' + exp + '</p>' +
    '<h3 style="color:' + themeColor + ';">EDUCATION</h3>' +
    '<p>' + edu + '</p>';

  document.getElementById('cv-result-wrapper').style.display = 'block';
}

function printOrSaveCV() {
  window.print();
}

function copyCVText() {
  const text = document.getElementById('cv-preview-paper').innerText;
  navigator.clipboard.writeText(text);
  alert('CV text copied to clipboard!');
}

/* =========================================================
   5. FREE AI IMAGE CREATOR (TEXT + REFERENCE PHOTO REMIX)
   ========================================================= */
function handleRefImageSelect(event) {
  const file = event.target.files[0];
  const label = document.getElementById('ref-img-label');
  if (!file) {
    refImageBase64 = null;
    if (label) label.innerText = 'Optional: Upload Reference Photo';
    return;
  }
  const reader = new FileReader();
  reader.onload = function(e) {
    refImageBase64 = e.target.result;
    if (label) label.innerText = '✅ Photo Attached (' + file.name.substring(0, 14) + '...)';
  };
  reader.readAsDataURL(file);
}

async function generateFreeImage() {
  if (!checkAndDeductCredit()) return;

  const promptInput = document.getElementById('image-prompt-input').value.trim();
  const style = document.getElementById('img-style').value;
  const ratioVal = document.getElementById('img-ratio').value;

  if (!promptInput) {
    alert('দয়া করে ছবির বর্ণনা (Prompt) লিখুন!');
    return;
  }

  let aspectRatio = '1:1';
  if (ratioVal === '1280x720') aspectRatio = '16:9';
  if (ratioVal === '720x1280') aspectRatio = '9:16';

  const loader = document.getElementById('img-loader');
  const box = document.getElementById('generated-image-box');
  const img = document.getElementById('ai-generated-img');

  loader.innerText = refImageBase64
    ? '🎨 আপনার আপলোড করা ছবিটি এআই দিয়ে রূপান্তর করা হচ্ছে...'
    : '🎨 Google AI দিয়ে ওয়াটারমার্ক-ফ্রি ছবি তৈরি হচ্ছে...';
  loader.style.display = 'block';
  box.style.display = 'none';

  const cleanImageUrl = await generateGoogleImagen(promptInput + ', ' + style + ', masterpiece, clean', aspectRatio, refImageBase64);

  img.onload = function() {
    loader.style.display = 'none';
    box.style.display = 'block';
  };

  img.src = cleanImageUrl;
}

function downloadGeneratedImage() {
  const img = document.getElementById('ai-generated-img');
  if (!img.src) return;
  const a = document.createElement('a');
  a.href = img.src;
  a.download = 'SkillSphere-Clean-AI-Art.jpg';
  a.click();
}

/* =========================================================
   6. FOOTER MODAL
   ========================================================= */
function showInfo(type) {
  const modal = document.getElementById('info-modal');
  const title = document.getElementById('modal-title');
  const body = document.getElementById('modal-body');

  if (type === 'founder') {
    title.innerText = '👨‍💻 About the Founder';
    body.innerHTML = '<p><strong>Anirban Mallick</strong> (B.Sc. in Computer Science & Engineering) built SkillSphere AI to make AI education, video creation, and career tools accessible to everyone in Bangla and English.</p>';
  } else if (type === 'about') {
    title.innerText = '🌐 About SkillSphere AI';
    body.innerHTML = '<p>SkillSphere AI is an all-in-one browser-based AI learning and content creation studio.</p>';
  } else if (type === 'privacy') {
    title.innerText = '🔒 Privacy Policy';
    body.innerHTML = '<p>All video editing, photo adjustments, and CV generation run locally in your browser. We do not store your personal files.</p>';
  } else {
    title.innerText = '📞 Contact Us';
    body.innerHTML = '<p>For support, collaborations, or inquiries, reach out via our official channels.</p>';
  }
  modal.style.display = 'flex';
}

function closeModal(event) {
  if (event.target.id === 'info-modal') {
    document.getElementById('info-modal').style.display = 'none';
  }
}

/* =========================================================
  /* =========================================================
   7. AUTO-LOADER FIREBASE AUTH, FIRESTORE & PAYMENT SYSTEM
   ========================================================= */
const firebaseConfig = {
  apiKey: "AIzaSyBMli-HDDnvVuP5H1EdlosTCVRmtAUxmvE",
  authDomain: "firebaseapp.com",
  projectId: "skillsphere-994b5",
  storageBucket: "skillsphere-994b5.firebasestorage.app",
  messagingSenderId: "696613502563",
  appId: "1:696613502563:web:4184c78ea6e897f8794256",
  measurementId: "G-ZX43EBEDM3"
};

let auth = null;
let db = null;
let currentUser = null;
let deferredInstallPrompt = null;

window.addEventListener('beforeinstallprompt', function(e) {
  e.preventDefault();
  deferredInstallPrompt = e;
});

function installPWAApp() {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    deferredInstallPrompt.userChoice.then(function() {
      deferredInstallPrompt = null;
    });
  } else {
    alert('📲 অ্যাপ হিসেবে ইনস্টল করতে:\n\n• Android Chrome: উপরে ডানপাশে 3-dot (⋮) মেনুতে ক্লিক করে "Add to Home screen" বা "Install app" চাপুন।\n• iPhone Safari: নিচে Share বাটনে ক্লিক করে "Add to Home Screen" চাপুন।\n• Laptop Chrome/Edge: অ্যাড্রেস বারের ডানপাশে Install আইকনে ক্লিক করুন।');
  }
}

function loadScriptAsync(src) {
  return new Promise(function(resolve, reject) {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

async function bootFirebaseEngine() {
  try {
    if (typeof firebase === 'undefined') {
      const cdnBase = ['https://', 'gstatic.com', '/firebasejs/10.12.2/'].join('');
      await loadScriptAsync(cdnBase + 'firebase-app-compat.js');
      await loadScriptAsync(cdnBase + 'firebase-auth-compat.js');
      await loadScriptAsync(cdnBase + 'firebase-firestore-compat.js');
    }

    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
    auth = firebase.auth();
    db = firebase.firestore();

    auth.onAuthStateChanged(async function(user) {
      if (user) {
        const userRef = db.collection('users').doc(user.uid);
        const docSnap = await userRef.get();

        if (docSnap.exists) {
          currentUser = docSnap.data();
        } else {
          currentUser = {
            uid: user.uid,
            name: user.displayName || user.email.split('@')[0],
            email: user.email,
            trialStart: Date.now(),
            isPro: false
          };
          await userRef.set(currentUser);
        }

        document.body.classList.remove('app-locked');
        const authModal = document.getElementById('auth-modal');
        if (authModal) authModal.style.display = 'none';
        updateSaaSNavbarUI();

        if (!currentUser.isPro && getRemainingTrialDays(currentUser) <= 0) {
          alert('আপনার ১৫ দিনের ফ্রি ট্রায়াল শেষ হয়ে গেছে! আনলিমিটেড ব্যবহারের জন্য Upgrade Pro প্যাকেজটি নিন।');
          openPaymentModal();
        }
      } else {
        currentUser = null;
        updateSaaSNavbarUI();
        document.body.classList.add('app-locked');
        openAuthModal();
      }
    });
  } catch (err) {
    console.error('Firebase load error:', err);
  }
}

function getRemainingTrialDays(userObj) {
  if (!userObj || !userObj.trialStart) return 15;
  const msInDay = 1000 * 60 * 60 * 24;
  const daysPassed = Math.floor((Date.now() - userObj.trialStart) / msInDay);
  return Math.max(0, 15 - daysPassed);
}

function switchAuthMode(mode) {
  const loginView = document.getElementById('login-view');
  const signupView = document.getElementById('signup-view');
  if (!loginView || !signupView) return;
  if (mode === 'signup') {
    loginView.style.display = 'none';
    signupView.style.display = 'block';
  } else {
    signupView.style.display = 'none';
    loginView.style.display = 'block';
  }
}

function updateSaaSNavbarUI() {
  const creditBadge = document.getElementById('user-credit-badge');
  const upgradeBtn = document.getElementById('upgrade-pro-btn');
  const authBtn = document.getElementById('auth-nav-btn');

  if (!creditBadge || !authBtn) return;

  if (currentUser) {
    authBtn.innerText = '👤 ' + currentUser.name.split(' ')[0] + ' (Logout)';
    authBtn.onclick = logoutUser;

    if (currentUser.isPro) {
      creditBadge.innerText = '👑 PRO UNLIMITED';
      creditBadge.style.borderColor = '#10b981';
      creditBadge.style.color = '#10b981';
      if (upgradeBtn) upgradeBtn.style.display = 'none';
    } else {
      const daysLeft = getRemainingTrialDays(currentUser);
      creditBadge.innerText = '🎁 ' + daysLeft + ' Days Free Left';
      if (upgradeBtn) upgradeBtn.style.display = 'inline-block';
    }
  } else {
    authBtn.innerText = '🔐 Log In';
    authBtn.onclick = openAuthModal;
    creditBadge.innerText = '🎁 15 Days Free Trial';
    if (upgradeBtn) upgradeBtn.style.display = 'inline-block';
  }
}

function openAuthModal() {
  switchAuthMode('login');
  const authModal = document.getElementById('auth-modal');
  if (authModal) authModal.style.display = 'flex';
}

function openPaymentModal() {
  if (!currentUser) {
    openAuthModal();
    return;
  }
  const payModal = document.getElementById('payment-modal');
  if (payModal) payModal.style.display = 'flex';
}

async function handleGoogleLogin() {
  if (!auth) {
    await bootFirebaseEngine();
  }
  if (!auth) {
    alert('ইন্টারনেট সংযোগ চেক করুন অথবা পেজটি রিফ্রেশ দিন।');
    return;
  }
  try {
    const provider = new firebase.auth.GoogleAuthProvider();
    await auth.signInWithPopup(provider);
  } catch (err) {
    if (err.code === 'auth/popup-blocked') {
      const provider = new firebase.auth.GoogleAuthProvider();
      auth.signInWithRedirect(provider);
    } else {
      alert('Google Login Error: ' + err.message);
    }
  }
}

async function handleLoginSubmit() {
  const email = document.getElementById('login-email').value.trim();
  const pass = document.getElementById('login-pass').value.trim();

  if (!email || !pass) {
    alert('দয়া করে আপনার Email এবং Password লিখুন!');
    return;
  }
  if (!auth) await bootFirebaseEngine();

  try {
    await auth.signInWithEmailAndPassword(email, pass);
  } catch (err) {
    alert('লগইন ব্যর্থ হয়েছে: ' + err.message);
  }
}

async function handleSignupSubmit() {
  const name = document.getElementById('signup-name').value.trim();
  const email = document.getElementById('signup-email').value.trim();
  const pass = document.getElementById('signup-pass').value.trim();

  if (!name || !email || pass.length < 6) {
    alert('দয়া করে আপনার নাম, সঠিক Email এবং কমপক্ষে ৬ অক্ষরের Password দিন!');
    return;
  }
  if (!auth) await bootFirebaseEngine();

  try {
    const cred = await auth.createUserWithEmailAndPassword(email, pass);
    await cred.user.updateProfile({ displayName: name });
    await db.collection('users').doc(cred.user.uid).set({
      uid: cred.user.uid,
      name: name,
      email: email,
      trialStart: Date.now(),
      isPro: false
    });
    alert('🎉 অভিনন্দন ' + name + '! আপনার অ্যাকাউন্ট তৈরি হয়েছে এবং ১৫ দিনের ফ্রি ট্রায়াল চালু হয়েছে।');
  } catch (err) {
    alert('সাইনআপ এরর: ' + err.message);
  }
}

function logoutUser() {
  if (confirm('আপনি কি লগআউট করতে চান?') && auth) {
    auth.signOut();
  }
}

function checkAndDeductCredit() {
  if (!currentUser) {
    openAuthModal();
    return false;
  }
  if (currentUser.isPro) return true;

  if (getRemainingTrialDays(currentUser) <= 0) {
    alert('আপনার ১৫ দিনের ফ্রি ট্রায়াল শেষ হয়ে গেছে! আনলিমিটেড ব্যবহারের জন্য Upgrade Pro প্যাকেজটি নিন।');
    openPaymentModal();
    return false;
  }
  return true;
}

async function submitPaymentUpgrade() {
  const method = document.getElementById('pay-method').value;
  const sender = document.getElementById('pay-sender').value.trim();
  const trxid = document.getElementById('pay-trxid').value.trim();

  if (!sender || trxid.length < 5) {
    alert('দয়া করে আপনার পেমেন্ট নম্বর এবং সঠিক Transaction ID (TrxID) লিখুন!');
    return;
  }

  try {
    await db.collection('payments').add({
      uid: currentUser.uid,
      userName: currentUser.name,
      email: currentUser.email,
      method: method,
      sender: sender,
      trxid: trxid,
      amount: '499 BDT',
      createdAt: new Date().toLocaleString()
    });

    await db.collection('users').doc(currentUser.uid).update({ isPro: true });
    currentUser.isPro = true;

    document.getElementById('payment-modal').style.display = 'none';
    updateSaaSNavbarUI();
    alert('🎉 অভিনন্দন! আপনার ' + method + ' পেমেন্ট (TrxID: ' + trxid + ') সার্ভারে গৃহীত হয়েছে এবং Pro Unlimited অ্যাক্সেস চালু হয়েছে!');
  } catch (err) {
    alert('পেমেন্ট সাবমিট এরর: ' + err.message);
  }
}

bootFirebaseEngine();
