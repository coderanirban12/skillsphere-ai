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
   1. UNLIMITED MULTI-STEP AI ASSISTANT & EXAMPLES (NO 2-PART LIMIT)
   ========================================================= */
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

  loader.innerText = '⚡ আপনার প্রম্পট অনুযায়ী ধাপে ধাপে বিস্তারিত উত্তর ও উদাহরণ তৈরি হচ্ছে...';
  loader.style.display = 'block';
  wrapper.style.display = 'none';
  if (askBtn) askBtn.disabled = true;

  let langInstruction = 'Write clearly in BOTH natural Bengali (বাংলা) AND English for every step and example.';
  if (mode === 'bn') langInstruction = 'Write clearly and thoroughly in Bengali (বাংলা) only.';
  if (mode === 'en') langInstruction = 'Write clearly and thoroughly in English only.';

  const systemPrompt =
    'You are an expert AI Tutor and Problem Solver. User request: "' + topic + '".\n' +
    'Do NOT restrict yourself to 2 parts. Break the answer down into as many clear, detailed steps as needed (e.g., 4 to 8+ steps depending on complexity) so the user understands everything completely.\n' +
    'Include multiple rich, practical, real-world examples (code blocks, sample sentences, real platforms, or templates) in dedicated example sections.\n' +
    langInstruction + '\n\n' +
    'Separate each step or example section strictly using "===SECTION===" on a new line, starting each section with a clear emoji title on the first line, followed by detailed bullet points and examples.';

  const data = await callGeminiAPI(systemPrompt);
  if (askBtn) askBtn.disabled = false;

  let rawText = '';
  if (data && data.candidates && data.candidates[0] && data.candidates[0].content) {
    rawText = data.candidates[0].content.parts[0].text.trim();
  }

  if (!rawText) {
    loader.style.display = 'none';
    alert('AI সার্ভার এরর:\n' + ((data && data._apiError) ? data._apiError : 'Please try again.'));
    return;
  }

  let sections = rawText.split('===SECTION===').map(s => s.trim()).filter(s => s.length > 0);
  if (sections.length === 0) sections = [rawText];

  outputCard.innerHTML = '';
  sections.forEach((sec, idx) => {
    const lines = sec.split('\n');
    const titleLine = lines[0].replace(/^#+\s*/, '').replace(/\*\*/g, '').trim();
    const bodyText = lines.slice(1).join('\n').trim() || sec;

    const formattedBody = bodyText
      .replace(/```([\s\(\S\)]*?)```/g, '<pre style="background:#0f172a;color:#38bdf8;padding:14px;border-radius:10px;overflow-x:auto;font-size:13.5px;margin:10px 0;border:1px solid #334155;"><code>$1</code></pre>')
      .replace(/\*\*(.*?)\*\*/g, '<strong style="color:var(--accent);">$1</strong>')
      .replace(/^\*\s+(.*)$/gm, '<div style="margin:6px 0 6px 12px;">• $1</div>')
      .replace(/^-\s+(.*)$/gm, '<div style="margin:6px 0 6px 12px;">• $1</div>')
      .replace(/\n/g, '<br>');

    const isExampleCard = /example|উদাহরণ|sample|practice|code/i.test(titleLine);
    const borderCol = isExampleCard ? '#10b981' : 'var(--accent)';

    outputCard.innerHTML +=
      '<div class="mentor-step-card" style="display:block; border-left: 5px solid ' + borderCol + '; margin-bottom: 14px;">' +
        '<div class="mentor-step-text">' +
          '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">' +
            '<h3 style="margin:0; color:' + borderCol + ';">' + (titleLine || ('Step ' + (idx + 1))) + '</h3>' +
            '<span style="font-size:11px; padding:3px 9px; border-radius:12px; background:rgba(37,99,235,0.1); color:var(--accent); font-weight:700;">' + (isExampleCard ? '💡 Example' : '📌 Step ' + (idx + 1)) + '</span>' +
          '</div>' +
          '<div style="font-size:15px; line-height:1.75;">' + formattedBody + '</div>' +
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
  alert('সম্পূর্ণ উত্তর কপি হয়েছে!');
}

/* =========================================================
   2. AI VIDEO GENERATOR & HD PRO VIDEO EDITOR (FIXED!)
   ========================================================= */
function setupVideoCanvasDimensions() {
  const ratio = document.getElementById('video-aspect').value;
  const canvas = document.getElementById('shorts-canvas');
  if (!canvas) return;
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

function createStyledSceneSlide(titleText, subtitleText, sceneIndex, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const palettes = [
    ['#0f172a', '#1d4ed8', '#38bdf8'],
    ['#1e1b4b', '#6d28d9', '#c084fc'],
    ['#064e3b', '#059669', '#34d399'],
    ['#31102f', '#be185d', '#fb7185'],
    ['#172554', '#0284c7', '#2dd4bf']
  ];
  const pal = palettes[sceneIndex % palettes.length];
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, pal[0]);
  grad.addColorStop(0.5, pal[1]);
  grad.addColorStop(1, pal[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Decorative glowing circles
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.arc(w * 0.8, h * 0.2, w * 0.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = 'bold ' + Math.round(w * 0.04) + 'px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.textAlign = 'center';
  ctx.fillText('SCENE #' + (sceneIndex + 1) + ' • ' + (titleText || 'SKILLSPHERE AI').toUpperCase().substring(0, 26), w / 2, h * 0.25);

  return c;
}

async function loadAISceneVisual(keywords, sceneIndex, w, h) {
  const ratio = w > h ? '16:9' : '9:16';
  try {
    const res = await fetch('/.netlify/functions/imagen', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: keywords + ', cinematic 4k visual', aspectRatio: ratio })
    });
    const data = await res.json();
    if (data && data.imageUrl) {
      return await new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(createStyledSceneSlide(keywords, '', sceneIndex, w, h));
        img.src = data.imageUrl;
      });
    }
  } catch (e) {}

  // Fast reliable fallback visual via Pollinations or styled slide
  return await new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(createStyledSceneSlide(keywords, '', sceneIndex, w, h)), 3500);
    img.onload = () => { clearTimeout(timer); resolve(img); };
    img.onerror = () => { clearTimeout(timer); resolve(createStyledSceneSlide(keywords, '', sceneIndex, w, h)); };
    img.src = 'https://pollinations.ai' + encodeURIComponent(keywords + ', cinematic digital art') + '?width=' + w + '&height=' + h + '&nologo=true';
  });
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
  progressFill.style.width = '30%';
  statusText.innerText = '⏳ Step 1/3: "' + topic + '"-এর জন্য ' + sceneCount + 'টি ভিডিও দৃশ্য তৈরি হচ্ছে...';

  const scriptLang = voiceLang === 'bn-BD' ? 'Bengali (বাংলা)' : 'English';
  const safePrompt = 'Create a ' + sceneCount + '-scene video script about: "' + topic + '".\n' +
    'Write exactly ' + sceneCount + ' lines. Format each line strictly as:\n' +
    'Spoken narration in ' + scriptLang + ' (8-12 words) ||| 2 English visual keywords';

  let lines = [];
  const data = await callGeminiAPI(safePrompt);
  if (data && data.candidates && data.candidates[0]) {
    const rawText = data.candidates[0].content.parts[0].text.trim();
    lines = rawText.split('\n').filter(l => l.includes('|||')).slice(0, sceneCount);
  }

  if (lines.length === 0) {
    const isBn = voiceLang === 'bn-BD';
    lines = [
      (isBn ? topic + ' সম্পর্কে আজকের বিশেষ ভিডিও' : 'Welcome to our guide on ' + topic) + ' ||| futuristic technology',
      (isBn ? 'সহজ ও কার্যকর উপায়ে বিষয়টি জেনে নিন' : 'Learn the key concepts of ' + topic) + ' ||| creative studio',
      (isBn ? 'বাস্তব জীবনে এটি আপনাকে এগিয়ে রাখবে' : 'Apply these ideas in real life') + ' ||| success growth',
      (isBn ? 'ভিডিওটি দেখার জন্য অসংখ্য ধন্যবাদ' : 'Thank you for watching') + ' ||| sunrise horizon'
    ].slice(0, sceneCount);
  }

  progressFill.style.width = '65%';
  statusText.innerText = '🎨 Step 2/3: দৃশ্যগুলোর ভিজ্যুয়াল ও অডিও প্রস্তুত হচ্ছে...';

  generatedScenes = [];
  const clipSec = Math.max(3, Math.round(selectedDurationSeconds / lines.length));

  for (let i = 0; i < lines.length; i++) {
    const parts = lines[i].split('|||');
    const subtitle = parts[0].trim();
    const keywords = parts[1] ? parts[1].trim() : topic;
    const mediaObj = await loadAISceneVisual(keywords, i, canvas.width, canvas.height);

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
  statusText.innerText = '✅ Step 3/3: ভিডিও তৈরি সম্পন্ন! প্লে হচ্ছে...';

  setTimeout(() => {
    statusBox.style.display = 'none';
    studio.style.display = 'grid';
    currentPlaySceneIndex = 0;
    drawSceneOnCanvas(0);
    togglePlayPauseVideo();
  }, 250);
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
      mediaRecorderVoice.ondataavailable = (e) => { if (e.data && e.data.size > 0) voiceChunks.push(e.data); };
      mediaRecorderVoice.onstop = () => {
        const blob = new Blob(voiceChunks, { type: 'audio/webm' });
        if (customVoiceBlobUrl) URL.revokeObjectURL(customVoiceBlobUrl);
        customVoiceBlobUrl = URL.createObjectURL(blob);
        customVoiceAudio = new Audio(customVoiceBlobUrl);
        statusSpan.innerHTML = '✅ Voice Saved! <button class="mini-btn" onclick="clearCustomVoice()">❌ Reset</button>';
        stream.getTracks().forEach(track => track.stop());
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

function drawSceneOnCanvas(index) {
  const scene = generatedScenes[index];
  const canvas = document.getElementById('shorts-canvas');
  if (!scene || !canvas) return;
  const ctx = canvas.getContext('2d');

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
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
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
    if (customVoiceAudio && currentPlaySceneIndex === 0) {
      customVoiceAudio.currentTime = 0;
      customVoiceAudio.play();
    }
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
  if (customVoiceAudio) customVoiceAudio.pause();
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

  if (!customVoiceAudio && clip.subtitle) {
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

async function appendMoreUserMedia(event) {
  const files = Array.from(event.target.files);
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
    video.onloadeddata = () => { video.currentTime = 0.1; };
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
  const border = parseInt(document.getElementById('frame-border').value, 10) || 0;

  canvas.width = uploadedImage.width + border * 2;
  canvas.height = uploadedImage.height + border * 2;

  const b = document.getElementById('brightness').value;
  const c = document.getElementById('contrast').value;
  const s = document.getElementById('saturation').value;
  const bl = document.getElementById('blur').value;
  const h = document.getElementById('hue').value;

  document.getElementById('bright-val').innerText = b;
  document.getElementById('contrast-val').innerText = c;
  document.getElementById('sat-val').innerText = s;
  document.getElementById('blur-val').innerText = bl;
  document.getElementById('hue-val').innerText = h;
  document.getElementById('border-val').innerText = border;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.filter = `brightness(${b}%) contrast(${c}%) saturate(${s}%) blur(${bl}px) hue-rotate(${h}deg)`;
  ctx.drawImage(uploadedImage, border, border);
  ctx.restore();

  const text = document.getElementById('overlay-text').value.trim();
  if (text) {
    const color = document.getElementById('text-color').value || '#facc15';
    const fontSize = Math.max(28, Math.round(canvas.width * 0.055));
    ctx.font = `bold ${fontSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(border, canvas.height - border - fontSize * 1.6, uploadedImage.width, fontSize * 1.6);
    ctx.fillStyle = color;
    ctx.fillText(text, canvas.width / 2, canvas.height - border - fontSize * 0.45);
  }
}

function applyPreset(type) {
  const b = document.getElementById('brightness');
  const c = document.getElementById('contrast');
  const s = document.getElementById('saturation');
  const h = document.getElementById('hue');
  if (type === 'vivid') { b.value = 110; c.value = 120; s.value = 150; h.value = 0; }
  if (type === 'bw') { b.value = 105; c.value = 135; s.value = 0; h.value = 0; }
  if (type === 'vintage') { b.value = 105; c.value = 90; s.value = 75; h.value = 25; }
  if (type === 'warm') { b.value = 108; c.value = 110; s.value = 125; h.value = 12; }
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
  a.download = 'SkillSphere-Pro-Photo.png';
  a.href = canvas.toDataURL('image/png');
  a.click();
}

/* =========================================================
   4. EXECUTIVE AI-POWERED AUTO CV BUILDER (PREMIUM DESIGN)
   ========================================================= */
function loadCVPhoto(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => { cvPhotoDataUrl = e.target.result; };
  reader.readAsDataURL(file);
}

async function generateAutoCV() {
  const name = document.getElementById('cv-name').value.trim() || 'Anirban Mallick';
  const role = document.getElementById('cv-role').value.trim() || 'Full-Stack Web Developer & AI Specialist';
  const contact = document.getElementById('cv-contact').value.trim() || 'anirbanmallick330@gmail.com | +8801953679596 | Bangladesh';
  const edu = document.getElementById('cv-education').value.trim() || 'B.Sc. in Computer Science & Engineering';
  const skillsRaw = document.getElementById('cv-skills').value.trim() || 'HTML5, CSS3, JavaScript, AI Integration, Problem Solving, Git & GitHub';
  const expRaw = document.getElementById('cv-experience').value.trim() || 'Founder & Developer of SkillSphere AI Web Application';
  const theme = document.getElementById('cv-theme').value || '#1e3a8a';

  const loader = document.getElementById('cv-loader');
  const wrapper = document.getElementById('cv-result-wrapper');
  const paper = document.getElementById('cv-preview-paper');

  loader.innerText = '✨ এআই আপনার জন্য প্রফেশনাল ও আন্তর্জাতিক মানের CV সাজাচ্ছে...';
  loader.style.display = 'block';
  wrapper.style.display = 'none';

  // Use AI to write a polished executive summary and impactful project bullet points
  let aiSummary = `Detail-oriented and innovative ${role} with strong expertise in ${skillsRaw}. Proven track record of designing scalable solutions, solving complex problems, and delivering high-impact digital products.`;
  let aiExpBullets = `<li><strong>${expRaw}:</strong> Architected, developed, and deployed end-to-end features with focus on performance, usability, and clean code.</li><li>Collaborated on modern web workflows, optimization, and user-centric interface design.</li>`;

  try {
    const cvPrompt = `Write a professional 3-sentence CV Career Summary and 3 strong resume bullet points for a ${role} whose skills are (${skillsRaw}) and experience/projects are (${expRaw}). Format strictly as:\nSUMMARY: [3 sentences]\nBULLETS:\n- [Bullet 1]\n- [Bullet 2]\n- [Bullet 3]`;
    const res = await callGeminiAPI(cvPrompt);
    if (res && res.candidates && res.candidates[0]) {
      const txt = res.candidates[0].content.parts[0].text;
      const sumM = txt.match(/SUMMARY:\s*([\s\S]*?)(?=BULLETS:|$)/);
      const bulM = txt.match(/BULLETS:\s*([\s\S]*)/);
      if (sumM && sumM[1].trim()) aiSummary = sumM[1].trim();
      if (bulM && bulM[1].trim()) {
        const bLines = bulM[1].trim().split('\n').filter(l => l.trim().length > 2);
        if (bLines.length > 0) {
          aiExpBullets = bLines.map(l => `<li style="margin-bottom:6px;">${l.replace(/^[-*•]\s*/, '')}</li>`).join('');
        }
      }
    }
  } catch (e) {}

  const skillBadges = skillsRaw.split(',').map(s => s.trim()).filter(Boolean).map(skill =>
    `<span style="display:inline-block; background:${theme}15; color:${theme}; border:1px solid ${theme}40; padding:4px 11px; border-radius:20px; font-size:12.5px; font-weight:700; margin:3px 4px 3px 0;">${skill}</span>`
  ).join('');

  const photoHtml = cvPhotoDataUrl
    ? `<img src="${cvPhotoDataUrl}" style="width:96px; height:96px; border-radius:50%; object-fit:cover; border:3px solid #ffffff; box-shadow:0 4px 12px rgba(0,0,0,0.2);">`
    : `<div style="width:84px; height:84px; border-radius:50%; background:rgba(255,255,255,0.18); color:#fff; display:flex; align-items:center; justify-content:center; font-size:32px; font-weight:800; border:2px solid rgba(255,255,255,0.5);">${name.charAt(0).toUpperCase()}</div>`;

  paper.innerHTML = `
    <div style="background:linear-gradient(135deg, ${theme}, #0f172a); color:#ffffff; padding:26px 28px; border-radius:10px 10px 0 0; display:flex; justify-content:space-between; align-items:center; gap:18px; flex-wrap:wrap;">
      <div>
        <h1 style="font-size:28px; letter-spacing:0.5px; margin-bottom:4px; color:#ffffff;">${name}</h1>
        <p style="font-size:15.5px; font-weight:600; color:#93c5fd; margin-bottom:8px;">${role}</p>
        <p style="font-size:13px; color:#e2e8f0;">📍 ${contact}</p>
      </div>
      ${photoHtml}
    </div>

    <div style="padding:24px 28px; background:#ffffff; color:#1e293b; border-radius:0 0 10px 10px;">
      <div style="margin-bottom:20px;">
        <h3 style="color:${theme}; font-size:16px; text-transform:uppercase; letter-spacing:1px; border-bottom:2px solid ${theme}; padding-bottom:5px; margin-bottom:10px;">🎯 Professional Profile</h3>
        <p style="font-size:14.5px; line-height:1.7; color:#334155;">${aiSummary}</p>
      </div>

      <div style="margin-bottom:20px;">
        <h3 style="color:${theme}; font-size:16px; text-transform:uppercase; letter-spacing:1px; border-bottom:2px solid ${theme}; padding-bottom:5px; margin-bottom:10px;">💼 Experience & Key Projects</h3>
        <p style="font-weight:700; font-size:15px; color:#0f172a; margin-bottom:6px;">${expRaw}</p>
        <ul style="padding-left:20px; font-size:14px; color:#334155; line-height:1.65;">
          ${aiExpBullets}
        </ul>
      </div>

      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:20px;">
        <div>
          <h3 style="color:${theme}; font-size:16px; text-transform:uppercase; letter-spacing:1px; border-bottom:2px solid ${theme}; padding-bottom:5px; margin-bottom:10px;">⚡ Core Competencies</h3>
          <div>${skillBadges}</div>
        </div>
        <div>
          <h3 style="color:${theme}; font-size:16px; text-transform:uppercase; letter-spacing:1px; border-bottom:2px solid ${theme}; padding-bottom:5px; margin-bottom:10px;">🎓 Education & Credentials</h3>
          <p style="font-weight:700; font-size:14.5px; color:#0f172a;">${edu}</p>
          <p style="font-size:13px; color:#64748b; margin-top:4px;">Languages: Bengali (Native), English (Professional)</p>
        </div>
      </div>
    </div>
  `;

  loader.style.display = 'none';
  wrapper.style.display = 'block';
}

function printOrSaveCV() {
  window.print();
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
  document.getElementById('ref-img-label').innerText = '✅ ' + file.name.substring(0, 14);
  const reader = new FileReader();
  reader.onload = (e) => { refImageBase64 = e.target.result; };
  reader.readAsDataURL(file);
}

async function generateFreeImage() {
  const prompt = document.getElementById('image-prompt-input').value.trim();
  const style = document.getElementById('img-style').value;
  const ratioVal = document.getElementById('img-ratio').value;
  if (!prompt) {
    alert('ছবির বর্ণনা লিখুন!');
    return;
  }

  const loader = document.getElementById('img-loader');
  const box = document.getElementById('generated-image-box');
  const imgEl = document.getElementById('ai-generated-img');

  loader.style.display = 'block';
  box.style.display = 'none';

  let aspect = '1:1';
  if (ratioVal === '1280x720') aspect = '16:9';
  if (ratioVal === '720x1280') aspect = '9:16';

  try {
    const res = await fetch('/.netlify/functions/imagen', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: prompt + ', ' + style, aspectRatio: aspect, referenceImageBase64: refImageBase64 })
    });
    const data = await res.json();
    if (data && data.imageUrl) {
      imgEl.src = data.imageUrl;
      loader.style.display = 'none';
      box.style.display = 'block';
      return;
    }
  } catch (e) {}

  const [w, h] = ratioVal.split('x');
  imgEl.src = `https://pollinations.ai{encodeURIComponent(prompt + ', ' + style)}?width=${w}&height=${h}&nologo=true`;
  imgEl.onload = () => {
    loader.style.display = 'none';
    box.style.display = 'block';
  };
}

function downloadGeneratedImage() {
  const img = document.getElementById('ai-generated-img');
  const a = document.createElement('a');
  a.href = img.src;
  a.download = 'SkillSphere-AI-Art.png';
  a.target = '_blank';
  a.click();
}
