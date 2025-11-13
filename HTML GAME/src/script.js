// Configuración principal de Phaser
var config = {
    type: Phaser.AUTO,
    width: 640,
    height: 480,
    parent: 'game-container',
    physics: {
        default: 'arcade',
        arcade: { gravity: { y: 500 }, debug: false }
    },
    scene: { preload, create, update }
};

var player, platforms, cursors, rocks, star, winText;
var startPosition = { x: 100, y: 400 };
var gameOver = false;

// Variables globales para música y efectos
var bgMusic, gameplayMusic, winSound, loseSound;

// Crea el juego con la configuración dada y lo expone globalmente
window.game = new Phaser.Game(config);

function preload() {
    this.load.image('sky', 'assets/sky.png');
    this.load.image('mountain', 'assets/mountain.png');
    this.load.image('suelo', 'assets/suelo.png');
    this.load.image('rock', 'assets/Rock2.png');
    this.load.image('star', 'assets/star.png');
    this.load.spritesheet('Finn', 'assets/FinnSprite.png', { frameWidth: 32, frameHeight: 32 });
    this.load.audio('adventure', 'assets/sound/adventuretime.mp3'); // Música pantalla inicio
    this.load.audio('gameplay', 'assets/sound/gameplay.mp3');       // Música gameplay
    this.load.audio('ggs', 'assets/sound/ggs.mp3');                 // Sonido victoria
    this.load.audio('goodbyefinn', 'assets/sound/goodbyefinn.mp3'); // Sonido derrota
}

window.addEventListener('DOMContentLoaded', function() {
    // Reproduce adventuretime.mp3 en la pantalla de inicio
    let adventureAudio = new Audio('assets/sound/adventuretime.mp3');
    adventureAudio.loop = true;
    adventureAudio.volume = 0.5;
    window._adventureAudio = adventureAudio;
    adventureAudio.play();

    // Cuando se le da a jugar, detén adventuretime y deja que Phaser maneje el resto
    document.getElementById('btn-jugar').onclick = function() {
        if (window._adventureAudio) {
            window._adventureAudio.pause();
            window._adventureAudio.currentTime = 0;
        }
        document.getElementById('inicio').style.display = 'none';
        document.getElementById('botones-juego').style.display = 'flex';
        cargarJuego();
    };
});

function create() {
    // Oculta el botón de reiniciar al iniciar el nivel
    if (document.getElementById('btn-reiniciar')) {
        document.getElementById('btn-reiniciar').style.display = 'none';
    }

    // Fondo y montaña
    this.add.image(0, 0, 'sky').setOrigin(0, 0).setDisplaySize(640, 480);
    this.add.image(0, 160, 'mountain').setOrigin(0, 0).setDisplaySize(640, 240);

    // Plataformas estáticas (ajustadas para que sean alcanzables y visibles)
    platforms = this.physics.add.staticGroup();

    // Suelo principal (hitbox más delgada)
    let suelo = platforms.create(320, 438, 'suelo').setDisplaySize(640, 32);
    suelo.body.setSize(640, 16).setOffset(0, 16); // Hitbox más baja y delgada
    suelo.refreshBody();

    // Plataforma 1
    let plat1 = platforms.create(160, 350, 'suelo').setDisplaySize(90, 24);
    plat1.body.setSize(90, 10).setOffset(0, 14); // Hitbox más delgada
    plat1.refreshBody();

    // Plataforma 2
    let plat2 = platforms.create(270, 270, 'suelo').setDisplaySize(90, 24);
    plat2.body.setSize(90, 10).setOffset(0, 14);
    plat2.refreshBody();

    // Plataforma 3
    let plat3 = platforms.create(420, 190, 'suelo').setDisplaySize(90, 24);
    plat3.body.setSize(90, 10).setOffset(0, 14);
    plat3.refreshBody();

    // Plataforma 4
    let plat4 = platforms.create(480, 130, 'suelo').setDisplaySize(60, 18);
    plat4.body.setSize(60, 8).setOffset(0, 10);
    plat4.refreshBody();

    // Rocas dinámicas (obstáculos que caen y rebotan)
    rocks = this.physics.add.group();
    for (let i = 0; i < 5; i++) {
        let rock = rocks.create(160 + i * 100, 0, 'rock');
        rock.setBounce(1);
        rock.setCollideWorldBounds(true);
        rock.setVelocity(Phaser.Math.Between(-200, 200), 20);
    }

    // Jugador Finn: aparece encima de la primera plataforma (160, 320)
    player = this.physics.add.sprite(160, 320, 'Finn');
    player.setBounce(0.1).setCollideWorldBounds(true);

    // Estrella (meta): aparece encima de la última plataforma (480, 100)
    star = this.physics.add.sprite(480, 100, 'star');
    star.setBounceY(Phaser.Math.FloatBetween(0.2, 0.4));
    star.body.allowGravity = false;
    // Minimiza la hitbox de la estrella
    star.body.setSize(star.width * 0.6, star.height * 0.6).setOffset(star.width * 0.2, star.height * 0.2);

    // Animaciones del jugador usando frames del spritesheet
    this.anims.create({
        key: 'idle',
        frames: this.anims.generateFrameNumbers('Finn', { start: 0, end: 3 }),
        frameRate: 6,
        repeat: -1
    });
    this.anims.create({
        key: 'run',
        frames: this.anims.generateFrameNumbers('Finn', { start: 4, end: 9 }),
        frameRate: 12,
        repeat: -1
    });
    this.anims.create({
        key: 'jump',
        frames: this.anims.generateFrameNumbers('Finn', { start: 10, end: 11 }),
        frameRate: 8,
        repeat: -1
    });
    this.anims.create({
        key: 'fall',
        frames: this.anims.generateFrameNumbers('Finn', { start: 12, end: 13 }),
        frameRate: 8,
        repeat: -1
    });

    // Colisiones
    this.physics.add.collider(player, platforms);
    this.physics.add.collider(rocks, platforms);
    this.physics.add.collider(star, platforms);

    // Detección de contacto (overlap)
    this.physics.add.overlap(player, rocks, hitRock, null, this);
    this.physics.add.overlap(player, star, reachStar, null, this);

    // Controles del teclado: flechas (¡IMPORTANTE! crear aquí para que funcionen tras reinicio)
    cursors = this.input.keyboard.createCursorKeys();

    // Texto para mostrar mensajes (victoria/derrota)
    winText = this.add.text(320, 240, '', {
        fontSize: '24px',
        fill: '#fff',
        backgroundColor: '#000a',
        padding: 10
    })
    .setOrigin(0.5)
    .setDepth(10)
    .setVisible(false);

    // Asegura que gameOver esté en false al reiniciar
    gameOver = false;

    // Inicia la música de gameplay solo si no está sonando
    if (!gameplayMusic) {
        gameplayMusic = this.sound.add('gameplay', { loop: true, volume: 0.5 });
        gameplayMusic.play();
    }
    // Precarga los sonidos de victoria y derrota
    winSound = this.sound.add('ggs', { volume: 1 });
    loseSound = this.sound.add('goodbyefinn', { volume: 1 });
}

function update() {
    if (gameOver) return;  // No actualizar si el juego terminó
    if (!cursors) return;   // Esperar controles si no están listos

    // Movimiento horizontal
    if (cursors.left.isDown) {
        player.setVelocityX(-120);  // Mover a la izquierda
        player.setFlipX(true);      // Voltear sprite para mirar a la izquierda
        if (player.body.touching.down) player.anims.play('run', true); // Animar correr si está en suelo
    } else if (cursors.right.isDown) {
        player.setVelocityX(120);   // Mover a la derecha
        player.setFlipX(false);     // Sprite normal
        if (player.body.touching.down) player.anims.play('run', true);
    } else {
        player.setVelocityX(0);     // Parar horizontalmente
        if (player.body.touching.down) player.anims.play('idle', true); // Animación quieto si está en suelo
    }

    // Salto (aumentado)
    if (cursors.up.isDown && player.body.touching.down) {
        player.setVelocityY(-320);  // Saltar más alto
        player.anims.play('jump', true);
    }

    // Animaciones para salto y caída
    if (!player.body.touching.down) {            // Si está en el aire
        if (player.body.velocity.y < 0)           // Subiendo
            player.anims.play('jump', true);
        else if (player.body.velocity.y > 0)      // Bajando
            player.anims.play('fall', true);
    }
}

// Función llamada al tocar una roca (perder)
function hitRock(player, rock) {
    player.setTint(0xff0000);
    player.anims.stop();
    this.physics.pause();
    gameOver = true;
    winText.setText('¡Perdiste!').setVisible(true);

    // Detiene la música de gameplay y reproduce el sonido de derrota
    if (gameplayMusic && gameplayMusic.isPlaying) {
        gameplayMusic.stop();
        gameplayMusic = null;
    }
    if (loseSound) loseSound.play();

    // Muestra el botón de reiniciar solo al perder
    if (document.getElementById('btn-reiniciar')) {
        document.getElementById('btn-reiniciar').style.display = 'inline-block';
    }
}

// Función llamada al tocar la estrella (ganar)
function reachStar(player, star) {
    player.setTint(0x00ff00);
    player.anims.stop();
    this.physics.pause();
    gameOver = true;
    winText.setText('¡Ganaste!').setVisible(true);

    // Detiene la música de gameplay y reproduce el sonido de victoria
    if (gameplayMusic && gameplayMusic.isPlaying) {
        gameplayMusic.stop();
        gameplayMusic = null;
    }
    if (winSound) winSound.play();

    // Muestra el botón de reiniciar solo al ganar
    if (document.getElementById('btn-reiniciar')) {
        document.getElementById('btn-reiniciar').style.display = 'inline-block';
    }
}

// Función para reiniciar el nivel (llamada desde el botón)
function reiniciarNivel() {
    // Detener música de victoria o derrota si están sonando
    if (winSound && winSound.isPlaying) {
        winSound.stop();
    }
    if (loseSound && loseSound.isPlaying) {
        loseSound.stop();
    }

    // Detener música de gameplay en caso de que esté sonando aún
    if (gameplayMusic && gameplayMusic.isPlaying) {
        gameplayMusic.stop();
        gameplayMusic = null; // Deja que se recargue al iniciar la escena
    }

        // Detiene todos los sonidos de manera global
        if (window.game && window.game.sound) {
            Phaser.Sound.BaseSoundManager.prototype.stopAll.call(window.game.sound);
        }
    
        // También puedes limpiar referencias si lo deseas
        winSound = null;
        loseSound = null;
        gameplayMusic = null;
    
        // Reiniciar la escena
        if (window.game && window.game.scene && window.game.scene.scenes[0]) {
            window.game.scene.scenes[0].scene.restart();
        } else {
            location.reload();
        }
    }


    