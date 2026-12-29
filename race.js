(function () {
  'use strict';
  var canvas = document.getElementById('raceCanvas');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var scoreEl = document.getElementById('raceScore');
  var bestEl = document.getElementById('raceBest');
  var startBtn = document.getElementById('raceStart');
  var leftBtn = document.getElementById('raceLeft');
  var rightBtn = document.getElementById('raceRight');
  var W = canvas.width, H = canvas.height;
  var roadL = 50, roadR = W - 50, laneW = (roadR - roadL) / 3;
  var player, enemies, score, best, running, speed, tick, keys = {};
  best = parseInt(localStorage.getItem('sonya_race_best') || '0', 10) || 0;
  if (bestEl) bestEl.textContent = String(best);

  function reset() {
    player = { x: roadL + laneW + laneW / 2 - 18, y: H - 110, w: 36, h: 64, vx: 0 };
    enemies = [];
    score = 0;
    speed = 3.2;
    tick = 0;
    running = true;
    if (scoreEl) scoreEl.textContent = '0';
    if (startBtn) startBtn.textContent = '↻ ЗАНОВО';
  }

  function spawnEnemy() {
    var lane = Math.floor(Math.random() * 3);
    var x = roadL + lane * laneW + laneW / 2 - 18;
    var w = 36, h = 64;
    var safe = enemies.every(function (e) { return Math.abs(e.y - (-h)) > 140; });
    if (!safe) return;
    enemies.push({ x: x, y: -h - 10, w: w, h: h, color: ['#d93b2b','#f2c14e','#5aa7d6','#7ad66a'][Math.floor(Math.random()*4)] });
  }

  function rectsHit(a,b){
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function drawRoad() {
    ctx.fillStyle = '#4a4a42';
    ctx.fillRect(0,0,W,H);
    ctx.fillStyle = '#7a6a52';
    ctx.fillRect(0,0,roadL,H);
    ctx.fillRect(roadR,0,W-roadR,H);
    ctx.fillStyle = '#cfc8a8';
    ctx.fillRect(roadL-4,0,4,H);
    ctx.fillRect(roadR,0,4,H);
    // dashed lines
    ctx.fillStyle = '#efe8cf';
    for (var i=1;i<3;i++){
      var x = roadL + i*laneW - 3;
      for (var y=-40 + ((tick*speed*1.5)%80); y<H+40; y+=80){
        ctx.fillRect(x, y, 6, 36);
      }
    }
  }

  function drawCar(car, color, isPlayer) {
    ctx.fillStyle = color;
    ctx.fillRect(car.x, car.y, car.w, car.h);
    ctx.fillStyle = '#1a1a14';
    ctx.fillRect(car.x+4, car.y+8, car.w-8, 14); // windshield
    ctx.fillRect(car.x+4, car.y+car.h-22, car.w-8, 10); // rear
    ctx.fillStyle = '#efe8cf';
    ctx.fillRect(car.x+2, car.y+2, 6, 10);
    ctx.fillRect(car.x+car.w-8, car.y+2, 6, 10);
    ctx.fillRect(car.x+2, car.y+car.h-12, 6, 10);
    ctx.fillRect(car.x+car.w-8, car.y+car.h-12, 6, 10);
    if (isPlayer) {
      ctx.fillStyle = '#fff';
      ctx.fillRect(car.x+10, car.y+28, car.w-20, 8);
    }
  }

  function update() {
    if (!running) return;
    tick++;
    if (keys.ArrowLeft || keys.KeyA || keys.leftBtn) player.vx = -5.2;
    else if (keys.ArrowRight || keys.KeyD || keys.rightBtn) player.vx = 5.2;
    else player.vx = 0;
    player.x += player.vx;
    if (player.x < roadL + 4) player.x = roadL + 4;
    if (player.x + player.w > roadR - 4) player.x = roadR - 4 - player.w;

    if (tick % Math.max(26, 52 - Math.floor(score/5)) === 0) spawnEnemy();
    for (var i=enemies.length-1;i>=0;i--){
      enemies[i].y += speed;
      if (enemies[i].y > H + 80) { enemies.splice(i,1); score++; if(scoreEl) scoreEl.textContent=String(score); if(score>best){best=score;if(bestEl)bestEl.textContent=String(best); localStorage.setItem('sonya_race_best', String(best)); } }
      else if (rectsHit(player, enemies[i])) {
        running = false;
        if (startBtn) startBtn.textContent = '▶ ЕЩЁ РАЗ';
      }
    }
    if (tick % 600 === 0) speed += 0.35;
  }

  function draw() {
    drawRoad();
    for (var i=0;i<enemies.length;i++) drawCar(enemies[i], enemies[i].color, false);
    drawCar(player, '#ff4fa3', true);
    if (!running) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0,0,W,H);
      ctx.fillStyle = '#f6f1d0';
      ctx.font = 'bold 34px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(score > 0 || tick>0 ? 'АВАРИЯ!' : 'ГОТОВА?', W/2, H/2 - 20);
      ctx.font = '18px monospace';
      ctx.fillText('Счёт: ' + score + '   Рекорд: ' + best, W/2, H/2 + 18);
      ctx.fillText('Нажми СТАРТ', W/2, H/2 + 52);
    }
  }

  function loop() {
    update();
    draw();
    requestAnimationFrame(loop);
  }

  function start() { reset(); }

  if (startBtn) startBtn.addEventListener('click', start);
  function bindHold(btn, key) {
    if (!btn) return;
    var on = function(e){ e.preventDefault(); keys[key]=true; };
    var off = function(e){ e.preventDefault(); keys[key]=false; };
    btn.addEventListener('mousedown', on);
    btn.addEventListener('touchstart', on, {passive:false});
    window.addEventListener('mouseup', off);
    window.addEventListener('touchend', off);
    btn.addEventListener('mouseleave', off);
    btn.addEventListener('touchcancel', off);
  }
  bindHold(leftBtn, 'leftBtn');
  bindHold(rightBtn, 'rightBtn');

  window.addEventListener('keydown', function(e){
    if (['ArrowLeft','ArrowRight','KeyA','KeyD'].indexOf(e.code) >= 0) { keys[e.code]=true; e.preventDefault(); }
    if (e.code === 'Space' && !running) { e.preventDefault(); start(); }
  });
  window.addEventListener('keyup', function(e){ keys[e.code]=false; });

  // init
  player = { x: roadL + laneW + laneW / 2 - 18, y: H - 110, w: 36, h: 64, vx: 0 };
  enemies = []; score = 0; speed = 3.2; tick = 0; running = false;
  draw();
  loop();
})();
