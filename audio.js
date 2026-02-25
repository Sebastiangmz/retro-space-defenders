// ============================================================================
// GALAXY DEFENDERS - Audio System (Web Audio API)
// ============================================================================
// Fully synthesized retro sounds - no external audio files needed.
// Chiptune background music with procedurally generated loop.
// ============================================================================

'use strict';

class AudioManager {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.bgmGain = null;
        this.sfxGain = null;
        this.muted = false;
        this.initialized = false;
        this.bgmPlaying = false;
        this.bgmNodes = [];
        this.bgmInterval = null;

        // Volumes
        this.masterVolume = 0.5;
        this.sfxVolume = 0.7;
        this.bgmVolume = 0.25;

        // Register singleton
        AudioManager.instance = this;
    }

    // Initialize AudioContext on first user gesture
    init() {
        if (this.initialized) return;
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = this.masterVolume;
            this.masterGain.connect(this.ctx.destination);

            this.sfxGain = this.ctx.createGain();
            this.sfxGain.gain.value = this.sfxVolume;
            this.sfxGain.connect(this.masterGain);

            this.bgmGain = this.ctx.createGain();
            this.bgmGain.gain.value = this.bgmVolume;
            this.bgmGain.connect(this.masterGain);

            this.initialized = true;
        } catch (e) {
            console.warn('AudioManager: Web Audio API not available', e);
        }
    }

    _ensureContext() {
        if (!this.initialized) this.init();
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    // -----------------------------------------------------------------------
    // PUBLIC API (called by game.js)
    // -----------------------------------------------------------------------

    play(soundName) {
        this._ensureContext();
        if (!this.ctx || this.muted) return;

        switch (soundName) {
            case 'shoot':        this._playShoot(); break;
            case 'enemyExplode': this._playEnemyExplode(); break;
            case 'enemyHit':     this._playEnemyHit(); break;
            case 'playerHit':    this._playPlayerHit(); break;
            case 'powerUp':      this._playPowerUp(); break;
            case 'bomb':         this._playBomb(); break;
            case 'shieldHit':    this._playShieldHit(); break;
            case 'bossExplosion':this._playBossExplosion(); break;
            case 'gameStart':    this._playGameStart(); break;
            case 'gameOver':     this._playGameOver(); break;
            case 'menuSelect':   this._playMenuSelect(); break;
            case 'waveStart':    this._playWaveStart(); break;
        }
    }

    toggleMute() {
        this._ensureContext();
        this.muted = !this.muted;
        if (this.masterGain) {
            this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;
        }
        const icon = document.getElementById('audio-icon');
        if (icon) {
            icon.textContent = this.muted ? '\u{1F507}' : '\u{1F50A}';
        }
    }

    startBGM() {
        this._ensureContext();
        if (!this.ctx || this.bgmPlaying) return;
        this.bgmPlaying = true;
        this._loopBGM();
    }

    stopBGM() {
        this.bgmPlaying = false;
        if (this.bgmInterval) {
            clearTimeout(this.bgmInterval);
            this.bgmInterval = null;
        }
        this.bgmNodes.forEach(n => {
            try { n.stop(); } catch (e) { /* already stopped */ }
        });
        this.bgmNodes = [];
    }

    // -----------------------------------------------------------------------
    // NOISE GENERATOR HELPER
    // -----------------------------------------------------------------------
    _createNoise(duration) {
        const sampleRate = this.ctx.sampleRate;
        const length = sampleRate * duration;
        const buffer = this.ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        const node = this.ctx.createBufferSource();
        node.buffer = buffer;
        return node;
    }

    // -----------------------------------------------------------------------
    // SOUND EFFECTS
    // -----------------------------------------------------------------------

    // Shoot: short high-pitched "pew" - quick frequency sweep down
    _playShoot() {
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'square';
        osc.frequency.setValueAtTime(1200, t);
        osc.frequency.exponentialRampToValueAtTime(400, t + 0.06);

        gain.gain.setValueAtTime(0.2, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.08);
    }

    // Enemy Explode: noise burst with descending tone
    _playEnemyExplode() {
        const t = this.ctx.currentTime;

        // Noise component
        const noise = this._createNoise(0.2);
        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(0.25, t);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

        const noiseFilter = this.ctx.createBiquadFilter();
        noiseFilter.type = 'lowpass';
        noiseFilter.frequency.setValueAtTime(3000, t);
        noiseFilter.frequency.exponentialRampToValueAtTime(200, t + 0.2);

        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(this.sfxGain);
        noise.start(t);
        noise.stop(t + 0.2);

        // Tonal component - descending
        const osc = this.ctx.createOscillator();
        const oscGain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(300, t);
        osc.frequency.exponentialRampToValueAtTime(50, t + 0.18);
        oscGain.gain.setValueAtTime(0.15, t);
        oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

        osc.connect(oscGain);
        oscGain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.2);
    }

    // Enemy Hit: short metallic click
    _playEnemyHit() {
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'square';
        osc.frequency.setValueAtTime(800, t);
        osc.frequency.exponentialRampToValueAtTime(300, t + 0.04);

        gain.gain.setValueAtTime(0.15, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);

        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.05);
    }

    // Player Hit: heavy impact with low rumble
    _playPlayerHit() {
        const t = this.ctx.currentTime;

        // Impact noise
        const noise = this._createNoise(0.3);
        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(0.3, t);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(800, t);
        filter.frequency.exponentialRampToValueAtTime(100, t + 0.3);

        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(this.sfxGain);
        noise.start(t);
        noise.stop(t + 0.3);

        // Low tone
        const osc = this.ctx.createOscillator();
        const oscGain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, t);
        osc.frequency.exponentialRampToValueAtTime(30, t + 0.25);
        oscGain.gain.setValueAtTime(0.2, t);
        oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);

        osc.connect(oscGain);
        oscGain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.3);
    }

    // PowerUp: ascending arpeggio (C-E-G-C')
    _playPowerUp() {
        const t = this.ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.5]; // C5-E5-G5-C6
        const noteLen = 0.07;

        notes.forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'square';
            osc.frequency.value = freq;

            const start = t + i * noteLen;
            gain.gain.setValueAtTime(0, start);
            gain.gain.linearRampToValueAtTime(0.2, start + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.001, start + noteLen + 0.05);

            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(start);
            osc.stop(start + noteLen + 0.05);
        });
    }

    // Bomb: massive explosion - layered noise and low sweep
    _playBomb() {
        const t = this.ctx.currentTime;

        // Big noise burst
        const noise = this._createNoise(0.6);
        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(0.35, t);
        noiseGain.gain.setValueAtTime(0.4, t + 0.05);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(5000, t);
        filter.frequency.exponentialRampToValueAtTime(80, t + 0.5);

        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(this.sfxGain);
        noise.start(t);
        noise.stop(t + 0.6);

        // Sub bass rumble
        const osc = this.ctx.createOscillator();
        const oscGain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(80, t);
        osc.frequency.exponentialRampToValueAtTime(20, t + 0.5);
        oscGain.gain.setValueAtTime(0.3, t);
        oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);

        osc.connect(oscGain);
        oscGain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.6);

        // Crackle overtone
        const osc2 = this.ctx.createOscillator();
        const osc2Gain = this.ctx.createGain();
        osc2.type = 'sawtooth';
        osc2.frequency.setValueAtTime(200, t);
        osc2.frequency.exponentialRampToValueAtTime(40, t + 0.4);
        osc2Gain.gain.setValueAtTime(0.15, t);
        osc2Gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);

        osc2.connect(osc2Gain);
        osc2Gain.connect(this.sfxGain);
        osc2.start(t);
        osc2.stop(t + 0.5);
    }

    // Shield Hit: metallic ping / deflection sound
    _playShieldHit() {
        const t = this.ctx.currentTime;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(2000, t);
        osc.frequency.exponentialRampToValueAtTime(800, t + 0.1);

        gain.gain.setValueAtTime(0.2, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.15);

        // High harmonic
        const osc2 = this.ctx.createOscillator();
        const gain2 = this.ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(4000, t);
        osc2.frequency.exponentialRampToValueAtTime(1500, t + 0.08);
        gain2.gain.setValueAtTime(0.1, t);
        gain2.gain.exponentialRampToValueAtTime(0.001, t + 0.1);

        osc2.connect(gain2);
        gain2.connect(this.sfxGain);
        osc2.start(t);
        osc2.stop(t + 0.1);
    }

    // Boss Explosion: long dramatic explosion
    _playBossExplosion() {
        const t = this.ctx.currentTime;

        // Multiple noise layers at different times
        for (let i = 0; i < 3; i++) {
            const offset = i * 0.15;
            const noise = this._createNoise(0.6);
            const noiseGain = this.ctx.createGain();
            noiseGain.gain.setValueAtTime(0.001, t + offset);
            noiseGain.gain.linearRampToValueAtTime(0.3, t + offset + 0.02);
            noiseGain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.5);

            const filter = this.ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.value = 300 + i * 400;
            filter.Q.value = 1;

            noise.connect(filter);
            filter.connect(noiseGain);
            noiseGain.connect(this.sfxGain);
            noise.start(t + offset);
            noise.stop(t + offset + 0.5);
        }

        // Deep rumble
        const osc = this.ctx.createOscillator();
        const oscGain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(100, t);
        osc.frequency.exponentialRampToValueAtTime(15, t + 0.8);
        oscGain.gain.setValueAtTime(0.25, t);
        oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.8);

        osc.connect(oscGain);
        oscGain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.8);
    }

    // Game Start: short fanfare - ascending C major arpeggio
    _playGameStart() {
        const t = this.ctx.currentTime;
        const notes = [261.63, 329.63, 392.00, 523.25, 659.25]; // C4-E4-G4-C5-E5
        const noteLen = 0.1;

        notes.forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'square';
            osc.frequency.value = freq;

            const start = t + i * noteLen;
            gain.gain.setValueAtTime(0, start);
            gain.gain.linearRampToValueAtTime(0.18, start + 0.01);
            gain.gain.setValueAtTime(0.18, start + noteLen * 0.6);
            gain.gain.exponentialRampToValueAtTime(0.001, start + noteLen + 0.1);

            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(start);
            osc.stop(start + noteLen + 0.1);
        });
    }

    // Game Over: sad descending tones
    _playGameOver() {
        const t = this.ctx.currentTime;
        const notes = [392.00, 349.23, 293.66, 261.63, 196.00]; // G4-F4-D4-C4-G3
        const noteLen = 0.25;

        notes.forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.value = freq;

            const start = t + i * noteLen;
            gain.gain.setValueAtTime(0, start);
            gain.gain.linearRampToValueAtTime(0.2, start + 0.02);
            gain.gain.setValueAtTime(0.2, start + noteLen * 0.5);
            gain.gain.exponentialRampToValueAtTime(0.001, start + noteLen + 0.15);

            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(start);
            osc.stop(start + noteLen + 0.15);
        });

        // Sub-bass undertone
        const sub = this.ctx.createOscillator();
        const subGain = this.ctx.createGain();
        sub.type = 'sine';
        sub.frequency.value = 65.41; // C2
        subGain.gain.setValueAtTime(0.1, t);
        subGain.gain.exponentialRampToValueAtTime(0.001, t + notes.length * noteLen);
        sub.connect(subGain);
        subGain.connect(this.sfxGain);
        sub.start(t);
        sub.stop(t + notes.length * noteLen + 0.2);
    }

    // Menu Select: quick UI blip
    _playMenuSelect() {
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'square';
        osc.frequency.setValueAtTime(800, t);
        osc.frequency.setValueAtTime(1200, t + 0.03);

        gain.gain.setValueAtTime(0.15, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);

        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.07);
    }

    // Wave Start: alert tone - two-note ascending
    _playWaveStart() {
        const t = this.ctx.currentTime;
        const notes = [440, 660, 440, 880]; // A4-E5-A4-A5

        notes.forEach((freq, i) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'square';
            osc.frequency.value = freq;

            const start = t + i * 0.1;
            gain.gain.setValueAtTime(0.15, start);
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.09);

            osc.connect(gain);
            gain.connect(this.sfxGain);
            osc.start(start);
            osc.stop(start + 0.1);
        });
    }

    // -----------------------------------------------------------------------
    // BACKGROUND MUSIC - Procedural chiptune loop
    // -----------------------------------------------------------------------

    _loopBGM() {
        if (!this.bgmPlaying || !this.ctx) return;

        // Simple chiptune pattern
        // Bass line (C minor pentatonic): C-Eb-F-G-Bb
        const bassNotes = [
            65.41, 65.41, 77.78, 77.78,  // C2, C2, Eb2, Eb2
            87.31, 87.31, 98.00, 98.00,   // F2, F2, G2, G2
            65.41, 65.41, 116.54, 116.54, // C2, C2, Bb2, Bb2
            98.00, 98.00, 87.31, 77.78,   // G2, G2, F2, Eb2
        ];

        // Lead melody pattern
        const melodyNotes = [
            523.25, 0, 622.25, 0,         // C5, rest, Eb5, rest
            698.46, 783.99, 622.25, 0,     // F5, G5, Eb5, rest
            523.25, 0, 932.33, 0,          // C5, rest, Bb5, rest
            783.99, 698.46, 622.25, 523.25,// G5, F5, Eb5, C5
        ];

        // Arp pattern (chord tones)
        const arpNotes = [
            261.63, 311.13, 392.00, 311.13,  // C4-Eb4-G4-Eb4
            349.23, 415.30, 523.25, 415.30,  // F4-Ab4-C5-Ab4
            261.63, 311.13, 466.16, 311.13,  // C4-Eb4-Bb4-Eb4
            392.00, 349.23, 311.13, 261.63,  // G4-F4-Eb4-C4
        ];

        const tempo = 140; // BPM
        const sixteenth = 60 / tempo / 4; // duration of one 16th note
        const patternLen = bassNotes.length;
        const totalDuration = patternLen * sixteenth;
        const t = this.ctx.currentTime + 0.05;

        // Bass line (square wave, low volume)
        for (let i = 0; i < patternLen; i++) {
            const freq = bassNotes[i];
            if (freq === 0) continue;

            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'square';
            osc.frequency.value = freq;

            const noteStart = t + i * sixteenth;
            const noteEnd = noteStart + sixteenth * 0.8;
            gain.gain.setValueAtTime(0, noteStart);
            gain.gain.linearRampToValueAtTime(0.12, noteStart + 0.005);
            gain.gain.setValueAtTime(0.12, noteEnd - 0.01);
            gain.gain.linearRampToValueAtTime(0, noteEnd);

            osc.connect(gain);
            gain.connect(this.bgmGain);
            osc.start(noteStart);
            osc.stop(noteEnd + 0.01);
            this.bgmNodes.push(osc);
        }

        // Lead melody (triangle wave)
        for (let i = 0; i < patternLen; i++) {
            const freq = melodyNotes[i];
            if (freq === 0) continue;

            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.value = freq;

            const noteStart = t + i * sixteenth;
            const noteEnd = noteStart + sixteenth * 0.7;
            gain.gain.setValueAtTime(0, noteStart);
            gain.gain.linearRampToValueAtTime(0.08, noteStart + 0.005);
            gain.gain.setValueAtTime(0.08, noteEnd - 0.01);
            gain.gain.linearRampToValueAtTime(0, noteEnd);

            osc.connect(gain);
            gain.connect(this.bgmGain);
            osc.start(noteStart);
            osc.stop(noteEnd + 0.01);
            this.bgmNodes.push(osc);
        }

        // Arpeggio (pulse / square, quiet)
        for (let i = 0; i < patternLen; i++) {
            const freq = arpNotes[i];
            if (freq === 0) continue;

            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'square';
            osc.frequency.value = freq;

            const noteStart = t + i * sixteenth;
            const noteEnd = noteStart + sixteenth * 0.5;
            gain.gain.setValueAtTime(0, noteStart);
            gain.gain.linearRampToValueAtTime(0.04, noteStart + 0.003);
            gain.gain.setValueAtTime(0.04, noteEnd - 0.005);
            gain.gain.linearRampToValueAtTime(0, noteEnd);

            osc.connect(gain);
            gain.connect(this.bgmGain);
            osc.start(noteStart);
            osc.stop(noteEnd + 0.01);
            this.bgmNodes.push(osc);
        }

        // Hi-hat noise rhythm (every other 16th note)
        for (let i = 0; i < patternLen; i += 2) {
            const noise = this._createNoise(sixteenth * 0.3);
            const gain = this.ctx.createGain();
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'highpass';
            filter.frequency.value = 8000;

            const noteStart = t + i * sixteenth;
            gain.gain.setValueAtTime(0.03, noteStart);
            gain.gain.exponentialRampToValueAtTime(0.001, noteStart + sixteenth * 0.2);

            noise.connect(filter);
            filter.connect(gain);
            gain.connect(this.bgmGain);
            noise.start(noteStart);
            noise.stop(noteStart + sixteenth * 0.3);
            this.bgmNodes.push(noise);
        }

        // Clean up expired nodes periodically
        this.bgmNodes = this.bgmNodes.slice(-100);

        // Schedule next loop iteration
        this.bgmInterval = setTimeout(() => {
            this._loopBGM();
        }, totalDuration * 1000 - 50); // slight overlap to prevent gaps
    }
}

// Create singleton instance
const audioManager = new AudioManager();

// Auto-init on first user interaction
document.addEventListener('click', () => audioManager.init(), { once: true });
document.addEventListener('keydown', () => audioManager.init(), { once: true });
document.addEventListener('touchstart', () => audioManager.init(), { once: true });
