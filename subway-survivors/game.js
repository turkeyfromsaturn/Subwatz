// Game Canvas Setup
const canvas = document.getElementById('gameCanvas');
if (!canvas) {
    console.error('Canvas element not found!');
}
const ctx = canvas.getContext('2d');
if (!ctx) {
    console.error('Could not get 2D context from canvas!');
}

// Game State
let gameState = 'playing'; // 'playing', 'exploding', or 'gameOver'
let score = 0;
let explosionTime = 0;
let money = 0;
let food = 100;
let maxFood = 100;
let hungerTimer = 0;
let hungerRate = 20; // Decrease food every 20 frames (~0.33 seconds)

// Level System
let playerLevel = 1;
let playerXP = 0;
let xpToNextLevel = 100;

// Subway Station System
let currentStation = 1;
const stations = {
    1: { name: 'Grand Central', difficulty: 1, color: '#4a4a4a', enemies: { health: 30, speed: 1, damage: 10 } },
    2: { name: 'Times Square', difficulty: 1.3, color: '#5a3a3a', enemies: { health: 45, speed: 1.2, damage: 12 } },
    3: { name: 'Union Station', difficulty: 1.6, color: '#3a4a5a', enemies: { health: 65, speed: 1.4, damage: 15 } },
    4: { name: 'Penn Station', difficulty: 2, color: '#4a3a3a', enemies: { health: 90, speed: 1.6, damage: 18 } },
    5: { name: 'The Depths', difficulty: 2.5, color: '#2a2a3a', enemies: { health: 120, speed: 1.8, damage: 22 } }
};

// Boss System
let bossActive = false;
let currentBoss = null;

// Combo System
let comboCount = 0;
let lastKillTime = 0;
const comboTimeout = 3000; // 3 seconds in milliseconds

// Game Speed Multiplier
let gameSpeedMultiplier = 1;

// Combo Functions
function processKill(isBoss = false) {
    const now = Date.now();
    
    // Check if combo should reset (more than 3 seconds since last kill)
    if (now - lastKillTime > comboTimeout) {
        comboCount = 0;
    }
    
    // Increment combo
    comboCount++;
    lastKillTime = now;
    
    // Calculate money multiplier
    let moneyMultiplier = 1;
    if (comboCount === 5) {
        moneyMultiplier = 5; // Exactly 5 kills = 5x money
    } else if (comboCount > 5) {
        moneyMultiplier = 3; // More than 5 kills = 3x money
    } else if (comboCount >= 2) {
        moneyMultiplier = comboCount; // 2-4 kills = combo count multiplier
    }
    
    // Award points and money
    if (isBoss) {
        score += 100;
        // Boss gives exactly 200 dollars (no XP)
        money += 200;
        bossActive = false;
        currentBoss = null;
    } else {
        score += 10;
        const baseMoney = 5 + Math.floor(Math.random() * 10);
        money += Math.floor(baseMoney * moneyMultiplier);
        gainXP(10);
    }
    
    return moneyMultiplier;
}

// Make canvas fullscreen
function resizeCanvas() {
    if (!canvas) return;
    
    const newWidth = window.innerWidth || 1200;
    const newHeight = window.innerHeight || 800;
    
    canvas.width = newWidth;
    canvas.height = newHeight;
    
    // Reset player position if needed (only if player exists)
    if (typeof player !== 'undefined' && player) {
        if (player.x > canvas.width) player.x = canvas.width / 2;
        if (player.y > canvas.height) player.y = canvas.height / 2;
        
        // Keep player in bounds
        player.x = Math.max(player.radius, Math.min(canvas.width - player.radius, player.x));
        player.y = Math.max(player.radius, Math.min(canvas.height - player.radius, player.y));
    }
}

// Initialize canvas size (with fallback)
const initWidth = window.innerWidth || 1200;
const initHeight = window.innerHeight || 800;
canvas.width = initWidth;
canvas.height = initHeight;

// Player
const player = {
    x: initWidth / 2,
    y: initWidth / 2,
    radius: 20,
    speed: 5,
    health: 100,
    maxHealth: 100,
    angle: 0,
    knockbackX: 0,
    knockbackY: 0,
    level: 1,
    xp: 0
};

// Set up resize listener
window.addEventListener('resize', resizeCanvas);

// Inventory System (Minecraft style - 9 slots)
const inventory = {
    slots: Array(9).fill(null),
    ownedWeapons: new Set(['revolver']), // Start with revolver
    selectedSlot: 0 // Currently selected hotbar slot
};

// Weapons Configuration
const weapons = {
    revolver: {
        name: 'Revolver',
        damage: 25,
        fireRate: 300, // ms between shots
        ammo: 6,
        maxAmmo: 6,
        reloadTime: 1500, // ms
        range: 400,
        spread: 0.05,
        bulletSpeed: 15,
        color: '#8B4513',
        price: 0, // Free starter weapon
        icon: '🔫',
        description: 'Reliable sidearm'
    },
    shotgun: {
        name: 'Shotgun',
        damage: 15,
        fireRate: 800,
        ammo: 8,
        maxAmmo: 8,
        reloadTime: 2000,
        range: 300,
        spread: 0.3,
        bulletSpeed: 12,
        pellets: 8,
        color: '#2F4F4F',
        price: 500,
        icon: '💥',
        description: 'Close range power'
    },
    rifle: {
        name: 'Rifle',
        damage: 40,
        fireRate: 150,
        ammo: 30,
        maxAmmo: 30,
        reloadTime: 2500,
        range: 600,
        spread: 0.02,
        bulletSpeed: 20,
        color: '#556B2F',
        price: 1000,
        icon: '🎯',
        description: 'Long range precision'
    }
};

let currentWeapon = 'revolver';
let lastShotTime = 0;
let isReloading = false;
let reloadStartTime = 0;

// Bullets
const bullets = [];

// Enemies
const enemies = [];
let enemySpawnTimer = 0;
const enemySpawnRate = 2000; // ms between spawns

// Particles
const particles = [];

// Blood Trails
const bloodTrails = [];

// Food Items and Ammo Items
const foodItems = [];
const ammoItems = [];

// Screen shake
let screenShakeX = 0;
let screenShakeY = 0;
let screenShakeIntensity = 0;

// Input
const keys = {};
const mouse = { x: 0, y: 0, isDown: false };

// Event Listeners
document.addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
    if (e.key === 'r' || e.key === 'R') {
        reload();
    }
    // Hotbar selection (1-9)
    if (e.key >= '1' && e.key <= '9') {
        const slotIndex = parseInt(e.key) - 1;
        if (slotIndex < inventory.slots.length && inventory.slots[slotIndex]) {
            inventory.selectedSlot = slotIndex;
            switchWeapon(inventory.slots[slotIndex]);
        }
    }
    if (e.key === 'b' || e.key === 'B') {
        toggleShop();
    }
    // Station progression (N key)
    if (e.key === 'n' || e.key === 'N') {
        progressToNextStation();
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
});

if (canvas) {
    canvas.addEventListener('mousemove', (e) => {
        const rect = canvas.getBoundingClientRect();
        mouse.x = e.clientX - rect.left;
        mouse.y = e.clientY - rect.top;
    });

    canvas.addEventListener('mousedown', () => {
        mouse.isDown = true;
    });

    canvas.addEventListener('mouseup', () => {
        mouse.isDown = false;
    });
}

// Set up event listeners (with safety checks)
const restartBtn = document.getElementById('restartBtn');
if (restartBtn) {
    restartBtn.addEventListener('click', restartGame);
}

const closeShopBtn = document.getElementById('closeShop');
if (closeShopBtn) {
    closeShopBtn.addEventListener('click', () => {
        const shopPanel = document.getElementById('shopPanel');
        if (shopPanel) {
            shopPanel.classList.remove('show');
        }
    });
}

// Speed toggle button
const speedToggleBtn = document.getElementById('speedToggle');
if (speedToggleBtn) {
    speedToggleBtn.addEventListener('click', () => {
        gameSpeedMultiplier = gameSpeedMultiplier === 1 ? 2 : 1;
        speedToggleBtn.textContent = gameSpeedMultiplier === 2 ? '1x Speed' : '2x Speed';
        speedToggleBtn.classList.toggle('active', gameSpeedMultiplier === 2);
    });
}

// Weapon Functions
function switchWeapon(weapon) {
    if (weapons[weapon] && inventory.ownedWeapons.has(weapon) && currentWeapon !== weapon) {
        currentWeapon = weapon;
        isReloading = false;
        updateUI();
        updateInventoryDisplay();
    }
}

function buyWeapon(weaponKey) {
    const weapon = weapons[weaponKey];
    if (inventory.ownedWeapons.has(weaponKey)) {
        switchWeapon(weaponKey);
        return;
    }
    
    if (money >= weapon.price) {
        money -= weapon.price;
        inventory.ownedWeapons.add(weaponKey);
        addToInventory(weaponKey);
        switchWeapon(weaponKey);
        updateShopDisplay();
        updateUI();
    }
}

function addToInventory(itemKey) {
    // Check if already in inventory
    const existingIndex = inventory.slots.indexOf(itemKey);
    if (existingIndex !== -1) {
        inventory.selectedSlot = existingIndex;
        switchWeapon(itemKey);
        updateInventoryDisplay();
        return;
    }
    
    // Add to first empty slot
    for (let i = 0; i < inventory.slots.length; i++) {
        if (inventory.slots[i] === null) {
            inventory.slots[i] = itemKey;
            inventory.selectedSlot = i;
            switchWeapon(itemKey);
            break;
        }
    }
    updateInventoryDisplay();
}

function toggleShop() {
    const shopPanel = document.getElementById('shopPanel');
    shopPanel.classList.toggle('show');
    if (shopPanel.classList.contains('show')) {
        updateShopDisplay();
    }
}

// Inventory is always visible, no toggle needed

function updateShopDisplay() {
    const shopItems = document.getElementById('shopItems');
    shopItems.innerHTML = '';
    
    Object.keys(weapons).forEach(weaponKey => {
        const weapon = weapons[weaponKey];
        const isOwned = inventory.ownedWeapons.has(weaponKey);
        const canAfford = money >= weapon.price || isOwned;
        
        const itemDiv = document.createElement('div');
        itemDiv.className = `shop-item ${isOwned ? 'owned' : ''}`;
        
        itemDiv.innerHTML = `
            <div class="shop-item-info">
                <div class="shop-item-name">${weapon.icon} ${weapon.name}</div>
                <div class="shop-item-stats">
                    Damage: ${weapon.damage} | Fire Rate: ${weapon.fireRate}ms | Range: ${weapon.range}px
                </div>
                <div class="shop-item-stats">${weapon.description}</div>
            </div>
            <div style="display: flex; align-items: center; gap: 15px;">
                <span class="shop-item-price">$${weapon.price}</span>
                <button class="buy-btn ${isOwned ? 'owned' : ''}" 
                        ${!canAfford && !isOwned ? 'disabled' : ''}
                        onclick="buyWeapon('${weaponKey}')">
                    ${isOwned ? 'Equip' : 'Buy'}
                </button>
            </div>
        `;
        
        shopItems.appendChild(itemDiv);
    });
}

function updateInventoryDisplay() {
    const inventorySlots = document.getElementById('inventorySlots');
    inventorySlots.innerHTML = '';
    
    for (let i = 0; i < inventory.slots.length; i++) {
        const slot = document.createElement('div');
        const itemKey = inventory.slots[i];
        const isSelected = i === inventory.selectedSlot;
        const isEquipped = itemKey && itemKey === currentWeapon;
        
        if (itemKey && weapons[itemKey]) {
            const weapon = weapons[itemKey];
            slot.className = `inventory-slot owned ${isSelected ? 'selected' : ''} ${isEquipped ? 'equipped' : ''}`;
            slot.innerHTML = `
                <div class="slot-name">${weapon.name}</div>
                <div class="slot-number">${i + 1}</div>
            `;
            slot.onclick = () => {
                inventory.selectedSlot = i;
                switchWeapon(itemKey);
            };
        } else {
            slot.className = `inventory-slot empty ${isSelected ? 'selected' : ''}`;
            slot.innerHTML = `
                <div class="slot-number">${i + 1}</div>
            `;
            slot.onclick = () => {
                inventory.selectedSlot = i;
            };
        }
        
        inventorySlots.appendChild(slot);
    }
}

function reload() {
    const weapon = weapons[currentWeapon];
    if (weapon.ammo < weapon.maxAmmo && !isReloading) {
        isReloading = true;
        reloadStartTime = Date.now();
    }
}

function shoot() {
    const weapon = weapons[currentWeapon];
    const now = Date.now();
    
    if (isReloading) {
        if (now - reloadStartTime >= weapon.reloadTime) {
            weapon.ammo = weapon.maxAmmo;
            isReloading = false;
        } else {
            return;
        }
    }
    
    if (weapon.ammo <= 0) {
        reload();
        return;
    }
    
    if (now - lastShotTime < weapon.fireRate) {
        return;
    }
    
    weapon.ammo--;
    lastShotTime = now;
    
    // Calculate angle to mouse
    const dx = mouse.x - player.x;
    const dy = mouse.y - player.y;
    const angle = Math.atan2(dy, dx);
    
    // Create muzzle flash/fire animation
    createMuzzleFlash(player.x, player.y, angle);
    
    // Add screen shake when shooting (stronger shake)
    screenShakeIntensity = currentWeapon === 'shotgun' ? 12 : currentWeapon === 'rifle' ? 6 : 5;
    
    if (currentWeapon === 'shotgun') {
        // Shotgun fires multiple pellets
        for (let i = 0; i < weapon.pellets; i++) {
            const spread = (Math.random() - 0.5) * weapon.spread;
            bullets.push({
                x: player.x,
                y: player.y,
                angle: angle + spread,
                speed: weapon.bulletSpeed,
                damage: weapon.damage,
                range: weapon.range,
                traveled: 0,
                color: weapon.color,
                radius: 3,
                alpha: 1.0,
                fading: false
            });
        }
    } else {
        // Single bullet
        const spread = (Math.random() - 0.5) * weapon.spread;
        bullets.push({
            x: player.x,
            y: player.y,
            angle: angle + spread,
            speed: weapon.bulletSpeed,
            damage: weapon.damage,
            range: weapon.range,
            traveled: 0,
            color: weapon.color,
            radius: currentWeapon === 'rifle' ? 8 : 6,
            alpha: 1.0,
            fading: false
        });
    }
}

// Enemy Functions
function spawnEnemy() {
    const side = Math.floor(Math.random() * 4);
    let x, y;
    
    switch (side) {
        case 0: // Top
            x = Math.random() * canvas.width;
            y = -30;
            break;
        case 1: // Right
            x = canvas.width + 30;
            y = Math.random() * canvas.height;
            break;
        case 2: // Bottom
            x = Math.random() * canvas.width;
            y = canvas.height + 30;
            break;
        case 3: // Left
            x = -30;
            y = Math.random() * canvas.height;
            break;
    }
    
    const station = stations[currentStation];
    const baseHealth = station.enemies.health;
    const baseSpeed = station.enemies.speed;
    
    const newEnemy = {
        x: x,
        y: y,
        radius: 15 + Math.random() * 10,
        speed: baseSpeed + Math.random() * 0.5,
        health: baseHealth,
        maxHealth: baseHealth,
        color: `hsl(${Math.random() * 60 + (currentStation - 1) * 30}, 100%, 70%)`,
        id: Date.now() + Math.random(),
        damage: station.enemies.damage,
        knockbackX: 0,
        knockbackY: 0
    };
    
    enemies.push(newEnemy);
}

// Boss Alert System
let bossAlertTime = 0;
const bossAlertDuration = 2000; // 2 seconds in milliseconds

function updateBossAlert() {
    const bossAlert = document.getElementById('bossAlert');
    if (!bossAlert) return;
    
    if (bossAlertTime > 0) {
        const now = Date.now();
        const elapsed = now - bossAlertTime;
        
        if (elapsed < bossAlertDuration) {
            // Show alert
            bossAlert.style.display = 'block';
            const progress = elapsed / bossAlertDuration;
            const opacity = progress < 0.1 ? progress * 10 : (progress > 0.9 ? (1 - progress) * 10 : 1);
            bossAlert.style.opacity = opacity;
        } else {
            // Hide alert
            bossAlert.style.display = 'none';
            bossAlertTime = 0;
        }
    } else {
        bossAlert.style.display = 'none';
    }
}

// Boss Spawning
function spawnBoss() {
    // Check if current boss is still alive
    if (bossActive && currentBoss) {
        const bossStillAlive = enemies.some(e => e.id === currentBoss.id);
        if (bossStillAlive) {
            return; // Boss is still alive, don't spawn another
        } else {
            // Boss was removed but flag wasn't reset
            bossActive = false;
            currentBoss = null;
        }
    }
    
    const x = canvas.width / 2;
    const y = -100;
    
    const station = stations[currentStation];
    const baseBossMultiplier = 5;
    
    // Progressive difficulty scaling - bosses get exponentially harder
    // Health scales: base * multiplier * level^1.5 (exponential growth)
    const healthMultiplier = baseBossMultiplier * Math.pow(playerLevel, 1.5);
    
    // Damage scales: base * (3 + level * 0.5) - increases with level
    const damageMultiplier = 3 + playerLevel * 0.5;
    
    // Speed scales: base + level * 0.05 - slightly faster each level
    const bossSpeed = 0.8 + playerLevel * 0.05;
    
    // Size scales: base + level * 2 - bigger bosses are harder to avoid
    const bossRadius = 50 + playerLevel * 2;
    
    currentBoss = {
        x: x,
        y: y,
        radius: bossRadius,
        speed: Math.min(bossSpeed, 2.5), // Cap speed at 2.5
        health: station.enemies.health * healthMultiplier,
        maxHealth: station.enemies.health * healthMultiplier,
        color: '#ff0000',
        id: Date.now() + Math.random(),
        damage: station.enemies.damage * damageMultiplier,
        isBoss: true,
        knockbackX: 0,
        knockbackY: 0
    };
    
    enemies.push(currentBoss);
    bossActive = true;
    
    // Show boss alert
    bossAlertTime = Date.now();
}

// XP and Leveling
function gainXP(amount) {
    playerXP += amount;
    
    while (playerXP >= xpToNextLevel) {
        playerXP -= xpToNextLevel;
        playerLevel++;
        xpToNextLevel = Math.floor(100 * Math.pow(1.5, playerLevel - 1));
        
        // Level up rewards
        player.maxHealth += 10;
        player.health = player.maxHealth;
        maxFood += 10;
        food = maxFood;
        
        // Spawn boss every level
        spawnBoss();
    }
}

// Station Progression
function progressToNextStation() {
    if (currentStation >= 5) {
        return; // Max station reached
    }
    
    const requiredLevel = currentStation * 5;
    if (playerLevel < requiredLevel) {
        // Show message that player needs more levels
        return;
    }
    
    // Progress to next station
    currentStation++;
    enemies = []; // Clear existing enemies
    bossActive = false;
    currentBoss = null;
    
    // Heal player partially
    player.health = Math.min(player.maxHealth, player.health + 50);
}

function updateEnemies() {
    for (let i = enemies.length - 1; i >= 0; i--) {
        const enemy = enemies[i];
        
        // Move towards player
        const dx = player.x - enemy.x;
        const dy = player.y - enemy.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        let moveX = (dx / distance) * enemy.speed * gameSpeedMultiplier;
        let moveY = (dy / distance) * enemy.speed * gameSpeedMultiplier;
        
        // Collision avoidance with other enemies
        let avoidX = 0;
        let avoidY = 0;
        const avoidRadius = enemy.radius * 2.5;
        
        for (let j = 0; j < enemies.length; j++) {
            if (i === j) continue;
            
            const other = enemies[j];
            const dx2 = enemy.x - other.x;
            const dy2 = enemy.y - other.y;
            const dist2 = Math.sqrt(dx2 * dx2 + dy2 * dy2);
            
            if (dist2 < avoidRadius && dist2 > 0) {
                const avoidStrength = (avoidRadius - dist2) / avoidRadius;
                avoidX += (dx2 / dist2) * avoidStrength * 2;
                avoidY += (dy2 / dist2) * avoidStrength * 2;
            }
        }
        
        // Apply knockback
        enemy.x += enemy.knockbackX;
        enemy.y += enemy.knockbackY;
        
        // Decay knockback
        enemy.knockbackX *= 0.85;
        enemy.knockbackY *= 0.85;
        
        // Reset knockback if very small
        if (Math.abs(enemy.knockbackX) < 0.1) enemy.knockbackX = 0;
        if (Math.abs(enemy.knockbackY) < 0.1) enemy.knockbackY = 0;
        
        // Apply movement with avoidance (reduced during knockback)
        const movementMultiplier = (Math.abs(enemy.knockbackX) > 0.5 || Math.abs(enemy.knockbackY) > 0.5) ? 0.3 : 1;
        enemy.x += (moveX + avoidX) * movementMultiplier;
        enemy.y += (moveY + avoidY) * movementMultiplier;
        
        // Check collision with player
        if (distance < player.radius + enemy.radius) {
            const damage = enemy.damage || 10;
            player.health -= damage;
            createParticles(enemy.x, enemy.y, '#ff0000', 5);
            
            // Apply screen shake
            screenShakeIntensity = 15;
            
            // Apply knockback
            const knockbackForce = 8;
            const knockbackAngle = Math.atan2(dy, dx);
            player.knockbackX = Math.cos(knockbackAngle) * knockbackForce;
            player.knockbackY = Math.sin(knockbackAngle) * knockbackForce;
            
            if (player.health <= 0) {
                gameOver();
            }
        }
        
        // Remove if off screen (but not bosses - they spawn off screen)
        if (!enemy.isBoss) {
        if (enemy.x < -50 || enemy.x > canvas.width + 50 ||
            enemy.y < -50 || enemy.y > canvas.height + 50) {
            enemies.splice(i, 1);
            }
        }
    }
}

// Bullet Functions
function updateBullets() {
    for (let i = bullets.length - 1; i >= 0; i--) {
        const bullet = bullets[i];
        
        bullet.x += Math.cos(bullet.angle) * bullet.speed * gameSpeedMultiplier;
        bullet.y += Math.sin(bullet.angle) * bullet.speed * gameSpeedMultiplier;
        bullet.traveled += bullet.speed * gameSpeedMultiplier;
        
        // Check collision with enemies
        for (let j = enemies.length - 1; j >= 0; j--) {
            const enemy = enemies[j];
            const dx = bullet.x - enemy.x;
            const dy = bullet.y - enemy.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance < bullet.radius + enemy.radius) {
                enemy.health -= bullet.damage;
                createParticles(bullet.x, bullet.y, bullet.color, 3);
                
                // Create blood splatter at impact point
                for (let k = 0; k < 5; k++) {
                    const angle = Math.random() * Math.PI * 2;
                    const dist = Math.random() * 8;
                    bloodTrails.push({
                        x: bullet.x + Math.cos(angle) * dist,
                        y: bullet.y + Math.sin(angle) * dist,
                        radius: 1.5 + Math.random() * 2,
                        life: 900, // 15 seconds at 60fps
                        maxLife: 900,
                        color: '#8b0000'
                    });
                }
                
                // Apply knockback to enemy (push away from bullet direction)
                const knockbackForce = 6;
                enemy.knockbackX += Math.cos(bullet.angle) * knockbackForce;
                enemy.knockbackY += Math.sin(bullet.angle) * knockbackForce;
                
                // Check if enemy should die BEFORE handling bullet removal
                if (enemy.health <= 0) {
                    createParticles(enemy.x, enemy.y, enemy.color, 15);
                    
                    // Create large blood splatter on death
                    for (let k = 0; k < 15; k++) {
                        const angle = Math.random() * Math.PI * 2;
                        const dist = Math.random() * 20;
                        bloodTrails.push({
                            x: enemy.x + Math.cos(angle) * dist,
                            y: enemy.y + Math.sin(angle) * dist,
                            radius: 2 + Math.random() * 4,
                            life: 900, // 15 seconds at 60fps
                            maxLife: 900,
                            color: '#8b0000'
                        });
                    }
                    
                    // Reset boss flag if this is the boss
                    if (enemy.isBoss && currentBoss && enemy.id === currentBoss.id) {
                        bossActive = false;
                        currentBoss = null;
                    }
                    
                    // Process kill with combo system
                    const moneyMultiplier = processKill(enemy.isBoss);
                    
                    // Drop items (food or ammo)
                    const dropChance = Math.random();
                    if (dropChance > 0.4) { // 60% chance to drop food
                        foodItems.push({
                            x: enemy.x,
                            y: enemy.y,
                            radius: 8,
                            value: 20 + Math.floor(Math.random() * 30),
                            life: 600, // 10 seconds at 60fps
                            maxLife: 600,
                            bobOffset: Math.random() * Math.PI * 2,
                            type: 'food'
                        });
                    } else if (dropChance > 0.1) { // 30% chance to drop ammo
                        const weapon = weapons[currentWeapon];
                        ammoItems.push({
                            x: enemy.x,
                            y: enemy.y,
                            radius: 8,
                            value: Math.floor(weapon.maxAmmo * 0.5), // Half a clip
                            life: 600,
                            maxLife: 600,
                            bobOffset: Math.random() * Math.PI * 2,
                            type: 'ammo',
                            weaponType: currentWeapon
                        });
                    }
                    
                    enemies.splice(j, 1);
                }
                
                // Bullet is immediately destroyed on hit (no piercing)
                bullets.splice(i, 1);
                break; // Exit enemy loop
            }
        }
        
        // Start fading if out of range or off screen
        if (bullet.traveled > bullet.range ||
            bullet.x < -50 || bullet.x > canvas.width + 50 ||
            bullet.y < -50 || bullet.y > canvas.height + 50) {
            bullet.fading = true;
        }
        
        // Handle fading
        if (bullet.fading) {
            bullet.alpha -= 0.05; // Fade out speed
            if (bullet.alpha <= 0) {
                bullets.splice(i, 1); // Remove when fully faded
            }
        }
    }
}

// Particle Functions
function createParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
        particles.push({
            x: x,
            y: y,
            vx: (Math.random() - 0.5) * 4,
            vy: (Math.random() - 0.5) * 4,
            life: 30,
            maxLife: 30,
            color: color,
            radius: 2 + Math.random() * 3
        });
    }
}

// Create muzzle flash/fire effect
function createMuzzleFlash(x, y, angle) {
    // Fire colors
    const fireColors = ['#ff6600', '#ff8800', '#ffaa00', '#ffff00', '#ff4400'];
    
    // Position muzzle flash slightly forward from player in shooting direction
    const muzzleDistance = 25; // Distance from player center
    const flashX = x + Math.cos(angle) * muzzleDistance;
    const flashY = y + Math.sin(angle) * muzzleDistance;
    
    // Create fire particles
    for (let i = 0; i < 12; i++) {
        const spread = (Math.random() - 0.5) * 0.3; // Small spread
        const particleAngle = angle + spread;
        const speed = 2 + Math.random() * 4;
        
        particles.push({
            x: flashX,
            y: flashY,
            vx: Math.cos(particleAngle) * speed,
            vy: Math.sin(particleAngle) * speed,
            life: 15,
            maxLife: 15,
            color: fireColors[Math.floor(Math.random() * fireColors.length)],
            radius: 2 + Math.random() * 4
        });
    }
    
    // Create bright flash core
    for (let i = 0; i < 5; i++) {
        particles.push({
            x: flashX,
            y: flashY,
            vx: (Math.random() - 0.5) * 2,
            vy: (Math.random() - 0.5) * 2,
            life: 10,
            maxLife: 10,
            color: '#ffffff',
            radius: 3 + Math.random() * 3
        });
    }
}

// Create explosion effect
function createExplosion(x, y) {
    // Create many particles for explosion
    const colors = ['#ff0000', '#ff8800', '#ffff00', '#ffffff', '#ff4444'];
    for (let i = 0; i < 50; i++) {
        const angle = (Math.PI * 2 * i) / 50;
        const speed = 5 + Math.random() * 10;
        particles.push({
            x: x,
            y: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 60,
            maxLife: 60,
            color: colors[Math.floor(Math.random() * colors.length)],
            radius: 3 + Math.random() * 5
        });
    }
    
    // Create larger outer explosion particles
    for (let i = 0; i < 30; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 8 + Math.random() * 12;
        particles.push({
            x: x,
            y: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 80,
            maxLife: 80,
            color: colors[Math.floor(Math.random() * colors.length)],
            radius: 4 + Math.random() * 6
        });
    }
}

function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        const particle = particles[i];
        particle.x += particle.vx * gameSpeedMultiplier;
        particle.y += particle.vy * gameSpeedMultiplier;
        particle.life -= gameSpeedMultiplier;
        
        if (particle.life <= 0) {
            particles.splice(i, 1);
        }
    }
}

// Blood Trail Functions
function updateBloodTrails() {
    for (let i = bloodTrails.length - 1; i >= 0; i--) {
        const blood = bloodTrails[i];
        blood.life--;
        
        if (blood.life <= 0) {
            bloodTrails.splice(i, 1);
        }
    }
}

function drawBloodTrails() {
    bloodTrails.forEach(blood => {
        const alpha = blood.life / blood.maxLife;
        
        // Dark red blood with transparency
        ctx.fillStyle = `rgba(139, 0, 0, ${alpha * 0.7})`;
        ctx.beginPath();
        ctx.arc(blood.x, blood.y, blood.radius, 0, Math.PI * 2);
        ctx.fill();
        
        // Inner darker core
        ctx.fillStyle = `rgba(101, 0, 0, ${alpha * 0.9})`;
        ctx.beginPath();
        ctx.arc(blood.x, blood.y, blood.radius * 0.6, 0, Math.PI * 2);
        ctx.fill();
    });
}

function drawBloodTrailsInLight() {
    if (!flashlightClipPath) return;
    
    ctx.save();
    
    // Clip to the flashlight cone
    ctx.clip(flashlightClipPath);
    
    // Draw blood trails
    drawBloodTrails();
    
    ctx.restore();
}

// Food and Ammo Functions
function updateFoodItems() {
    for (let i = foodItems.length - 1; i >= 0; i--) {
        const foodItem = foodItems[i];
        foodItem.life--;
        
        // Bobbing animation
        foodItem.bobOffset += 0.1;
        
        // Check collision with player
        const dx = foodItem.x - player.x;
        const dy = foodItem.y - player.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance < player.radius + foodItem.radius) {
            food = Math.min(maxFood, food + foodItem.value);
            createParticles(foodItem.x, foodItem.y, '#00ff00', 10);
            foodItems.splice(i, 1);
            continue;
        }
        
        if (foodItem.life <= 0) {
            foodItems.splice(i, 1);
        }
    }
}

function updateAmmoItems() {
    for (let i = ammoItems.length - 1; i >= 0; i--) {
        const ammoItem = ammoItems[i];
        ammoItem.life--;
        
        // Bobbing animation
        ammoItem.bobOffset += 0.1;
        
        // Check collision with player
        const dx = ammoItem.x - player.x;
        const dy = ammoItem.y - player.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance < player.radius + ammoItem.radius) {
            const weapon = weapons[ammoItem.weaponType];
            if (weapon) {
                weapon.ammo = Math.min(weapon.maxAmmo, weapon.ammo + ammoItem.value);
            }
            createParticles(ammoItem.x, ammoItem.y, '#ffff00', 10);
            ammoItems.splice(i, 1);
            continue;
        }
        
        if (ammoItem.life <= 0) {
            ammoItems.splice(i, 1);
        }
    }
}

function drawFoodItems() {
    foodItems.forEach(foodItem => {
        const bobY = Math.sin(foodItem.bobOffset) * 3;
        const alpha = foodItem.life / foodItem.maxLife;
        
        // Glow effect - green for food
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#00ff00';
        
        // Food item - green
        ctx.fillStyle = `rgba(0, 255, 0, ${alpha})`;
        ctx.beginPath();
        ctx.arc(foodItem.x, foodItem.y + bobY, foodItem.radius, 0, Math.PI * 2);
        ctx.fill();
        
        // Inner highlight
        ctx.fillStyle = `rgba(100, 255, 100, ${alpha})`;
        ctx.beginPath();
        ctx.arc(foodItem.x - 2, foodItem.y + bobY - 2, foodItem.radius * 0.5, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.shadowBlur = 0;
        
        // Value text
        if (alpha > 0.5) {
            ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
            ctx.font = '10px Arial';
            ctx.textAlign = 'center';
            ctx.fillText(`+${foodItem.value}`, foodItem.x, foodItem.y + bobY - foodItem.radius - 8);
        }
    });
}

function drawAmmoItems() {
    ammoItems.forEach(ammoItem => {
        const bobY = Math.sin(ammoItem.bobOffset) * 3;
        const alpha = ammoItem.life / ammoItem.maxLife;
        
        // Glow effect - yellow for ammo
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#ffff00';
        
        // Ammo item - yellow
        ctx.fillStyle = `rgba(255, 255, 0, ${alpha})`;
        ctx.beginPath();
        ctx.arc(ammoItem.x, ammoItem.y + bobY, ammoItem.radius, 0, Math.PI * 2);
        ctx.fill();
        
        // Inner highlight
        ctx.fillStyle = `rgba(255, 255, 150, ${alpha})`;
        ctx.beginPath();
        ctx.arc(ammoItem.x - 2, ammoItem.y + bobY - 2, ammoItem.radius * 0.5, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.shadowBlur = 0;
        
        // Value text
        if (alpha > 0.5) {
            ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
            ctx.font = '10px Arial';
            ctx.textAlign = 'center';
            ctx.fillText(`+${ammoItem.value}`, ammoItem.x, ammoItem.y + bobY - ammoItem.radius - 8);
        }
    });
}

// Player Movement
function updatePlayer() {
    let dx = 0;
    let dy = 0;
    
    if (keys['w'] || keys['W']) dy -= 1;
    if (keys['s'] || keys['S']) dy += 1;
    if (keys['a'] || keys['A']) dx -= 1;
    if (keys['d'] || keys['D']) dx += 1;
    
    // Normalize diagonal movement
    if (dx !== 0 && dy !== 0) {
        dx *= 0.707;
        dy *= 0.707;
    }
    
    // Apply knockback
    player.x += player.knockbackX;
    player.y += player.knockbackY;
    
    // Decay knockback
    player.knockbackX *= 0.85;
    player.knockbackY *= 0.85;
    
    // If knockback is very small, reset it
    if (Math.abs(player.knockbackX) < 0.1) player.knockbackX = 0;
    if (Math.abs(player.knockbackY) < 0.1) player.knockbackY = 0;
    
    // Apply player movement (reduced during knockback)
    const movementMultiplier = (Math.abs(player.knockbackX) > 0.5 || Math.abs(player.knockbackY) > 0.5) ? 0.3 : 1;
    player.x += dx * player.speed * movementMultiplier * gameSpeedMultiplier;
    player.y += dy * player.speed * movementMultiplier * gameSpeedMultiplier;
    
    // Keep player in bounds
    player.x = Math.max(player.radius, Math.min(canvas.width - player.radius, player.x));
    player.y = Math.max(player.radius, Math.min(canvas.height - player.radius, player.y));
    
    // Update angle to face mouse
    const dx2 = mouse.x - player.x;
    const dy2 = mouse.y - player.y;
    player.angle = Math.atan2(dy2, dx2);
    
    // Check if player is touching blood drops AND moving
    const isMoving = (dx !== 0 || dy !== 0);
    let touchingBlood = false;
    
    if (isMoving) {
        for (let i = 0; i < bloodTrails.length; i++) {
            const blood = bloodTrails[i];
            // Don't check collision with player's own trail drops
            if (blood.isPlayerTrail) continue;
            
            const dist = Math.sqrt((player.x - blood.x) ** 2 + (player.y - blood.y) ** 2);
            if (dist < player.radius + blood.radius) {
                touchingBlood = true;
                break;
            }
        }
    }
    
    // Create player blood trail when touching blood AND moving
    if (touchingBlood && isMoving) {
        // Create trail drops periodically (every few frames)
        if (!player.lastTrailDrop || Date.now() - player.lastTrailDrop > 50) { // Every 50ms
            bloodTrails.push({
                x: player.x,
                y: player.y,
                radius: 1.5 + Math.random() * 1.5,
                life: 120, // 2 seconds at 60fps
                maxLife: 120,
                color: '#8b0000',
                isPlayerTrail: true
            });
            player.lastTrailDrop = Date.now();
        }
    } else {
        player.lastTrailDrop = null;
    }
    
    // Shooting
    if (mouse.isDown) {
        shoot();
    }
    
    // Update hunger
    hungerTimer += gameSpeedMultiplier;
    if (hungerTimer >= hungerRate) {
        food = Math.max(0, food - 1);
        hungerTimer = 0;
        
        // Take damage if starving
        if (food <= 0) {
            player.health -= 0.2;
            if (player.health <= 0 && gameState === 'playing') {
                triggerPlayerDeath();
            }
        }
    }
}

// Rendering
// Store flashlight cone path for clipping (used by other drawing functions)
let flashlightClipPath = null;

function drawFlashlight() {
    // Create directional flashlight cone pointing where player is aiming
    // 45 degree cone (PI/4 radians) that extends across the entire map
    const coneWidth = Math.PI / 4; // 45 degree cone
    const lookAngle = player.angle;
    
    // Calculate distance to cover entire map
    const maxDistance = Math.sqrt(canvas.width * canvas.width + canvas.height * canvas.height);
    
    // Create and save the cone path for clipping
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    const segments = 60;
    for (let i = 0; i <= segments; i++) {
        const angle = lookAngle - coneWidth / 2 + (coneWidth * i / segments);
        // Extend to edge of map
        const x = player.x + Math.cos(angle) * maxDistance;
        const y = player.y + Math.sin(angle) * maxDistance;
        ctx.lineTo(x, y);
    }
    ctx.closePath();
    
    // Save this path for clipping in other functions
    flashlightClipPath = new Path2D();
    flashlightClipPath.moveTo(player.x, player.y);
    for (let i = 0; i <= segments; i++) {
        const angle = lookAngle - coneWidth / 2 + (coneWidth * i / segments);
        const x = player.x + Math.cos(angle) * maxDistance;
        const y = player.y + Math.sin(angle) * maxDistance;
        flashlightClipPath.lineTo(x, y);
    }
    flashlightClipPath.closePath();
    
    // Draw dark overlay covering entire screen
    ctx.fillStyle = 'rgba(0, 0, 0, 0.98)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Use destination-out to cut the light cone from the dark overlay with smooth gradient
    ctx.globalCompositeOperation = 'destination-out';
    
    // Create smooth radial gradient for the cone with very smooth gradient edges
    const gradientCenterX = player.x + Math.cos(lookAngle) * maxDistance * 0.5;
    const gradientCenterY = player.y + Math.sin(lookAngle) * maxDistance * 0.5;
    
    const gradient = ctx.createRadialGradient(
        player.x, player.y, 80, // Start near player
        gradientCenterX, gradientCenterY, maxDistance * 0.95 // Fade out near edges
    );
    
    // Very smooth gradient - transparent in center, gradually opaque at edges
    gradient.addColorStop(0, 'rgba(0, 0, 0, 1)');
    gradient.addColorStop(0.2, 'rgba(0, 0, 0, 0.98)');
    gradient.addColorStop(0.5, 'rgba(0, 0, 0, 0.9)');
    gradient.addColorStop(0.75, 'rgba(0, 0, 0, 0.6)');
    gradient.addColorStop(0.9, 'rgba(0, 0, 0, 0.2)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    
    ctx.fillStyle = gradient;
    ctx.fill();
    
    ctx.restore();
    
    // Reset composite operation
    ctx.globalCompositeOperation = 'source-over';
}

function drawSubwayBackground() {
    // Dark background for flashlight effect
    ctx.fillStyle = '#1a1a1a'; // Dark but slightly lighter for contrast
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Tunnel lines (more visible in flashlight)
    const station = stations[currentStation];
    ctx.strokeStyle = '#444'; // Dark but visible lines
    ctx.lineWidth = 2;
    
    // Horizontal lines (tracks)
    for (let i = 0; i < 5; i++) {
        const y = (canvas.height / 5) * i;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }
    
    // Vertical supports
    for (let i = 0; i < 8; i++) {
        const x = (canvas.width / 8) * i;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    
    // Tunnel perspective effect
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    for (let i = 0; i < 10; i++) {
        const size = 50 + i * 20;
        const alpha = 0.1 - i * 0.01;
        ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
        ctx.fillRect(
            canvas.width / 2 - size / 2,
            canvas.height / 2 - size / 2,
            size,
            size
        );
    }
}

function drawPlayer() {
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);
    
    // Simple player - just a circle with outline
    ctx.fillStyle = '#4a9eff';
    ctx.beginPath();
    ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
    ctx.fill();
    
    // Simple white outline
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    // Simple weapon indicator
    ctx.fillStyle = weapons[currentWeapon].color;
    ctx.fillRect(player.radius - 5, -3, 15, 6);
    
    ctx.restore();
}

function drawBullets() {
    bullets.forEach(bullet => {
        // Save the current global alpha
        const prevAlpha = ctx.globalAlpha;
        ctx.globalAlpha = bullet.alpha;
        
        // Outer glow
        ctx.shadowColor = bullet.color;
        ctx.shadowBlur = 15 * bullet.alpha;
        
        // Bright core
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.radius * 0.5, 0, Math.PI * 2);
        ctx.fill();
        
        // Main bullet body
        ctx.fillStyle = bullet.color;
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
        ctx.fill();
        
        // Reset shadow
        ctx.shadowBlur = 0;
        
        // Enhanced bullet trail
        const trailLength = 20;
        const gradient = ctx.createLinearGradient(
            bullet.x,
            bullet.y,
            bullet.x - Math.cos(bullet.angle) * trailLength,
            bullet.y - Math.sin(bullet.angle) * trailLength
        );
        
        // Convert hex color to rgba for gradient
        const r = parseInt(bullet.color.slice(1, 3), 16);
        const g = parseInt(bullet.color.slice(3, 5), 16);
        const b = parseInt(bullet.color.slice(5, 7), 16);
        
        gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${bullet.alpha})`);
        gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        
        ctx.strokeStyle = gradient;
        ctx.lineWidth = bullet.radius * 0.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bullet.x, bullet.y);
        ctx.lineTo(
            bullet.x - Math.cos(bullet.angle) * trailLength,
            bullet.y - Math.sin(bullet.angle) * trailLength
        );
        ctx.stroke();
        
        // Bullet outline for contrast
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
        ctx.stroke();
        
        // Restore global alpha
        ctx.globalAlpha = prevAlpha;
    });
}

function drawEnemies() {
    enemies.forEach(enemy => {
        // Enemy body (no glow)
        ctx.fillStyle = enemy.color;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, enemy.radius, 0, Math.PI * 2);
        ctx.fill();
        
        // Enemy outline (thicker for bosses)
        if (enemy.isBoss) {
            ctx.strokeStyle = '#ff0000';
            ctx.lineWidth = 4;
            ctx.stroke();
            
            // Boss label
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 18px Arial';
            ctx.textAlign = 'center';
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 2;
            ctx.strokeText('BOSS', enemy.x, enemy.y - enemy.radius - 30);
            ctx.fillText('BOSS', enemy.x, enemy.y - enemy.radius - 30);
        } else {
            // White outline for regular enemies
            ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
            ctx.stroke();
        }
        
        // Health bar (only draw once, not in the "on top" version)
        const barWidth = enemy.radius * 3;
        const barHeight = enemy.isBoss ? 8 : 6;
        const healthPercent = Math.max(0, enemy.health / enemy.maxHealth);
        
        // Health bar background
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(enemy.x - barWidth / 2, enemy.y - enemy.radius - 12, barWidth, barHeight);
        
        // Health bar fill
        ctx.fillStyle = healthPercent > 0.5 ? '#00ff00' : healthPercent > 0.25 ? '#ffff00' : '#ff0000';
        ctx.fillRect(enemy.x - barWidth / 2, enemy.y - enemy.radius - 12, barWidth * healthPercent, barHeight);
        
        // Health bar border
        ctx.strokeStyle = enemy.isBoss ? '#ff0000' : '#ffffff';
        ctx.lineWidth = 1;
        ctx.strokeRect(enemy.x - barWidth / 2, enemy.y - enemy.radius - 12, barWidth, barHeight);
    });
}

// Draw enemies that are in the flashlight cone (with clipping for partial visibility)
function drawEnemiesInLight() {
    if (!flashlightClipPath) return;
    
    ctx.save();
    
    // Clip to the flashlight cone - this makes partial visibility work automatically
    ctx.clip(flashlightClipPath);
    
    // Now draw all enemies - they'll only show the parts in the light
    enemies.forEach(enemy => {
        // Enemy body (no glow)
        ctx.fillStyle = enemy.color;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, enemy.radius, 0, Math.PI * 2);
        ctx.fill();
        
        // Outline
        if (enemy.isBoss) {
            ctx.strokeStyle = '#ff0000';
            ctx.lineWidth = 4;
        } else {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
        }
        ctx.stroke();
        
        // Health bar
        const barWidth = enemy.radius * 3;
        const barHeight = enemy.isBoss ? 8 : 6;
        const healthPercent = Math.max(0, enemy.health / enemy.maxHealth);
        
        // Health bar background
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(enemy.x - barWidth / 2, enemy.y - enemy.radius - 12, barWidth, barHeight);
        
        // Health bar fill
        ctx.fillStyle = healthPercent > 0.5 ? '#00ff00' : healthPercent > 0.25 ? '#ffff00' : '#ff0000';
        ctx.fillRect(enemy.x - barWidth / 2, enemy.y - enemy.radius - 12, barWidth * healthPercent, barHeight);
        
        // Health bar border
        ctx.strokeStyle = enemy.isBoss ? '#ff0000' : '#ffffff';
        ctx.lineWidth = 1;
        ctx.strokeRect(enemy.x - barWidth / 2, enemy.y - enemy.radius - 12, barWidth, barHeight);
        
        // Boss label
        if (enemy.isBoss) {
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 18px Arial';
            ctx.textAlign = 'center';
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 3;
            ctx.strokeText('BOSS', enemy.x, enemy.y - enemy.radius - 30);
            ctx.fillText('BOSS', enemy.x, enemy.y - enemy.radius - 30);
        }
    });
    
    ctx.restore();
}

// Draw bullets that are in the flashlight cone
function drawBulletsInLight() {
    if (!flashlightClipPath) return;
    
    ctx.save();
    
    // Clip to the flashlight cone
    ctx.clip(flashlightClipPath);
    
    // Draw all bullets - they'll only show the parts in the light
    bullets.forEach(bullet => {
        const prevAlpha = ctx.globalAlpha;
        ctx.globalAlpha = bullet.alpha;
        
        // Outer glow
        ctx.shadowColor = bullet.color;
        ctx.shadowBlur = 15 * bullet.alpha;
        
        // Bright core
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.radius * 0.5, 0, Math.PI * 2);
        ctx.fill();
        
        // Main bullet body
        ctx.fillStyle = bullet.color;
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
        ctx.fill();
        
        // Reset shadow
        ctx.shadowBlur = 0;
        
        // Enhanced bullet trail
        const trailLength = 20;
        const gradient = ctx.createLinearGradient(
            bullet.x,
            bullet.y,
            bullet.x - Math.cos(bullet.angle) * trailLength,
            bullet.y - Math.sin(bullet.angle) * trailLength
        );
        
        // Convert hex color to rgba for gradient
        const r = parseInt(bullet.color.slice(1, 3), 16);
        const g = parseInt(bullet.color.slice(3, 5), 16);
        const b = parseInt(bullet.color.slice(5, 7), 16);
        
        gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${bullet.alpha})`);
        gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        
        ctx.strokeStyle = gradient;
        ctx.lineWidth = bullet.radius * 0.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bullet.x, bullet.y);
        ctx.lineTo(
            bullet.x - Math.cos(bullet.angle) * trailLength,
            bullet.y - Math.sin(bullet.angle) * trailLength
        );
        ctx.stroke();
        
        // Bullet outline for contrast
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
        ctx.stroke();
        
        // Restore global alpha
        ctx.globalAlpha = prevAlpha;
    });
    
    ctx.restore();
}

function drawParticles() {
    particles.forEach(particle => {
        const alpha = particle.life / particle.maxLife;
        ctx.fillStyle = particle.color + Math.floor(alpha * 255).toString(16).padStart(2, '0');
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
        ctx.fill();
    });
}

function updateUI() {
    // Level and XP
    document.getElementById('playerLevel').textContent = playerLevel;
    document.getElementById('currentXP').textContent = playerXP;
    document.getElementById('maxXP').textContent = xpToNextLevel;
    
    const xpPercent = (playerXP / xpToNextLevel) * 100;
    document.getElementById('xpBar').style.width = xpPercent + '%';
    
    // Station
    const station = stations[currentStation];
    document.getElementById('stationName').textContent = station.name;
    
    // Stats
    document.getElementById('score').textContent = score;
    document.getElementById('money').textContent = money;
    document.getElementById('healthText').textContent = Math.max(0, Math.ceil(player.health));
    document.getElementById('foodText').textContent = Math.max(0, Math.ceil(food));
    
    // Combo display
    const comboDisplay = document.getElementById('comboDisplay');
    const comboCountEl = document.getElementById('comboCount');
    if (comboCount >= 2) {
        comboDisplay.style.display = 'block';
        comboCountEl.textContent = comboCount;
        
        // Color based on combo level
        if (comboCount === 5) {
            comboDisplay.style.color = '#ffd700'; // Gold for 5x
        } else if (comboCount > 5) {
            comboDisplay.style.color = '#ff6b00'; // Orange for 3x
        } else {
            comboDisplay.style.color = '#ff4444'; // Red for 2-4x
        }
    } else {
        comboDisplay.style.display = 'none';
    }
    
    // Health bar
    const healthPercent = (player.health / player.maxHealth) * 100;
    document.getElementById('healthBar').style.width = healthPercent + '%';
    
    if (healthPercent < 30) {
        document.getElementById('healthBar').style.background = 'linear-gradient(90deg, #ff0000, #ff4444)';
    } else if (healthPercent < 60) {
        document.getElementById('healthBar').style.background = 'linear-gradient(90deg, #ff8800, #ffaa44)';
    } else {
        document.getElementById('healthBar').style.background = 'linear-gradient(90deg, #ff0000, #ff4444)';
    }
    
    // Food bar
    const foodPercent = (food / maxFood) * 100;
    document.getElementById('foodBar').style.width = foodPercent + '%';
    
    if (foodPercent < 20) {
        document.getElementById('foodBar').style.background = 'linear-gradient(90deg, #ff0000, #ff4444)';
    } else if (foodPercent < 50) {
        document.getElementById('foodBar').style.background = 'linear-gradient(90deg, #ff8800, #ffaa44)';
    } else {
        document.getElementById('foodBar').style.background = 'linear-gradient(90deg, #ff8800, #ffaa44)';
    }
}

// Trigger player death with explosion
function triggerPlayerDeath() {
    gameState = 'exploding';
    explosionTime = Date.now();
    
    // Create massive explosion at player position
    createExplosion(player.x, player.y);
    
    // Strong screen shake
    screenShakeIntensity = 30;
    
    // Hide player
    player.health = -1;
}

// Show game over screen after explosion
function gameOver() {
    gameState = 'gameOver';
    const gameOverScreen = document.getElementById('gameOverScreen');
    document.getElementById('finalScore').textContent = score;
    
    // Reset animation
    gameOverScreen.style.opacity = '0';
    gameOverScreen.style.transform = 'translate(-50%, -50%) scale(0.5)';
    gameOverScreen.classList.add('show');
    
    // Animate in
    setTimeout(() => {
        gameOverScreen.style.transition = 'all 0.5s ease-out';
        gameOverScreen.style.opacity = '1';
        gameOverScreen.style.transform = 'translate(-50%, -50%) scale(1)';
    }, 10);
}

function restartGame() {
    gameState = 'playing';
    score = 0;
    money = 0;
    food = maxFood;
    hungerTimer = 0;
    comboCount = 0;
    lastKillTime = 0;
    gameSpeedMultiplier = 1;
    bossAlertTime = 0;
    // Reset level and XP
    playerLevel = 1;
    playerXP = 0;
    xpToNextLevel = 100;
    player.maxHealth = 100; // Reset max health to base value
    player.health = player.maxHealth;
    maxFood = 100; // Reset max food to base value
    food = maxFood;
    
    // Hide boss alert
    const bossAlert = document.getElementById('bossAlert');
    if (bossAlert) {
        bossAlert.style.display = 'none';
    }
    player.x = canvas.width / 2;
    player.y = canvas.height / 2;
    player.knockbackX = 0;
    player.knockbackY = 0;
    
    bullets.length = 0;
    enemies.length = 0;
    particles.length = 0;
    bloodTrails.length = 0;
    foodItems.length = 0;
    ammoItems.length = 0;
    screenShakeX = 0;
    screenShakeY = 0;
    screenShakeIntensity = 0;
    
    // Reset weapons
    Object.keys(weapons).forEach(key => {
        weapons[key].ammo = weapons[key].maxAmmo;
    });
    
    // Reset inventory
    inventory.slots = Array(9).fill(null);
    inventory.ownedWeapons = new Set(['revolver']);
    inventory.selectedSlot = 0;
    addToInventory('revolver');
    
    currentWeapon = 'revolver';
    isReloading = false;
    
    const gameOverScreen = document.getElementById('gameOverScreen');
    gameOverScreen.style.transition = 'none';
    gameOverScreen.classList.remove('show');
    document.getElementById('shopPanel').classList.remove('show');
    
    // Reset speed button
    const speedToggleBtn = document.getElementById('speedToggle');
    if (speedToggleBtn) {
        speedToggleBtn.textContent = '2x Speed';
        speedToggleBtn.classList.remove('active');
    }
    
    updateUI();
}

// Game Loop
function gameLoop() {
    if (!canvas || !ctx) {
        console.error('Canvas or context not available!');
        return;
    }
    
    if (gameState === 'playing') {
        // Update combo timeout (reset if 3 seconds passed)
        const now = Date.now();
        if (comboCount > 0 && now - lastKillTime > comboTimeout) {
            comboCount = 0;
        }
        
        // Update screen shake
        if (screenShakeIntensity > 0) {
            screenShakeX = (Math.random() - 0.5) * screenShakeIntensity;
            screenShakeY = (Math.random() - 0.5) * screenShakeIntensity;
            screenShakeIntensity *= 0.9; // Decay
            if (screenShakeIntensity < 0.1) {
                screenShakeIntensity = 0;
                screenShakeX = 0;
                screenShakeY = 0;
            }
        }
        
        // Apply screen shake transform
        ctx.save();
        ctx.translate(screenShakeX, screenShakeY);
        
        // Clear canvas
        drawSubwayBackground();
        
        // Update (only if player is alive)
        if (player.health > 0) {
        updatePlayer();
        updateBullets();
        updateEnemies();
        updateFoodItems();
        updateAmmoItems();
        }
        updateParticles();
        updateBloodTrails();
        
        // Spawn enemies (only if player is alive)
        if (player.health > 0) {
            enemySpawnTimer += 16 * gameSpeedMultiplier; // ~60fps
        if (enemySpawnTimer >= enemySpawnRate) {
            spawnEnemy();
            enemySpawnTimer = 0;
            }
        }
        
        // Draw game elements (background stuff that doesn't need light)
        drawParticles();
        drawFoodItems();
        drawAmmoItems();
        
        // Flashlight effect - darken everything except where player is looking
        drawFlashlight();
        
        // Draw blood trails only in the light (with clipping for partial visibility)
        drawBloodTrailsInLight();
        
        // Draw enemies and bullets only in the light (with clipping for partial visibility)
        drawEnemiesInLight();
        drawBulletsInLight();
        
        // Draw player on top so it's always visible (only if not dead)
        if (player.health > 0) {
        drawPlayer();
        }
        
        // Restore transform
        ctx.restore();
        
        updateUI();
        updateBossAlert();
    } else if (gameState === 'exploding') {
        // During explosion - just show the explosion animation
        const now = Date.now();
        const explosionDuration = 1500; // 1.5 seconds
        
        // Update screen shake (stronger during explosion)
        if (screenShakeIntensity > 0) {
            screenShakeX = (Math.random() - 0.5) * screenShakeIntensity;
            screenShakeY = (Math.random() - 0.5) * screenShakeIntensity;
            screenShakeIntensity *= 0.95; // Slower decay for explosion
            if (screenShakeIntensity < 0.1) {
                screenShakeIntensity = 0;
                screenShakeX = 0;
                screenShakeY = 0;
            }
        }
        
        // Apply screen shake transform
        ctx.save();
        ctx.translate(screenShakeX, screenShakeY);
        
        // Draw background (lighter so explosion is visible)
        drawSubwayBackground();
        
        // Update and draw particles (explosion)
        updateParticles();
        drawParticles();
        
        // Draw enemies (frozen in place, no flashlight during explosion)
        drawEnemies();
        
        // Check if explosion is done
        if (now - explosionTime >= explosionDuration) {
            gameOver();
        }
        
        // Restore transform
        ctx.restore();
        
        updateBossAlert();
    }
    
    requestAnimationFrame(gameLoop);
}

// Make buyWeapon available globally for onclick
window.buyWeapon = buyWeapon;

// Initialize game when DOM is ready
function initGame() {
    // Make sure canvas is properly sized
    resizeCanvas();
    
    // Initialize player position
    player.x = canvas.width / 2;
    player.y = canvas.height / 2;
    
    // Initialize inventory
    addToInventory('revolver');
    updateInventoryDisplay();
    updateUI();
    
    // Start game loop
    gameLoop();
}

// Wait for DOM to be ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGame);
} else {
    // DOM is already ready
    initGame();
}

