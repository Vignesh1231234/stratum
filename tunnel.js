const scene = document.querySelector('.scene');
const tunnel = document.querySelector('.sequence');
const canvas = document.querySelector('.tunnel-fx');
const ctx = canvas?.getContext('2d');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let visible = false;
let frame = 0;
let width = 0, height = 0;
let camera = 0, speed = 0, previousCamera = 0, lastTime = 0;
const drops = Array.from({ length: 110 }, (_, i) => ({
    x: Math.sin(i * 71.749) * 7,
    z: 6 + ((i * 71) % 103) * .52,
    phase: ((i * 39) % 103) / 103,
    rate: .47 + ((i * 17) % 21) / 30,
}));
function sizeCanvas() {
    if (!canvas || !ctx || !scene)
        return;
    width = scene.clientWidth;
    height = scene.clientHeight;
    if (!width || !height)
        return;
    const ratio = Math.min(devicePixelRatio || 1, 3840 / width, 2160 / height, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}
function draw(time) {
    frame = 0;
    if (!visible || !ctx || !tunnel || !width || !height || reduce.matches || document.hidden)
        return;
    const delta = lastTime ? Math.min((time - lastTime) / 1000, .045) : .016;
    lastTime = time;
    const depth = tunnel.getBoundingClientRect();
    const progress = Math.max(0, Math.min(1, -depth.top / Math.max(1, depth.height - height)));
    camera += (progress * 108 - camera) * Math.min(1, delta * 10);
    speed += ((camera - previousCamera) / delta - speed) * .12;
    previousCamera = camera;
    const t = time / 1000;
    const aspect = width / height;
    const originX = width * (aspect >= 1 ? .735 : .61) + Math.sin(t * .6) * 3;
    const originY = height * .575 + Math.sin(t * .7) * 2;
    const focal = height * .87;
    function point(x, y, z) {
        const scale = focal / z;
        return [originX + x * scale, originY + y * scale];
    }
    ctx.clearRect(0, 0, width, height);
    const spacing = 5.6;
    for (let k = 13; k >= 0; k--) {
        const z = k * spacing + spacing - camera % spacing;
        if (z < 1.4)
            continue;
        const pulse = .75 + Math.sin((k + camera / spacing) * .78 + t * .9) * .25;
        const alpha = Math.min(.45, 8 / z) * pulse;
        const contour = [[-4.8, 2.5], [-4.8, -2.4], [-3.5, -3.8], [3.5, -3.8], [4.8, -2.4], [4.8, 2.5]];
        ctx.beginPath();
        contour.forEach(([x, y], i) => { const [px, py] = point(x, y, z); if (i === 0)
            ctx.moveTo(px, py);
        else
            ctx.lineTo(px, py); });
        ctx.strokeStyle = 'rgba(255,83,60,' + alpha * .25 + ')';
        ctx.lineWidth = Math.min(17, 45 / z);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,147,115,' + alpha + ')';
        ctx.lineWidth = Math.max(.55, Math.min(2.8, 12 / z));
        ctx.stroke();
        for (const x of [-4.8, 4.8]) {
            const [px, py] = point(x, 2.5, z);
            const [ex, ey] = point(x * .91, 2.5, z * .79);
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(ex, ey);
            ctx.strokeStyle = 'rgba(255,68,37,' + alpha * .8 + ')';
            ctx.lineWidth = Math.max(.5, 24 / z);
            ctx.stroke();
        }
    }
    for (const { x, z: base, phase, rate } of drops) {
        const z = (((base - camera) % 56) + 56) % 56 + 2;
        const fall = (t * rate + phase) % 1;
        const y = -3.6 + fall * 6.1;
        const [px, py] = point(x, y, z);
        if (px < 0 || py < 0 || px > width || py > height)
            continue;
        const light = Math.min(.48, 2 / z);
        const [ex, ey] = point(x, y - .23 - Math.min(1, Math.abs(speed) * .013), z);
        ctx.strokeStyle = 'rgba(235,204,231,' + light + ')';
        ctx.lineWidth = Math.min(1.65, 5 / z);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        if (fall > .94) {
            ctx.beginPath();
            ctx.ellipse(px, py, (fall - .93) * 145 / z + 1, Math.max(.4, 4 / z), 0, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255,145,122,' + light * .7 + ')';
            ctx.stroke();
        }
    }
    frame = requestAnimationFrame(draw);
}
function refresh() {
    if (!visible || reduce.matches || document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
        lastTime = 0;
        ctx?.clearRect(0, 0, width, height);
    }
    else if (!frame)
        frame = requestAnimationFrame(draw);
}
if (scene && canvas && ctx && tunnel) {
    new ResizeObserver(sizeCanvas).observe(scene);
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; refresh(); }).observe(scene);
    document.addEventListener('visibilitychange', refresh);
    reduce.addEventListener('change', refresh);
}
document.addEventListener('click', event => {
    if (reduce.matches || !(event.target instanceof Element))
        return;
    const control = event.target.closest('button:not(:disabled), .button');
    if (!control)
        return;
    const area = control.getBoundingClientRect();
    const x = event instanceof MouseEvent && event.detail ? event.clientX : area.left + area.width / 2;
    const y = event instanceof MouseEvent && event.detail ? event.clientY : area.top + area.height / 2;
    const parent = control.closest('dialog[open]') ?? document.body;
    const burst = document.createElement('span');
    burst.className = 'click-burst';
    burst.style.left = x + 'px';
    burst.style.top = y + 'px';
    burst.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 7; i++) {
        const spark = document.createElement('i');
        spark.style.setProperty('--ray', String(i * 360 / 7) + 'deg');
        burst.append(spark);
    }
    parent.append(burst);
    window.setTimeout(() => burst.remove(), 550);
}, true);
export {};
