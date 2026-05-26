const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const W = canvas.width;
const H = canvas.height;
const TITLE = 'THE THURSDAY TALE';

const imgPaths = {
  bg: 'assets/sprites/bg_island.png',
  terrain: 'assets/sprites/terrain.png',
  playerIdle: 'assets/sprites/player_idle_tight.png',
  playerWalk: 'assets/sprites/player_walk_tight.png',
  orcIdle: 'assets/sprites/orc_idle.png',
  orcWalk: 'assets/sprites/orc_walk.png',
  coin: 'assets/sprites/coin.png',
  gem: 'assets/sprites/gem.png',
  spikes: 'assets/sprites/spikes.png',
  flag: 'assets/sprites/flag.png',
  chest: 'assets/sprites/chest.png',
  palm: 'assets/sprites/palm.png',
};

const sfxPaths = {
  jump: 'assets/audio/jump.ogg',
  hurt: 'assets/audio/hurt.ogg',
  win: 'assets/audio/chest.ogg',
  click: 'assets/audio/click.ogg',
  music: 'assets/audio/music.ogg',
};

const images = {};
const sounds = {};
let loaded = 0;
const totalToLoad = Object.keys(imgPaths).length;
// Uses the uploaded Livingstone font with clean rendering and no heavy outline.
const UI_FONT = 'Livingstone';

for (const [key, src] of Object.entries(imgPaths)) {
  images[key] = new Image();
  images[key].onload = () => loaded++;
  images[key].src = src;
}
for (const [key, src] of Object.entries(sfxPaths)) sounds[key] = new Audio(src);

const keys = { left: false, right: false };
let jumpQueued = false;
function queueJump() { jumpQueued = true; }
const choiceState = { game: null, food: null, watch: null };
let screen = 'loading';
let levelIndex = 0;
let frame = 0;
let inviteNoClicks = 0;
let selectedCategory = 'game';
let previousScreen = 'menu';
let musicStarted = false;

const player = {
  x: 70, y: 382, w: 44, h: 64, vx: 0, vy: 0, speed: 3.45, jump: 8.7,
  grounded: false, facing: 1, hurtCooldown: 0, jumpsLeft: 2
};

const levels = [
  {
    name: 'Level 1: coin tale', need: 5, collectible: 'coin', spawn: { x: 70, y: 382 },
    platforms: [
      {x: 0, y: 486, w: 960, h: 54},
      {x: 170, y: 410, w: 155, h: 24},
      {x: 390, y: 355, w: 155, h: 24},
      {x: 635, y: 405, w: 155, h: 24}
    ],
    coins: [{x:210,y:365},{x:440,y:310},{x:680,y:360},{x:760,y:360},{x:845,y:442}],
    enemies: [{x:520,y:424,w:48,h:62,min:480,max:660,vx:1.15}],
    spikes: [{x:335,y:454,w:64,h:32}],
    goal: {x:880,y:390,w:54,h:96}
  },
  {
    name: 'Level 2: gem tale', need: 7, collectible: 'gem', spawn: { x: 60, y: 382 },
    platforms: [
      {x: 0, y: 486, w: 960, h: 54},
      {x: 135, y: 415, w: 130, h: 24},
      {x: 320, y: 365, w: 135, h: 24},
      {x: 525, y: 320, w: 130, h: 24},
      {x: 710, y: 395, w: 135, h: 24}
    ],
    coins: [{x:170,y:370},{x:355,y:320},{x:560,y:275},{x:745,y:350},{x:810,y:350},{x:475,y:442},{x:890,y:442}],
    enemies: [{x:265,y:424,w:48,h:62,min:225,max:405,vx:1.35},{x:630,y:424,w:48,h:62,min:590,max:760,vx:1.45}],
    spikes: [{x:430,y:454,w:64,h:32},{x:705,y:454,w:64,h:32}],
    goal: {x:880,y:390,w:54,h:96}
  },
  {
    name: 'Level 3: final tale', need: 8, collectible: 'gem', spawn: { x: 58, y: 382 },
    platforms: [
      {x: 0, y: 486, w: 960, h: 54},
      {x: 115, y: 420, w: 125, h: 24},
      {x: 285, y: 370, w: 125, h: 24},
      {x: 455, y: 325, w: 125, h: 24},
      {x: 630, y: 370, w: 125, h: 24}
    ],
    coins: [{x:150,y:376},{x:320,y:326},{x:490,y:282},{x:665,y:326},{x:240,y:442},{x:420,y:442},{x:620,y:442},{x:880,y:442}],
    enemies: [{x:250,y:424,w:48,h:62,min:210,max:380,vx:1.55},{x:570,y:424,w:48,h:62,min:530,max:700,vx:1.75},{x:760,y:424,w:48,h:62,min:735,max:845,vx:1.55}],
    spikes: [{x:300,y:454,w:64,h:32},{x:500,y:454,w:64,h:32},{x:690,y:454,w:64,h:32}],
    goal: {x:880,y:390,w:54,h:96}
  }
];

function play(name) {
  const audio = sounds[name];
  if (!audio) return;
  audio.currentTime = 0;
  audio.volume = name === 'hurt' ? 0.25 : 0.35;
  audio.play().catch(() => {});
}

function startMusic() {
  const music = sounds.music;
  if (!music) return;
  music.loop = true;
  music.volume = 0.18;
  music.play().then(() => { musicStarted = true; }).catch(() => {});
}

function pauseMusic() {
  if (sounds.music) sounds.music.pause();
}

function resumeMusic() {
  if (sounds.music && musicStarted) sounds.music.play().catch(() => {});
}

function resetPlayer() {
  const level = levels[levelIndex];
  player.x = level.spawn.x; player.y = level.spawn.y; player.vx = 0; player.vy = 0;
  player.jumpsLeft = 2;
  player.hurtCooldown = 35;
}

function startLevel(i = 0) {
  startMusic();
  levelIndex = i;
  const l = levels[levelIndex];
  l.coins.forEach(c => c.got = false);
  l.enemies.forEach(e => { e.dead = false; e.vx = Math.abs(e.vx || 1.2); });
  resetPlayer();
  screen = 'play';
}

function rects(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function pointerPos(evt) {
  const rect = canvas.getBoundingClientRect();
  const clientX = evt.touches ? evt.touches[0].clientX : evt.clientX;
  const clientY = evt.touches ? evt.touches[0].clientY : evt.clientY;
  return { x: (clientX - rect.left) * W / rect.width, y: (clientY - rect.top) * H / rect.height };
}

const buttons = [];
function addButton(label, x, y, w, h, action, small = false) {
  buttons.push({ label, x, y, w, h, action, small });
  drawButton(label, x, y, w, h, small);
}

function handleClick(evt) {
  const p = pointerPos(evt);
  for (const b of buttons) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      play('click'); b.action(); return;
    }
  }
}
canvas.addEventListener('click', handleClick);
canvas.addEventListener('touchstart', e => { e.preventDefault(); handleClick(e); }, { passive: false });

window.addEventListener('keydown', e => {
  if (['ArrowLeft','a','A'].includes(e.key)) keys.left = true;
  if (['ArrowRight','d','D'].includes(e.key)) keys.right = true;
  if (['ArrowUp','w','W',' '].includes(e.key) && !e.repeat) queueJump();
  if (e.key === 'Enter' && screen === 'menu') startLevel(0);
  if (['p','P','Escape'].includes(e.key) && (screen === 'play' || screen === 'pause')) togglePause();
});
window.addEventListener('keyup', e => {
  if (['ArrowLeft','a','A'].includes(e.key)) keys.left = false;
  if (['ArrowRight','d','D'].includes(e.key)) keys.right = false;
});

function bindHold(id, prop) {
  const el = document.getElementById(id);
  const on = e => { e.preventDefault(); keys[prop] = true; };
  const off = e => { e.preventDefault(); keys[prop] = false; };
  el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off);
  el.addEventListener('pointerleave', off); el.addEventListener('pointercancel', off);
}
bindHold('leftBtn', 'left'); bindHold('rightBtn', 'right');
document.getElementById('jumpBtn').addEventListener('pointerdown', e => { e.preventDefault(); queueJump(); });

function drawPixelText(text, x, y, size = 24, align = 'center', color = '#fff0b8', shadow = true) {
  ctx.textAlign = align;
  ctx.font = `${size}px ${UI_FONT}, Arial, sans-serif`;
  ctx.textBaseline = 'middle';

  // Clean pixel text: no stroke outline, only a tiny crisp shadow so it stays readable.
  if (shadow) {
    ctx.fillStyle = '#21162b';
    ctx.fillText(text, x + 2, y + 2);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawFittedText(text, x, y, maxWidth, size = 24, align = 'center', color = '#fff0b8', minSize = 12) {
  let fontSize = size;
  ctx.font = `${fontSize}px ${UI_FONT}, Arial, sans-serif`;
  while (ctx.measureText(text).width > maxWidth && fontSize > minSize) {
    fontSize -= 1;
    ctx.font = `${fontSize}px ${UI_FONT}, Arial, sans-serif`;
  }
  drawPixelText(text, x, y, fontSize, align, color);
}

function drawTitle() {
  drawFittedText(TITLE, W / 2, 42, 620, 43, 'center', '#ffe08a', 30);
}

function drawPanel(x, y, w, h) {
  ctx.fillStyle = '#1a1023cc'; ctx.fillRect(x + 8, y + 8, w, h);
  ctx.fillStyle = '#5d3348'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#f1c16f'; ctx.lineWidth = 5; ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#7b4962'; ctx.fillRect(x + 8, y + 8, w - 16, h - 16);
}

function drawButton(label, x, y, w, h, small = false) {
  ctx.fillStyle = '#27182f'; ctx.fillRect(x + 6, y + 6, w, h);
  ctx.fillStyle = '#6b3b53'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#f1c16f'; ctx.lineWidth = 4; ctx.strokeRect(x, y, w, h);
  let size = small ? 17 : 25;
  ctx.font = `${size}px ${UI_FONT}, Arial, sans-serif`;
  while (ctx.measureText(label).width > w - 18 && size > 10) {
    size -= 1;
    ctx.font = `${size}px ${UI_FONT}, Arial, sans-serif`;
  }
  drawPixelText(label, x + w / 2, y + h / 2 + 1, size, 'center', '#fff0b8');
}

function drawBackground(night = false) {
  ctx.fillStyle = night ? '#151533' : '#75bde8'; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(images.bg, 0, 86, W, 320);
  if (night) { ctx.fillStyle = 'rgba(20, 18, 58, .48)'; ctx.fillRect(0, 0, W, H); }
  for (let i = 0; i < 5; i++) ctx.drawImage(images.palm, 60 + i * 210, 315, 96, 160);
}

function drawTiles(level) {
  for (const p of level.platforms) {
    for (let x = p.x; x < p.x + p.w; x += 32) {
      for (let y = p.y; y < p.y + p.h; y += 32) {
        ctx.drawImage(images.terrain, 0, 0, 32, 32, x, y, 32, 32);
      }
    }
  }
}

function drawSpriteSheet(img, x, y, w, h, frameW, frames, flip = false) {
  const f = Math.floor(frame / 8) % frames;
  const sw = frameW || Math.floor(img.width / frames);
  ctx.save();
  if (flip) { ctx.translate(x + w, y); ctx.scale(-1, 1); x = 0; y = 0; }
  ctx.drawImage(img, f * sw, 0, sw, img.height, x, y, w, h);
  ctx.restore();
}

function updateGame() {
  const level = levels[levelIndex];
  if (player.hurtCooldown > 0) player.hurtCooldown--;
  player.vx = 0;
  if (keys.left) { player.vx = -player.speed; player.facing = -1; }
  if (keys.right) { player.vx = player.speed; player.facing = 1; }
  if (jumpQueued && player.jumpsLeft > 0) {
    player.vy = -player.jump;
    player.grounded = false;
    player.jumpsLeft--;
    play('jump');
  }
  jumpQueued = false;
  player.vy += 0.44;
  player.vy = Math.min(player.vy, 11);

  player.x += player.vx;
  for (const p of level.platforms) if (rects(player, p)) {
    if (player.vx > 0) player.x = p.x - player.w;
    if (player.vx < 0) player.x = p.x + p.w;
  }

  player.y += player.vy;
  player.grounded = false;
  for (const p of level.platforms) if (rects(player, p)) {
    if (player.vy > 0) { player.y = p.y - player.h; player.vy = 0; player.grounded = true; player.jumpsLeft = 2; }
    else if (player.vy < 0) { player.y = p.y + p.h; player.vy = 0; }
  }
  player.x = Math.max(0, Math.min(W - player.w, player.x));
  if (player.y > H + 80) { play('hurt'); resetPlayer(); }

  for (const e of level.enemies) {
    e.x += e.vx;
    if (e.x < e.min || e.x > e.max) e.vx *= -1;
    if (rects(player, e) && player.hurtCooldown === 0) {
      if (player.vy > 1 && player.y + player.h < e.y + 25) {
        e.x = -999; play('hurt'); player.vy = -7;
      } else { play('hurt'); resetPlayer(); }
    }
  }

  for (const s of level.spikes) if (rects(player, s) && player.hurtCooldown === 0) { play('hurt'); resetPlayer(); }
  for (const c of level.coins) if (!c.got && rects(player, {x:c.x,y:c.y,w:28,h:28})) { c.got = true; play('click'); }
  const got = level.coins.filter(c => c.got).length;
  if (got >= level.need && rects(player, level.goal)) {
    play('win');
    if (levelIndex === levels.length - 1) screen = 'invite';
    else startLevel(levelIndex + 1);
  }
}

function togglePause() {
  if (screen === 'play') {
    previousScreen = 'play';
    screen = 'pause';
    pauseMusic();
  } else if (screen === 'pause') {
    screen = previousScreen || 'play';
    resumeMusic();
  }
}

function drawPauseButton() {
  const label = screen === 'pause' ? 'RESUME' : 'PAUSE';
  addButton(label, W - 128, 18, 104, 40, togglePause, true);
}
function drawSmallLabel(x, y, w, h) {
  ctx.fillStyle = 'rgba(18, 12, 27, 0.78)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(241, 193, 111, 0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
}


function drawGame() {
  const level = levels[levelIndex];
  drawBackground(levelIndex >= 1);
  drawTiles(level);

  level.coins.forEach(c => {
    if (!c.got) ctx.drawImage(images[level.collectible], c.x, c.y + Math.sin(frame / 8 + c.x) * 4, 30, 30);
  });
  level.spikes.forEach(s => { for (let x = s.x; x < s.x+s.w; x += 32) ctx.drawImage(images.spikes, x, s.y, 32, 32); });
  level.enemies.forEach(e => drawSpriteSheet(images.orcWalk, e.x, e.y, e.w, e.h, 100, 8, e.vx < 0));
  ctx.drawImage(images.chest, level.goal.x - 7, level.goal.y + 54, 64, 35);
  ctx.drawImage(images.flag, level.goal.x, level.goal.y, 38, 92);

  const moving = Math.abs(player.vx) > 0.1;
  drawSpriteSheet(moving ? images.playerWalk : images.playerIdle, player.x - 10, player.y + player.h - 78, 64, 78, 0, moving ? 8 : 6, player.facing < 0);
  drawTitle();
  drawPauseButton();
  const got = level.coins.filter(c => c.got).length;
  drawSmallLabel(14, 74, 245, 64);
  drawPixelText(level.name, 24, 96, 17, 'left', '#fff0b8');
  drawPixelText(`${level.collectible === 'coin' ? 'Coins' : 'Gems'}: ${got}/${level.need}`, 24, 122, 17, 'left', '#fff0b8');
}

function drawMenu() {
  drawBackground(false); drawTitle();
  drawPanel(240, 145, 480, 305);
  drawFittedText('THE LITTLE TALE FOR MY BOO', W/2, 190, 420, 24, 'center', '#fff0b8', 17);
  addButton('START', 380, 235, 200, 56, () => startLevel(0));
  addButton('CONTROLS', 380, 305, 200, 56, () => { screen = 'controls'; });
  addButton('EXIT', 380, 375, 200, 56, () => { screen = 'exit'; });
}

function drawControls() {
  drawBackground(false); drawTitle();
  drawPanel(120, 112, 720, 390);
  drawPixelText('CONTROLS', W/2, 158, 30, 'center', '#ffe08a');
  drawPixelText('Right: D - Left: A', W/2, 215, 22, 'center', '#fff0b8');
  drawPixelText('Jump: space bar', W/2, 253, 22, 'center', '#fff0b8');
  drawFittedText('Double jump: double click space bar', W/2, 291, 600, 20, 'center', '#fff0b8', 14);
  drawPixelText('Note: When you die getting the coins or gems,', W/2, 345, 17, 'center', '#ffe8d2');
  drawPixelText('it does not restart the level.', W/2, 374, 17, 'center', '#ffe8d2');
  drawPixelText('Once you get all the coins/gems,', W/2, 414, 17, 'center', '#ffe8d2');
  drawPixelText('keep advancing to the treasure 🪙', W/2, 443, 17, 'center', '#ffe8d2');
  addButton('BACK', 380, 465, 200, 45, () => { screen = 'menu'; }, true);
}

function drawInvite() {
  drawBackground(true); drawTitle();
  drawPanel(115, 125, 730, 315);
  drawFittedText('YOU PASSED THE GAME MI AMOR!', W/2, 190, 650, 25, 'center', '#ffe08a', 18);
  drawPixelText('GOOD JOB!', W/2, 235, 27, 'center', '#fff0b8');
  drawPixelText('YOU ARE INVITED THIS THURSDAY', W/2, 285, 21, 'center', '#fff0b8');
  drawPixelText('FOR A TALE, YOU AND ME', W/2, 315, 21, 'center', '#fff0b8');
  addButton('YES', 310, 360, 140, 55, () => { screen = 'choices'; inviteNoClicks = 0; });
  addButton('NO', 510, 360, 140, 55, () => { inviteNoClicks++; screen = 'nope'; });
}

function drawNope() {
  drawBackground(true); drawTitle();
  drawPanel(180, 170, 600, 220);
  drawPixelText('NO? suspicious button behavior...', W/2, 230, 23, 'center', '#ffe08a');
  drawPixelText('Try again, mi amor.', W/2, 280, 23, 'center', '#fff0b8');
  addButton('OK FINE YES', 355, 320, 250, 55, () => { screen = 'choices'; });
}

function drawChoices() {
  drawBackground(true); drawTitle();
  drawPanel(90, 105, 780, 390);
  drawFittedText('Pick the Thursday tale menu', W/2, 145, 620, 23, 'center', '#ffe08a', 16);

  const cats = [
    {key:'game', label:'GAME', opts:['APEX', 'NUCLEAR NIGHTMARES', 'OPTIONAL GAME']},
    {key:'food', label:'FOOD', opts:['BORGIR', 'PIZZA']},
    {key:'watch', label:'MOVIE OR SHOW', opts:['MOVIE', 'SHOW']},
  ];
  cats.forEach((cat, i) => {
    const y = 190 + i * 92;
    drawPixelText(cat.label, 135, y + 25, 18, 'left', '#fff0b8');
    const buttonW = cat.key === 'game' ? 170 : 215;
    const gap = cat.key === 'game' ? 178 : 245;
    const startX = cat.key === 'game' ? 260 : 330;
    cat.opts.forEach((opt, j) => {
      const chosen = choiceState[cat.key] === opt;
      addButton(`${chosen ? '✓ ' : ''}${opt}`, startX + j * gap, y, buttonW, 50, () => { choiceState[cat.key] = opt; }, true);
    });
  });
  const done = choiceState.game && choiceState.food && choiceState.watch;
  addButton(done ? 'LOCK IT IN' : 'PICK ALL 3', 370, 440, 220, 45, () => { if (done) screen = 'final'; }, true);
}

function downloadAnswers() {
  const lines = [
    'THE THURSDAY TALE',
    'Thursday tale answers',
    '',
    `Game: ${choiceState.game || ''}`,
    `Food: ${choiceState.food || ''}`,
    `Movie or Show: ${choiceState.watch || ''}`,
    '',
    '💖 Thursday tale saved 💖'
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'thursday-tale-answers.txt';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function drawFinal() {
  drawBackground(true); drawTitle();
  drawPanel(140, 112, 680, 370);
  drawFittedText('💖Thursday tale saved 💖', W/2, 172, 570, 26, 'center', '#ffe08a', 18);
  drawPixelText(`Game: ${choiceState.game}`, W/2, 232, 22, 'center', '#fff0b8');
  drawPixelText(`Food: ${choiceState.food}`, W/2, 272, 22, 'center', '#fff0b8');
  drawPixelText(`Watch: ${choiceState.watch}`, W/2, 312, 22, 'center', '#fff0b8');
  drawPixelText('Download your answers before you go.', W/2, 356, 18, 'center', '#ffe8d2');
  addButton('DOWNLOAD ANSWERS', 310, 388, 340, 48, downloadAnswers, true);
  addButton('PLAY AGAIN', 370, 445, 220, 42, () => { choiceState.game = choiceState.food = choiceState.watch = null; screen = 'menu'; }, true);
}


function drawPause() {
  drawBackground(levelIndex >= 1);
  drawTitle();
  drawPanel(270, 170, 420, 220);
  drawPixelText('GAME PAUSED', W/2, 235, 30, 'center', '#ffe08a');
  addButton('RESUME', 380, 285, 200, 55, togglePause);
  addButton('MAIN MENU', 380, 350, 200, 45, () => { screen = 'menu'; pauseMusic(); }, true);
}

function drawExit() {
  drawBackground(false); drawTitle();
  drawPanel(190, 185, 580, 190);
  drawPixelText('Browser games cannot fully close tabs.', W/2, 250, 22, 'center', '#fff0b8');
  drawPixelText('You can close this tab now.', W/2, 292, 22, 'center', '#ffe08a');
  addButton('BACK', 405, 322, 150, 45, () => { screen = 'menu'; }, true);
}

function drawLoading() {
  ctx.fillStyle = '#10162c'; ctx.fillRect(0,0,W,H); drawTitle();
  drawPixelText('Loading pixel treasures...', W/2, H/2, 22, 'center');
}

function loop() {
  frame++;
  buttons.length = 0;
  if (loaded < totalToLoad) { screen = 'loading'; drawLoading(); requestAnimationFrame(loop); return; }
  if (screen === 'loading') screen = 'menu';
  if (screen === 'play') { updateGame(); drawGame(); }
  else if (screen === 'menu') drawMenu();
  else if (screen === 'controls') drawControls();
  else if (screen === 'invite') drawInvite();
  else if (screen === 'nope') drawNope();
  else if (screen === 'choices') drawChoices();
  else if (screen === 'final') drawFinal();
  else if (screen === 'pause') drawPause();
  else if (screen === 'exit') drawExit();
  requestAnimationFrame(loop);
}

loop();
