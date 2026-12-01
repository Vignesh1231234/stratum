const hero = document.querySelector('.waterfall-hero');
const art = hero?.querySelector('.hero-art');
const canvas = hero?.querySelector('.waterfall-flow');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fragment = `
precision mediump float;
uniform sampler2D photo;
uniform vec2 viewport, picture, position, drift;
uniform float time;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
float stream(vec2 p,float x,float width,float slant){
  return 1.-smoothstep(.15,1.,abs(p.x-x-p.y*slant)/width);
}
void main(){
  vec2 screen=vec2(gl_FragCoord.x,viewport.y-gl_FragCoord.y)/viewport;
  float scale=max(viewport.x/picture.x,viewport.y/picture.y);
  vec2 crop=viewport/(picture*scale);
  vec2 uv=(screen-.5-drift)/1.035*crop+.5*crop+(1.-crop)*position;
  vec3 base=texture2D(photo,uv).rgb;
  float falls=max(stream(uv,.66,.134,-.19),max(stream(uv,.82,.081,-.08),stream(uv,.95,.083,-.115)));
  falls*=1.-smoothstep(.87,.965,uv.y);
  vec2 motion=vec2(uv.x*165., uv.y*9.-time*4.2);
  float detail=noise(motion)*.63+noise(motion*vec2(1.61,1.4)-vec2(0.,time*1.2))*.37;
  vec2 bend=vec2((detail-.5)*.014,(noise(motion*.7)-.5)*.05)*falls;
  vec3 current=texture2D(photo,uv+bend).rgb;
  float wet=smoothstep(.14,.63,max(current.r,max(current.g,current.b)));
  float highlights=smoothstep(.52,.87,detail)*falls*wet;
  vec3 water=mix(base,current,falls*.95)+vec3(1.,.61,.51)*highlights*.41;
  float spray=noise(vec2(uv.x*35.+time*.38,uv.y*16.-time*.95));
  float mist=smoothstep(.65,.95,spray)*smoothstep(.62,.87,uv.y)*(1.-smoothstep(.9,1.,uv.y))*smoothstep(.34,.66,uv.x);
  gl_FragColor=vec4(water + vec3(.32,.11,.12)*mist,1.);
}
`;
function start() {
    if (!hero || !art || !canvas)
        return;
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!gl)
        return;
    function compile(kind, source) {
        const shader = gl.createShader(kind);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
            return null;
        return shader;
    }
    const vertex = compile(gl.VERTEX_SHADER, 'attribute vec2 point;void main(){gl_Position=vec4(point,0.,1.);}');
    const pixels = compile(gl.FRAGMENT_SHADER, fragment);
    if (!vertex || !pixels)
        return;
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, pixels);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const point = gl.getAttribLocation(program, 'point');
    gl.enableVertexAttribArray(point);
    gl.vertexAttribPointer(point, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const viewport = gl.getUniformLocation(program, 'viewport');
    const picture = gl.getUniformLocation(program, 'picture');
    const position = gl.getUniformLocation(program, 'position');
    const drift = gl.getUniformLocation(program, 'drift');
    const time = gl.getUniformLocation(program, 'time');
    const phone = matchMedia('(max-width:640px)');
    let ready = false, visible = false, id = 0, sw = 0, sh = 0, dx = 0, dy = 0;
    function draw(ms) {
        id = 0;
        if (!visible || document.hidden || reduced.matches || !ready)
            return;
        gl.uniform1f(time, (ms % 120000) / 1000);
        gl.uniform2f(drift, dx, dy);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        canvas.classList.add('is-playing');
        id = requestAnimationFrame(draw);
    }
    function resume() {
        if (!visible || document.hidden || reduced.matches || !ready) {
            cancelAnimationFrame(id);
            id = 0;
            canvas.classList.remove('is-playing');
        }
        else if (!id)
            id = requestAnimationFrame(draw);
    }
    function resize() {
        sw = hero.clientWidth;
        sh = hero.clientHeight;
        if (!sw || !sh)
            return;
        const ratio = Math.min(devicePixelRatio || 1, 1920 / sw, 1080 / sh);
        canvas.width = Math.round(sw * ratio);
        canvas.height = Math.round(sh * ratio);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(viewport, canvas.width, canvas.height);
        gl.uniform2f(position, phone.matches ? .72 : .67, phone.matches ? .44 : .46);
    }
    function load() {
        if (!art.complete || !art.naturalWidth)
            return;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art);
        if (gl.getError() !== gl.NO_ERROR)
            return;
        gl.uniform2f(picture, art.naturalWidth, art.naturalHeight);
        ready = true;
        resume();
    }
    new ResizeObserver(resize).observe(hero);
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; resume(); }).observe(hero);
    hero.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse' || !sw || !sh)
            return;
        const area = hero.getBoundingClientRect();
        dx = (.5 - (event.clientX - area.left) / sw) * 15 / sw;
        dy = (.5 - (event.clientY - area.top) / sh) * 11 / sh;
    }, { passive: true });
    hero.addEventListener('pointerleave', () => { dx = 0; dy = 0; });
    canvas.addEventListener('webglcontextlost', () => { ready = false; resume(); });
    art.addEventListener('load', load);
    document.addEventListener('visibilitychange', resume);
    reduced.addEventListener('change', resume);
    resize();
    load();
}
start();
export {};
