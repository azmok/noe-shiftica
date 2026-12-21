// All coordinates are viewport fractions, top left origin. The final clear area
// is transparent so the actual article (including cross-origin media) shows through.
const fragment = `#version 300 es
precision highp float;
uniform sampler2D oldPage, newPage, glyph;
uniform float t, dark, aspect;
uniform int layers;
uniform vec2 origin;
in vec2 uv;
out vec4 result;
float ramp(float a,float b){return smoothstep(a,b,t);}
float ridge(float x){return 1./(1.+x*x);}
float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
 vec2 p=uv;
 vec3 paper=vec3(1.-dark), text=vec3(.90*dark);
 float portrait=1.-smoothstep(.65,1.23,aspect);
 float rise=ramp(0.,.48), peak=ramp(.46,.91), leave=ramp(1.,1.84);
 float focus=.25+.085*peak-.27*leave;
 float y=p.y-.68;
 float front=mix(origin.x,focus,rise)+.57*y*y+.045*sin(8.*y+t);
 float back=1.30-.855*ramp(1.,1.255)-.67*ramp(1.30,1.96)-.19*y;
 float d=min(p.x-front,back-p.x);
 vec2 radial=(p-origin)*vec2(aspect,1.);
 d=mix((.029+.92*t)-length(radial),d,ramp(.08,.44));
 float body=smoothstep(-.01,.025,d);
 float incoming=ramp(1.02,1.23);
 float edge=mix(p.x-front,back-p.x,incoming);
 float reveal=smoothstep(-.025,.035,p.x-back)*incoming;
 float clear=ramp(1.55,1.99);
 float opacity=(1.-reveal)*(1.-clear);
 if(opacity<.001){result=vec4(0);return;}
 // Bent ray coordinates around the cusp. Stretch contours along the tangent.
 vec2 q=vec2(p.x-focus,y);
 float a=atan(q.y,q.x), radius=length(q);
 float bend=sin(5.*a+9.*radius-3.*t);
 float field=edge+.026*bend+.013*sin(22.*radius-7.*t);
 float slope=ridge(field*13.);
 float grooves=field*53.+2.*sin(27.*field+3.*a)+1.15*sin(47.*p.y+6.*t);
 float fold=sin(grooves+.8*sin(grooves*2.1));
 float power=rise*(1.-clear);
 vec2 shift=power*(vec2(.071,-.059)*slope+body*vec2(.032*bend,.042*sin(5.*p.x+t))+.009*fold*slope);
 vec2 src=mix(p,vec2(.65,.43)+(p-vec2(.65,.43))*.77,body*rise)-shift;
 src+=vec2(.055,.23*(p.x-.5))*body*rise;
 src+=(p-origin)*(-.32*body*(1.-rise));
 vec3 old=texture(oldPage,src).rgb; if(any(lessThan(src,vec2(0)))||any(greaterThan(src,vec2(1))))old=paper;
 vec3 col=mix(old,paper,ramp(.44,.73));
 float windowEdge=back-p.x;
 float title= incoming*(1.-smoothstep(.01,.17,windowEdge)) + ramp(1.25,1.51)*smoothstep(.01,.17,windowEdge);
 vec2 dst=p+shift*.44* smoothstep(0.,.12,windowEdge);
 col=mix(col,texture(newPage,dst).rgb,clamp(title,0.,1.));
 // Independent number plane. Keep the tail in the lens as the title enters.
 float x=.83-.54*ramp(.415,.92)-.92*ramp(1.03,1.34);
 vec2 g=vec2((p.x-x+.19*y+shift.x*.69)/(.65+.29*ramp(1.,1.32)),
 (p.y-.48+.25*(p.x-.65)+shift.y)/(.64-.26*portrait)+.5);
 g.x+=portrait*.16;
 float label=texture(glyph,clamp(g,0.,1.)).a*ramp(.36,.48)*(1.-ramp(1.28,1.48))*(1.-title);
 col=mix(col,text,label);
 // Pigment rolls around the foot of the lens. Warp successive octaves
 // in the moving coordinate system to split the plume into fine filaments.
 vec2 v=vec2(q.x,y*.86);
 float swirl=2.8*exp(-4.*radius)+.64*sin(8.*radius-4.*t);
 v=mat2(cos(swirl),sin(swirl),-sin(swirl),cos(swirl))*v*7.;
 for(int i=1;i<=layers;i++){
   float f=float(i);
   v+=.74/f*sin(v.yx*f+vec2(t,-t)+f);
 }
 float plume=sin(v.x*4.+v.y)+.43*sin(v.y*11.)+.19*sin(v.x*29.);
 float pool=p.y-.81+.16*sin(5.*p.x+t)+.06*plume;
 pool=mix(pool,max(.72*(focus-p.x)+y*.48-.04,y-.64*q.x-.07)+.048*plume,peak);
 pool-=.19*leave+.35*portrait*max(0.,p.x-.2);
 float ink=smoothstep(-.045,.045,pool)*ramp(.13,.62);
 ink=max(ink,(1.-rise)*smoothstep(.48,.8,body)*smoothstep(-.01,.015,p.y-origin.y+.009));
 vec3 blue=mix(vec3(.001,.005,.085),vec3(.015,.14,1.),clamp(.47+.35*plume+.18*dark,0.,1.));
 col=mix(col,blue,ink*(1.-.86*label));
 // Multiple internal reflections, spectral highlights, caustics and trapped air.
 float band=slope*(.55+.45*sin(grooves*1.5));
 float lines=sin(28.*radius+3.*bend+4.*t)+sin(33.*p.x-21.*y+2.*fold);
 float fire=ridge(lines*14.)*.44+ridge(fold*11.)*.65;
 float glass=max(body,slope)*power*(1.-.45*title);
 col=mix(col,vec3(.07,.14,.5),glass*(.14+.74*band)*(1.-label));
 col+=glass*(.10+1.35*max(band,.18))*(fire*vec3(1.,.85,.69)+.38*vec3(ridge(13.*fold-2.),ridge(13.*fold),ridge(13.*fold+2.)));
 col+=vec3(.84,.92,1.)*ridge(d*340.)*.8;
 vec2 grid=p*vec2(aspect,1.)*9.+vec2(0.,t*.64);
 float seed=hash(floor(grid));
 vec2 bubble=fract(grid)-.5;
 float b=length(bubble)-.19*seed*seed;
 col+=power*step(.84,seed)*ridge(b*61.)*(.45+3.3*bubble.y);
 col+=(hash(gl_FragCoord.xy)-.5)*.035*glass;
 result=vec4(clamp(col,0.,1.)*opacity,opacity);
}`

function surface(w: number, h: number) {
    const canvas = document.createElement("canvas")
    canvas.width = w
    canvas.height = h
    return canvas.getContext("2d")!
}

// Measure only visible runs. Range handles line breaks, ruby and mixed font sizes
// without reflowing a copy of the document or reading pixels from remote images.
function capture(root: HTMLElement, w: number, h: number, dark: boolean) {
    const c = surface(w, h)
    c.fillStyle = dark ? "black" : "white"
    c.fillRect(0, 0, w, h)
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    const range = new Range()
    while (walker.nextNode()) {
        const node = walker.currentNode as Text,
            el = node.parentElement!
        if (!node.data.trim() || el.closest("script,style,noscript,svg")) continue
        const rect = el.getBoundingClientRect()
        if (!rect.width || rect.bottom < 0 || rect.top > h) continue
        const s = getComputedStyle(el)
        if (s.visibility !== "visible" || s.opacity === "0") continue
        c.font = [s.fontStyle, s.fontWeight, s.fontSize, s.fontFamily].join(" ")
        c.fillStyle = s.color
        c.textBaseline = "middle"
        let offset = 0
        for (const letter of node.data) {
            range.setStart(node, offset)
            offset += letter.length
            range.setEnd(node, offset)
            const box = range.getBoundingClientRect()
            if (box.width && box.bottom > 0 && box.top < h) c.fillText(letter, box.left, box.top + box.height * 0.5)
        }
    }
    return c.canvas
}

export function liquid(source: HTMLElement, number: string, x: number, y: number, from = "") {
    const w = document.documentElement.clientWidth,
        h = innerHeight
    const dark = document.documentElement.dataset.theme !== "light"
    const canvas = document.createElement("canvas")
    const gl = canvas.getContext("webgl2", { antialias: false, depth: false })
    if (!gl) return null
    const program = gl.createProgram()!
    function shader(type: number, code: string) {
        const s = gl!.createShader(type)!
        gl!.shaderSource(s, code)
        gl!.compileShader(s)
        gl!.attachShader(program, s)
        gl!.deleteShader(s)
    }
    shader(
        gl.VERTEX_SHADER,
        `#version 300 es
 out vec2 uv;
 void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0.,1.);}`,
    )
    shader(gl.FRAGMENT_SHADER, fragment)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program)
        return null
    }
    gl.useProgram(program)
    const uniform = (key: string) => gl.getUniformLocation(program, key)
    const textures = ["oldPage", "newPage", "glyph"].map((name, i) => {
        const tex = gl.createTexture()
        gl.activeTexture(gl.TEXTURE0 + i)
        gl.bindTexture(gl.TEXTURE_2D, tex)
        gl.uniform1i(uniform(name), i)
        for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
        return tex
    })
    function upload(i: number, c: HTMLCanvasElement) {
        gl!.activeTexture(gl!.TEXTURE0 + i)
        gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, c)
        c.width = 0
    }
    upload(0, capture(source, w, h, dark))
    upload(1, surface(1, 1).canvas)
    const c = surface(1200, 700)
    c.font = '900 800px "Inter Tight",sans-serif'
    const m = c.measureText(number)
    c.scale(1150 / m.width, 645 / m.actualBoundingBoxAscent)
    c.fillText(number, 12, m.actualBoundingBoxAscent * 1.03)
    upload(2, c.canvas)
    gl.uniform1f(uniform("dark"), Number(dark))
    gl.uniform1f(uniform("aspect"), w / h)
    gl.uniform2f(uniform("origin"), x / w, y / h)
    const caption = document.createElement("div")
    caption.className = "jw-caption"
    caption.textContent = "Journal / NOE SHIFTICA"
    const pair = document.createElement("span")
    pair.textContent = from ? from + " → " + number : number
    caption.append(pair)
    const time = uniform("t")
    function resize(limit: number) {
        const scale = Math.min(1, Math.sqrt(limit / (w * h)))
        canvas.width = w * scale
        canvas.height = h * scale
        canvas.style.cssText = "width:100%;height:100%;display:block"
        gl!.viewport(0, 0, canvas.width, canvas.height)
    }
    resize(1500000)
    gl.uniform1i(uniform("layers"), 5)
    return {
        canvas,
        caption,
        destination: (el: HTMLElement) => upload(1, capture(el, w, h, dark)),
        draw(ms: number) {
            caption.style.opacity = String(Math.max(0, Math.min(1, (ms - 590) / 140, (1290 - ms) / 180)))
            gl.uniform1f(time, ms / 1000)
            gl.drawArrays(gl.TRIANGLES, 0, 3)
        },
        reduce: (low = false) => {
            resize(low ? 140000 : 450000)
            gl.uniform1i(uniform("layers"), low ? 2 : 3)
        },
        dispose() {
            textures.forEach((tex) => gl.deleteTexture(tex))
            gl.deleteProgram(program)
            gl.getExtension("WEBGL_lose_context")?.loseContext()
            canvas.width = 0
        },
    }
}

// Hold at the full number until the actual destination is measurable.
export function liquidTime(elapsed: number, ready: number | null) {
    return ready === null ? Math.min(1000, elapsed) : elapsed - Math.max(0, ready - 1000)
}
