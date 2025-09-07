const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

/*-- Load images --*/
const loadImage = (src) => {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.src = src;
  });
};

/*-- Game State --*/
let gameState = {
  score: 0,
  lives: 3,
  wave: 1,
  gameOver: false,
  enemySpawnTimer: 0,
  enemySpawnDelay: 60
};

/*-- Input handling --*/
const keys = {};

//-- Game Objects -- //
let ship;
let enemyTypes = {};
let bullets = [];
let enemies = [];
let enemyBullets = [];
let particles = [];
let powerUps = [];

/*-- Load spaceship + enemies --*/
Promise.all([
  loadImage('assets/spaceship.png'),
  loadImage('assets/ufo1.png'),
  loadImage('assets/ufo2.png'),
  loadImage('assets/ufo3.png')
]).then(([spaceshipImg, ufo1Img, ufo2Img, ufo3Img]) => {

  // -- Player (spaceship) -- //
  ship = {
    img: spaceshipImg,
    x: canvas.width / 2 - 15,
    y: canvas.height - 60,
    width: 30,
    height: 50,
    speed: 5,
    invulnerable: 0,
    shootCooldown: 0
  };

  // -- Enemies (UFOs) -- //
  enemyTypes = {
    basic: {
      img: ufo1Img,
      width: 40,
      height: 20,
      speed: 1,
      health: 2,
      points: 10,
      shootChance: 0.002
    },
    fast: {
      img: ufo2Img,
      width: 40,
      height: 20,
      speed: 2.5,
      health: 1,
      points: 20,
      shootChance: 0.001
    },
    heavy: {
      img: ufo3Img,
      width: 40,
      height: 25,
      speed: 0.5,
      health: 5,
      points: 50,
      shootChance: 0.003
    }
  };

  // ✅ Start game loop once assets are ready
  gameLoop();
});

function spawnEnemy() {
  const types = Object.keys(enemyTypes);
  const type = types[Math.floor(Math.random() * types.length)];
  const enemyData = enemyTypes[type];

  enemies.push({
    img: enemyData.img,
    x: Math.random() * (canvas.width - enemyData.width),
    y: -enemyData.height,
    width: enemyData.width,
    height: enemyData.height,
    speed: enemyData.speed + Math.random() * 0.5,
    health: enemyData.health,
    maxHealth: enemyData.health,
    points: enemyData.points,
    shootChance: enemyData.shootChance,
    shootCooldown: 0,
    color: "#ff0000"
  });
}

function checkCollision(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function shoot() {
  if (gameState.gameOver || ship.shootCooldown > 0) return;

  bullets.push({
    x: ship.x + ship.width / 2 - 1.5,
    y: ship.y,
    width: 3,
    height: 10,
    damage: 1,
    speed: 6
  });
  ship.shootCooldown = 10;
}

function enemyShoot(enemy) {
  if (enemy.shootCooldown > 0) return;

  enemyBullets.push({
    x: enemy.x + enemy.width / 2,
    y: enemy.y + enemy.height,
    width: 2,
    height: 8,
    speed: 3
  });

  enemy.shootCooldown = 60 + Math.random() * 60;
}

function createParticles(x, y, count = 8, color = '#fff') {
  for (let i = 0; i < count; i++) {
    particles.push({
      x: x,
      y: y,
      velX: (Math.random() - 0.5) * 6,
      velY: (Math.random() - 0.5) * 6,
      life: 30,
      maxLife: 30,
      color: color
    });
  }
}

/*-- Update function --*/
function update() {
  if (!ship) return; // prevent errors before assets load

  // Movement
  if ((keys['a'] || keys['arrowleft']) && ship.x > 0) {
    ship.x -= ship.speed;
  }
  if ((keys['d'] || keys['arrowright']) && ship.x + ship.width < canvas.width) {
    ship.x += ship.speed;
  }

  // Cooldowns
  if (ship.shootCooldown > 0) ship.shootCooldown--;
  if (ship.invulnerable > 0) ship.invulnerable--;

  // Spawn enemies
  if (gameState.enemySpawnTimer <= 0 && enemies.length < 8) {
    spawnEnemy();
    gameState.enemySpawnTimer = gameState.enemySpawnDelay;
  } else {
    gameState.enemySpawnTimer--;
  }

  // Update bullets
  for (let i = bullets.length - 1; i >= 0; i--) {
    const bullet = bullets[i];
    bullet.y -= bullet.speed;

    if (bullet.y < -bullet.height) {
      bullets.splice(i, 1);
      continue;
    }

    // Enemy collision
    for (let j = enemies.length - 1; j >= 0; j--) {
      const enemy = enemies[j];
      if (checkCollision(bullet, enemy)) {
        enemy.health -= bullet.damage;
        bullets.splice(i, 1);

        if (enemy.health <= 0) {
          createParticles(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, 10, enemy.color);
          gameState.score += enemy.points;
          enemies.splice(j, 1);

          // Chance to drop power-up
          if (Math.random() < 0.1) {
            powerUps.push({
              x: enemy.x,
              y: enemy.y,
              width: 15,
              height: 15,
              speed: 2,
              type: 'rapidFire'
            });
          }
        }
        break;
      }
    }
  }

  // Update enemy bullets
  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    const bullet = enemyBullets[i];
    bullet.y += bullet.speed;

    if (bullet.y > canvas.height) {
      enemyBullets.splice(i, 1);
      continue;
    }

    if (ship.invulnerable === 0 && checkCollision(bullet, ship)) {
      createParticles(ship.x + ship.width / 2, ship.y + ship.height / 2, 15, '#ffaa00');
      gameState.lives--;
      ship.invulnerable = 120;
      enemyBullets.splice(i, 1);

      if (gameState.lives <= 0) {
        gameState.gameOver = true;
      }
    }
  }

  // Update enemies
  for (let i = enemies.length - 1; i >= 0; i--) {
    const enemy = enemies[i];
    enemy.y += enemy.speed;
    if (enemy.shootCooldown > 0) enemy.shootCooldown--;
    if (Math.random() < enemy.shootChance && enemy.y > 50) {
      enemyShoot(enemy);
    }
    if (enemy.y > canvas.height) enemies.splice(i, 1);

    if (ship.invulnerable === 0 && checkCollision(enemy, ship)) {
      createParticles(ship.x + ship.width / 2, ship.y + ship.height / 2, 15, '#ffaa00');
      createParticles(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, 10, enemy.color);
      gameState.lives--;
      ship.invulnerable = 120;
      enemies.splice(i, 1);

      if (gameState.lives <= 0) {
        gameState.gameOver = true;
        document.getElementById('gameOver').style.display = 'block'; // show UI
        document.getElementById('finalScore').textContent = gameState.score; //update final score
      }
    }
  }

  // Power-ups
  for (let i = powerUps.length - 1; i >= 0; i--) {
    const powerUp = powerUps[i];
    powerUp.y += powerUp.speed;
    if (powerUp.y > canvas.height) {
      powerUps.splice(i, 1);
      continue;
    }
    if (checkCollision(powerUp, ship)) {
      createParticles(powerUp.x + powerUp.width / 2, powerUp.y + powerUp.height / 2, 8, '#ffff00');
      powerUps.splice(i, 1);
    }
  }

  // Particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const particle = particles[i];
    particle.x += particle.velX;
    particle.y += particle.velY;
    particle.life--;
    if (particle.life <= 0) particles.splice(i, 1);
  }
}

/*-- Draw function --*/
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Background
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, '#001122');
  gradient.addColorStop(1, '#000000');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Stars
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 150; i++) {
    const x = (i * 73 + Date.now() * 0.01) % canvas.width;
    const y = (i * 37 + Date.now() * 0.02) % canvas.height;
    const size = Math.sin(i * 0.5) * 0.5 + 1;
    ctx.fillRect(x, y, size, size);
  }

  // Ship
  if (ship) ctx.drawImage(ship.img, ship.x, ship.y, ship.width, ship.height);

  // Bullets
  ctx.fillStyle = '#ffff00';
  bullets.forEach(b => ctx.fillRect(b.x, b.y, b.width, b.height));

  // Enemy bullets
  ctx.fillStyle = '#ff0000';
  enemyBullets.forEach(b => ctx.fillRect(b.x, b.y, b.width, b.height));

  // Enemies
  enemies.forEach(enemy => {
    ctx.drawImage(enemy.img, enemy.x, enemy.y, enemy.width, enemy.height);
    if (enemy.health < enemy.maxHealth) {
      const ratio = enemy.health / enemy.maxHealth;
      ctx.fillStyle = '#ff0000';
      ctx.fillRect(enemy.x, enemy.y - 5, enemy.width, 3);
      ctx.fillStyle = '#00ff00';
      ctx.fillRect(enemy.x, enemy.y - 5, enemy.width * ratio, 3);
    }
  });

  // Power-ups
  ctx.fillStyle = '#ffff00';
  powerUps.forEach(p => ctx.fillRect(p.x, p.y, p.width, p.height));

  // Particles
  particles.forEach(p => {
    const alpha = p.life / p.maxLife;
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.fillRect(p.x, p.y, 2, 2);
  });
}
  // UI
function updateUI() {
    document.getElementById('score').textContent = gameState.score;
    document.getElementById('lives').textContent = gameState.lives;
}


/*-- Main loop --*/
function gameLoop() {
  update();
  draw();
  updateUI();
  if (!gameState.gameOver) {
    requestAnimationFrame(gameLoop);
  }
  
}

/*-- Restart --*/
function restartGame() {
  gameState = {
    score: 0,
    lives: 3,
    gameOver: false,
    enemySpawnTimer: 0,
    enemySpawnDelay: 60
  };

//   ship.x = canvas.width / 2 - ship.width / 2;
//   ship.y = canvas.height - 60;
//   ship.invulnerable = 0;
//   ship.shootCooldown = 0;

  bullets = [];
  enemies = [];
  enemyBullets = [];
  particles = [];
  powerUps = [];

  document.getElementById('gameOver').style.display = "none"; // hide UI
  gameLoop();
}

/*-- Controls --*/
window.addEventListener('keydown', (e) => {
  keys[e.key.toLowerCase()] = true;
  if (e.code === 'Space') {
    e.preventDefault();
    shoot();
  }
  if (e.key.toLowerCase() === 'r') restartGame();
});

window.addEventListener('keyup', (e) => {
  keys[e.key.toLowerCase()] = false;
});
