// ============================================================================
// GALAXY DEFENDERS - Main Game Engine
// ============================================================================
// Architecture:
//   - GameEngine: main loop, state machine, canvas rendering
//   - Player: ship movement, shooting, lives, power-ups
//   - EnemyFormation: wave management, movement patterns
//   - Enemy: individual alien behavior and rendering
//   - Bullet: projectile physics (player + enemy)
//   - PowerUp: drop items with timed effects
//   - Particle: explosion and visual effects
//   - HUD: score, lives, combo display updates
//   - ScreenManager: menu/game/gameover transitions
//   - InputManager: keyboard + touch input
//   - CollisionManager: hit detection
//   - ScoreManager: scoring, combos, high scores (localStorage)
// ============================================================================

'use strict';

// ---------------------------------------------------------------------------
// CONSTANTS & CONFIGURATION
// ---------------------------------------------------------------------------
const CONFIG = {
    // Canvas (logical resolution; actual size adapts to container)
    CANVAS_WIDTH: 800,
    CANVAS_HEIGHT: 600,

    // Player
    PLAYER_WIDTH: 40,
    PLAYER_HEIGHT: 30,
    PLAYER_SPEED: 6,
    PLAYER_LIVES: 3,
    PLAYER_FIRE_RATE: 250,           // ms between shots
    PLAYER_INVINCIBLE_TIME: 2000,    // ms after getting hit
    PLAYER_START_BOMBS: 3,

    // Bullets
    BULLET_SPEED: 7,
    BULLET_WIDTH: 4,
    BULLET_HEIGHT: 12,
    ENEMY_BULLET_SPEED: 3,
    ENEMY_BULLET_WIDTH: 4,
    ENEMY_BULLET_HEIGHT: 10,

    // Enemies
    ENEMY_ROWS: 5,
    ENEMY_COLS: 10,
    ENEMY_WIDTH: 32,
    ENEMY_HEIGHT: 24,
    ENEMY_PADDING: 10,
    ENEMY_BASE_SPEED: 0.5,
    ENEMY_SPEED_INCREMENT: 0.15,     // speed increase per wave
    ENEMY_DROP_DISTANCE: 20,
    ENEMY_FIRE_CHANCE: 0.002,        // per enemy per frame
    ENEMY_FIRE_CHANCE_INCREMENT: 0.0003, // increase per wave

    // Scoring
    ENEMY_POINTS: [10, 20, 30, 40, 50],  // points per row (bottom to top)
    COMBO_TIMEOUT: 2000,             // ms to maintain combo
    COMBO_MULTIPLIER_MAX: 10,

    // Power-ups
    POWERUP_DROP_CHANCE: 0.08,       // chance per enemy killed
    POWERUP_SPEED: 2,
    POWERUP_SIZE: 20,
    POWERUP_DURATION: 8000,          // ms
    POWERUP_TYPES: {
        SHIELD:       { id: 'shield',       name: 'SHIELD',       color: '#00ffff' },
        TRIPLE_SHOT:  { id: 'triple_shot',  name: 'TRIPLE SHOT',  color: '#ff00ff' },
        BOMB_REFILL:  { id: 'bomb_refill',  name: '+1 BOMB',      color: '#ffff00' },
        SPEED_BOOST:  { id: 'speed_boost',  name: 'SPEED BOOST',  color: '#00ff00' },
        RAPID_FIRE:   { id: 'rapid_fire',   name: 'RAPID FIRE',   color: '#ff8800' },
    },

    // Particles
    PARTICLE_COUNT_EXPLOSION: 12,
    PARTICLE_COUNT_HIT: 6,

    // Waves
    BOSS_EVERY_N_WAVES: 5,
    BOSS_HP: 30,
    BOSS_WIDTH: 80,
    BOSS_HEIGHT: 56,
    BOSS_SPEED: 1.5,
    BOSS_POINTS: 500,

    // Colors (neon retro palette)
    COLORS: {
        BG:         '#0a0a1a',
        PLAYER:     '#00ff88',
        PLAYER_ALT: '#00cc66',
        BULLET:     '#ffff00',
        ENEMY_1:    '#ff0066',
        ENEMY_2:    '#ff3399',
        ENEMY_3:    '#cc00ff',
        ENEMY_4:    '#6600ff',
        ENEMY_5:    '#3399ff',
        BOSS:       '#ff0000',
        POWERUP_BG: '#222244',
        SHIELD_AURA:'rgba(0,255,255,0.2)',
        EXPLOSION:  ['#ff0000','#ff6600','#ffcc00','#ffffff'],
        HIT:        ['#ffffff','#aaaaff'],
        STARS:      ['#ffffff','#aaaaff','#ffccaa','#88ccff'],
    },

    // High scores
    MAX_HIGH_SCORES: 10,
    STORAGE_KEY: 'galaxy_defenders_highscores',
};


// ---------------------------------------------------------------------------
// UTILITY FUNCTIONS
// ---------------------------------------------------------------------------
function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
}

function randomRange(min, max) {
    return Math.random() * (max - min) + min;
}

function randomInt(min, max) {
    return Math.floor(randomRange(min, max + 1));
}

function rectIntersect(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x &&
           a.y < b.y + b.h && a.y + a.h > b.y;
}

function padScore(score, digits = 7) {
    return String(score).padStart(digits, '0');
}


// ---------------------------------------------------------------------------
// PIXEL ART SPRITE DATA (drawn procedurally)
// ---------------------------------------------------------------------------
const SPRITES = {
    // Each sprite is a 2D array of color indices (0 = transparent)
    // Drawn at runtime onto offscreen canvases for performance

    player: [
        [0,0,0,0,0,0,0,1,1,0,0,0,0,0,0,0],
        [0,0,0,0,0,0,1,1,1,1,0,0,0,0,0,0],
        [0,0,0,0,0,1,1,1,1,1,1,0,0,0,0,0],
        [0,0,0,0,1,1,1,1,1,1,1,1,0,0,0,0],
        [0,0,0,1,1,1,1,1,1,1,1,1,1,0,0,0],
        [0,0,1,1,1,1,1,2,2,1,1,1,1,1,0,0],
        [0,1,1,1,0,0,1,1,1,1,0,0,1,1,1,0],
        [1,1,1,0,0,0,1,1,1,1,0,0,0,1,1,1],
        [1,1,0,0,0,0,1,1,1,1,0,0,0,0,1,1],
        [1,0,0,0,0,0,1,1,1,1,0,0,0,0,0,1],
        [1,0,0,0,0,0,0,1,1,0,0,0,0,0,0,1],
        [1,0,0,0,0,0,0,1,1,0,0,0,0,0,0,1],
    ],

    // Enemy types - 5 different aliens
    enemy1: [
        [0,0,0,1,1,1,1,0,0,0],
        [0,0,1,1,1,1,1,1,0,0],
        [0,1,1,0,1,1,0,1,1,0],
        [1,1,1,1,1,1,1,1,1,1],
        [1,0,1,1,1,1,1,1,0,1],
        [1,0,1,0,0,0,0,1,0,1],
        [0,0,0,1,1,1,1,0,0,0],
    ],
    enemy2: [
        [0,0,1,0,0,0,0,1,0,0],
        [0,0,0,1,1,1,1,0,0,0],
        [0,0,1,1,1,1,1,1,0,0],
        [0,1,1,0,1,1,0,1,1,0],
        [1,1,1,1,1,1,1,1,1,1],
        [0,1,0,1,1,1,1,0,1,0],
        [1,0,0,0,0,0,0,0,0,1],
    ],
    enemy3: [
        [0,0,0,0,1,1,0,0,0,0],
        [0,0,0,1,1,1,1,0,0,0],
        [0,0,1,1,1,1,1,1,0,0],
        [0,1,1,0,1,1,0,1,1,0],
        [1,1,1,1,1,1,1,1,1,1],
        [0,0,1,1,0,0,1,1,0,0],
        [0,1,0,0,1,1,0,0,1,0],
    ],
    enemy4: [
        [0,1,0,0,0,0,0,0,1,0],
        [0,0,1,0,0,0,0,1,0,0],
        [0,1,1,1,1,1,1,1,1,0],
        [1,1,0,1,1,1,1,0,1,1],
        [1,1,1,1,1,1,1,1,1,1],
        [0,1,1,1,1,1,1,1,1,0],
        [0,0,1,0,0,0,0,1,0,0],
    ],
    enemy5: [
        [0,0,0,1,1,1,1,0,0,0],
        [0,1,1,1,1,1,1,1,1,0],
        [1,1,1,0,1,1,0,1,1,1],
        [1,1,1,1,1,1,1,1,1,1],
        [0,0,1,1,0,0,1,1,0,0],
        [0,1,0,0,1,1,0,0,1,0],
        [1,0,0,0,0,0,0,0,0,1],
    ],
};


// ---------------------------------------------------------------------------
// SPRITE RENDERER (creates offscreen canvases from pixel data)
// ---------------------------------------------------------------------------
class SpriteRenderer {
    constructor() {
        this.cache = {};
    }

    render(name, pixelData, colorMap, scale = 2) {
        const key = `${name}_${scale}`;
        if (this.cache[key]) return this.cache[key];

        const h = pixelData.length;
        const w = pixelData[0].length;
        const canvas = document.createElement('canvas');
        canvas.width = w * scale;
        canvas.height = h * scale;
        const ctx = canvas.getContext('2d');

        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const ci = pixelData[y][x];
                if (ci === 0) continue;
                ctx.fillStyle = colorMap[ci] || '#ffffff';
                ctx.fillRect(x * scale, y * scale, scale, scale);
            }
        }

        this.cache[key] = canvas;
        return canvas;
    }

    clear() {
        this.cache = {};
    }
}


// ---------------------------------------------------------------------------
// INPUT MANAGER
// ---------------------------------------------------------------------------
class InputManager {
    constructor() {
        this.keys = {};
        this.justPressed = {};
        this.touch = { left: false, right: false, fire: false };

        // Keyboard
        window.addEventListener('keydown', (e) => {
            if (['ArrowLeft','ArrowRight','Space','KeyP','KeyB','KeyM','Enter'].includes(e.code)) {
                e.preventDefault();
            }
            if (!this.keys[e.code]) {
                this.justPressed[e.code] = true;
            }
            this.keys[e.code] = true;
        });

        window.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
        });

        // Touch controls
        this._setupTouch('touch-left', 'left');
        this._setupTouch('touch-right', 'right');
        this._setupTouch('touch-fire', 'fire');
    }

    _setupTouch(elementId, prop) {
        const el = document.getElementById(elementId);
        if (!el) return;
        el.addEventListener('touchstart', (e) => { e.preventDefault(); this.touch[prop] = true; });
        el.addEventListener('touchend', (e) => { e.preventDefault(); this.touch[prop] = false; });
        el.addEventListener('mousedown', () => { this.touch[prop] = true; });
        el.addEventListener('mouseup', () => { this.touch[prop] = false; });
    }

    isDown(code) {
        return !!this.keys[code];
    }

    wasPressed(code) {
        if (this.justPressed[code]) {
            this.justPressed[code] = false;
            return true;
        }
        return false;
    }

    clearFrame() {
        this.justPressed = {};
    }

    get left()  { return this.isDown('ArrowLeft')  || this.isDown('KeyA') || this.touch.left; }
    get right() { return this.isDown('ArrowRight') || this.isDown('KeyD') || this.touch.right; }
    get fire()  { return this.isDown('Space')      || this.touch.fire; }
    get bomb()  { return this.wasPressed('KeyB'); }
    get pause() { return this.wasPressed('KeyP') || this.wasPressed('Escape'); }
    get mute()  { return this.wasPressed('KeyM'); }
}


// ---------------------------------------------------------------------------
// PARTICLE SYSTEM
// ---------------------------------------------------------------------------
class Particle {
    constructor(x, y, color, speed, angle, life, size) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        this.life = life;
        this.maxLife = life;
        this.size = size;
        this.alive = true;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vx *= 0.98;
        this.vy *= 0.98;
        this.life--;
        if (this.life <= 0) this.alive = false;
    }

    draw(ctx) {
        const alpha = this.life / this.maxLife;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
        ctx.globalAlpha = 1;
    }
}

class ParticleSystem {
    constructor() {
        this.particles = [];
    }

    emit(x, y, count, colors, speedRange, lifeRange, sizeRange) {
        for (let i = 0; i < count; i++) {
            const color = colors[randomInt(0, colors.length - 1)];
            const speed = randomRange(speedRange[0], speedRange[1]);
            const angle = randomRange(0, Math.PI * 2);
            const life = randomInt(lifeRange[0], lifeRange[1]);
            const size = randomRange(sizeRange[0], sizeRange[1]);
            this.particles.push(new Particle(x, y, color, speed, angle, life, size));
        }
    }

    explosion(x, y) {
        this.emit(x, y, CONFIG.PARTICLE_COUNT_EXPLOSION,
            CONFIG.COLORS.EXPLOSION, [1, 4], [15, 40], [2, 5]);
    }

    hit(x, y) {
        this.emit(x, y, CONFIG.PARTICLE_COUNT_HIT,
            CONFIG.COLORS.HIT, [1, 3], [8, 20], [1, 3]);
    }

    update() {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            this.particles[i].update();
            if (!this.particles[i].alive) {
                this.particles.splice(i, 1);
            }
        }
    }

    draw(ctx) {
        this.particles.forEach(p => p.draw(ctx));
    }

    clear() {
        this.particles = [];
    }
}


// ---------------------------------------------------------------------------
// STAR FIELD (background)
// ---------------------------------------------------------------------------
class StarField {
    constructor(canvas, count = 100) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.stars = [];
        for (let i = 0; i < count; i++) {
            this.stars.push({
                x: Math.random() * CONFIG.CANVAS_WIDTH,
                y: Math.random() * CONFIG.CANVAS_HEIGHT,
                speed: randomRange(0.2, 1.5),
                size: randomRange(1, 2.5),
                color: CONFIG.COLORS.STARS[randomInt(0, CONFIG.COLORS.STARS.length - 1)],
                twinkle: Math.random() * Math.PI * 2,
            });
        }
    }

    update() {
        this.stars.forEach(s => {
            s.y += s.speed;
            s.twinkle += 0.05;
            if (s.y > CONFIG.CANVAS_HEIGHT) {
                s.y = 0;
                s.x = Math.random() * CONFIG.CANVAS_WIDTH;
            }
        });
    }

    draw(ctx) {
        this.stars.forEach(s => {
            const alpha = 0.5 + 0.5 * Math.sin(s.twinkle);
            ctx.globalAlpha = alpha;
            ctx.fillStyle = s.color;
            ctx.fillRect(s.x, s.y, s.size, s.size);
        });
        ctx.globalAlpha = 1;
    }
}


// ---------------------------------------------------------------------------
// BULLET
// ---------------------------------------------------------------------------
class Bullet {
    constructor(x, y, speed, isEnemy = false) {
        this.x = x;
        this.y = y;
        this.speed = speed;
        this.isEnemy = isEnemy;
        this.w = isEnemy ? CONFIG.ENEMY_BULLET_WIDTH : CONFIG.BULLET_WIDTH;
        this.h = isEnemy ? CONFIG.ENEMY_BULLET_HEIGHT : CONFIG.BULLET_HEIGHT;
        this.alive = true;
    }

    update() {
        this.y += this.isEnemy ? this.speed : -this.speed;
        if (this.y < -this.h || this.y > CONFIG.CANVAS_HEIGHT + this.h) {
            this.alive = false;
        }
    }

    draw(ctx) {
        if (this.isEnemy) {
            ctx.fillStyle = '#ff3366';
            ctx.shadowColor = '#ff3366';
        } else {
            ctx.fillStyle = CONFIG.COLORS.BULLET;
            ctx.shadowColor = CONFIG.COLORS.BULLET;
        }
        ctx.shadowBlur = 6;
        ctx.fillRect(this.x - this.w / 2, this.y - this.h / 2, this.w, this.h);
        ctx.shadowBlur = 0;
    }

    getRect() {
        return { x: this.x - this.w / 2, y: this.y - this.h / 2, w: this.w, h: this.h };
    }
}


// ---------------------------------------------------------------------------
// POWER-UP
// ---------------------------------------------------------------------------
class PowerUp {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.w = CONFIG.POWERUP_SIZE;
        this.h = CONFIG.POWERUP_SIZE;
        this.speed = CONFIG.POWERUP_SPEED;
        this.alive = true;
        this.angle = 0;
    }

    update() {
        this.y += this.speed;
        this.angle += 0.1;
        if (this.y > CONFIG.CANVAS_HEIGHT + this.h) {
            this.alive = false;
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);

        // Glow
        ctx.shadowColor = this.type.color;
        ctx.shadowBlur = 10;

        // Outer diamond shape
        ctx.strokeStyle = this.type.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        const s = this.w / 2;
        ctx.moveTo(0, -s);
        ctx.lineTo(s, 0);
        ctx.lineTo(0, s);
        ctx.lineTo(-s, 0);
        ctx.closePath();
        ctx.stroke();

        // Inner fill
        ctx.fillStyle = this.type.color + '44';
        ctx.fill();

        // Icon letter
        ctx.shadowBlur = 0;
        ctx.fillStyle = this.type.color;
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.type.name[0], 0, 0);

        ctx.restore();
    }

    getRect() {
        return { x: this.x - this.w / 2, y: this.y - this.h / 2, w: this.w, h: this.h };
    }
}


// ---------------------------------------------------------------------------
// PLAYER
// ---------------------------------------------------------------------------
class Player {
    constructor() {
        this.reset();
    }

    reset() {
        this.w = CONFIG.PLAYER_WIDTH;
        this.h = CONFIG.PLAYER_HEIGHT;
        this.x = CONFIG.CANVAS_WIDTH / 2;
        this.y = CONFIG.CANVAS_HEIGHT - 60;
        this.speed = CONFIG.PLAYER_SPEED;
        this.lives = CONFIG.PLAYER_LIVES;
        this.invincible = false;
        this.invincibleTimer = 0;
        this.lastFireTime = 0;
        this.fireRate = CONFIG.PLAYER_FIRE_RATE;
        this.bombs = CONFIG.PLAYER_START_BOMBS;
        this.alive = true;

        // Active power-ups
        this.activePowerUp = null;
        this.powerUpTimer = 0;
        this.hasShield = false;
        this.hasTripleShot = false;
        this.hasSpeedBoost = false;
        this.hasRapidFire = false;
    }

    update(input, now) {
        if (!this.alive) return;

        const moveSpeed = this.hasSpeedBoost ? this.speed * 1.6 : this.speed;

        if (input.left)  this.x -= moveSpeed;
        if (input.right) this.x += moveSpeed;

        this.x = clamp(this.x, this.w / 2, CONFIG.CANVAS_WIDTH - this.w / 2);

        // Invincibility timer
        if (this.invincible) {
            this.invincibleTimer -= 16.67; // approx 1 frame at 60fps
            if (this.invincibleTimer <= 0) {
                this.invincible = false;
            }
        }

        // Power-up timer
        if (this.activePowerUp && this.activePowerUp.id !== 'bomb_refill') {
            this.powerUpTimer -= 16.67;
            if (this.powerUpTimer <= 0) {
                this.clearPowerUp();
            }
        }
    }

    tryFire(now) {
        const rate = this.hasRapidFire ? this.fireRate * 0.4 : this.fireRate;
        if (now - this.lastFireTime < rate) return [];
        this.lastFireTime = now;

        const bullets = [];
        bullets.push(new Bullet(this.x, this.y - this.h / 2, CONFIG.BULLET_SPEED));

        if (this.hasTripleShot) {
            bullets.push(new Bullet(this.x - 12, this.y - this.h / 2 + 4, CONFIG.BULLET_SPEED));
            bullets.push(new Bullet(this.x + 12, this.y - this.h / 2 + 4, CONFIG.BULLET_SPEED));
        }

        return bullets;
    }

    hit() {
        if (this.invincible) return false;

        if (this.hasShield) {
            this.clearPowerUp();
            this.invincible = true;
            this.invincibleTimer = 500;
            return false; // Shield absorbed the hit
        }

        this.lives--;
        if (this.lives <= 0) {
            this.alive = false;
        } else {
            this.invincible = true;
            this.invincibleTimer = CONFIG.PLAYER_INVINCIBLE_TIME;
        }
        return true; // Player was actually hit
    }

    applyPowerUp(type) {
        // Clear previous power-up effects
        this.clearPowerUp();

        this.activePowerUp = type;
        this.powerUpTimer = CONFIG.POWERUP_DURATION;

        switch (type.id) {
            case 'shield':
                this.hasShield = true;
                break;
            case 'triple_shot':
                this.hasTripleShot = true;
                break;
            case 'bomb_refill':
                this.bombs = Math.min(this.bombs + 1, 5);
                this.activePowerUp = null; // Instant effect
                break;
            case 'speed_boost':
                this.hasSpeedBoost = true;
                break;
            case 'rapid_fire':
                this.hasRapidFire = true;
                break;
        }
    }

    clearPowerUp() {
        this.hasShield = false;
        this.hasTripleShot = false;
        this.hasSpeedBoost = false;
        this.hasRapidFire = false;
        this.activePowerUp = null;
        this.powerUpTimer = 0;
    }

    draw(ctx, spriteCanvas, frameCount) {
        if (!this.alive) return;

        // Invincibility blink
        if (this.invincible && Math.floor(frameCount / 4) % 2 === 0) return;

        // Shield aura
        if (this.hasShield) {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.w * 0.8, 0, Math.PI * 2);
            ctx.fillStyle = CONFIG.COLORS.SHIELD_AURA;
            ctx.fill();
            ctx.strokeStyle = '#00ffff';
            ctx.lineWidth = 1;
            ctx.stroke();
        }

        // Draw sprite
        if (spriteCanvas) {
            ctx.drawImage(spriteCanvas,
                this.x - spriteCanvas.width / 2,
                this.y - spriteCanvas.height / 2);
        } else {
            // Fallback simple triangle
            ctx.fillStyle = CONFIG.COLORS.PLAYER;
            ctx.beginPath();
            ctx.moveTo(this.x, this.y - this.h / 2);
            ctx.lineTo(this.x - this.w / 2, this.y + this.h / 2);
            ctx.lineTo(this.x + this.w / 2, this.y + this.h / 2);
            ctx.closePath();
            ctx.fill();
        }

        // Engine glow
        ctx.fillStyle = '#ff8800';
        ctx.shadowColor = '#ff4400';
        ctx.shadowBlur = 8;
        const engineW = 4;
        const flicker = Math.sin(frameCount * 0.3) * 2;
        ctx.fillRect(this.x - 5 - engineW / 2, this.y + this.h / 2, engineW, 4 + flicker);
        ctx.fillRect(this.x + 5 - engineW / 2, this.y + this.h / 2, engineW, 4 + flicker);
        ctx.shadowBlur = 0;
    }

    getRect() {
        return {
            x: this.x - this.w / 2,
            y: this.y - this.h / 2,
            w: this.w,
            h: this.h
        };
    }
}


// ---------------------------------------------------------------------------
// ENEMY
// ---------------------------------------------------------------------------
class Enemy {
    constructor(row, col, type) {
        this.row = row;
        this.col = col;
        this.type = type; // 0-4
        this.w = CONFIG.ENEMY_WIDTH;
        this.h = CONFIG.ENEMY_HEIGHT;
        this.alive = true;
        this.hp = 1;
        this.animFrame = 0;

        // Position set by formation
        this.x = 0;
        this.y = 0;
    }

    draw(ctx, spriteCanvas, frameCount) {
        if (!this.alive) return;

        // Alternate animation frame
        const wobble = Math.sin(frameCount * 0.05 + this.col * 0.5) * 2;

        if (spriteCanvas) {
            ctx.drawImage(spriteCanvas,
                this.x - spriteCanvas.width / 2,
                this.y - spriteCanvas.height / 2 + wobble);
        } else {
            // Fallback rectangle
            const colors = [CONFIG.COLORS.ENEMY_1, CONFIG.COLORS.ENEMY_2,
                           CONFIG.COLORS.ENEMY_3, CONFIG.COLORS.ENEMY_4, CONFIG.COLORS.ENEMY_5];
            ctx.fillStyle = colors[this.type] || CONFIG.COLORS.ENEMY_1;
            ctx.fillRect(this.x - this.w / 2, this.y - this.h / 2 + wobble, this.w, this.h);
        }
    }

    getRect() {
        return {
            x: this.x - this.w / 2,
            y: this.y - this.h / 2,
            w: this.w,
            h: this.h
        };
    }
}


// ---------------------------------------------------------------------------
// BOSS ENEMY
// ---------------------------------------------------------------------------
class Boss {
    constructor(wave) {
        this.x = CONFIG.CANVAS_WIDTH / 2;
        this.y = -CONFIG.BOSS_HEIGHT;
        this.w = CONFIG.BOSS_WIDTH;
        this.h = CONFIG.BOSS_HEIGHT;
        this.hp = CONFIG.BOSS_HP + (wave - 1) * 5;
        this.maxHp = this.hp;
        this.speed = CONFIG.BOSS_SPEED;
        this.alive = true;
        this.entered = false;
        this.direction = 1;
        this.fireTimer = 0;
        this.fireInterval = 800;
        this.phase = 0;
    }

    update(now) {
        // Entry animation
        if (!this.entered) {
            this.y += 1;
            if (this.y >= 60) {
                this.entered = true;
            }
            return [];
        }

        // Movement
        this.x += this.speed * this.direction;
        if (this.x > CONFIG.CANVAS_WIDTH - this.w / 2) this.direction = -1;
        if (this.x < this.w / 2) this.direction = 1;

        // Firing
        const bullets = [];
        this.fireTimer += 16.67;
        if (this.fireTimer >= this.fireInterval) {
            this.fireTimer = 0;
            // Fire pattern based on HP remaining
            const hpRatio = this.hp / this.maxHp;
            if (hpRatio > 0.5) {
                bullets.push(new Bullet(this.x, this.y + this.h / 2, CONFIG.ENEMY_BULLET_SPEED + 1, true));
            } else {
                // Triple shot when below 50% HP
                bullets.push(new Bullet(this.x - 15, this.y + this.h / 2, CONFIG.ENEMY_BULLET_SPEED + 1, true));
                bullets.push(new Bullet(this.x, this.y + this.h / 2, CONFIG.ENEMY_BULLET_SPEED + 1, true));
                bullets.push(new Bullet(this.x + 15, this.y + this.h / 2, CONFIG.ENEMY_BULLET_SPEED + 1, true));
            }
        }

        return bullets;
    }

    hit() {
        this.hp--;
        if (this.hp <= 0) {
            this.alive = false;
        }
        return !this.alive;
    }

    draw(ctx, frameCount) {
        if (!this.alive) return;

        // Boss body
        ctx.fillStyle = CONFIG.COLORS.BOSS;
        ctx.shadowColor = CONFIG.COLORS.BOSS;
        ctx.shadowBlur = 10;
        ctx.fillRect(this.x - this.w / 2, this.y - this.h / 2, this.w, this.h);

        // Boss details
        ctx.fillStyle = '#ff6600';
        ctx.fillRect(this.x - this.w / 4, this.y - this.h / 4, this.w / 2, this.h / 2);

        // Eye
        const eyeX = this.x + Math.sin(frameCount * 0.1) * 5;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(eyeX - 4, this.y - 4, 8, 8);
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(eyeX - 2, this.y - 2, 4, 4);

        ctx.shadowBlur = 0;

        // HP Bar
        const barW = this.w;
        const barH = 4;
        const barX = this.x - barW / 2;
        const barY = this.y - this.h / 2 - 8;
        ctx.fillStyle = '#333';
        ctx.fillRect(barX, barY, barW, barH);
        const hpRatio = this.hp / this.maxHp;
        ctx.fillStyle = hpRatio > 0.5 ? '#00ff00' : hpRatio > 0.25 ? '#ffaa00' : '#ff0000';
        ctx.fillRect(barX, barY, barW * hpRatio, barH);
    }

    getRect() {
        return {
            x: this.x - this.w / 2,
            y: this.y - this.h / 2,
            w: this.w,
            h: this.h
        };
    }
}


// ---------------------------------------------------------------------------
// ENEMY FORMATION
// ---------------------------------------------------------------------------
class EnemyFormation {
    constructor(wave) {
        this.wave = wave;
        this.enemies = [];
        this.direction = 1;
        this.speed = CONFIG.ENEMY_BASE_SPEED + (wave - 1) * CONFIG.ENEMY_SPEED_INCREMENT;
        this.dropCounter = 0;
        this.needsDrop = false;

        this._createFormation();
    }

    _createFormation() {
        const rows = Math.min(CONFIG.ENEMY_ROWS, 3 + Math.floor(this.wave / 2));
        const cols = Math.min(CONFIG.ENEMY_COLS, 5 + Math.floor(this.wave / 3));

        const totalW = cols * (CONFIG.ENEMY_WIDTH + CONFIG.ENEMY_PADDING) - CONFIG.ENEMY_PADDING;
        const startX = (CONFIG.CANVAS_WIDTH - totalW) / 2 + CONFIG.ENEMY_WIDTH / 2;
        const startY = 60;

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const type = Math.min(r, 4);
                const enemy = new Enemy(r, c, type);
                enemy.baseX = startX + c * (CONFIG.ENEMY_WIDTH + CONFIG.ENEMY_PADDING);
                enemy.baseY = startY + r * (CONFIG.ENEMY_HEIGHT + CONFIG.ENEMY_PADDING);
                enemy.x = enemy.baseX;
                enemy.y = enemy.baseY;

                // Higher waves: some enemies have more HP
                if (this.wave > 3 && r < 2) {
                    enemy.hp = 2;
                }
                if (this.wave > 6 && r === 0) {
                    enemy.hp = 3;
                }

                this.enemies.push(enemy);
            }
        }

        this.offsetX = 0;
        this.offsetY = 0;
    }

    update() {
        const aliveEnemies = this.enemies.filter(e => e.alive);
        if (aliveEnemies.length === 0) return;

        // Speed up as enemies are destroyed
        const speedMultiplier = 1 + (1 - aliveEnemies.length / this.enemies.length) * 1.5;
        const currentSpeed = this.speed * speedMultiplier;

        this.offsetX += currentSpeed * this.direction;

        // Check boundaries
        let hitEdge = false;
        for (const enemy of aliveEnemies) {
            const ex = enemy.baseX + this.offsetX;
            if (ex - CONFIG.ENEMY_WIDTH / 2 <= 5 || ex + CONFIG.ENEMY_WIDTH / 2 >= CONFIG.CANVAS_WIDTH - 5) {
                hitEdge = true;
                break;
            }
        }

        if (hitEdge) {
            this.direction *= -1;
            this.offsetY += CONFIG.ENEMY_DROP_DISTANCE;
        }

        // Update positions
        for (const enemy of aliveEnemies) {
            enemy.x = enemy.baseX + this.offsetX;
            enemy.y = enemy.baseY + this.offsetY;
        }
    }

    tryFireRandom(wave) {
        const aliveEnemies = this.enemies.filter(e => e.alive);
        const bullets = [];
        const fireChance = CONFIG.ENEMY_FIRE_CHANCE + (wave - 1) * CONFIG.ENEMY_FIRE_CHANCE_INCREMENT;

        for (const enemy of aliveEnemies) {
            if (Math.random() < fireChance) {
                bullets.push(new Bullet(
                    enemy.x,
                    enemy.y + CONFIG.ENEMY_HEIGHT / 2,
                    CONFIG.ENEMY_BULLET_SPEED + (wave - 1) * 0.2,
                    true
                ));
            }
        }
        return bullets;
    }

    get allDead() {
        return this.enemies.every(e => !e.alive);
    }

    get reachedBottom() {
        return this.enemies.some(e => e.alive && e.y + CONFIG.ENEMY_HEIGHT / 2 >= CONFIG.CANVAS_HEIGHT - 80);
    }

    draw(ctx, spriteCanvases, frameCount) {
        this.enemies.forEach(e => {
            if (e.alive) {
                const sprite = spriteCanvases ? spriteCanvases[e.type] : null;
                e.draw(ctx, sprite, frameCount);
            }
        });
    }
}


// ---------------------------------------------------------------------------
// SCORE MANAGER
// ---------------------------------------------------------------------------
class ScoreManager {
    constructor() {
        this.score = 0;
        this.combo = 1;
        this.comboTimer = 0;
        this.maxCombo = 1;
        this.enemiesKilled = 0;
        this.shotsFired = 0;
        this.shotsHit = 0;
    }

    reset() {
        this.score = 0;
        this.combo = 1;
        this.comboTimer = 0;
        this.maxCombo = 1;
        this.enemiesKilled = 0;
        this.shotsFired = 0;
        this.shotsHit = 0;
    }

    addKill(row) {
        const basePoints = CONFIG.ENEMY_POINTS[Math.min(row, CONFIG.ENEMY_POINTS.length - 1)];
        const points = basePoints * this.combo;
        this.score += points;
        this.enemiesKilled++;
        this.shotsHit++;

        // Increment combo
        this.combo = Math.min(this.combo + 1, CONFIG.COMBO_MULTIPLIER_MAX);
        this.comboTimer = CONFIG.COMBO_TIMEOUT;
        this.maxCombo = Math.max(this.maxCombo, this.combo);

        return points;
    }

    addBossPoints(wave) {
        const points = CONFIG.BOSS_POINTS * wave;
        this.score += points;
        return points;
    }

    update() {
        if (this.comboTimer > 0) {
            this.comboTimer -= 16.67;
            if (this.comboTimer <= 0) {
                this.combo = 1;
            }
        }
    }

    get accuracy() {
        if (this.shotsFired === 0) return 0;
        return Math.round((this.shotsHit / this.shotsFired) * 100);
    }

    // High scores (localStorage)
    static loadHighScores() {
        try {
            const data = localStorage.getItem(CONFIG.STORAGE_KEY);
            return data ? JSON.parse(data) : [];
        } catch {
            return [];
        }
    }

    static saveHighScore(name, score, wave) {
        const scores = ScoreManager.loadHighScores();
        scores.push({ name, score, wave, date: Date.now() });
        scores.sort((a, b) => b.score - a.score);
        scores.length = Math.min(scores.length, CONFIG.MAX_HIGH_SCORES);
        try {
            localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(scores));
        } catch {
            // localStorage might be full or unavailable
        }
        return scores;
    }

    static isHighScore(score) {
        const scores = ScoreManager.loadHighScores();
        if (scores.length < CONFIG.MAX_HIGH_SCORES) return true;
        return score > scores[scores.length - 1].score;
    }
}


// ---------------------------------------------------------------------------
// SCREEN MANAGER
// ---------------------------------------------------------------------------
class ScreenManager {
    constructor() {
        this.screens = {
            menu: document.getElementById('menu-screen'),
            controls: document.getElementById('controls-screen'),
            highscores: document.getElementById('highscores-screen'),
            game: document.getElementById('game-screen'),
            gameover: document.getElementById('gameover-screen'),
            loading: document.getElementById('loading-screen'),
        };
        this.current = 'menu';
    }

    show(screenName) {
        Object.values(this.screens).forEach(s => s.classList.remove('active'));
        if (this.screens[screenName]) {
            this.screens[screenName].classList.add('active');
        }
        this.current = screenName;
    }

    showOverlay(id) {
        const el = document.getElementById(id);
        if (el) el.classList.remove('hidden');
    }

    hideOverlay(id) {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
    }
}


// ---------------------------------------------------------------------------
// HUD MANAGER
// ---------------------------------------------------------------------------
class HUDManager {
    constructor() {
        this.scoreEl = document.getElementById('score-display');
        this.comboEl = document.getElementById('combo-display');
        this.waveEl = document.getElementById('wave-display');
        this.livesEl = document.getElementById('lives-display');
        this.bombsEl = document.getElementById('bombs-display');
        this.powerUpIndicator = document.getElementById('powerup-indicator');
        this.powerUpIcon = document.getElementById('powerup-icon');
        this.powerUpName = document.getElementById('powerup-name');
        this.powerUpTimerFill = document.getElementById('powerup-timer-fill');
    }

    updateScore(score) {
        if (this.scoreEl) this.scoreEl.textContent = padScore(score);
    }

    updateCombo(combo) {
        if (this.comboEl) {
            this.comboEl.textContent = `x${combo}`;
            if (combo > 1) {
                this.comboEl.classList.add('combo-active');
            } else {
                this.comboEl.classList.remove('combo-active');
            }
        }
    }

    updateWave(wave) {
        if (this.waveEl) this.waveEl.textContent = String(wave).padStart(2, '0');
    }

    updateLives(lives) {
        if (!this.livesEl) return;
        let html = '';
        for (let i = 0; i < CONFIG.PLAYER_LIVES; i++) {
            html += `<span class="life-icon ${i < lives ? 'active' : ''}"></span>`;
        }
        this.livesEl.innerHTML = html;
    }

    updateBombs(bombs) {
        if (this.bombsEl) this.bombsEl.textContent = bombs;
    }

    updatePowerUp(powerUp, timerRatio) {
        if (!this.powerUpIndicator) return;
        if (powerUp && powerUp.id !== 'bomb_refill') {
            this.powerUpIndicator.classList.remove('hidden');
            this.powerUpName.textContent = powerUp.name;
            this.powerUpIndicator.style.borderColor = powerUp.color;
            this.powerUpTimerFill.style.width = (timerRatio * 100) + '%';
            this.powerUpTimerFill.style.backgroundColor = powerUp.color;
        } else {
            this.powerUpIndicator.classList.add('hidden');
        }
    }
}


// ---------------------------------------------------------------------------
// MAIN GAME ENGINE
// ---------------------------------------------------------------------------
class GameEngine {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.canvas.width = CONFIG.CANVAS_WIDTH;
        this.canvas.height = CONFIG.CANVAS_HEIGHT;

        // Systems
        this.input = new InputManager();
        this.screens = new ScreenManager();
        this.hud = new HUDManager();
        this.particles = new ParticleSystem();
        this.spriteRenderer = new SpriteRenderer();
        this.scoreManager = new ScoreManager();

        // Game state
        this.state = 'menu'; // menu, playing, paused, gameover, wave_announce, boss_warning
        this.wave = 1;
        this.frameCount = 0;

        // Game objects
        this.player = null;
        this.formation = null;
        this.boss = null;
        this.playerBullets = [];
        this.enemyBullets = [];
        this.powerUps = [];
        this.starField = new StarField(this.canvas);

        // Pre-render sprites
        this._renderSprites();

        // Setup UI events
        this._setupUI();

        // Setup menu stars canvas
        this._setupMenuStars();

        // Load high scores display
        this._refreshHighScores();

        // Start loop
        this.lastTime = 0;
        this.accumulator = 0;
        this.fixedStep = 1000 / 60;
        requestAnimationFrame((t) => this._loop(t));
    }

    _renderSprites() {
        const playerColors = { 1: CONFIG.COLORS.PLAYER, 2: CONFIG.COLORS.PLAYER_ALT };
        this.playerSprite = this.spriteRenderer.render('player', SPRITES.player, playerColors, 2);

        const enemyColorSets = [
            { 1: CONFIG.COLORS.ENEMY_1 },
            { 1: CONFIG.COLORS.ENEMY_2 },
            { 1: CONFIG.COLORS.ENEMY_3 },
            { 1: CONFIG.COLORS.ENEMY_4 },
            { 1: CONFIG.COLORS.ENEMY_5 },
        ];

        this.enemySprites = [];
        const spriteKeys = ['enemy1', 'enemy2', 'enemy3', 'enemy4', 'enemy5'];
        for (let i = 0; i < 5; i++) {
            this.enemySprites.push(
                this.spriteRenderer.render(spriteKeys[i], SPRITES[spriteKeys[i]], enemyColorSets[i], 3)
            );
        }
    }

    _setupMenuStars() {
        const menuCanvas = document.getElementById('menu-stars-canvas');
        if (menuCanvas) {
            menuCanvas.width = CONFIG.CANVAS_WIDTH;
            menuCanvas.height = CONFIG.CANVAS_HEIGHT;
            this.menuStars = new StarField(menuCanvas, 80);
        }
    }

    _setupUI() {
        // Menu buttons
        document.querySelectorAll('[data-action]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const action = e.currentTarget.dataset.action;
                this._handleAction(action);
                if (typeof AudioManager !== 'undefined' && AudioManager.instance) {
                    AudioManager.instance.play('menuSelect');
                }
            });
        });

        // Audio toggle
        const audioBtn = document.getElementById('audio-toggle');
        if (audioBtn) {
            audioBtn.addEventListener('click', () => {
                if (typeof AudioManager !== 'undefined' && AudioManager.instance) {
                    AudioManager.instance.toggleMute();
                }
            });
        }

        // Name entry
        const nameInput = document.getElementById('player-name');
        if (nameInput) {
            nameInput.addEventListener('input', (e) => {
                e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '');
            });
        }
    }

    _handleAction(action) {
        switch (action) {
            case 'start':
                this.startGame();
                break;
            case 'highscores':
                this._refreshHighScores();
                this.screens.show('highscores');
                break;
            case 'controls':
                this.screens.show('controls');
                break;
            case 'back':
                this.screens.show('menu');
                break;
            case 'resume':
                this.resumeGame();
                break;
            case 'quit':
                this.quitToMenu();
                break;
            case 'restart':
                this._saveScoreIfNeeded();
                this.startGame();
                break;
            case 'menu':
                this._saveScoreIfNeeded();
                this.quitToMenu();
                break;
        }
    }

    startGame() {
        this.state = 'playing';
        this.wave = 1;
        this.frameCount = 0;
        this.scoreManager.reset();
        this.player = new Player();
        this.playerBullets = [];
        this.enemyBullets = [];
        this.powerUps = [];
        this.particles.clear();
        this.boss = null;

        this.screens.show('game');
        this.hud.updateScore(0);
        this.hud.updateCombo(1);
        this.hud.updateWave(1);
        this.hud.updateLives(CONFIG.PLAYER_LIVES);
        this.hud.updateBombs(CONFIG.PLAYER_START_BOMBS);
        this.hud.updatePowerUp(null, 0);

        this._startWave();

        if (typeof AudioManager !== 'undefined' && AudioManager.instance) {
            AudioManager.instance.play('gameStart');
            AudioManager.instance.startBGM();
        }
    }

    _startWave() {
        this.hud.updateWave(this.wave);

        // Boss wave?
        const isBossWave = this.wave % CONFIG.BOSS_EVERY_N_WAVES === 0;

        if (isBossWave) {
            this.state = 'boss_warning';
            this.screens.showOverlay('boss-warning');
            this.formation = null;
            if (typeof AudioManager !== 'undefined' && AudioManager.instance) {
                AudioManager.instance.play('waveStart');
            }
            setTimeout(() => {
                this.screens.hideOverlay('boss-warning');
                this.boss = new Boss(this.wave);
                this.state = 'playing';
            }, 2000);
        } else {
            this.state = 'wave_announce';
            const announceEl = document.getElementById('wave-announce-text');
            if (announceEl) announceEl.textContent = `WAVE ${String(this.wave).padStart(2, '0')}`;
            this.screens.showOverlay('wave-announce');
            if (typeof AudioManager !== 'undefined' && AudioManager.instance) {
                AudioManager.instance.play('waveStart');
            }

            setTimeout(() => {
                this.screens.hideOverlay('wave-announce');
                this.formation = new EnemyFormation(this.wave);
                this.boss = null;
                this.state = 'playing';
            }, 2000);
        }
    }

    pauseGame() {
        if (this.state !== 'playing') return;
        this.state = 'paused';
        document.getElementById('pause-score').textContent = this.scoreManager.score;
        document.getElementById('pause-wave').textContent = this.wave;
        this.screens.showOverlay('pause-overlay');
    }

    resumeGame() {
        this.state = 'playing';
        this.screens.hideOverlay('pause-overlay');
    }

    quitToMenu() {
        this.state = 'menu';
        this.screens.hideOverlay('pause-overlay');
        this.screens.show('menu');
        if (typeof AudioManager !== 'undefined' && AudioManager.instance) {
            AudioManager.instance.stopBGM();
        }
    }

    gameOver() {
        this.state = 'gameover';
        if (typeof AudioManager !== 'undefined' && AudioManager.instance) {
            AudioManager.instance.play('gameOver');
            AudioManager.instance.stopBGM();
        }

        // Update game over screen
        document.getElementById('final-score').textContent = this.scoreManager.score;
        document.getElementById('final-wave').textContent = this.wave;
        document.getElementById('final-kills').textContent = this.scoreManager.enemiesKilled;
        document.getElementById('final-combo').textContent = `x${this.scoreManager.maxCombo}`;
        document.getElementById('final-accuracy').textContent = `${this.scoreManager.accuracy}%`;

        // High score entry
        const nameEntry = document.getElementById('name-entry');
        if (ScoreManager.isHighScore(this.scoreManager.score)) {
            nameEntry.classList.remove('hidden');
            const input = document.getElementById('player-name');
            input.value = '';
            setTimeout(() => input.focus(), 300);
        } else {
            nameEntry.classList.add('hidden');
        }

        this.screens.show('gameover');
    }

    _saveScoreIfNeeded() {
        const nameInput = document.getElementById('player-name');
        if (nameInput && nameInput.value.length > 0 && ScoreManager.isHighScore(this.scoreManager.score)) {
            ScoreManager.saveHighScore(nameInput.value, this.scoreManager.score, this.wave);
        }
    }

    _refreshHighScores() {
        const list = document.getElementById('highscores-list');
        if (!list) return;
        const scores = ScoreManager.loadHighScores();
        if (scores.length === 0) {
            list.innerHTML = '<div class="score-row empty">NO SCORES YET</div>';
            return;
        }
        list.innerHTML = scores.map((s, i) =>
            `<div class="score-row">
                <span>${i + 1}</span>
                <span>${s.name || '???'}</span>
                <span>${padScore(s.score)}</span>
                <span>${s.wave || '-'}</span>
            </div>`
        ).join('');
    }

    // -- GAME LOOP --
    _loop(timestamp) {
        const dt = timestamp - this.lastTime;
        this.lastTime = timestamp;

        // Avoid spiral of death
        this.accumulator += Math.min(dt, 100);

        while (this.accumulator >= this.fixedStep) {
            this._update();
            this.accumulator -= this.fixedStep;
        }

        this._draw();
        this.input.clearFrame();
        requestAnimationFrame((t) => this._loop(t));
    }

    _update() {
        this.frameCount++;

        // Menu animations
        if (this.state === 'menu' && this.menuStars) {
            this.menuStars.update();
        }

        // Always update stars
        this.starField.update();

        if (this.state !== 'playing') {
            // Check for pause/mute even outside playing
            if (this.input.mute && typeof AudioManager !== 'undefined' && AudioManager.instance) {
                AudioManager.instance.toggleMute();
            }
            // Enter or Space to start from menu or game over
            if (this.state === 'menu' && (this.input.wasPressed('Enter') || this.input.wasPressed('Space'))) {
                this.startGame();
            }
            if (this.state === 'gameover' && (this.input.wasPressed('Enter') || this.input.wasPressed('Space'))) {
                // Don't restart if player is typing their name
                const nameInput = document.getElementById('player-name');
                if (document.activeElement !== nameInput) {
                    this._saveScoreIfNeeded();
                    this.startGame();
                }
            }
            // Resume from pause with Enter or P
            if (this.state === 'paused' && (this.input.wasPressed('Enter') || this.input.pause)) {
                this.resumeGame();
            }
            return;
        }

        // Input
        if (this.input.pause) {
            this.pauseGame();
            return;
        }
        if (this.input.mute && typeof AudioManager !== 'undefined' && AudioManager.instance) {
            AudioManager.instance.toggleMute();
        }

        // Update player
        const now = performance.now();
        this.player.update(this.input, now);

        // Fire
        if (this.input.fire) {
            const newBullets = this.player.tryFire(now);
            if (newBullets.length > 0) {
                this.playerBullets.push(...newBullets);
                this.scoreManager.shotsFired++;
                if (typeof AudioManager !== 'undefined' && AudioManager.instance) {
                    AudioManager.instance.play('shoot');
                }
            }
        }

        // Bomb
        if (this.input.bomb && this.player.bombs > 0) {
            this._useBomb();
        }

        // Update bullets
        this.playerBullets.forEach(b => b.update());
        this.enemyBullets.forEach(b => b.update());
        this.playerBullets = this.playerBullets.filter(b => b.alive);
        this.enemyBullets = this.enemyBullets.filter(b => b.alive);

        // Update formation
        if (this.formation) {
            this.formation.update();

            // Enemy firing
            const newEnemyBullets = this.formation.tryFireRandom(this.wave);
            this.enemyBullets.push(...newEnemyBullets);

            // Check if formation reached bottom
            if (this.formation.reachedBottom) {
                this.player.lives = 0;
                this.player.alive = false;
                this.gameOver();
                return;
            }
        }

        // Update boss
        if (this.boss && this.boss.alive) {
            const bossBullets = this.boss.update(now);
            this.enemyBullets.push(...bossBullets);
        }

        // Update power-ups
        this.powerUps.forEach(p => p.update());
        this.powerUps = this.powerUps.filter(p => p.alive);

        // Update particles
        this.particles.update();

        // Update score manager (combo timer)
        this.scoreManager.update();

        // Collisions
        this._checkCollisions();

        // HUD
        this.hud.updateScore(this.scoreManager.score);
        this.hud.updateCombo(this.scoreManager.combo);
        this.hud.updateLives(this.player.lives);
        this.hud.updateBombs(this.player.bombs);

        if (this.player.activePowerUp) {
            this.hud.updatePowerUp(
                this.player.activePowerUp,
                this.player.powerUpTimer / CONFIG.POWERUP_DURATION
            );
        } else {
            this.hud.updatePowerUp(null, 0);
        }

        // Check wave complete
        if (this.formation && this.formation.allDead) {
            this.wave++;
            this.enemyBullets = [];
            this._startWave();
        }

        // Boss defeated
        if (this.boss && !this.boss.alive) {
            this.scoreManager.addBossPoints(this.wave);
            this.particles.explosion(this.boss.x, this.boss.y);
            this.particles.explosion(this.boss.x - 20, this.boss.y + 10);
            this.particles.explosion(this.boss.x + 20, this.boss.y - 10);
            if (typeof AudioManager !== 'undefined' && AudioManager.instance) {
                AudioManager.instance.play('bossExplosion');
            }
            this.boss = null;
            this.wave++;
            this.enemyBullets = [];
            this._startWave();
        }

        // Player dead
        if (!this.player.alive) {
            this.particles.explosion(this.player.x, this.player.y);
            this.gameOver();
        }
    }

    _checkCollisions() {
        const playerRect = this.player.getRect();

        // Player bullets vs enemies
        if (this.formation) {
            for (const bullet of this.playerBullets) {
                if (!bullet.alive) continue;
                for (const enemy of this.formation.enemies) {
                    if (!enemy.alive) continue;
                    if (rectIntersect(bullet.getRect(), enemy.getRect())) {
                        bullet.alive = false;
                        enemy.hp--;
                        if (enemy.hp <= 0) {
                            enemy.alive = false;
                            const points = this.scoreManager.addKill(enemy.row);
                            this.particles.explosion(enemy.x, enemy.y);
                            this._maybeDropPowerUp(enemy.x, enemy.y);
                            if (typeof AudioManager !== 'undefined' && AudioManager.instance) {
                                AudioManager.instance.play('enemyExplode');
                            }
                        } else {
                            this.particles.hit(enemy.x, enemy.y);
                            if (typeof AudioManager !== 'undefined' && AudioManager.instance) {
                                AudioManager.instance.play('enemyHit');
                            }
                        }
                        break;
                    }
                }
            }
        }

        // Player bullets vs boss
        if (this.boss && this.boss.alive) {
            for (const bullet of this.playerBullets) {
                if (!bullet.alive) continue;
                if (rectIntersect(bullet.getRect(), this.boss.getRect())) {
                    bullet.alive = false;
                    this.particles.hit(bullet.x, bullet.y);
                    this.boss.hit();
                    if (typeof AudioManager !== 'undefined' && AudioManager.instance) {
                        AudioManager.instance.play('enemyHit');
                    }
                }
            }
        }

        // Enemy bullets vs player
        if (this.player.alive) {
            for (const bullet of this.enemyBullets) {
                if (!bullet.alive) continue;
                if (rectIntersect(bullet.getRect(), playerRect)) {
                    bullet.alive = false;
                    const wasHit = this.player.hit();
                    if (wasHit) {
                        this.particles.explosion(this.player.x, this.player.y);
                        if (typeof AudioManager !== 'undefined' && AudioManager.instance) {
                            AudioManager.instance.play('playerHit');
                        }
                    } else {
                        this.particles.hit(this.player.x, this.player.y);
                        if (typeof AudioManager !== 'undefined' && AudioManager.instance) {
                            AudioManager.instance.play('shieldHit');
                        }
                    }
                }
            }
        }

        // Enemy collision with player
        if (this.formation && this.player.alive) {
            for (const enemy of this.formation.enemies) {
                if (!enemy.alive) continue;
                if (rectIntersect(playerRect, enemy.getRect())) {
                    enemy.alive = false;
                    this.player.hit();
                    this.particles.explosion(enemy.x, enemy.y);
                }
            }
        }

        // Power-ups vs player
        for (const pu of this.powerUps) {
            if (!pu.alive) continue;
            if (rectIntersect(pu.getRect(), playerRect)) {
                pu.alive = false;
                this.player.applyPowerUp(pu.type);
                if (typeof AudioManager !== 'undefined' && AudioManager.instance) {
                    AudioManager.instance.play('powerUp');
                }
            }
        }
    }

    _maybeDropPowerUp(x, y) {
        if (Math.random() < CONFIG.POWERUP_DROP_CHANCE) {
            const types = Object.values(CONFIG.POWERUP_TYPES);
            const type = types[randomInt(0, types.length - 1)];
            this.powerUps.push(new PowerUp(x, y, type));
        }
    }

    _useBomb() {
        this.player.bombs--;
        this.hud.updateBombs(this.player.bombs);

        if (typeof AudioManager !== 'undefined' && AudioManager.instance) {
            AudioManager.instance.play('bomb');
        }

        // Screen flash effect
        this._bombFlash = 10;

        // Kill all enemies on screen
        if (this.formation) {
            for (const enemy of this.formation.enemies) {
                if (enemy.alive) {
                    enemy.alive = false;
                    this.scoreManager.addKill(enemy.row);
                    this.particles.explosion(enemy.x, enemy.y);
                }
            }
        }

        // Damage boss
        if (this.boss && this.boss.alive) {
            for (let i = 0; i < 10; i++) this.boss.hit();
            this.particles.explosion(this.boss.x, this.boss.y);
        }

        // Clear enemy bullets
        this.enemyBullets = [];
    }

    _draw() {
        const ctx = this.ctx;

        // Clear
        ctx.fillStyle = CONFIG.COLORS.BG;
        ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);

        // Stars (always)
        this.starField.draw(ctx);

        // Draw menu stars
        if (this.state === 'menu' && this.menuStars) {
            const menuCanvas = document.getElementById('menu-stars-canvas');
            if (menuCanvas) {
                const menuCtx = menuCanvas.getContext('2d');
                menuCtx.fillStyle = 'transparent';
                menuCtx.clearRect(0, 0, menuCanvas.width, menuCanvas.height);
                this.menuStars.draw(menuCtx);
            }
        }

        if (this.state === 'playing' || this.state === 'paused' ||
            this.state === 'wave_announce' || this.state === 'boss_warning') {

            // Formation
            if (this.formation) {
                this.formation.draw(ctx, this.enemySprites, this.frameCount);
            }

            // Boss
            if (this.boss && this.boss.alive) {
                this.boss.draw(ctx, this.frameCount);
            }

            // Player
            if (this.player) {
                this.player.draw(ctx, this.playerSprite, this.frameCount);
            }

            // Bullets
            this.playerBullets.forEach(b => b.draw(ctx));
            this.enemyBullets.forEach(b => b.draw(ctx));

            // Power-ups
            this.powerUps.forEach(p => p.draw(ctx));

            // Particles
            this.particles.draw(ctx);

            // Bomb flash
            if (this._bombFlash > 0) {
                ctx.fillStyle = `rgba(255,255,255,${this._bombFlash / 10 * 0.5})`;
                ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);
                this._bombFlash--;
            }
        }
    }
}


// ---------------------------------------------------------------------------
// INITIALIZATION
// ---------------------------------------------------------------------------
window.addEventListener('DOMContentLoaded', () => {
    const loadingScreen = document.getElementById('loading-screen');
    const loadingBar = document.getElementById('loading-bar');
    const loadingText = document.getElementById('loading-text');

    // Loading screen is already active from HTML

    const messages = [
        'Initializing systems...',
        'Loading sprites...',
        'Calibrating weapons...',
        'Tuning warp drive...',
        'Scanning for hostiles...',
        'All systems go!',
    ];

    let progress = 0;
    const loadInterval = setInterval(() => {
        progress += 15 + Math.random() * 20;
        if (progress > 100) progress = 100;

        if (loadingBar) loadingBar.style.width = progress + '%';
        const msgIdx = Math.min(Math.floor((progress / 100) * messages.length), messages.length - 1);
        if (loadingText) loadingText.textContent = messages[msgIdx];

        if (progress >= 100) {
            clearInterval(loadInterval);
            setTimeout(() => {
                if (loadingScreen) loadingScreen.classList.remove('active');
                const menuScreen = document.getElementById('menu-screen');
                if (menuScreen) menuScreen.classList.add('active');
                // Start the game engine
                window.game = new GameEngine();
            }, 500);
        }
    }, 350);
});
