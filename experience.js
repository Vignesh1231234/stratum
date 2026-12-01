"use strict";
const motionAllowed = matchMedia('(prefers-reduced-motion: no-preference)');
const director = document.querySelector('.sequence');
const stages = Array.from(document.querySelectorAll('[data-stage]'));
const meter = document.querySelector('.chapter-progress');
const depthSections = Array.from(document.querySelectorAll('[data-depth]'));
let scheduled = false;
let active = -1;
function paint() {
    scheduled = false;
    if (meter) {
        const page = document.documentElement;
        const fraction = page.scrollTop / Math.max(1, page.scrollHeight - page.clientHeight);
        meter.style.setProperty('--read', String(fraction));
    }
    if (!motionAllowed.matches) {
        director?.style.removeProperty('--travel');
        depthSections.forEach(section => section.style.removeProperty('--shift'));
        return;
    }
    if (director) {
        const bounds = director.getBoundingClientRect();
        const progress = Math.min(1, Math.max(0, -bounds.top / Math.max(1, bounds.height - innerHeight)));
        const index = Math.min(stages.length - 1, Math.floor(progress * stages.length));
        director.style.setProperty('--travel', progress.toFixed(4));
        if (index !== active) {
            stages.forEach((stage, i) => stage.classList.toggle('is-active', i === index));
            active = index;
        }
    }
    for (const section of depthSections) {
        const bounds = section.getBoundingClientRect();
        if (bounds.bottom < 0 || bounds.top > innerHeight)
            continue;
        const shift = ((innerHeight / 2) - (bounds.top + bounds.height / 2)) / innerHeight;
        section.style.setProperty('--shift', Math.max(-1, Math.min(1, shift)).toFixed(4));
    }
}
function schedule() {
    if (scheduled)
        return;
    scheduled = true;
    requestAnimationFrame(paint);
}
addEventListener('scroll', schedule, { passive: true });
addEventListener('resize', schedule, { passive: true });
motionAllowed.addEventListener('change', schedule);
schedule();
const sound = document.querySelector('#sound');
const soundText = sound?.querySelector('span');
const preferenceKey = 'stratum-sound-v2';
const chords = [[45, 52, 55, 64], [41, 48, 55, 60], [48, 55, 62, 64], [43, 50, 57, 62]];
const patterns = [[72, 69, 67], [67, 64, 60], [76, 74, 67], [74, 69, 62]];
let context;
let master;
let clock;
let nextChord = 0;
let phrase = 0;
let running = false;
let optedOut = false;
let tryAgain = true;
try {
    optedOut = localStorage.getItem(preferenceKey) === 'off';
}
catch { /* This visit still works. */ }
function tone(midi, start, length, level, kind) {
    if (!context || !master)
        return;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = kind;
    oscillator.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(level, start + Math.min(1.35, length * .22));
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(envelope).connect(master);
    oscillator.start(start);
    oscillator.stop(start + length + .04);
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
}
function queueMusic() {
    if (!context)
        return;
    if (nextChord < context.currentTime - 1)
        nextChord = context.currentTime + .1;
    while (nextChord < context.currentTime + 1.6) {
        const idx = phrase % chords.length;
        chords[idx].forEach((note, i) => tone(note, nextChord + i * .08, 7.5, i === 0 ? .21 : .083, i === 0 ? 'sine' : 'triangle'));
        patterns[idx].forEach((note, i) => {
            const start = nextChord + 1.7 + i * 1.06;
            tone(note, start, 2.45, .092, 'sine');
            tone(note, start + .35, 2.2, .025, 'sine');
        });
        phrase += 1;
        nextChord += 6.4;
    }
}
function showSound() {
    sound?.setAttribute('aria-pressed', String(running));
    if (soundText)
        soundText.textContent = running ? 'Sound on' : 'Sound off';
}
async function startSound() {
    if (running || !sound)
        return;
    try {
        if (!context) {
            context = new AudioContext();
            master = context.createGain();
            master.gain.value = 0;
            const soften = context.createBiquadFilter();
            soften.type = 'lowpass';
            soften.frequency.value = 1350;
            master.connect(soften).connect(context.destination);
        }
        await context.resume();
        if (context.state !== 'running' || running)
            return;
        running = true;
        tryAgain = false;
        const now = context.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setTargetAtTime(.22, now, .5);
        nextChord = now + .12;
        queueMusic();
        clock = window.setInterval(queueMusic, 700);
        showSound();
    }
    catch { /* Browser policy can require the dedicated sound button. */ }
}
function stopSound() {
    running = false;
    if (clock !== undefined)
        clearInterval(clock);
    if (context && master) {
        const now = context.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setTargetAtTime(0, now, .11);
    }
    showSound();
}
sound?.addEventListener('click', () => {
    optedOut = running;
    try {
        localStorage.setItem(preferenceKey, optedOut ? 'off' : 'on');
    }
    catch { /* In-memory preference remains active. */ }
    if (running)
        stopSound();
    else
        void startSound();
});
function startOnGesture(event) {
    if (!tryAgain || optedOut || event.target?.closest('#sound'))
        return;
    if (event instanceof KeyboardEvent && !['Enter', ' ', 'ArrowDown', 'PageDown'].includes(event.key))
        return;
    void startSound();
}
document.addEventListener('pointerup', startOnGesture, { passive: true });
document.addEventListener('keydown', startOnGesture);
