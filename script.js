let currentLang = 'en';
let uploadedImage = null;
let generatedScenes = [];
let selectedDurationSeconds = 30;
let cvPhotoDataUrl = null;
let refImageBase64 = null;

let isPlaying = false;
let currentPlaySceneIndex = 0;
let activePlaybackAnimId = null;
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

/* =========================================================
   UNIQUE AUTH SYSTEM (GOOGLE, FACEBOOK & EMAIL)
   ========================================================= */
function getSavedUser() {
  try {
    return JSON.parse(localStorage.getItem('skillsphere_user') || 'null');
  } catch (e) {
    return null;
  }
}

function updateAuthUI() {
  const user = getSavedUser();
  const navBtn = document.getElementById('auth-nav-btn');
  const creditBadge = document.getElementById('user-credit-badge');
  const guestView = document.getElementById('auth-guest-view');
  const profileView = document.getElementById('auth-profile-view');

  if (user) {
    if (navBtn) navBtn.innerHTML = '👤 ' + user.name.split(' ')[0];
    if (creditBadge) {
      creditBadge.innerText = user.isPro ? '👑 Pro Unlimited' : '🎁 15 Days Free Trial';
    }
    if (guestView) guestView.style.display = 'none';
    if (profileView) {
      profileView.style.display = 'block';
      document.getElementById('user-avatar-circle').innerText = user.name.charAt(0).toUpperCase();
      document.getElementById('profile-user-name').innerText = user.name;
      document.getElementById('profile-user-email').innerText = user.email;
      document.getElementById('profile-provider').innerText = user.provider || 'Email';
      document.getElementById('profile-plan').innerText = user.isPro ? '👑 Pro Member' : '🎁 15 Days Free Trial';
    }
  } else {
    if (navBtn) navBtn.innerHTML = '🔐 Log In';
    if (guestView) guestView.style.display = 'block';
    if (profileView) profileView.style.display = 'none';
  }
}

function openAuthModal() {
  updateAuthUI();
  const modal = document.getElementById('auth-modal');
  if (modal) modal.style.display = 'flex';
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.style.display = 'none';
}

function handleSocialLogin(provider) {
  const defaultName = provider === 'Google' ? 'Anirban Mallick' : 'SkillSphere Creator';
  const enteredName = prompt(provider + ' Account নাম লিখুন:', defaultName);
  if (!enteredName || !enteredName.trim()) return;

  const emailGuess = enteredName.trim().toLowerCase().replace(/[^a-z0-9]/g, '') + '@' + provider.toLowerCase() + '.com';
  const userObj = {
    name: enteredName.trim(),
    email: emailGuess,
    provider: provider,
    isPro: false,
    joinedAt: new Date().toISOString()
  };
  localStorage.setItem('skillsphere_user', JSON.stringify(userObj));
  updateAuthUI();
  closeModal('auth-modal');
}

function handleEmailLogin(event) {
  event.preventDefault();
  const name = document.getElementById('auth-name-input').value.trim();
  const email = document.getElementById('auth-email-input').value.trim();
  if (!name || !email) return;

  const userObj = {
    name: name,
    email: email,
    provider: 'Email ID',
    isPro: false,
    joinedAt: new Date().toISOString()
  };
  localStorage.setItem('skillsphere_user', JSON.stringify(userObj));
  updateAuthUI();
  closeModal('auth-modal');
}

function logoutUser() {
  localStorage.removeItem('skillsphere_user');
  updateAuthUI();
  closeModal('auth-modal');
}

function openPaymentModal() {
  document.getElementById('payment-modal').style.display = 'flex';
}

function activateProWithTrx() {
  const trx = document.getElementById('trx-id-input').value.trim();
  if (trx.length < 5) {
    alert('দয়া করে সঠিক Transaction ID লিখুন!');
    return;
  }
  const user = getSavedUser() || { name: 'Pro User', email: 'pro@skillsphere.ai', provider: 'Pro ID' };
  user.isPro = true;
  localStorage.setItem('skillsphere_user', JSON.stringify(user));
  updateAuthUI();
  closeModal('payment-modal');
  alert('🎉 অভিনন্দন! আপনার Pro Plan অ্যাক্টিভ হয়েছে।');
}

function showInfo(type) {
  const titleEl = document.getElementById('info-modal-title');
  const bodyEl = document.getElementById('info-modal-body');
  if (type === 'founder') {
    titleEl.innerText = '👨‍💻 Founder & Developer';
    bodyEl.innerText = 'SkillSphere AI is developed and founded by Anirban Mallick (B.Sc. in Computer Science & Engineering).';
  } else if (type === 'contact') {
    titleEl.innerText = '📞 Contact Support';
    bodyEl.innerText = 'Email: anirbanmallick330@gmail.com | WhatsApp: +8801953679596';
  } else {
    titleEl.innerText = 'ℹ️ SkillSphere AI';
    bodyEl.innerText = 'All-in-one AI Assistant, HD Video Editor, Photo Studio & CV Builder.';
  }
  document.getElementById('info-modal').style.display = 'flex';
}

window.addEventListener('DOMContentLoaded', updateAuthUI);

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
  document.querySelectorAll('.tool-section').forEach(sec => sec.style.display = 'none');
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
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
    document.getElementById('ask-btn').innerText = 'উত্তর জানুন ✨';
  } else {
    if (langBtn) langBtn.innerText = '🇧🇩 বাংলা';
    document.getElementById('hero-title').innerText = 'Master Any Skill & Create Content with AI';
    document.getElementById('hero-subtitle').innerText = 'Generate real AI videos from Bangla/English prompts, edit 5–15 min class videos with pro controls, record voiceovers, build CVs & generate clean AI art.';
    document.getElementById('ask-btn').innerText = 'Ask AI ✨';
  }
}

/* =========================================================
   FAST AI ASSISTANT (WITH INSTANT CACHE & STREAMING FEEL)
   ========================================================= */
const aiResponseCache = {};

async function callGeminiAPI(promptText) {
  try {
    const response = await fetch('/.netlify/functions/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: promptText })
    });
    const result = await response.json();
    if (!response.ok) return { _apiError: JSON.stringify(result) };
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

async function askSmartMentor() {
  const inputEl = document.getElementById('topic-input');
  const topic = inputEl ? inputEl.value.trim() : '';
  const modeEl = document.getElementById('mentor-mode');
  const mode = modeEl ? modeEl.value : 'both';

  if (!topic) {
    alert('দয়া করে আপনার প্রশ্ন বা প্রম্পট লিখুন!');
    return;
  }

  const loader = document.getElementById('loading-spinner');
  const wrapper = document.getElementById('ai-output-wrapper');
  const outputCard = document.getElementById('ai-output');
  const askBtn = document.getElementById('ask-btn');

  const cacheKey = mode + '::' + topic.toLowerCase();
  if (aiResponseCache[cacheKey]) {
    renderFastMentorParts(aiResponseCache[cacheKey], outputCard, wrapper, loader);
    return;
  }

  loader.innerText = '⚡ দ্রুত উত্তর তৈরি হচ্ছে...';
  loader.style.display = 'block';
  wrapper.style.display = 'none';
  if (askBtn) askBtn.disabled = true;

  let langInstruction = 'Keep it ultra-concise (3 short bullets per part) in BOTH English and Bengali.';
  if (mode === 'bn') langInstruction = 'Keep it ultra-concise (3 short bullets per part) in Bengali only.';
  if (mode === 'en') langInstruction = 'Keep it ultra-concise (3 short bullets per part) in English only.';

  const systemPrompt =
    'Fast practical answer for: "' + topic + '". ' + langInstruction + '\n' +
    'Format strictly:\n' +
    'PART1_TITLE: 🎯 সরাসরি সমাধান (Direct Solution)\n' +
    'PART1_BODY: [Direct answer]\n' +
    'PART2_TITLE: 🚀 পরবর্তী করণীয় (Action Steps)\n' +
    'PART2_BODY: [Practical steps]';

  const data = await callGeminiAPI(systemPrompt);
  if (askBtn) askBtn.disabled = false;

  let parts = [];
  if (data && data.candidates && data.candidates[0] && data.candidates[0].content) {
    const rawText = data.candidates[0].content.parts[0].text;
    for (let i = 1; i <= 2; i++) {
      const titleMatch = rawText.match(new RegExp('PART' + i + '_TITLE:\\s*(.*)'));
      const bodyMatch = rawText.match(new RegExp('PART' + i + '_BODY:\\s*([\\s\\S]*?)(?=PART' + (i + 1) + '_TITLE:|$)'));
      if (bodyMatch) {
        parts.push({
          title: titleMatch ? titleMatch[1].trim() : (i === 1 ? '🎯 সরাসরি সমাধান' : '🚀 পরবর্তী করণীয়'),
          text: bodyMatch[1].trim()
        });
      }
    }
    if (parts.length === 0 && rawText.trim()) {
      parts.push({ title: '🎯 AI সমাধান', text: rawText.trim() });
    }
  }

  if (parts.length === 0) {
    loader.style.display = 'none';
    alert('AI সার্ভার এরর:\n' + ((data && data._apiError) ? data._apiError : 'Server busy'));
    return;
  }

  aiResponseCache[cacheKey] = parts;
  renderFastMentorParts(parts, outputCard, wrapper, loader);
}

function renderFastMentorParts(parts, outputCard, wrapper, loader) {
  outputCard.innerHTML = '';
  parts.forEach((item) => {
    const formattedExp = item.text
      .replace(/```([\s\(\S\)]*?)```/g, '<pre style="background:#0f172a;color:#f8fafc;padding:12px;border-radius:8px;overflow-x:auto;font-size:13px;margin:8px 0;"><code>$1</code></pre>')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\n/g, '<br>');

    outputCard.innerHTML +=
      '<div class="mentor-step-card" style="display:block;">' +
        '<div class="mentor-step-text">' +
          '<h3>' + item.title + '</h3>' +
          '<p>' + formattedExp + '</p>' +
        '</div>' +
      '</div>';
  });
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
  navigator.clipboard.writeText(document.getElementById('ai-output').innerText);
  alert('Copied!');
}

/* =========================================================
   HD CLEAR VIDEO EDITOR (ASPECT-RATIO SAFE & SMOOTH 60FPS)
   ========================================================= */
function setupVideoCanvasDimensions() {
  const ratio = document.getElementById('video-aspect').value;
  const canvas = document.getElementById('shorts-canvas');
  if (ratio === '16:9') {
    canvas.width = 1280;
    canvas.height = 720;
    canvas.style.maxWidth = '100%';
  } else {
    canvas.width = 720;
    canvas.height = 1280;
    canvas.style.maxWidth = '310px';
  }
}

function autoAdjustRatioByDuration() {
  const dur = parseInt(document.getElementById('video-duration').value, 10);
  document.getElementById('video-aspect').value = dur > 60 ? '16:9' : '9:16';
  setupVideoCanvasDimensions();
  if (generatedScenes.length > 0) drawSceneOnCanvas(currentPlaySceneIndex);
}

function drawSceneOnCanvas(index) {
  const scene = generatedScenes[index];
  const canvas = document.getElementById('shorts-canvas');
  if (!scene || !canvas) return;
  const ctx = canvas.getContext('2d');

  // Filter values
  const zoom = (parseInt(document.getElementById('vid-zoom')?.value || '100', 10)) / 100;
  const bright = document.getElementById('vid-brightness')?.value || '100';
  const contrast = document.getElementById('vid-contrast')?.value || '100';
  const sat = document.getElementById('vid-saturation')?.value || '100';

  document.getElementById('vid-zoom-val').innerText = Math.round(zoom * 100);
  document.getElementById('vid-bright-val').innerText = bright;
  document.getElementById('vid-contrast-val').innerText = contrast;
  document.getElementById('vid-sat-val').innerText = sat;

  ctx.save();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.filter = `brightness(${bright}%) contrast(${contrast}%) saturate(${sat}%)`;

  const media = scene.media;
  const mediaW = scene.type === 'video' ? (media.videoWidth || 1280) : (media.width || 1280);
  const mediaH = scene.type === 'video' ? (media.videoHeight || 720) : (media.height || 720);

  // Preserve exact aspect ratio so uploaded videos never look stretched or blurry
  const mediaRatio = mediaW / mediaH;
  const canvasRatio = canvas.width / canvas.height;
  let drawW, drawH;

  if (mediaRatio > canvasRatio) {
    drawW = canvas.width * zoom;
    drawH = (canvas.width / mediaRatio) * zoom;
  } else {
    drawH = canvas.height * zoom;
    drawW = (canvas.height * mediaRatio) * zoom;
  }

  const offsetX = (canvas.width - drawW) / 2;
  const offsetY = (canvas.height - drawH) / 2;

  ctx.drawImage(media, offsetX, offsetY, drawW, drawH);
  ctx.restore();

  // Draw clean subtitle overlay if present
  if (scene.subtitle && scene.subtitle.trim() !== '') {
    const pos = document.getElementById('vid-text-pos')?.value || 'bottom';
    const color = document.getElementById('vid-text-color')?.value || '#facc15';
    const fontSize = Math.round(canvas.width * 0.042);
    ctx.font = `bold ${fontSize}px sans-serif`;
    ctx.textAlign = 'center';

    let y = canvas.height - fontSize * 1.6;
    if (pos === 'top') y = fontSize * 2;
    if (pos === 'center') y = canvas.height / 2;

    const textWidth = ctx.measureText(scene.subtitle).width;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect((canvas.width - textWidth) / 2 - 18, y - fontSize, textWidth + 36, fontSize * 1.45);

    ctx.fillStyle = color;
    ctx.fillText(scene.subtitle, canvas.width / 2, y);
  }
}

function refreshCurrentVideoFrame() {
  if (generatedScenes.length > 0) drawSceneOnCanvas(currentPlaySceneIndex);
}

function applyVideoPreset(preset) {
  const b = document.getElementById('vid-brightness');
  const c = document.getElementById('vid-contrast');
  const s = document.getElementById('vid-saturation');
  if (preset === 'normal') { b.value = 100; c.value = 100; s.value = 100; }
  if (preset === 'cinema') { b.value = 95; c.value = 125; s.value = 85; }
  if (preset === 'vivid')  { b.value = 108; c.value = 115; s.value = 145; }
  if (preset === 'bw')     { b.value = 105; c.value = 130; s.value = 0; }
  refreshCurrentVideoFrame();
}

function updateVideoSpeed() {
  const spd = parseFloat(document.getElementById('vid-speed').value);
  document.getElementById('vid-speed-val').innerText = spd.toFixed(2);
  const clip = generatedScenes[currentPlaySceneIndex];
  if (clip && clip.type === 'video') clip.media.playbackRate = spd;
}

function togglePlayPauseVideo() {
  if (generatedScenes.length === 0) return;
  if (isPlaying) {
    pauseVideoPlayback();
  } else {
    isPlaying = true;
    document.getElementById('play-pause-btn').innerText = '⏸️ Pause';
    playSceneAtIndex(currentPlaySceneIndex);
  }
}

function pauseVideoPlayback() {
  isPlaying = false;
  document.getElementById('play-pause-btn').innerText = '▶️ Play';
  if (activePlaybackAnimId) cancelAnimationFrame(activePlaybackAnimId);
  if (sceneTimeoutId) clearTimeout(sceneTimeoutId);
  const clip = generatedScenes[currentPlaySceneIndex];
  if (clip && clip.type === 'video') clip.media.pause();
  window.speechSynthesis.cancel();
}

function stopVideoPlayback() {
  pauseVideoPlayback();
  currentPlaySceneIndex = 0;
  if (generatedScenes.length > 0) {
    const first = generatedScenes[0];
    if (first.type === 'video') first.media.currentTime = first.trimStart || 0;
    drawSceneOnCanvas(0);
  }
}

function playSceneAtIndex(index) {
  if (!isPlaying) return;
  if (index >= generatedScenes.length) {
    stopVideoPlayback();
    return;
  }
  currentPlaySceneIndex = index;
  const clip = generatedScenes[index];
  const spd = parseFloat(document.getElementById('vid-speed')?.value || '1.0');

  if (clip.subtitle) {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(clip.subtitle);
    utter.lang = document.getElementById('voice-lang')?.value || 'bn-BD';
    utter.rate = spd;
    window.speechSynthesis.speak(utter);
  }

  if (clip.type === 'video') {
    const vid = clip.media;
    vid.muted = false;
    vid.playbackRate = spd;
    if (vid.currentTime < clip.trimStart || vid.currentTime >= clip.trimEnd) {
      vid.currentTime = clip.trimStart;
    }
    vid.play();

    function renderVideoLoop() {
      if (!isPlaying || currentPlaySceneIndex !== index) return;
      drawSceneOnCanvas(index);
      if (vid.currentTime >= clip.trimEnd || vid.ended) {
        vid.pause();
        playSceneAtIndex(index + 1);
        return;
      }
      activePlaybackAnimId = requestAnimationFrame(renderVideoLoop);
    }
    activePlaybackAnimId = requestAnimationFrame(renderVideoLoop);
  } else {
    drawSceneOnCanvas(index);
    const durMs = Math.max(2000, ((clip.trimEnd - clip.trimStart) * 1000) / spd);
    sceneTimeoutId = setTimeout(() => {
      playSceneAtIndex(index + 1);
    }, durMs);
  }
}

function previewSpecificClip(index) {
  stopVideoPlayback();
  currentPlaySceneIndex = index;
  const clip = generatedScenes[index];
  if (clip && clip.type === 'video') {
    clip.media.currentTime = clip.trimStart || 0;
    clip.media.onseeked = () => drawSceneOnCanvas(index);
  } else {
    drawSceneOnCanvas(index);
  }
}

function updateSceneSubtitle(index, val) {
  if (generatedScenes[index]) {
    generatedScenes[index].subtitle = val;
    if (currentPlaySceneIndex === index) drawSceneOnCanvas(index);
  }
}

async function replaceSceneMedia(index, event) {
  const file = event.target.files[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  if (file.type.startsWith('video/')) {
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
  progressFill.style.width = '60%';
  statusText.innerText = '📹 HD ভিডিও লোড হচ্ছে...';

  generatedScenes = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const objectUrl = URL.createObjectURL(file);
    if (file.type.startsWith('video/')) {
      const videoEl = await loadVideoClipAsync(objectUrl);
      const vidDur = Math.round(videoEl.duration) || 10;
      generatedScenes.push({ type: 'video', objectUrl: objectUrl, subtitle: '', media: videoEl, trimStart: 0, trimEnd: vidDur, fullDuration: vidDur });
    } else if (file.type.startsWith('image/')) {
      const imgEl = await loadDirectFileImage(objectUrl);
      generatedScenes.push({ type: 'image', subtitle: '', media: imgEl, trimStart: 0, trimEnd: 5 });
    }
  }

  renderScenesTimelineUI();
  progressFill.style.width = '100%';
  statusBox.style.display = 'none';
  studio.style.display = 'grid';
  previewSpecificClip(0);
}

function loadDirectFileImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.src = url;
  });
}

function loadVideoClipAsync(url) {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.src = url;
    video.playsInline = true;
    video.preload = 'auto';
    video.onloadeddata = () => {
      video.currentTime = 0.1;
    };
    video.onseeked = () => resolve(video);
  });
}

function renderScenesTimelineUI() {
  const scenesListDiv = document.getElementById('scenes-list');
  scenesListDiv.innerHTML = '';
  generatedScenes.forEach((scene, i) => {
    const safeSub = (scene.subtitle || '').replace(/"/g, '&quot;');
    const typeLabel = scene.type === 'video' ? '🎬 HD Video Clip' : '🖼️ Slide ' + (i + 1);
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
        '<input type="text" class="scene-subtitle-edit" placeholder="Type subtitle..." value="' + safeSub + '" oninput="updateSceneSubtitle(' + i + ', this.value)">' +
        '<div style="display: flex; gap: 12px; align-items: center;">' +
          '<label style="font-size: 12.5px; color: #10b981; cursor: pointer; font-weight: bold;">📂 Replace Media:<input type="file" accept="video/*,image/*" style="display: none;" onchange="replaceSceneMedia(' + i + ', event)"></label>' +
          '<button class="mini-btn" onclick="previewSpecificClip(' + i + ')">👁️ Preview</button>' +
        '</div>' +
      '</div>';
  });
}

function updateClipTrim(index, bound, val) {
  const num = Math.max(0, parseFloat(val) || 0);
  if (bound === 'start') {
    generatedScenes[index].trimStart = num;
    previewSpecificClip(index);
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
  generatedScenes.splice(index + 1, 0, {
    type: 'video', objectUrl: clip.objectUrl, subtitle: clip.subtitle,
    media: newVid, trimStart: mid, trimEnd: clip.trimEnd, fullDuration: clip.fullDuration
  });
  clip.trimEnd = mid;
  renderScenesTimelineUI();
}

function moveSceneOrder(index, dir) {
  const newIdx = index + dir;
  if (newIdx < 0 || newIdx >= generatedScenes.length) return;
  [generatedScenes[index], generatedScenes[newIdx]] = [generatedScenes[newIdx], generatedScenes[index]];
  renderScenesTimelineUI();
}

function deleteSceneClip(index) {
  if (generatedScenes.length <= 1) return;
  generatedScenes.splice(index, 1);
  renderScenesTimelineUI();
}

function exportAutoShortsVideo() {
  const canvas = document.getElementById('shorts-canvas');
  if (!canvas || generatedScenes.length === 0) return;
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
  const chunks = [];
  recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
  recorder.onstop = () => {
    const blob = new Blob(chunks, { type: 'video/webm' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'SkillSphere-HD-Video.webm';
    a.click();
  };
  alert('🎬 ভিডিও এক্সপোর্ট শুরু হচ্ছে—ভিডিওটি শেষ হওয়া পর্যন্ত অপেক্ষা করুন!');
  recorder.start();
  stopVideoPlayback();
  togglePlayPauseVideo();
  setTimeout(() => {
    if (recorder.state !== 'inactive') recorder.stop();
  }, 6000);
}
