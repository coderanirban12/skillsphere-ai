let currentLang = 'en';
let uploadedImage = null;
let generatedScenes = [];
let selectedDurationSeconds = 30;
let cvPhotoDataUrl = null;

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
  window.speechSynthesis.onvoiceschanged = function() {
    window.speechSynthesis.getVoices();
  };
}

function toggleTheme() {
  document.body.classList.toggle('dark-mode');
  const isDark = document.body.classList.contains('dark-mode');
  document.getElementById('theme-btn').innerText = isDark ? '☀️ Light' : '🌙 Dark';
}

function switchTab(tabName, btnElement) {
  document.querySelectorAll('.tool-section').forEach(function(sec) {
    sec.style.display = 'none';
  });
  document.querySelectorAll('.tab-btn').forEach(function(btn) {
    btn.classList.remove('active');
  });
  document.getElementById('section-' + tabName).style.display = 'block';
  btnElement.classList.add('active');
}

function toggleLanguage() {
  currentLang = currentLang === 'en' ? 'bn' : 'en';
  const langBtn = document.getElementById('lang-btn');
  
  if (currentLang === 'bn') {
    langBtn.innerText = '🇺🇸 English';
    document.getElementById('hero-title').innerText = 'এআই দিয়ে যেকোনো স্কিল শিখুন ও প্রো ভিডিও এডিট করুন';
    document.getElementById('hero-subtitle').innerText = 'প্রম্পট দিয়ে এআই ভিডিও তৈরি, ৫–১৫ মিনিটের ক্লাস ভিডিও কাট ও এডিট, নিজের ভয়েসওভার, অটো সিভি এবং ফ্রি এআই ছবি—সব একদম ফ্রি।';
    document.getElementById('tab-mentor').innerText = '🧠 এআই স্কিল মেন্টর';
    document.getElementById('tab-autovid').innerText = '🎬 এআই ও ক্লাস ভিডিও এডিটর';
    document.getElementById('tab-edit').innerText = '🎛️ প্রো ফটো স্টুডিও';
    document.getElementById('tab-cv').innerText = '📄 অটো সিভি (CV)';
    document.getElementById('tab-img').innerText = '🎨 ফ্রি এআই ছবি তৈরি';
    document.getElementById('ask-btn').innerText = 'শিখুন ✨';
  } else {
    langBtn.innerText = '🇧🇩 বাংলা';
    document.getElementById('hero-title').innerText = 'Master Any Skill & Edit Videos Like a Pro with AI';
    document.getElementById('hero-subtitle').innerText = 'Generate real AI videos from prompts, cut & rearrange 5–15 min class videos, record voiceovers, edit photos & build CVs—100% free.';
    document.getElementById('tab-mentor').innerText = '🧠 AI Skill Mentor';
    document.getElementById('tab-autovid').innerText = '🎬 AI & Class Video Editor (5s–15m)';
    document.getElementById('tab-edit').innerText = '🎛️ Pro Photo Studio';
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

async function askSmartMentor() {
  const topic = document.getElementById('topic-input').value.trim();
  if (!topic) return;

  const loader = document.getElementById('loading-spinner');
  const wrapper = document.getElementById('ai-output-wrapper');
  const outputCard = document.getElementById('ai-output');
  loader.style.display = 'block';
  wrapper.style.display = 'none';

  const languageInstruction = currentLang === 'bn' 
    ? 'সম্পূর্ণ উত্তরটি সহজ ও প্রাঞ্জল বাংলা ভাষায় দাও।' 
    : 'Provide the entire response in clear, simple, international English.';

  const systemPrompt = 'You are a world-class Global Skill Mentor. ' + languageInstruction + '\n' +
    'Teach the user about: "' + topic + '" using this exact 3-step structure:\n' +
    '### 1. 💡 Simple Concept\n(Clear explanation in 3-4 lines)\n' +
    '### 2. 🌍 Real-World Example\n(Practical everyday or professional example)\n' +
    '### 3. 🎯 Quick Challenge / Quiz\n(1 multiple-choice question with the correct answer at the bottom)';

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

function fetchReliableTopicImage(keywords, sceneIndex, w, h) {
  return new Promise(function(resolve) {
    const cleanWords = keywords
      .replace(/[^a-zA-Z0-9\s]/g, ' ')
      .trim()
      .split(/\s+/)
      .slice(0, 3)
      .join(',');

    const queryTag = cleanWords || 'nature,sky,technology';
    const lockId = Math.floor(Math.random() * 10000) + sceneIndex;

    const url1 = 'https://loremflickr.com' + w + '/' + h + '/' + encodeURIComponent(queryTag) + '?lock=' + lockId;
    const url2 = 'https://picsum.photos' + lockId + '/' + w + '/' + h;

    const img1 = new Image();
    img1.crossOrigin = 'anonymous';
    let done = false;

    const fallbackTimer = setTimeout(function() {
      if (!done) {
        done = true;
        resolve(createIllustratedSceneCanvas(keywords, sceneIndex, w, h));
      }
    }, 9000);

    img1.onload = function() {
      if (!done) {
        done = true;
        clearTimeout(fallbackTimer);
        resolve(img1);
      }
    };

    img1.onerror = function() {
      const img2 = new Image();
      img2.crossOrigin = 'anonymous';
      img2.onload = function() {
        if (!done) {
          done = true;
          clearTimeout(fallbackTimer);
          resolve(img2);
        }
      };
      img2.onerror = function() {
        if (!done) {
          done = true;
          clearTimeout(fallbackTimer);
          resolve(createIllustratedSceneCanvas(keywords, sceneIndex, w, h));
        }
      };
      img2.src = url2;
    };

    img1.src = url1;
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

  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.35, 55, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '46px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🎬', w / 2, h * 0.35 + 15);

  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(titleText.substring(0, 38).toUpperCase(), w / 2, h * 0.35 + 90);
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
    canvas.style.maxWidth = '290px';
  }
}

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

      mediaRecorderVoice.ondataavailable = function(e) {
        if (e.data && e.data.size > 0) voiceChunks.push(e.data);
      };

      mediaRecorderVoice.onstop = function() {
        const blob = new Blob(voiceChunks, { type: 'audio/webm' });
        if (customVoiceBlobUrl) URL.revokeObjectURL(customVoiceBlobUrl);
        customVoiceBlobUrl = URL.createObjectURL(blob);
        customVoiceAudio = new Audio(customVoiceBlobUrl);
        customVoiceAudio.preload = 'auto';
        statusSpan.innerHTML = '✅ Voiceover Saved! <button class="mini-btn" onclick="clearCustomVoice()">❌ Use AI Voice Instead</button>';
        stream.getTracks().forEach(function(track) { track.stop(); });
      };

      mediaRecorderVoice.start(200);
      isRecordingVoice = true;
      btn.innerText = '⏹️ Stop Voice Recording';
      btn.style.backgroundColor = '#ef4444';
      btn.style.color = '#ffffff';
      statusSpan.innerText = '🔴 Recording voiceover... Speak now!';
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
  document.getElementById('voice-record-status').innerText = '🎙️ Switched to AI Voice!';
}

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
  else if (selectedDurationSeconds === 300) sceneCount = 8;
  else if (selectedDurationSeconds === 900) sceneCount = 12;

  const statusBox = document.getElementById('auto-status');
  const statusText = document.getElementById('status-text');
  const progressFill = document.getElementById('progress-fill');
  const studio = document.getElementById('shorts-studio');

  statusBox.style.display = 'block';
  studio.style.display = 'none';
  progressFill.style.width = '20%';
  statusText.innerText = '⏳ Step 1/3: Writing ' + sceneCount + ' scenes for "' + topic + '"...';

  const scriptLang = voiceLang === 'bn-BD' ? 'Bengali (বাংলা)' : 'English';
  const wordsPerScene = selectedDurationSeconds >= 60 ? 15 : 10;

  const safePrompt = 'Create a ' + sceneCount + '-scene video script about: "' + topic + '".\n' +
    'Write exactly ' + sceneCount + ' lines. Each line must follow this exact format:\n' +
    'Spoken subtitle in ' + scriptLang + ' (around ' + wordsPerScene + ' words) ||| 2 or 3 simple English visual keywords for background photo (e.g. birds flying sky)\n' +
    'Do not add numbers, bullets, or extra text. Just ' + sceneCount + ' lines separated by |||.';

  try {
    const data = await callGeminiAPI(safePrompt);
    if (!data || !data.candidates) {
      statusBox.style.display = 'none';
      if (data && data.error) alert('API Error: ' + data.error.message);
      return;
    }

    const rawText = data.candidates[0].content.parts[0].text.trim();
    const lines = rawText.split('\n').filter(function(line) { return line.indexOf('|||') !== -1; }).slice(0, sceneCount);

    if (lines.length === 0) {
      throw new Error('Could not format scenes properly. Please click Create AI Video again.');
    }

    progressFill.style.width = '55%';
    statusText.innerText = '🎨 Step 2/3: Loading ' + lines.length + ' real visuals matching your prompt...';

    generatedScenes = [];

    for (let i = 0; i < lines.length; i++) {
      const parts = lines[i].split('|||');
      const subtitle = parts[0].trim();
      const keywords = parts[1] ? parts[1].trim() : topic;

      const mediaObj = await fetchReliableTopicImage(keywords, i, canvas.width, canvas.height);

      generatedScenes.push({
        type: 'image',
        subtitle: subtitle,
        media: mediaObj,
        trimStart: 0,
        trimEnd: 5
      });
    }

    renderScenesTimelineUI();
    progressFill.style.width = '100%';
    statusText.innerText = '✅ Step 3/3: Video Ready!';
    
    setTimeout(function() {
      statusBox.style.display = 'none';
      studio.style.display = 'grid';
      drawSceneOnCanvas(0, 1.0, 0);
    }, 300);

  } catch (error) {
    statusBox.style.display = 'none';
    alert('Error: ' + error.message);
  }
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
  progressFill.style.width = '40%';
  statusText.innerText = '📹 Loading your video clip(s) into Timeline Editor...';

  generatedScenes = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const objectUrl = URL.createObjectURL(file);

    if (file.type.indexOf('video/') === 0) {
      const videoEl = await loadVideoClipAsync(objectUrl);
      const vidDur = Math.round(videoEl.duration) || 10;
      generatedScenes.push({
        type: 'video',
        objectUrl: objectUrl,
        subtitle: '',
        media: videoEl,
        trimStart: 0,
        trimEnd: vidDur,
        fullDuration: vidDur
      });
    } else if (file.type.indexOf('image/') === 0) {
      const imgEl = await loadDirectFileImage(objectUrl);
      generatedScenes.push({
        type: 'image',
        subtitle: '',
        media: imgEl,
        trimStart: 0,
        trimEnd: 5
      });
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
  if (files.length === 0) return;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const objectUrl = URL.createObjectURL(file);

    if (file.type.indexOf('video/') === 0) {
      const videoEl = await loadVideoClipAsync(objectUrl);
      const vidDur = Math.round(videoEl.duration) || 10;
      generatedScenes.push({
        type: 'video',
        objectUrl: objectUrl,
        subtitle: '',
        media: videoEl,
        trimStart: 0,
        trimEnd: vidDur,
        fullDuration: vidDur
      });
    } else if (file.type.indexOf('image/') === 0) {
      const imgEl = await loadDirectFileImage(objectUrl);
      generatedScenes.push({
        type: 'image',
        subtitle: '',
        media: imgEl,
        trimStart: 0,
        trimEnd: 5
      });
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
    video.onloadedmetadata = function() {
      video.currentTime = 0.1;
    };
    video.onseeked = function() {
      resolve(video);
    };
  });
}

function renderScenesTimelineUI() {
  const scenesListDiv = document.getElementById('scenes-list');
  scenesListDiv.innerHTML = '';

  generatedScenes.forEach(function(scene, i) {
    const safeSub = (scene.subtitle || '').replace(/"/g, '&quot;');
    const typeLabel = scene.type === 'video' ? '🎬 Video Clip' : '🖼️ Image Slide';

    let trimHtml = '';
    if (scene.type === 'video') {
      trimHtml =
        '<div class="trim-controls-row">' +
          '<span>✂️ Cut Clip (Sec):</span>' +
          '<label>Start: <input type="number" class="trim-input" min="0" max="' + (scene.fullDuration || 900) + '" value="' + scene.trimStart + '" onchange="updateClipTrim(' + i + ', \'start\', this.value)"></label>' +
          '<label>End: <input type="number" class="trim-input" min="1" max="' + (scene.fullDuration || 900) + '" value="' + scene.trimEnd + '" onchange="updateClipTrim(' + i + ', \'end\', this.value)"></label>' +
          '<button class="mini-btn" onclick="splitVideoClip(' + i + ')">🔪 Split in Half</button>' +
        '</div>';
    }

    scenesListDiv.innerHTML +=
      '<div class="scene-item">' +
        '<div class="scene-header-row">' +
          '<strong>#' + (i + 1) + ' ' + typeLabel + '</strong>' +
          '<div class="scene-order-btns">' +
            '<button class="mini-btn" onclick="moveSceneOrder(' + i + ', -1)">⬆️ Move Up</button>' +
            '<button class="mini-btn" onclick="moveSceneOrder(' + i + ', 1)">⬇️ Move Down</button>' +
            '<button class="mini-btn" style="color:#ef4444;" onclick="deleteSceneClip(' + i + ')">🗑️ Cut/Delete</button>' +
          '</div>' +
        '</div>' +
        trimHtml +
        '<input type="text" class="scene-subtitle-edit" placeholder="Optional: Type subtitle or AI voiceover script for this part..." value="' + safeSub + '" oninput="updateSceneSubtitle(' + i + ', this.value)">' +
        '<div style="display: flex; gap: 12px; align-items: center;">' +
          '<label style="font-size: 12.5px; color: #10b981; cursor: pointer; font-weight: bold;">' +
            '📂 Replace Media:' +
            '<input type="file" accept="video/*,image/*" style="display: none;" onchange="replaceSceneMedia(' + i + ', event)">' +
          '</label>' +
          '<button class="mini-btn" onclick="previewSpecificClip(' + i + ')">👁️ Preview This Clip</button>' +
        '</div>' +
      '</div>';
  });
}

function updateClipTrim(index, bound, val) {
  const num = Math.max(0, parseFloat(val) || 0);
  if (bound === 'start') {
    generatedScenes[index].trimStart = num;
    if (generatedScenes[index].type === 'video') {
      generatedScenes[index].media.currentTime = num;
    }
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
  if (end - start < 2) {
    alert('Clip is too short to split!');
    return;
  }

  const mid = Math.floor((start + end) / 2);
  const secondHalfVideo = await loadVideoClipAsync(scene.objectUrl);
  secondHalfVideo.currentTime = mid;

  scene.trimEnd = mid;

  const secondScene = {
    type: 'video',
    objectUrl: scene.objectUrl,
    subtitle: scene.subtitle,
    media: secondHalfVideo,
    trimStart: mid,
    trimEnd: end,
    fullDuration: scene.fullDuration
  };

  generatedScenes.splice(index + 1, 0, secondScene);
  renderScenesTimelineUI();
  alert('Clip split at ' + mid + 's! You can now use Move Up / Move Down to place either part anywhere in your video.');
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
  if (generatedScenes.length <= 1) {
    alert('At least 1 clip must remain in the timeline.');
    return;
  }
  generatedScenes.splice(index, 1);
  renderScenesTimelineUI();
  drawSceneOnCanvas(0, 1.0, 0);
}

function previewSpecificClip(index) {
  stopVideoPlayback();
  const scene = generatedScenes[index];
  if (scene.type === 'video') {
    scene.media.currentTime = scene.trimStart || 0;
  }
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
    generatedScenes[sceneIndex].type = 'video';
    generatedScenes[sceneIndex].objectUrl = objectUrl;
    generatedScenes[sceneIndex].media = videoEl;
    generatedScenes[sceneIndex].trimStart = 0;
    generatedScenes[sceneIndex].trimEnd = dur;
    generatedScenes[sceneIndex].fullDuration = dur;
  } else {
    const imgEl = await loadDirectFileImage(objectUrl);
    generatedScenes[sceneIndex].type = 'image';
    generatedScenes[sceneIndex].media = imgEl;
  }

  renderScenesTimelineUI();
  drawSceneOnCanvas(sceneIndex, 1.0, 0);
}

function refreshCurrentVideoFrame() {
  if (generatedScenes.length > 0) {
    drawSceneOnCanvas(currentPlaySceneIndex, 1.0, 0);
  }
}

function drawSceneOnCanvas(sceneIndex, zoomScale, frameTick) {
  const canvas = document.getElementById('shorts-canvas');
  const ctx = canvas.getContext('2d');
  const scene = generatedScenes[sceneIndex];
  if (!scene) return;

  const tick = frameTick || 0;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const brightEl = document.getElementById('vid-brightness');
  const contrastEl = document.getElementById('vid-contrast');
  const satEl = document.getElementById('vid-saturation');
  const textColorEl = document.getElementById('vid-text-color');

  const bright = brightEl ? brightEl.value : 100;
  const contrast = contrastEl ? contrastEl.value : 100;
  const sat = satEl ? satEl.value : 100;
  const subColor = textColorEl ? textColorEl.value : '#facc15';

  if (document.getElementById('vid-bright-val')) document.getElementById('vid-bright-val').innerText = bright;
  if (document.getElementById('vid-contrast-val')) document.getElementById('vid-contrast-val').innerText = contrast;
  if (document.getElementById('vid-sat-val')) document.getElementById('vid-sat-val').innerText = sat;

  ctx.filter = 'brightness(' + bright + '%) contrast(' + contrast + '%) saturate(' + sat + '%)';

  if (scene.type === 'video') {
    ctx.drawImage(scene.media, 0, 0, canvas.width, canvas.height);
  } else {
    const w = canvas.width * zoomScale;
    const h = canvas.height * zoomScale;
    const panX = Math.sin(tick * 0.04) * 10;
    const offsetX = ((canvas.width - w) / 2) + panX;
    const offsetY = (canvas.height - h) / 2;
    ctx.drawImage(scene.media, offsetX, offsetY, w, h);
  }

  ctx.filter = 'none';

  if (scene.subtitle && scene.subtitle.trim() !== '') {
    const shadowStart = canvas.height * 0.62;
    const gradient = ctx.createLinearGradient(0, shadowStart, 0, canvas.height);
    gradient.addColorStop(0, 'rgba(0,0,0,0)');
    gradient.addColorStop(1, 'rgba(0,0,0,0.85)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, shadowStart, canvas.width, canvas.height - shadowStart);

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

    let startY = (canvas.height * 0.80) - (lines.length * (fontSize * 0.5));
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
    isPaused = false;
    playBtn.innerText = '⏸️ Pause';

    if (customVoiceAudio) {
      customVoiceAudio.currentTime = 0;
      customVoiceAudio.play().catch(function() {});
    }
    playSceneSequence(currentPlaySceneIndex);
  } else if (!isPaused) {
    isPaused = true;
    playBtn.innerText = '▶️ Resume';
    clearInterval(activePlaybackInterval);
    clearTimeout(sceneTimeoutId);
    if ('speechSynthesis' in window) window.speechSynthesis.pause();
    if (customVoiceAudio) customVoiceAudio.pause();
    generatedScenes.forEach(function(s) {
      if (s.type === 'video') s.media.pause();
    });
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
  generatedScenes.forEach(function(s) {
    if (s.type === 'video') {
      s.media.pause();
      s.media.currentTime = s.trimStart || 0;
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

  let clipDurationMs = Math.max(3000, (selectedDurationSeconds * 1000) / generatedScenes.length);

  if (scene.type === 'video') {
    const startSec = scene.trimStart || 0;
    const endSec = scene.trimEnd || scene.fullDuration || 10;
    scene.media.currentTime = startSec;
    scene.media.play().catch(function() {});
    clipDurationMs = Math.max(1000, (endSec - startSec) * 1000);
  }

  let scale = 1.0;
  let tick = 0;
  clearInterval(activePlaybackInterval);
  activePlaybackInterval = setInterval(function() {
    if (!isPaused) {
      scale += 0.001;
      tick++;
      drawSceneOnCanvas(sceneIdx, scale, tick);

      if (scene.type === 'video' && scene.media.currentTime >= (scene.trimEnd || 9999)) {
        clearInterval(activePlaybackInterval);
        scene.media.pause();
        playSceneSequence(sceneIdx + 1);
      }
    }
  }, 33);

  const hasText = scene.subtitle && scene.subtitle.trim() !== '';

  if (!customVoiceAudio && hasText && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(scene.subtitle);
    utterance.lang = voiceLang;
    utterance.rate = 0.95;

    const voices = window.speechSynthesis.getVoices();
    const langPrefix = voiceLang.split('-')[0].toLowerCase();
    const matchedVoice = voices.find(function(v) {
      return v.lang.toLowerCase().indexOf(langPrefix) !== -1;
    });
    if (matchedVoice) utterance.voice = matchedVoice;

    let advanced = false;
    const goNext = function() {
      if (advanced) return;
      advanced = true;
      clearTimeout(sceneTimeoutId);
      if (isPlaying && !isPaused && currentPlaySceneIndex === sceneIdx) {
        clearInterval(activePlaybackInterval);
        if (scene.type === 'video') scene.media.pause();
        playSceneSequence(sceneIdx + 1);
      }
    };

    utterance.onend = goNext;
    utterance.onerror = goNext;
    window.speechSynthesis.speak(utterance);

    const speechTimeout = scene.type === 'video' ? clipDurationMs : Math.max(3500, scene.subtitle.split(' ').length * 520);
    sceneTimeoutId = setTimeout(goNext, speechTimeout);
  } else {
    sceneTimeoutId = setTimeout(function() {
      if (isPlaying && !isPaused && currentPlaySceneIndex === sceneIdx) {
        clearInterval(activePlaybackInterval);
        if (scene.type === 'video') scene.media.pause();
        playSceneSequence(sceneIdx + 1);
      }
    }, clipDurationMs);
  }
}

async function exportAutoShortsVideo() {
  if (generatedScenes.length === 0) return;
  stopVideoPlayback();

  const canvas = document.getElementById('shorts-canvas');
  const exportBtn = document.getElementById('export-shorts-btn');

  drawSceneOnCanvas(0, 1.0, 0);

  let totalExportSec = 0;
  generatedScenes.forEach(function(s) {
    if (s.type === 'video') {
      totalExportSec += Math.max(1, (s.trimEnd || 5) - (s.trimStart || 0));
    } else {
      totalExportSec += Math.max(2, Math.round(selectedDurationSeconds / generatedScenes.length));
    }
  });
  totalExportSec = Math.min(totalExportSec, 120);

  exportBtn.innerText = '⏺️ Exporting Video (' + totalExportSec + 's)...';
  exportBtn.disabled = true;

  const fps = 24;
  const canvasStream = canvas.captureStream(fps);
  let combinedStream = canvasStream;

  let exportAudioEl = null;
  if (customVoiceBlobUrl) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const audioCtx = new AudioCtx();
      exportAudioEl = new Audio(customVoiceBlobUrl);
      const source = audioCtx.createMediaElementSource(exportAudioEl);
      const dest = audioCtx.createMediaStreamDestination();
      source.connect(dest);
      source.connect(audioCtx.destination);
      combinedStream = new MediaStream(
        canvasStream.getVideoTracks().concat(dest.stream.getAudioTracks())
      );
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
  for (let i = 0; i < possibleTypes.length; i++) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(possibleTypes[i])) {
      mimeType = possibleTypes[i];
      break;
    }
  }

  let recorder;
  try {
    recorder = mimeType ? new MediaRecorder(combinedStream, { mimeType: mimeType }) : new MediaRecorder(combinedStream);
  } catch (err) {
    alert('Video export requires Chrome or Edge browser.');
    exportBtn.innerText = '⬇️ Export & Download Video';
    exportBtn.disabled = false;
    return;
  }

  const chunks = [];
  recorder.ondataavailable = function(e) {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  recorder.onstop = function() {
    generatedScenes.forEach(function(s) {
      if (s.type === 'video') s.media.pause();
    });
    if (exportAudioEl) exportAudioEl.pause();

    const finalType = mimeType || 'video/webm';
    const ext = finalType.indexOf('mp4') !== -1 ? 'mp4' : 'webm';
    const blob = new Blob(chunks, { type: finalType });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = url;
    a.download = 'SkillSphere-Edited-Video.' + ext;
    document.body.appendChild(a);
    a.click();

    setTimeout(function() {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1000);

    exportBtn.innerText = '⬇️ Export & Download Video';
    exportBtn.disabled = false;
  };

  recorder.start(250);

  function renderExportScene(idx) {
    if (idx >= generatedScenes.length) {
      if (recorder.state !== 'inactive') recorder.stop();
      return;
    }

    const scene = generatedScenes[idx];
    let durSec = scene.type === 'video'
      ? Math.max(1, (scene.trimEnd || 5) - (scene.trimStart || 0))
      : Math.max(2, Math.round(totalExportSec / generatedScenes.length));

    if (scene.type === 'video') {
      scene.media.currentTime = scene.trimStart || 0;
      scene.media.play().catch(function() {});
    }

    let frame = 0;
    const maxFrames = durSec * fps;
    const stepInterval = setInterval(function() {
      const zoom = 1.0 + (frame * 0.0008);
      drawSceneOnCanvas(idx, zoom, frame);
      frame++;

      if (frame >= maxFrames) {
        clearInterval(stepInterval);
        if (scene.type === 'video') scene.media.pause();
        renderExportScene(idx + 1);
      }
    }, 1000 / fps);
  }

  renderExportScene(0);
}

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

function loadCVPhoto(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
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

  const cvPrompt = 'Write the body sections for a modern ATS-friendly professional CV in English for:\n' +
    'Name: ' + name + ', Role: ' + role + ', Education: ' + (education || 'Relevant Academic Background') + ', Skills: ' + (skills || 'Communication, Digital Tools') + ', Projects/Experience: ' + (experience || 'Practical Projects') + '.\n' +
    'Format strictly with clean HTML tags:\n' +
    '- Use <h3 style="color:' + themeColor + ';"> for headings: Professional Summary, Core Skills, Projects & Experience, Education.\n' +
    '- Write a compelling 3-line Professional Summary.\n' +
    '- Use <ul> and <li> for clean bullet points.\n' +
    '- Do not include markdown backticks or header name/contact (header is rendered separately).';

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

async function generateFreeImage() {
  const promptText = document.getElementById('image-prompt-input').value.trim();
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

  let keywords = promptText;
  try {
    const transData = await callGeminiAPI('Extract 2 or 3 simple English visual nouns/keywords from this image idea (return ONLY 2-3 comma-separated English words, nothing else): "' + promptText + '"');
    if (transData && transData.candidates && transData.candidates[0]) {
      keywords = transData.candidates[0].content.parts[0].text.trim();
    }
  } catch (e) {
    keywords = 'nature,landscape,sky';
  }

  const loadedVisual = await fetchReliableTopicImage(keywords, Math.floor(Math.random() * 50), width, height);

  if (loadedVisual.tagName === 'CANVAS') {
    imgElement.src = loadedVisual.toDataURL('image/png');
  } else {
    imgElement.src = loadedVisual.src;
  }

  imgLoader.style.display = 'none';
  previewBox.style.display = 'block';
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
