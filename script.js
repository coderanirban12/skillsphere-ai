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

let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
});

function installPWAApp() {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(() => { deferredPrompt = null; });
  } else {
    alert('ব্রাউজার মেনু (⋮) থেকে "Add to Home Screen" বা "Install App" সিলেক্ট করে অ্যাপটি ইনস্টল করুন!');
  }
}

function checkAndDeductCredit() {
  return true;
}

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
    document.getElementById('tab-mentor').innerText = '🧠 এআই অ্যাসিস্ট্যান্ট ও মেন্টর';
    document.getElementById('tab-autovid').innerText = '🎬 এআই ও ক্লাস ভিডিও এডিটর';
    document.getElementById('tab-edit').innerText = '🎛️ প্রো ফটো স্টুডিও';
    document.getElementById('tab-cv').innerText = '📄 অটো সিভি (CV)';
    document.getElementById('tab-img').innerText = '🎨 ফ্রি এআই ছবি তৈরি';
    document.getElementById('ask-btn').innerText = 'উত্তর জানুন ✨';
  } else {
    if (langBtn) langBtn.innerText = '🇧🇩 বাংলা';
    document.getElementById('hero-title').innerText = 'Master Any Skill & Create Content with AI';
    document.getElementById('hero-subtitle').innerText = 'Generate real AI videos from Bangla/English prompts, edit 5–15 min class videos with pro controls, record voiceovers, build CVs & generate clean AI art.';
    document.getElementById('tab-mentor').innerText = '🧠 AI Assistant & Mentor';
    document.getElementById('tab-autovid').innerText = '🎬 AI & Pro Video Editor (5s–15m)';
    document.getElementById('tab-edit').innerText = '🎛️ Pro Photo Studio';
    document.getElementById('tab-cv').innerText = '📄 Auto CV Builder';
    document.getElementById('tab-img').innerText = '🎨 Free AI Image Creator';
    document.getElementById('ask-btn').innerText = 'Ask AI ✨';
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

  const mainKeyword = (promptText || 'technology')
    .split(',')[0]
    .replace(/picture|photo|image|realistic|8k|detailed|masterpiece|clean|generate|give|me|a|an|the/gi, '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim() || 'technology';

  try {
    const wikiHost = 'https://' + 'commons.wikimedia.org';
    const api = wikiHost + '/w/api.php?action=query&generator=search&gsrsearch=' +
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

  const flickrHost = 'https://' + 'loremflickr.com';
  return flickrHost + '/' + w + '/' + h + '/' + encodeURIComponent(mainKeyword);
}

async function callGeminiAPI(promptText) {
  try {
    const response = await fetch('/.netlify/functions/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: promptText })
    });
    const result = await response.json();
    if (!response.ok) {
      return { _apiError: JSON.stringify(result) };
    }
    return result;
  } catch (e) {
    return { _apiError: e.message };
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
   1. SMART 2-PART REAL AI ASSISTANT (PROMPT-BASED)
   ========================================================= */
async function askSmartMentor() {
  if (!checkAndDeductCredit()) return;

  const inputEl = document.getElementById('topic-input');
  const topic = inputEl ? inputEl.value.trim() : '';
  const modeEl = document.getElementById('mentor-mode');
  const mode = modeEl ? modeEl.value : 'both';

  if (!topic) {
    alert('দয়া করে আপনার প্রশ্ন বা প্রম্পট লিখুন! (Please enter your prompt)');
    return;
  }

  const loader = document.getElementById('loading-spinner');
  const wrapper = document.getElementById('ai-output-wrapper');
  const outputCard = document.getElementById('ai-output');
  const askBtn = document.getElementById('ask-btn');

  loader.innerText = '⏳ AI আপনার প্রম্পট অনুযায়ী আসল সমাধান তৈরি করছে...';
  loader.style.display = 'block';
  wrapper.style.display = 'none';
  if (askBtn) askBtn.disabled = true;

  let langInstruction = 'Write each part clearly in BOTH English AND natural Bengali (বাংলা) so anyone can understand and apply it immediately.';
  if (mode === 'bn') langInstruction = 'Write the entire response clearly and naturally in Bengali (বাংলা).';
  if (mode === 'en') langInstruction = 'Write the entire response clearly and naturally in English.';

  const systemPrompt =
    'You are an advanced, practical AI Assistant (like ChatGPT). The user asked: "' + topic + '".\n' +
    'Give a 100% real, direct, specific, and complete answer tailored strictly to what the user asked (if they ask for platforms, list real websites and how they work; if they ask for code, write full clean working code; if they ask for writing, ideas, or tutorials, write the complete ready-to-use output). NEVER use generic filler or placeholder templates.\n' +
    langInstruction + '\n\n' +
    'Divide your response into EXACTLY 2 parts using these exact labels:\n' +
    'PART1_TITLE: 🎯 সরাসরি ও পূর্ণাঙ্গ সমাধান (Direct & Complete Solution)\n' +
    'PART1_BODY: [Write the full, detailed, ready-to-use answer to the user prompt here]\n' +
    'PART1_IMG: [2 simple English search keywords for a relevant photo]\n' +
    'PART2_TITLE: 🚀 বাস্তব উদাহরণ ও পরবর্তী করণীয় (Practical Example & Action Plan)\n' +
    'PART2_BODY: [Write real-world examples, exact websites/tools, pro tips, or next steps to apply this 100% effectively]\n' +
    'PART2_IMG: [2 simple English search keywords for a relevant photo]';

  let parts = [];
  const data = await callGeminiAPI(systemPrompt);

  if (data && data.candidates && data.candidates[0] && data.candidates[0].content) {
    const rawText = data.candidates[0].content.parts[0].text;

    for (let i = 1; i <= 2; i++) {
      const titleMatch = rawText.match(new RegExp('PART' + i + '_TITLE:\\s*(.*)'));
      const bodyMatch = rawText.match(new RegExp('PART' + i + '_BODY:\\s*([\\s\\S]*?)(?=PART' + i + '_IMG:|$)'));
      const imgMatch = rawText.match(new RegExp('PART' + i + '_IMG:\\s*(.*)'));

      if (bodyMatch) {
        parts.push({
          title: titleMatch ? titleMatch[1].trim() : (i === 1 ? '🎯 সরাসরি সমাধান' : '🚀 বাস্তব উদাহরণ ও করণীয়'),
          text: bodyMatch[1].trim(),
          imgPrompt: imgMatch ? imgMatch[1].trim() : 'technology'
        });
      }
    }

    if (parts.length === 0 && rawText.trim().length > 0) {
      parts.push({
        title: '🎯 AI সমাধান (Direct Answer)',
        text: rawText.trim(),
        imgPrompt: 'artificial intelligence'
      });
    }
  }

  if (askBtn) askBtn.disabled = false;

  if (parts.length === 0) {
    loader.style.display = 'none';
    const realErr = (data && data._apiError) ? data._apiError : JSON.stringify(data);
    alert('AI সার্ভার এরর:\n' + realErr);
    return;
  }

  outputCard.innerHTML = '';

  for (let i = 0; i < parts.length; i++) {
    const item = parts[i];
    const cleanImgData = await fetchUnlimitedRealPhoto(item.imgPrompt, '16:9');
    const formattedExp = item.text
      .replace(/```([\s\(\S\)]*?)```/g, '<pre style="background:#0f172a;color:#f8fafc;padding:12px;border-radius:8px;overflow-x:auto;font-size:13px;margin:8px 0;"><code>$1</code></pre>')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\n/g, '<br>');

    outputCard.innerHTML +=
      '<div class="mentor-step-card">' +
        '<div class="mentor-step-text">' +
          '<h3>' + item.title + '</h3>' +
          '<p>' + formattedExp + '</p>' +
        '</div>' +
        '<img src="' + cleanImgData + '" alt="Visual" class="mentor-step-img" onerror="this.style.display=\'none\'">' +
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
  alert('Answer copied to clipboard!');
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
  ctx.fillText((titleText || 'SKILLSPHERE AI').substring(0, 34).toUpperCase(), w / 2, h / 2);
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
}

async function splitVideoClip(index) {
  const clip = generatedScenes[index];
  if (!clip || clip.type !== 'video') return;
  const mid = Math.floor((clip.trimStart + clip.trimEnd) / 2);
  if (mid <= clip.trimStart || mid >= clip.trimEnd) return;
  const newVid = await loadVideoClipAsync(clip.objectUrl);
  const secondHalf = {
    type: 'video',
    objectUrl: clip.objectUrl,
    subtitle: clip.subtitle,
    media: newVid,
    trimStart: mid,
    trimEnd: clip.trimEnd,
    fullDuration: clip.fullDuration
  };
  clip.trimEnd = mid;
  generatedScenes.splice(index + 1, 0, secondHalf);
  renderScenesTimelineUI();
}

function moveSceneOrder(index, dir) {
  const newIdx = index + dir;
  if (newIdx < 0 || newIdx >= generatedScenes.length) return;
  const temp = generatedScenes[index];
  generatedScenes[index] = generatedScenes[newIdx];
  generatedScenes[newIdx] = temp;
  renderScenesTimelineUI();
}

function deleteSceneClip(index) {
  if (generatedScenes.length <= 1) return;
  generatedScenes.splice(index, 1);
  renderScenesTimelineUI();
}

function updateSceneSubtitle(index, val) {
  if (generatedScenes[index]) generatedScenes[index].subtitle = val;
  if (currentPlaySceneIndex === index) refreshCurrentVideoFrame();
}

async function replaceSceneMedia(index, event) {
  const file = event.target.files[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  if (file.type.indexOf('video/') === 0) {
    const vid = await loadVideoClipAsync(url);
    const dur = Math.round(vid.duration) || 10;
    generatedScenes[index] = { type: 'video', objectUrl: url, subtitle: generatedScenes[index].subtitle, media: vid, trimStart: 0, trimEnd: dur, fullDuration: dur };
  } else {
    const img = await loadDirectFileImage(url);
    generatedScenes[index] = { type: 'image', subtitle: generatedScenes[index].subtitle, media: img, trimStart: 0, trimEnd: 5 };
  }
  renderScenesTimelineUI();
  previewSpecificClip(index);
}

function previewSpecificClip(index) {
  stopVideoPlayback();
  currentPlaySceneIndex = index;
  drawSceneOnCanvas(index, 1.0, 0);
}

function applyVideoPreset(preset) {
  const b = document.getElementById('vid-brightness');
  const c = document.getElementById('vid-contrast');
  const s = document.getElementById('vid-saturation');
  if (preset === 'normal') { b.value = 100; c.value = 100; s.value = 100; }
  if (preset === 'cinema') { b.value = 95; c.value = 125; s.value = 85; }
  if (preset === 'vivid') { b.value = 108; c.value = 115; s.value = 145; }
  if (preset === 'bw') { b.value = 105; c.value = 130; s.value = 0; }
  refreshCurrentVideoFrame();
}

function updateVideoSpeed() {
  const sp = document.getElementById('vid-speed').value;
  document.getElementById('vid-speed-val').innerText = parseFloat(sp).toFixed(2);
}

function refreshCurrentVideoFrame() {
  document.getElementById('vid-zoom-val').innerText = document.getElementById('vid-zoom').value;
  document.getElementById('vid-bright-val').innerText = document.getElementById('vid-brightness').value;
  document.getElementById('vid-contrast-val').innerText = document.getElementById('vid-contrast').value;
  document.getElementById('vid-sat-val').innerText = document.getElementById('vid-saturation').value;
  drawSceneOnCanvas(currentPlaySceneIndex, 1.0, 0);
}

function drawSceneOnCanvas(index, zoomFactor) {
  const scene = generatedScenes[index];
  if (!scene) return;
  const canvas = document.getElementById('shorts-canvas');
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;

  const userZoom = (parseInt(document.getElementById('vid-zoom')?.value || 100, 10) / 100) * (zoomFactor || 1.0);
  const bright = document.getElementById('vid-brightness')?.value || 100;
  const contrast = document.getElementById('vid-contrast')?.value || 100;
  const sat = document.getElementById('vid-saturation')?.value || 100;

  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.filter = `brightness(${bright}%) contrast(${contrast}%) saturate(${sat}%)`;
  const drawW = w * userZoom;
  const drawH = h * userZoom;
  const offsetX = (w - drawW) / 2;
  const offsetY = (h - drawH) / 2;
  ctx.drawImage(scene.media, offsetX, offsetY, drawW, drawH);
  ctx.restore();

  if (scene.subtitle) {
    const pos = document.getElementById('vid-text-pos')?.value || 'bottom';
    const color = document.getElementById('vid-text-color')?.value || '#facc15';
    let yPos = h - 70;
    if (pos === 'top') yPos = 70;
    if (pos === 'center') yPos = h / 2;

    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(20, yPos - 36, w - 40, 56);
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText(scene.subtitle.substring(0, 55), w / 2, yPos);
  }
}

function togglePlayPauseVideo() {
  if (isPlaying) {
    stopVideoPlayback();
  } else {
    if (generatedScenes.length === 0) return;
    isPlaying = true;
    const btn = document.getElementById('play-pause-btn');
    if (btn) btn.innerText = '⏸️ Pause';
    if (customVoiceAudio) { customVoiceAudio.currentTime = 0; customVoiceAudio.play(); }
    playSceneSequence(currentPlaySceneIndex);
  }
}

function playSceneSequence(index) {
  if (!isPlaying) return;
  if (index >= generatedScenes.length) {
    stopVideoPlayback();
    currentPlaySceneIndex = 0;
    return;
  }

  currentPlaySceneIndex = index;
  const scene = generatedScenes[index];
  const speed = parseFloat(document.getElementById('vid-speed')?.value || 1.0);
  const durationMs = Math.max(1500, ((scene.trimEnd - scene.trimStart) * 1000) / speed);

  if (!customVoiceAudio && scene.subtitle && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(scene.subtitle);
    utt.lang = document.getElementById('voice-lang')?.value || 'bn-BD';
    utt.rate = speed;
    window.speechSynthesis.speak(utt);
  }

  if (scene.type === 'video') {
    scene.media.currentTime = scene.trimStart;
    scene.media.playbackRate = speed;
    scene.media.play();
  }

  let tick = 0;
  clearInterval(activePlaybackInterval);
  activePlaybackInterval = setInterval(function() {
    tick += 50;
    const zoom = 1 + (tick / durationMs) * 0.06;
    drawSceneOnCanvas(index, zoom);
  }, 50);

  clearTimeout(sceneTimeoutId);
  sceneTimeoutId = setTimeout(function() {
    if (scene.type === 'video') scene.media.pause();
    playSceneSequence(index + 1);
  }, durationMs);
}

function stopVideoPlayback() {
  isPlaying = false;
  clearInterval(activePlaybackInterval);
  clearTimeout(sceneTimeoutId);
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  if (customVoiceAudio) customVoiceAudio.pause();
  generatedScenes.forEach(s => { if (s.type === 'video') s.media.pause(); });
  const btn = document.getElementById('play-pause-btn');
  if (btn) btn.innerText = '▶️ Play';
}

function exportAutoShortsVideo() {
  const canvas = document.getElementById('shorts-canvas');
  if (!canvas || generatedScenes.length === 0) return;
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
  const chunks = [];
  recorder.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data); };
  recorder.onstop = () => {
    const blob = new Blob(chunks, { type: 'video/webm' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'SkillSphere-AI-Video.webm';
    a.click();
  };
  alert('ভিডিও রেন্ডারিং ও ডাউনলোড শুরু হচ্ছে—ভিডিওটি শেষ না হওয়া পর্যন্ত অপেক্ষা করুন!');
  currentPlaySceneIndex = 0;
  recorder.start();
  togglePlayPauseVideo();
  const totalMs = generatedScenes.reduce((sum, s) => sum + ((s.trimEnd - s.trimStart) * 1000), 0);
  setTimeout(() => {
    stopVideoPlayback();
    if (recorder.state !== 'inactive') recorder.stop();
  }, totalMs + 400);
}

/* =========================================================
   3. PRO PHOTO & THUMBNAIL STUDIO
   ========================================================= */
function loadImageToEditor(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      uploadedImage = img;
      document.getElementById('editor-workspace').style.display = 'grid';
      applyFilters();
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function applyFilters() {
  if (!uploadedImage) return;
  const canvas = document.getElementById('editor-canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = uploadedImage.width;
  canvas.height = uploadedImage.height;

  const b = document.getElementById('brightness').value;
  const c = document.getElementById('contrast').value;
  const s = document.getElementById('saturation').value;
  const bl = document.getElementById('blur').value;
  const h = document.getElementById('hue').value;
  const border = parseInt(document.getElementById('frame-border').value, 10);
  const text = document.getElementById('overlay-text').value;
  const color = document.getElementById('text-color').value;

  document.getElementById('bright-val').innerText = b;
  document.getElementById('contrast-val').innerText = c;
  document.getElementById('sat-val').innerText = s;
  document.getElementById('blur-val').innerText = bl;
  document.getElementById('hue-val').innerText = h;
  document.getElementById('border-val').innerText = border;

  ctx.filter = `brightness(${b}%) contrast(${c}%) saturate(${s}%) blur(${bl}px) hue-rotate(${h}deg)`;
  ctx.drawImage(uploadedImage, 0, 0, canvas.width, canvas.height);
  ctx.filter = 'none';

  if (border > 0) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = border * 2;
    ctx.strokeRect(0, 0, canvas.width, canvas.height);
  }

  if (text) {
    const fontSize = Math.max(28, Math.round(canvas.width / 16));
    ctx.font = `bold ${fontSize}px sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 10;
    ctx.fillText(text, canvas.width / 2, canvas.height - fontSize);
  }
}

function applyPreset(type) {
  if (type === 'vivid') { document.getElementById('brightness').value = 110; document.getElementById('contrast').value = 120; document.getElementById('saturation').value = 150; }
  if (type === 'bw') { document.getElementById('saturation').value = 0; document.getElementById('contrast').value = 130; }
  if (type === 'vintage') { document.getElementById('brightness').value = 105; document.getElementById('contrast').value = 90; document.getElementById('hue').value = 25; }
  if (type === 'warm') { document.getElementById('brightness').value = 108; document.getElementById('saturation').value = 125; document.getElementById('hue').value = 12; }
  applyFilters();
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
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = 'SkillSphere-Edited-Photo.png';
  a.click();
}

/* =========================================================
   4. AUTO CV BUILDER
   ========================================================= */
function loadCVPhoto(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => { cvPhotoDataUrl = e.target.result; };
  reader.readAsDataURL(file);
}

async function generateAutoCV() {
  const name = document.getElementById('cv-name').value.trim() || 'Your Name';
  const role = document.getElementById('cv-role').value.trim() || 'Professional Title';
  const contact = document.getElementById('cv-contact').value.trim() || 'email@example.com | Bangladesh';
  const edu = document.getElementById('cv-education').value.trim() || 'Academic Qualification';
  const skills = document.getElementById('cv-skills').value.trim() || 'Communication, Problem Solving, AI Tools';
  const exp = document.getElementById('cv-experience').value.trim() || 'Key Projects & Achievements';
  const theme = document.getElementById('cv-theme').value;

  const loader = document.getElementById('cv-loader');
  const wrapper = document.getElementById('cv-result-wrapper');
  const paper = document.getElementById('cv-preview-paper');

  loader.style.display = 'block';
  wrapper.style.display = 'none';

  let summary = `Motivated and detail-oriented ${role} skilled in ${skills}, dedicated to delivering high-quality results.`;
  const aiRes = await callGeminiAPI(`Write a strong 2-sentence professional CV summary for ${name}, applying for ${role} with skills: ${skills}. Return only the summary text.`);
  if (aiRes && aiRes.candidates && aiRes.candidates[0]) {
    summary = aiRes.candidates[0].content.parts[0].text.trim();
  }

  const photoHtml = cvPhotoDataUrl ? `<img src="${cvPhotoDataUrl}" style="width:85px;height:85px;border-radius:50%;object-fit:cover;border:3px solid #fff;">` : '';

  paper.innerHTML = `
    <div style="background:${theme};color:#fff;padding:24px;border-radius:8px 8px 0 0;display:flex;justify-content:space-between;align-items:center;">
      <div>
        <h2 style="margin:0;font-size:26px;">${name}</h2>
        <p style="margin:4px 0;font-size:16px;opacity:0.9;">${role}</p>
        <p style="margin:4px 0;font-size:13px;opacity:0.85;">${contact}</p>
      </div>
      ${photoHtml}
    </div>
    <div style="padding:24px;background:#fff;color:#111;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 8px 8px;text-align:left;">
      <h3 style="color:${theme};border-bottom:2px solid ${theme};padding-bottom:4px;">Professional Summary</h3>
      <p>${summary}</p>
      <h3 style="color:${theme};border-bottom:2px solid ${theme};padding-bottom:4px;margin-top:16px;">Skills</h3>
      <p>${skills}</p>
      <h3 style="color:${theme};border-bottom:2px solid ${theme};padding-bottom:4px;margin-top:16px;">Projects & Experience</h3>
      <p>${exp}</p>
      <h3 style="color:${theme};border-bottom:2px solid ${theme};padding-bottom:4px;margin-top:16px;">Education</h3>
      <p>${edu}</p>
    </div>
  `;

  loader.style.display = 'none';
  wrapper.style.display = 'block';
}

function printOrSaveCV() {
  const content = document.getElementById('cv-preview-paper').innerHTML;
  const win = window.open('', '', 'width=800,height=900');
  win.document.write('<html><head><title>CV</title></head><body style="font-family:sans-serif;padding:20px;">' + content + '</body></html>');
  win.document.close();
  win.print();
}

function copyCVText() {
  navigator.clipboard.writeText(document.getElementById('cv-preview-paper').innerText);
  alert('CV text copied!');
}

/* =========================================================
   5. FREE AI IMAGE CREATOR
   ========================================================= */
function handleRefImageSelect(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    refImageBase64 = e.target.result;
    document.getElementById('ref-img-label').innerText = '✅ Photo Attached';
  };
  reader.readAsDataURL(file);
}

async function generateFreeImage() {
  const prompt = document.getElementById('image-prompt-input').value.trim();
  const style = document.getElementById('img-style').value;
  const ratioVal = document.getElementById('img-ratio').value;
  if (!prompt) { alert('ছবির বর্ণনা লিখুন!'); return; }

  let aspect = '1:1';
  if (ratioVal === '1280x720') aspect = '16:9';
  if (ratioVal === '720x1280') aspect = '9:16';

  const loader = document.getElementById('img-loader');
  const box = document.getElementById('generated-image-box');
  const imgEl = document.getElementById('ai-generated-img');

  loader.style.display = 'block';
  box.style.display = 'none';

  const finalUrl = await generateGoogleImagen(prompt + ', ' + style, aspect, refImageBase64);
  imgEl.onload = function() {
    loader.style.display = 'none';
    box.style.display = 'block';
  };
  imgEl.src = finalUrl;
}

function downloadGeneratedImage() {
  const imgEl = document.getElementById('ai-generated-img');
  const a = document.createElement('a');
  a.href = imgEl.src;
  a.download = 'SkillSphere-AI-Image.png';
  a.target = '_blank';
  a.click();
}

/* =========================================================
   6. MODALS (AUTH, PAYMENT & FOOTER INFO)
   ========================================================= */
function openAuthModal() {
  document.getElementById('modal-title').innerText = '🔐 SkillSphere AI Account';
  document.getElementById('modal-body').innerHTML = '<p>আপনি বর্তমানে <strong>15 Days Free Trial</strong> মোডে আছেন। সব AI ফিচার আনলিমিটেড ব্যবহার করতে পারেন।</p>';
  document.getElementById('info-modal').style.display = 'flex';
}

function openPaymentModal() {
  document.getElementById('modal-title').innerText = '👑 Upgrade to SkillSphere Pro';
  document.getElementById('modal-body').innerHTML = '<p>Pro ভার্সনে আনলিমিটেড HD ভিডিও এক্সপোর্ট, প্রিমিয়াম AI মডেল ও কমার্শিয়াল লাইসেন্স পাবেন।</p>';
  document.getElementById('info-modal').style.display = 'flex';
}

function showInfo(type) {
  const titleEl = document.getElementById('modal-title');
  const bodyEl = document.getElementById('modal-body');
  if (type === 'founder') {
    titleEl.innerText = '👨‍💻 Founder';
    bodyEl.innerHTML = '<p><strong>Anirban Mallick</strong> (B.Sc. in Computer Science & Engineering) — Founder & Developer of SkillSphere AI.</p>';
  } else if (type === 'about') {
    titleEl.innerText = 'ℹ️ About SkillSphere AI';
    bodyEl.innerHTML = '<p>SkillSphere AI হলো বাংলা ও ইংরেজি ভাষাভাষীদের জন্য একটি অল-ইন-ওয়ান AI লার্নিং ও কন্টেন্ট ক্রিয়েশন প্ল্যাটফর্ম।</p>';
  } else if (type === 'privacy') {
    titleEl.innerText = '🔒 Privacy Policy';
    bodyEl.innerHTML = '<p>আপনার আপলোড করা ছবি ও ভিডিও ব্রাউজারেই প্রসেস হয় এবং নিরাপদ থাকে।</p>';
  } else {
    titleEl.innerText = '📞 Contact Us';
    bodyEl.innerHTML = '<p>যেকোনো প্রয়োজনে আমাদের সাথে ইমেইলে যোগাযোগ করুন।</p>';
  }
  document.getElementById('info-modal').style.display = 'flex';
}

function closeModal(event) {
  if (event.target.id === 'info-modal') {
    document.getElementById('info-modal').style.display = 'none';
  }
}
