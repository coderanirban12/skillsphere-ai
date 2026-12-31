let currentLang = 'en', uploadedImage = null, generatedScenes = [], selectedDurationSeconds = 30;
let cvPhotoDataUrl = null, refImageBase64 = null, isPlaying = false, currentPlaySceneIndex = 0;
let activePlaybackAnimId = null, sceneStartTimeMs = 0, customVoiceBlobUrl = null, customVoiceAudio = null;
let mediaRecorderVoice = null, voiceChunks = [], isRecordingVoice = false, deferredPrompt = null;
let bgMusicAudio = null, synthMusicInterval = null, audioCtx = null;

window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; });
function installPWAApp() {
  if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt.userChoice.then(() => deferredPrompt = null); }
  else alert('ব্রাউজার মেনু (⋮) থেকে "Add to Home Screen" বা "Install App" সিলেক্ট করে অ্যাপটি ইনস্টল করুন!');
}

/* 1. FULL-SCREEN AUTH GATE SYSTEM */
function getSavedUser() {
  try { return JSON.parse(localStorage.getItem('skillsphere_user') || 'null'); } catch (e) { return null; }
}

function updateAuthUI() {
  const user = getSavedUser();
  const navBtn = document.getElementById('auth-nav-btn');
  const badge = document.getElementById('user-credit-badge');
  const guest = document.getElementById('auth-guest-view');
  const prof = document.getElementById('auth-profile-view');
  const authModal = document.getElementById('auth-modal');

  if (user) {
    if (authModal) { authModal.classList.remove('gate-locked'); authModal.style.display = 'none'; }
    if (navBtn) navBtn.innerHTML = '👤 ' + user.name.split(' ')[0];
    if (badge) badge.innerText = user.isPro ? '👑 Pro Unlimited' : '🎁 15 Days Free Trial';
    if (guest) guest.style.display = 'none';
    if (prof) {
      prof.style.display = 'block';
      document.getElementById('user-avatar-circle').innerText = user.name.charAt(0).toUpperCase();
      document.getElementById('profile-user-name').innerText = user.name;
      document.getElementById('profile-user-email').innerText = user.email;
      document.getElementById('profile-provider').innerText = user.provider || 'Email';
      document.getElementById('profile-plan').innerText = user.isPro ? '👑 Pro Member' : '🎁 15 Days Free Trial';
    }
  } else {
    if (navBtn) navBtn.innerHTML = '🔐 Log In';
    if (guest) guest.style.display = 'block';
    if (prof) prof.style.display = 'none';
    if (authModal) { authModal.classList.add('gate-locked'); authModal.style.display = 'flex'; }
  }
}

function openAuthModal() {
  const user = getSavedUser();
  const authModal = document.getElementById('auth-modal');
  if (user) {
    authModal.classList.remove('gate-locked');
    document.getElementById('auth-guest-view').style.display = 'none';
    document.getElementById('auth-profile-view').style.display = 'block';
  } else {
    authModal.classList.add('gate-locked');
    document.getElementById('auth-guest-view').style.display = 'block';
    document.getElementById('auth-profile-view').style.display = 'none';
  }
  authModal.style.display = 'flex';
}

function closeModal(id) {
  if (id === 'auth-modal' && !getSavedUser()) return;
  const el = document.getElementById(id);
  if (el) el.style.display = 'none';
}

function handleSocialLogin(provider) {
  const name = prompt(provider + ' Account নাম লিখুন:', provider === 'Google' ? 'Anirban Mallick' : 'SkillSphere Creator');
  if (!name || !name.trim()) return;
  const email = name.trim().toLowerCase().replace(/[^a-z0-9]/g, '') + '@' + provider.toLowerCase() + '.com';
  localStorage.setItem('skillsphere_user', JSON.stringify({ name: name.trim(), email, provider, isPro: false }));
  updateAuthUI();
}

function handleEmailLogin(e) {
  e.preventDefault();
  const name = document.getElementById('auth-name-input').value.trim();
  const email = document.getElementById('auth-email-input').value.trim();
  if (!name || !email) return;
  localStorage.setItem('skillsphere_user', JSON.stringify({ name, email, provider: 'Email ID', isPro: false }));
  updateAuthUI();
}

function logoutUser() { localStorage.removeItem('skillsphere_user'); updateAuthUI(); }
function openPaymentModal() { document.getElementById('payment-modal').style.display = 'flex'; }
function activateProWithTrx() {
  if (document.getElementById('trx-id-input').value.trim().length < 5) return alert('সঠিক Transaction ID দিন!');
  const user = getSavedUser() || { name: 'Pro User', email: 'pro@skillsphere.ai', provider: 'Pro ID' };
  user.isPro = true; localStorage.setItem('skillsphere_user', JSON.stringify(user));
  updateAuthUI(); closeModal('payment-modal'); alert('🎉 Pro Plan অ্যাক্টিভ হয়েছে!');
}
function showInfo(type) {
  const t = document.getElementById('info-modal-title'), b = document.getElementById('info-modal-body');
  t.innerText = type === 'founder' ? '👨‍💻 Founder' : type === 'contact' ? '📞 Contact' : 'ℹ️ SkillSphere AI';
  b.innerText = type === 'founder' ? 'Founded & Developed by Anirban Mallick (B.Sc. in CSE).' :
                type === 'contact' ? 'Email: anirbanmallick330@gmail.com | WhatsApp: +8801953679596' :
                'All-in-one AI Assistant, Pro Video Editor, Photo Studio & CV Builder.';
  document.getElementById('info-modal').style.display = 'flex';
}
window.addEventListener('DOMContentLoaded', updateAuthUI);

function toggleTheme() {
  document.body.classList.toggle('dark-mode');
  const btn = document.getElementById('theme-btn');
  if (btn) btn.innerText = document.body.classList.contains('dark-mode') ? '☀️ Light' : '🌙 Dark';
}
function switchTab(tabName, btn) {
  document.querySelectorAll('.tool-section').forEach(s => s.style.display = 'none');
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  const target = document.getElementById('section-' + tabName);
  if (target) target.style.display = 'block';
  if (btn) btn.classList.add('active');
}
function toggleLanguage() {
  currentLang = currentLang === 'en' ? 'bn' : 'en';
  document.getElementById('lang-btn').innerText = currentLang === 'bn' ? '🇺🇸 English' : '🇧🇩 বাংলা';
  document.getElementById('ask-btn').innerText = currentLang === 'bn' ? 'উত্তর জানুন ✨' : 'Ask AI ✨';
}

/* 2. SMART AI ASSISTANT & MENTOR */
async function callGeminiAPI(promptText) {
  try {
    const res = await fetch('/.netlify/functions/gemini', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: promptText })
    });
    const data = await res.json();
    return res.ok ? data : { _apiError: JSON.stringify(data) };
  } catch (e) { return { _apiError: e.message }; }
}
function selectTopic(txt) { document.getElementById('topic-input').value = txt; askSmartMentor(); }
function handleEnter(e) { if (e.key === 'Enter') askSmartMentor(); }

function renderRichMarkdown(text) {
  const blocks = [];
  let out = text.replace(/```([a-zA-Z0-9]*)\n?([\s\(\S\)]*?)```/g, (_, lang, code) => {
    blocks.push('<pre style="background:#0f172a;color:#38bdf8;padding:14px;border-radius:10px;overflow-x:auto;font-size:13.5px;margin:10px 0;"><code>' + code.replace(/</g, '&lt;') + '</code></pre>');
    return '___BLK_' + (blocks.length - 1) + '___';
  });
  out = out
    .replace(/^###\s+(.*)\$/gm, '<h4 style="color:var(--accent);font-size:17px;margin:16px 0 6px;">\$1</h4>')
    .replace(/^##\s+(.*)\$/gm, '<h3 style="color:var(--accent);font-size:19px;margin:18px 0 8px;border-bottom:2px solid var(--accent);padding-bottom:4px;">\$1</h3>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>\$1</strong>')
    .replace(/^[-*•]\s+(.*)\$/gm, '<div style="margin:5px 0 5px 14px;">• \$1</div>')
    .replace(/\n/g, '<br>');
  blocks.forEach((b, i) => { out = out.replace('___BLK_' + i + '___', b); });
  return out;
}

async function askSmartMentor() {
  const topic = document.getElementById('topic-input').value.trim();
  const mode = document.getElementById('mentor-mode').value;
  if (!topic) return alert('প্রশ্ন বা প্রম্পট লিখুন!');

  const loader = document.getElementById('loading-spinner');
  const wrapper = document.getElementById('ai-output-wrapper');
  const outputCard = document.getElementById('ai-output');
  loader.innerText = '✨ আপনার প্রশ্নের বিস্তারিত ধাপ ও উদাহরণ তৈরি হচ্ছে...';
  loader.style.display = 'block'; wrapper.style.display = 'none';

  const langRule = mode === 'bn' ? 'Write thoroughly in natural Bengali (বাংলা).' : mode === 'en' ? 'Write thoroughly in clear English.' : 'Write thoroughly in BOTH natural Bengali (বাংলা) and English.';
  const prompt = 'You are SkillSphere AI, an expert personal mentor and problem solver. User request: "' + topic + '". ' + langRule +
    '\nProvide a complete, deeply helpful response structured cleanly with Markdown headings (##) and NO limit on steps:\n' +
    '## 🎯 মূল ধারণা ও সরাসরি উত্তর (Overview)\n## 📌 ধাপে ধাপে বিস্তারিত সমাধান (Step 1, Step 2, Step 3, Step 4, Step 5+)\n## 💡 বাস্তব উদাহরণ ও টেমপ্লেট (3-5 Practical Examples / Code)\n## ⚠️ গুরুত্বপূর্ণ টিপস (Pro Tips)\n' +
    'At the very end, add a single line: NEXT_SUGGESTIONS: follow-up question 1 ||| follow-up question 2 ||| follow-up question 3';

  const data = await callGeminiAPI(prompt);
  let raw = (data && data.candidates && data.candidates[0]) ? data.candidates[0].content.parts[0].text.trim() : '';
  if (!raw) { loader.style.display = 'none'; return alert('AI Error: ' + (data._apiError || 'Try again')); }

  let sugs = ['আরও ৩টি বাস্তব উদাহরণ দেখান', 'বিষয়টি আরও সহজ করে বোঝান', 'এর পরবর্তী ধাপ কী হওয়া উচিত?'];
  const m = raw.match(/NEXT_SUGGESTIONS:\s*(.*)/i);
  if (m) {
    raw = raw.replace(/NEXT_SUGGESTIONS:[\s\(\S\)]*/i, '').trim();
    const arr = m[1].split('|||').map(s => s.trim()).filter(Boolean);
    if (arr.length) sugs = arr;
  }

  const sugHtml = sugs.map(s => '<button onclick="selectTopic(\'' + s.replace(/'/g, "\\'") + '\')" class="control-btn" style="border-radius:20px;color:var(--accent);">✨ ' + s + '</button>').join(' ');
  outputCard.innerHTML = '<div class="mentor-step-card" style="display:block;padding:22px;"><div style="font-size:15.5px;line-height:1.8;">' +
    renderRichMarkdown(raw) + '</div><div style="margin-top:20px;padding-top:14px;border-top:1px dashed var(--border);"><p style="font-size:13px;font-weight:700;margin-bottom:8px;">🚀 এরপর কী জানতে চান? (Click to continue):</p><div style="display:flex;flex-wrap:wrap;gap:8px;">' + sugHtml + '</div></div></div>';
  loader.style.display = 'none'; wrapper.style.display = 'block';
}
function speakMentorOutput() {
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(document.getElementById('ai-output').innerText);
  u.lang = currentLang === 'bn' ? 'bn-BD' : 'en-US';
  window.speechSynthesis.speak(u);
}
function copyMentorOutput() { navigator.clipboard.writeText(document.getElementById('ai-output').innerText); alert('Copied!'); }

/* 3. VIRAL TIKTOK/REELS/YOUTUBE MUSIC & AI VIDEO EDITOR */
function setupVideoCanvasDimensions() {
  const ratio = document.getElementById('video-aspect').value;
  const c = document.getElementById('shorts-canvas');
  if (!c) return;
  if (ratio === '16:9') { c.width = 1280; c.height = 720; c.style.maxWidth = '100%'; }
  else { c.width = 720; c.height = 1280; c.style.maxWidth = '310px'; }
}
function autoAdjustRatioByDuration() {
  const dur = parseInt(document.getElementById('video-duration').value, 10);
  document.getElementById('video-aspect').value = dur > 60 ? '16:9' : '9:16';
  setupVideoCanvasDimensions();
  if (generatedScenes.length) drawSceneOnCanvas(currentPlaySceneIndex, 0);
}

function uploadCustomSong(e) {
  const file = e.target.files[0];
  if (!file) return;
  stopAllBgMusic();
  bgMusicAudio = new Audio(URL.createObjectURL(file));
  bgMusicAudio.loop = true;
  bgMusicAudio.volume = 0.75;
  document.getElementById('music-status-badge').innerText = '🎶 Song Ready: ' + file.name.substring(0, 18);
  if (isPlaying) bgMusicAudio.play();
}

function selectPresetMusic() {
  const val = document.getElementById('bg-music-select').value;
  stopAllBgMusic();
  if (val === 'none') { document.getElementById('music-status-badge').innerText = ''; return; }
  const labels = {
    phonk: '🔥 TikTok Phonk Sigma Bass Active',
    sad: '🎻 Facebook Viral Sad Piano Active',
    lofi: '☕ Reels Aesthetic Lo-Fi Beat Active',
    motivational: '🚀 YouTube Motivational Epic Beat Active',
    flute: '🎶 Desi Soulful Flute & Tabla Active'
  };
  document.getElementById('music-status-badge').innerText = labels[val] || '🎵 Viral Track Active';
  if (isPlaying) startViralBeatEngine(val);
}

function startViralBeatEngine(style) {
  stopAllBgMusic();
  if (!style || style === 'none') return;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  let step = 0;
  const bpmMs = style === 'phonk' ? 230 : style === 'sad' ? 520 : style === 'motivational' ? 300 : 400;

  const patterns = {
    phonk: [55, 55, 65.41, 55, 73.42, 65.41, 55, 49],
    sad: [220, 261.63, 329.63, 293.66, 196, 246.94, 293.66, 220],
    lofi: [261.63, 329.63, 392, 493.88, 349.23, 440, 523.25, 392],
    motivational: [130.81, 164.81, 196, 261.63, 146.83, 174.61, 220, 293.66],
    flute: [293.66, 329.63, 392, 440, 523.25, 440, 392, 329.63]
  };
  const notes = patterns[style] || patterns.lofi;

  synthMusicInterval = setInterval(() => {
    if (!isPlaying || !audioCtx) return;
    const now = audioCtx.currentTime;

    // 1. Kick / Bass Punch on even beats
    if (step % 2 === 0) {
      const kick = audioCtx.createOscillator();
      const kGain = audioCtx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(style === 'phonk' ? 140 : 105, now);
      kick.frequency.exponentialRampToValueAtTime(32, now + 0.16);
      kGain.gain.setValueAtTime(style === 'sad' ? 0.15 : 0.35, now);
      kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      kick.connect(kGain); kGain.connect(audioCtx.destination);
      kick.start(now); kick.stop(now + 0.19);
    }

    // 2. Crisp Hi-Hat / Tabla Percussion
    const bufSize = audioCtx.sampleRate * 0.04;
    const noiseBuf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = audioCtx.createBufferSource();
    noise.buffer = noiseBuf;
    const hGain = audioCtx.createGain();
    hGain.gain.setValueAtTime(step % 2 === 1 ? 0.08 : 0.03, now);
    hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    noise.connect(hGain); hGain.connect(audioCtx.destination);
    noise.start(now);

    // 3. Lead Melody / Chord
    const osc = audioCtx.createOscillator();
    const mGain = audioCtx.createGain();
    osc.type = style === 'phonk' ? 'sawtooth' : style === 'flute' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(notes[step % notes.length], now);
    mGain.gain.setValueAtTime(0.14, now);
    mGain.gain.exponentialRampToValueAtTime(0.001, now + (bpmMs / 1000) * 1.4);
    osc.connect(mGain); mGain.connect(audioCtx.destination);
    osc.start(now); osc.stop(now + (bpmMs / 1000) * 1.5);

    step++;
  }, bpmMs);
}

function stopAllBgMusic() {
  if (bgMusicAudio) bgMusicAudio.pause();
  if (synthMusicInterval) { clearInterval(synthMusicInterval); synthMusicInterval = null; }
}

/* AI-POWERED PROMPT VIDEO EDITOR */
async function applyAIVideoCommand() {
  const cmdInput = document.getElementById('ai-video-command').value.trim();
  if (!cmdInput) return alert('ভিডিওতে কী এডিট বা কোন গান যোগ করতে চান লিখুন!');
  if (!generatedScenes || generatedScenes.length === 0) {
    return alert('আগে আপনার ফোন/পিসি থেকে একটি ভিডিও আপলোড করুন বা AI ভিডিও তৈরি করুন!');
  }

  const btn = event?.target;
  if (btn) { btn.disabled = true; btn.innerText = '⏳ AI Editing...'; }

  // Ask Gemini AI to translate any natural Bangla/English prompt into exact video edit parameters
  const aiPrompt =
    'Analyze this video editing command: "' + cmdInput + '".\n' +
    'Return ONLY a valid JSON object with these keys:\n' +
    '{"music": "phonk|sad|lofi|motivational|flute|none", "preset": "normal|cinema|vivid|bw", "speed": 1.0, "zoom": 100, "title": "", "pos": "bottom|center|top"}';

  let cfg = null;
  try {
    const res = await callGeminiAPI(aiPrompt);
    const txt = res?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const jsonMatch = txt.match(/\{[\s\S]*\}/);
    if (jsonMatch) cfg = JSON.parse(jsonMatch[0]);
  } catch (e) {}

  if (btn) { btn.disabled = false; btn.innerText = '✨ Apply AI Edit'; }

  const lower = cmdInput.toLowerCase();
  const musicSel = document.getElementById('bg-music-select');

  if (cfg && cfg.music && cfg.music !== 'none') {
    musicSel.value = cfg.music; selectPresetMusic();
  } else {
    if (/phonk|sigma|attitude|tiktok|টিকটক|বাস/.test(lower)) { musicSel.value = 'phonk'; selectPresetMusic(); }
    else if (/sad|কষ্ট|দুঃখ|emotional|বিরহ|facebook/.test(lower)) { musicSel.value = 'sad'; selectPresetMusic(); }
    else if (/motivat|epic|youtube|ইউটিউব|action/.test(lower)) { musicSel.value = 'motivational'; selectPresetMusic(); }
    else if (/flute|বাঁশি|desi|বাংলা|folk/.test(lower)) { musicSel.value = 'flute'; selectPresetMusic(); }
    else if (/gan|song|music|গান|মিউজিক|beat|lofi|reels/.test(lower)) { musicSel.value = 'lofi'; selectPresetMusic(); }
  }

  const speedVal = (cfg && cfg.speed) ? cfg.speed : (/slow|স্লো/.test(lower) ? 0.5 : /fast|স্পিড|দ্রুত/.test(lower) ? 1.5 : 1.0);
  document.getElementById('vid-speed').value = speedVal;
  updateVideoSpeed();

  const presetVal = (cfg && cfg.preset) ? cfg.preset : (/cinema|সিনেম্যাটিক|dark|ডার্ক/.test(lower) ? 'cinema' : /vivid|রঙিন|bright|clear|ক্লিয়ার/.test(lower) ? 'vivid' : /bw|সাদাকালো/.test(lower) ? 'bw' : 'normal');
  applyVideoPreset(presetVal);

  const zoomVal = (cfg && cfg.zoom && cfg.zoom > 100) ? cfg.zoom : (/zoom|জুম/.test(lower) ? 120 : 100);
  document.getElementById('vid-zoom').value = zoomVal;

  if (cfg && cfg.pos) document.getElementById('vid-text-pos').value = cfg.pos;

  const titleMatch = cmdInput.match(/(?:title|text|লেখা|লিখ|নাম)\s*[:=-]\s*(.+)/i);
  const finalTitle = (titleMatch && titleMatch[1]) ? titleMatch[1].trim() : (cfg && cfg.title ? cfg.title : '');
  if (finalTitle) {
    generatedScenes[currentPlaySceneIndex].subtitle = finalTitle;
    renderScenesTimelineUI();
  }

  refreshCurrentVideoFrame();
  if (!isPlaying) togglePlayPauseVideo();
  else if (bgMusicAudio) bgMusicAudio.play();
  else if (musicSel.value !== 'none') startViralBeatEngine(musicSel.value);
}

/* FIXED REAL AI IMAGE & VIDEO VISUAL LOADER */
async function loadSceneImage(prompt, idx, w, h) {
  try {
    const res = await fetch('/.netlify/functions/imagen', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: prompt + ', cinematic photorealistic 8k', aspectRatio: w > h ? '16:9' : '9:16' })
    });
    const d = await res.json();
    if (d && d.imageUrl) {
      const img = new Image(); img.crossOrigin = 'anonymous';
      await new Promise(r => { img.onload = r; img.onerror = r; img.src = d.imageUrl; });
      if (img.width > 0) return img;
    }
  } catch (e) {}

  const img2 = new Image();
  img2.crossOrigin = 'anonymous';
  const cleanPrompt = encodeURIComponent(prompt + ', ultra realistic cinematic scene, 4k');
  const seed = (idx + 1) * 137 + (Date.now() % 1000);
  const url = 'https://pollinations.ai' + cleanPrompt + '?width=' + w + '&height=' + h + '&seed=' + seed + '&nologo=true';
  await new Promise(r => {
    const t = setTimeout(r, 12000);
    img2.onload = () => { clearTimeout(t); r(); };
    img2.onerror = () => { clearTimeout(t); r(); };
    img2.src = url;
  });
  if (img2.width > 0) return img2;

  const fallback = document.createElement('canvas'); fallback.width = w; fallback.height = h;
  const ctx = fallback.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#0f172a'); g.addColorStop(1, '#1d4ed8');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  return fallback;
}

async function createAutoShorts() {
  const topic = document.getElementById('shorts-topic-input').value.trim();
  const vLang = document.getElementById('voice-lang').value;
  selectedDurationSeconds = parseInt(document.getElementById('video-duration').value, 10);
  if (!topic) return alert('ভিডিওর বিষয় লিখুন!');

  stopVideoPlayback(); setupVideoCanvasDimensions();
  const canvas = document.getElementById('shorts-canvas');
  const count = selectedDurationSeconds <= 5 ? 2 : selectedDurationSeconds <= 15 ? 3 : 4;
  const statusBox = document.getElementById('auto-status'), statusText = document.getElementById('status-text');
  const fill = document.getElementById('progress-fill'), studio = document.getElementById('shorts-studio');

  statusBox.style.display = 'block'; studio.style.display = 'none'; fill.style.width = '30%';
  statusText.innerText = '🎬 "' + topic + '"-এর জন্য সিনেম্যাটিক ভিডিও দৃশ্য তৈরি হচ্ছে...';

  const langName = vLang === 'bn-BD' ? 'Bengali' : 'English';
  const data = await callGeminiAPI('Create ' + count + ' video scenes strictly about "' + topic + '". Format each line as:\nShort narration in ' + langName + ' (6-10 words) ||| Detailed English visual description of "' + topic + '"');
  let lines = (data && data.candidates && data.candidates[0]) ? data.candidates[0].content.parts[0].text.split('\n').filter(l => l.includes('|||')).slice(0, count) : [];
  if (!lines.length) {
    lines = [
      (vLang === 'bn-BD' ? topic + ' এর অসাধারণ দৃশ্য দেখুন' : 'Discover ' + topic) + ' ||| ' + topic + ' cinematic wide shot',
      (vLang === 'bn-BD' ? 'খুব কাছ থেকে এর সৌন্দর্য জানুন' : 'Explore details of ' + topic) + ' ||| ' + topic + ' close up realistic',
      (vLang === 'bn-BD' ? 'প্রকৃতির এক অনন্য বিস্ময়' : 'Amazing sight in nature') + ' ||| ' + topic + ' dramatic lighting 8k',
      (vLang === 'bn-BD' ? 'ভিডিওটি ভালো লাগলে শেয়ার করুন' : 'Share this video') + ' ||| ' + topic + ' sunset view'
    ].slice(0, count);
  }

  fill.style.width = '65%';
  statusText.innerText = '🎨 HD ভিজ্যুয়াল ও মোশন ইফেক্ট লোড হচ্ছে...';
  const imgs = await Promise.all(lines.map((l, i) => loadSceneImage(l.split('|||')[1] || topic, i, canvas.width, canvas.height)));
  const clipSec = Math.max(3, Math.round(selectedDurationSeconds / lines.length));
  generatedScenes = lines.map((l, i) => ({ type: 'image', subtitle: l.split('|||')[0].trim(), media: imgs[i], trimStart: 0, trimEnd: clipSec, dir: i % 2 ? 'pan' : 'zoom' }));

  renderScenesTimelineUI(); fill.style.width = '100%';
  statusBox.style.display = 'none'; studio.style.display = 'grid';
  currentPlaySceneIndex = 0; drawSceneOnCanvas(0, 0); togglePlayPauseVideo();
}

function wrapLines(ctx, text, maxW) {
  const words = text.split(' '), lines = [];
  let line = words[0] || '';
  for (let i = 1; i < words.length; i++) {
    if (ctx.measureText(line + ' ' + words[i]).width < maxW) line += ' ' + words[i];
    else { lines.push(line); line = words[i]; }
  }
  if (line) lines.push(line);
  return lines;
}

function drawSceneOnCanvas(idx, p) {
  const s = generatedScenes[idx], c = document.getElementById('shorts-canvas');
  if (!s || !c) return;
  const ctx = c.getContext('2d');
  const prog = Math.max(0, Math.min(1, p || 0));
  const zoom = (parseInt(document.getElementById('vid-zoom')?.value || '100', 10) / 100) * (s.type === 'image' ? 1 + prog * 0.14 : 1);
  const panX = (s.type === 'image' && s.dir === 'pan') ? (prog - 0.5) * 35 : 0;
  const b = document.getElementById('vid-brightness')?.value || 100, ct = document.getElementById('vid-contrast')?.value || 100, sat = document.getElementById('vid-saturation')?.value || 100;
  document.getElementById('vid-zoom-val').innerText = Math.round(zoom * 100);
  document.getElementById('vid-bright-val').innerText = b;
  document.getElementById('vid-contrast-val').innerText = ct;
  document.getElementById('vid-sat-val').innerText = sat;

  ctx.save(); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.filter = `brightness(${b}%) contrast(${ct}%) saturate(${sat}%)`;
  const m = s.media, mw = s.type === 'video' ? (m.videoWidth || 1280) : (m.width || 1280), mh = s.type === 'video' ? (m.videoHeight || 720) : (m.height || 720);
  const mr = mw / mh, cr = c.width / c.height;
  const dw = mr > cr ? c.width * zoom : c.height * mr * zoom;
  const dh = mr > cr ? (c.width / mr) * zoom : c.height * zoom;
  ctx.drawImage(m, (c.width - dw) / 2 + panX, (c.height - dh) / 2, dw, dh);
  ctx.restore();

  if (s.subtitle) {
    const fs = Math.round(c.width * 0.042); ctx.font = `bold ${fs}px sans-serif`; ctx.textAlign = 'center';
    const wrapped = wrapLines(ctx, s.subtitle, c.width * 0.84);
    const lh = fs * 1.35, totalH = wrapped.length * lh;
    const pos = document.getElementById('vid-text-pos')?.value || 'bottom';
    const startY = pos === 'top' ? fs * 1.8 : pos === 'center' ? (c.height - totalH) / 2 + fs : c.height - totalH - fs * 0.8;
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(c.width * 0.05, startY - fs, c.width * 0.9, totalH + fs * 0.4);
    ctx.fillStyle = document.getElementById('vid-text-color')?.value || '#facc15';
    wrapped.forEach((ln, k) => ctx.fillText(ln, c.width / 2, startY + k * lh));
  }
}
function refreshCurrentVideoFrame() { if (generatedScenes.length) drawSceneOnCanvas(currentPlaySceneIndex, 0.3); }
function applyVideoPreset(t) {
  const b = document.getElementById('vid-brightness'), c = document.getElementById('vid-contrast'), s = document.getElementById('vid-saturation');
  if (t === 'normal') { b.value = 100; c.value = 100; s.value = 100; }
  if (t === 'cinema') { b.value = 95; c.value = 125; s.value = 85; }
  if (t === 'vivid') { b.value = 108; c.value = 115; s.value = 145; }
  if (t === 'bw') { b.value = 105; c.value = 130; s.value = 0; }
  refreshCurrentVideoFrame();
}
function updateVideoSpeed() {
  const spd = parseFloat(document.getElementById('vid-speed').value);
  document.getElementById('vid-speed-val').innerText = spd.toFixed(2);
  if (generatedScenes[currentPlaySceneIndex]?.type === 'video') generatedScenes[currentPlaySceneIndex].media.playbackRate = spd;
}
function togglePlayPauseVideo() {
  if (!generatedScenes.length) return;
  if (isPlaying) {
    pauseVideoPlayback();
  } else {
    isPlaying = true;
    document.getElementById('play-pause-btn').innerText = '⏸️ Pause';
    if (bgMusicAudio) bgMusicAudio.play();
    else {
      const mVal = document.getElementById('bg-music-select')?.value;
      if (mVal && mVal !== 'none') startViralBeatEngine(mVal);
    }
    playSceneAtIndex(currentPlaySceneIndex);
  }
}
function pauseVideoPlayback() {
  isPlaying = false;
  document.getElementById('play-pause-btn').innerText = '▶️ Play';
  if (activePlaybackAnimId) cancelAnimationFrame(activePlaybackAnimId);
  if (generatedScenes[currentPlaySceneIndex]?.type === 'video') generatedScenes[currentPlaySceneIndex].media.pause();
  stopAllBgMusic();
  window.speechSynthesis.cancel();
}
function stopVideoPlayback() {
  pauseVideoPlayback();
  currentPlaySceneIndex = 0;
  if (bgMusicAudio) bgMusicAudio.currentTime = 0;
  if (generatedScenes.length) {
    if (generatedScenes[0].type === 'video') generatedScenes[0].media.currentTime = generatedScenes[0].trimStart || 0;
    drawSceneOnCanvas(0, 0);
  }
}
function playSceneAtIndex(idx) {
  if (!isPlaying) return;
  if (idx >= generatedScenes.length) return stopVideoPlayback();
  currentPlaySceneIndex = idx;
  const clip = generatedScenes[idx], spd = parseFloat(document.getElementById('vid-speed')?.value || '1.0');
  if (!customVoiceAudio && clip.subtitle) {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(clip.subtitle);
    u.lang = document.getElementById('voice-lang')?.value || 'bn-BD'; u.rate = spd;
    window.speechSynthesis.speak(u);
  }
  if (clip.type === 'video') {
    const v = clip.media; v.muted = false; v.playbackRate = spd;
    if (v.currentTime < clip.trimStart || v.currentTime >= clip.trimEnd) v.currentTime = clip.trimStart;
    v.play();
    const loop = () => {
      if (!isPlaying || currentPlaySceneIndex !== idx) return;
      drawSceneOnCanvas(idx, 0);
      if (v.currentTime >= clip.trimEnd || v.ended) { v.pause(); return playSceneAtIndex(idx + 1); }
      activePlaybackAnimId = requestAnimationFrame(loop);
    };
    activePlaybackAnimId = requestAnimationFrame(loop);
  } else {
    const dur = Math.max(2500, ((clip.trimEnd - clip.trimStart) * 1000) / spd);
    sceneStartTimeMs = performance.now();
    const loop = now => {
      if (!isPlaying || currentPlaySceneIndex !== idx) return;
      const p = Math.min(1, (now - sceneStartTimeMs) / dur);
      drawSceneOnCanvas(idx, p);
      if (p >= 1) return playSceneAtIndex(idx + 1);
      activePlaybackAnimId = requestAnimationFrame(loop);
    };
    activePlaybackAnimId = requestAnimationFrame(loop);
  }
}
async function toggleVoiceRecording() {
  const btn = document.getElementById('record-voice-btn'), st = document.getElementById('voice-record-status');
  if (!isRecordingVoice) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderVoice = new MediaRecorder(stream); voiceChunks = [];
      mediaRecorderVoice.ondataavailable = e => { if (e.data.size) voiceChunks.push(e.data); };
      mediaRecorderVoice.onstop = () => {
        customVoiceBlobUrl = URL.createObjectURL(new Blob(voiceChunks, { type: 'audio/webm' }));
        customVoiceAudio = new Audio(customVoiceBlobUrl); st.innerText = '✅ Voice Saved!';
        stream.getTracks().forEach(t => t.stop());
      };
      mediaRecorderVoice.start(); isRecordingVoice = true; btn.innerText = '⏹️ Stop'; st.innerText = '🔴 Recording...';
    } catch (e) { alert('Mic error: ' + e.message); }
  } else { mediaRecorderVoice.stop(); isRecordingVoice = false; btn.innerText = '🎤 Re-Record'; }
}
async function handleUserMediaUpload(e) {
  const files = Array.from(e.target.files); if (!files.length) return;
  stopVideoPlayback(); document.getElementById('video-aspect').value = '16:9'; setupVideoCanvasDimensions();
  generatedScenes = [];
  for (const f of files) {
    const url = URL.createObjectURL(f);
    if (f.type.startsWith('video/')) {
      const v = document.createElement('video'); v.src = url; v.playsInline = true; v.preload = 'auto';
      await new Promise(r => { v.onloadeddata = () => { v.currentTime = 0.1; }; v.onseeked = r; });
      const d = Math.round(v.duration) || 10;
      generatedScenes.push({ type: 'video', objectUrl: url, subtitle: '', media: v, trimStart: 0, trimEnd: d, fullDuration: d });
    } else if (f.type.startsWith('image/')) {
      const img = new Image(); await new Promise(r => { img.onload = r; img.src = url; });
      generatedScenes.push({ type: 'image', subtitle: '', media: img, trimStart: 0, trimEnd: 5 });
    }
  }
  renderScenesTimelineUI(); document.getElementById('shorts-studio').style.display = 'grid'; drawSceneOnCanvas(0, 0);
}
function appendMoreUserMedia(e) { handleUserMediaUpload(e); }
function renderScenesTimelineUI() {
  const list = document.getElementById('scenes-list'); list.innerHTML = '';
  generatedScenes.forEach((s, i) => {
    list.innerHTML += '<div class="scene-item"><div class="scene-header-row"><strong>#' + (i + 1) + (s.type === 'video' ? ' 🎬 Video' : ' 🎞️ Scene') + '</strong>' +
      '<button class="mini-btn" onclick="deleteSceneClip(' + i + ')">🗑️</button></div>' +
      '<input type="text" class="scene-subtitle-edit" value="' + (s.subtitle || '').replace(/"/g, '&quot;') + '" oninput="generatedScenes[' + i + '].subtitle=this.value;drawSceneOnCanvas(' + i + ',0.2)"></div>';
  });
}
function deleteSceneClip(i) { if (generatedScenes.length > 1) { generatedScenes.splice(i, 1); renderScenesTimelineUI(); } }
function exportAutoShortsVideo() {
  const c = document.getElementById('shorts-canvas'); if (!c || !generatedScenes.length) return;
  const rec = new MediaRecorder(c.captureStream(30), { mimeType: 'video/webm' }), chunks = [];
  rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  rec.onstop = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' })); a.download = 'SkillSphere-Video.webm'; a.click(); };
  rec.start(); stopVideoPlayback(); togglePlayPauseVideo(); setTimeout(() => rec.stop(), 6000);
}

/* 4. PRO PHOTO & THUMBNAIL STUDIO */
function loadImageToEditor(e) {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader(); r.onload = ev => {
    const img = new Image(); img.onload = () => { uploadedImage = img; document.getElementById('editor-workspace').style.display = 'grid'; applyFilters(); };
    img.src = ev.target.result;
  }; r.readAsDataURL(f);
}
function applyFilters() {
  if (!uploadedImage) return;
  const c = document.getElementById('editor-canvas'), ctx = c.getContext('2d'), bdr = parseInt(document.getElementById('frame-border').value) || 0;
  c.width = uploadedImage.width + bdr * 2; c.height = uploadedImage.height + bdr * 2;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.save();
  ctx.filter = `brightness(${document.getElementById('brightness').value}%) contrast(${document.getElementById('contrast').value}%) saturate(${document.getElementById('saturation').value}%) blur(${document.getElementById('blur').value}px) hue-rotate(${document.getElementById('hue').value}deg)`;
  ctx.drawImage(uploadedImage, bdr, bdr); ctx.restore();
  const txt = document.getElementById('overlay-text').value.trim();
  if (txt) {
    const fs = Math.max(28, Math.round(c.width * 0.055)); ctx.font = `bold ${fs}px sans-serif`; ctx.textAlign = 'center';
    ctx.fillStyle = document.getElementById('text-color').value || '#facc15'; ctx.fillText(txt, c.width / 2, c.height - bdr - fs * 0.5);
  }
}
function applyPreset(t) {
  document.getElementById('brightness').value = t === 'vivid' ? 115 : 105;
  document.getElementById('contrast').value = t === 'bw' ? 135 : 115;
  document.getElementById('saturation').value = t === 'bw' ? 0 : 140;
  applyFilters();
}
function resetEditor() { ['brightness', 'contrast', 'saturation'].forEach(id => document.getElementById(id).value = 100); applyFilters(); }
function downloadEditedPhoto() { const a = document.createElement('a'); a.download = 'SkillSphere-Photo.png'; a.href = document.getElementById('editor-canvas').toDataURL(); a.click(); }

/* 5. EXECUTIVE AUTO CV BUILDER */
function loadCVPhoto(e) { const f = e.target.files[0]; if (f) { const r = new FileReader(); r.onload = ev => cvPhotoDataUrl = ev.target.result; r.readAsDataURL(f); } }
async function generateAutoCV() {
  const name = document.getElementById('cv-name').value.trim() || 'Anirban Mallick';
  const role = document.getElementById('cv-role').value.trim() || 'Web Developer & AI Specialist';
  const contact = document.getElementById('cv-contact').value.trim() || 'anirbanmallick330@gmail.com | +8801953679596';
  const edu = document.getElementById('cv-education').value.trim() || 'B.Sc. in Computer Science & Engineering';
  const skills = document.getElementById('cv-skills').value.trim() || 'HTML, CSS, JavaScript, AI Tools';
  const exp = document.getElementById('cv-experience').value.trim() || 'Developed SkillSphere AI Platform';
  const theme = document.getElementById('cv-theme').value || '#1e3a8a';

  const loader = document.getElementById('cv-loader'), wrap = document.getElementById('cv-result-wrapper');
  loader.style.display = 'block'; wrap.style.display = 'none';
  let summary = `Dedicated ${role} skilled in ${skills}, focused on delivering modern, scalable solutions.`;
  const res = await callGeminiAPI(`Write a 3-sentence professional CV summary for ${role} with skills (${skills}) and experience (${exp}).`);
  if (res?.candidates?.[0]) summary = res.candidates[0].content.parts[0].text.trim();

  const badges = skills.split(',').map(s => `<span style="display:inline-block;background:${theme}15;color:${theme};border:1px solid ${theme};padding:4px 10px;border-radius:16px;font-size:12px;font-weight:700;margin:3px;">${s.trim()}</span>`).join('');
  const photo = cvPhotoDataUrl ? `<img src="${cvPhotoDataUrl}" style="width:90px;height:90px;border-radius:50%;object-fit:cover;border:3px solid #fff;">` : '';
  document.getElementById('cv-preview-paper').innerHTML =
    `<div style="background:linear-gradient(135deg,${theme},#0f172a);color:#fff;padding:24px;border-radius:10px 10px 0 0;display:flex;justify-content:space-between;align-items:center;"><div><h1>${name}</h1><p style="color:#93c5fd;font-weight:700;">${role}</p><p style="font-size:13px;">${contact}</p></div>${photo}</div>` +
    `<div style="padding:22px;background:#fff;color:#1e293b;"><h3 style="color:${theme};">🎯 Professional Summary</h3><p>${summary}</p><h3 style="color:${theme};">💼 Experience & Projects</h3><p><strong>${exp}</strong></p><h3 style="color:${theme};">⚡ Skills</h3><div>${badges}</div><h3 style="color:${theme};">🎓 Education</h3><p>${edu}</p></div>`;
  loader.style.display = 'none'; wrap.style.display = 'block';
}
function printOrSaveCV() { window.print(); }
function copyCVText() { navigator.clipboard.writeText(document.getElementById('cv-preview-paper').innerText); alert('CV Copied!'); }

/* 6. FREE AI IMAGE CREATOR (FIXED ENDPOINT!) */
function handleRefImageSelect(e) {
  const f = e.target.files[0]; if (!f) return;
  document.getElementById('ref-img-label').innerText = '✅ ' + f.name.substring(0, 12);
  const r = new FileReader(); r.onload = ev => refImageBase64 = ev.target.result; r.readAsDataURL(f);
}
async function generateFreeImage() {
  const prompt = document.getElementById('image-prompt-input').value.trim();
  const style = document.getElementById('img-style').value, ratio = document.getElementById('img-ratio').value;
  if (!prompt) return alert('ছবির বর্ণনা লিখুন!');
  const loader = document.getElementById('img-loader'), box = document.getElementById('generated-image-box'), img = document.getElementById('ai-generated-img');
  loader.style.display = 'block'; box.style.display = 'none';
  try {
    const res = await fetch('/.netlify/functions/imagen', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: prompt + ', ' + style, aspectRatio: ratio === '1280x720' ? '16:9' : ratio === '720x1280' ? '9:16' : '1:1', referenceImageBase64: refImageBase64 })
    });
    const d = await res.json();
    if (d?.imageUrl) { img.src = d.imageUrl; loader.style.display = 'none'; box.style.display = 'block'; return; }
  } catch (e) {}
  const [w, h] = ratio.split('x');
  img.src = 'https://pollinations.ai' + encodeURIComponent(prompt + ', ' + style) + '?width=' + w + '&height=' + h + '&seed=' + (Date.now() % 9999) + '&nologo=true';
  img.onload = () => { loader.style.display = 'none'; box.style.display = 'block'; };
  img.onerror = () => { loader.style.display = 'none'; alert('ছবি লোড হতে দেরি হচ্ছে, আবার Generate বাটনে ক্লিক করুন!'); };
}
function downloadGeneratedImage() { const a = document.createElement('a'); a.href = document.getElementById('ai-generated-img').src; a.download = 'SkillSphere-Art.png'; a.target = '_blank'; a.click(); }
