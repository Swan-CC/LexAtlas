// Render the equirectangular relief in the same orthographic camera as the
// country outlines. The vector layer also draws a complete earth on its own.
window.drawEarthSurface = function (canvas, refresh) {
  const gl = canvas.getContext("webgl", {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
  });
  if (!gl) return rasterEarth(canvas, refresh);
  const vertex =
    "attribute vec2 position;void main(){gl_Position=vec4(position,0.,1.);}";
  const fragment = `
    precision highp float;
    uniform sampler2D terrain;

    uniform vec2 center;
    uniform float radius;
    uniform vec3 camera;
    void main(){
      vec2 q=(gl_FragCoord.xy-center)/radius;
      float z2=1.-dot(q,q);
      if(z2<=0.) discard;
      float z=sqrt(z2);
      float lat=asin(clamp(q.y*camera.z+z*camera.y,-1.,1.));
      float lon=camera.x+atan(q.x,z*camera.z-q.y*camera.y);
      vec2 uv=vec2(fract(lon/6.2831853+.5),.5-lat/3.14159265);
      float topo=texture2D(terrain,uv).r;
      vec2 dp=vec2(1./2048.,1./1024.);
      float nearNW=texture2D(terrain,uv-dp).r;
      float nearSE=texture2D(terrain,uv+dp).r;
      float ridge=(nearNW-nearSE)*.62;
      float light=dot(vec3(q,z),normalize(vec3(-.66,.53,.52)));
      float shade=mix(.29,1.03,smoothstep(-.67,1.,light));
      float value=clamp(.11+.61*topo+ridge+1.25*(topo-(nearNW+nearSE)*.5),.045,.85);
      gl_FragColor=vec4(vec3(value*shade)*vec3(.98,1.,.98),1.);
    }`;
  function shader(type, source) {
    const obj = gl.createShader(type);
    gl.shaderSource(obj, source);
    gl.compileShader(obj);
    return obj;
  }
  const program = gl.createProgram(),
    vert = shader(gl.VERTEX_SHADER, vertex),
    frag = shader(gl.FRAGMENT_SHADER, fragment);
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  gl.deleteShader(vert);
  gl.deleteShader(frag);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  const buf = gl.createBuffer(),
    tex = gl.createTexture();
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const pos = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const center = gl.getUniformLocation(program, "center"),
    r = gl.getUniformLocation(program, "radius"),
    camera = gl.getUniformLocation(program, "camera");
  const img = new Image();
  let loaded = false,
    disposed = false;
  img.onload = () => {
    if (disposed || gl.isContextLost()) return;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    loaded = true;
    refresh();
  };
  img.src = window.lexReliefImage || "world-relief.webp";
  return {
    draw(width, height, cx, cy, radius, lon, lat) {
      if (!loaded || gl.isContextLost()) return false;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(center, cx, height - cy);
      gl.uniform1f(r, radius);
      const rad = Math.PI / 180;
      gl.uniform3f(camera, lon * rad, Math.sin(lat * rad), Math.cos(lat * rad));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    },
    dispose() {
      disposed = true;
      img.onload = null;
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.deleteTexture(tex);
      gl.deleteBuffer(buf);
      gl.deleteProgram(program);
    },
  };
};

// Use the same longitude/latitude texture on devices without WebGL. Static
// frames are cached by the browser. Raster resolution is capped for dragging.
function rasterEarth(canvas, refresh) {
  const ctx = canvas.getContext("2d"),
    img = new Image();
  if (!ctx) return null;
  let pixels = null,
    frame = null,
    gone = false;
  img.onload = () => {
    if (gone) return;
    const source = document.createElement("canvas");
    source.width = img.naturalWidth;
    source.height = img.naturalHeight;
    const sc = source.getContext("2d", { willReadFrequently: true });
    sc.drawImage(img, 0, 0);
    pixels = sc.getImageData(0, 0, source.width, source.height);
    refresh();
  };
  img.src = window.lexReliefImage || "world-relief.webp";
  return {
    draw(width, height, cx, cy, radius, longitude, latitude) {
      if (!pixels) return false;
      const scale = Math.min(1, 600 / Math.max(width, height)),
        w = Math.max(1, Math.round(width * scale)),
        h = Math.max(1, Math.round(height * scale));
      if (!frame || frame.width !== w || frame.height !== h) {
        canvas.width = w;
        canvas.height = h;
        frame = ctx.createImageData(w, h);
      }
      const src = pixels.data,
        sw = pixels.width,
        sh = pixels.height,
        out = frame.data;
      const r = radius * scale,
        xCenter = cx * scale,
        yCenter = cy * scale,
        phi = (latitude * Math.PI) / 180,
        sin = Math.sin(phi),
        cos = Math.cos(phi);
      const offset = longitude / 360 + 0.5;
      for (let row = 0; row < h; row++) {
        const y = (yCenter - row - 0.5) / r;
        for (let col = 0; col < w; col++) {
          const i = 4 * (row * w + col),
            x = (col + 0.5 - xCenter) / r,
            z2 = 1 - y * y - x * x;
          if (z2 <= 0) {
            out[i + 3] = 0;
            continue;
          }
          const z = Math.sqrt(z2),
            lng = Math.atan2(x, z * cos - y * sin);
          const sx = Math.floor(((offset + lng / (2 * Math.PI) + 1) % 1) * sw),
            sy = Math.min(
              sh - 1,
              Math.max(
                0,
                Math.floor(
                  (0.5 -
                    Math.asin(Math.max(-1, Math.min(1, y * cos + z * sin))) /
                      Math.PI) *
                    sh,
                ),
              ),
            );
          const pixel = (sy * sw + sx) * 4,
            topo = src[pixel] / 255;
          const ridge =
            (src[Math.max(0, pixel - 4)] -
              src[Math.min(src.length - 4, pixel + 4)]) /
            430;
          const lighting = Math.max(
            0,
            Math.min(1, (-0.66 * x + 0.53 * y + 0.52 * z + 0.67) / 1.67),
          );
          const v =
            Math.max(0.045, Math.min(0.85, 0.11 + 0.61 * topo + ridge)) *
            (0.29 + 0.74 * lighting) *
            255;
          out[i] = v * 0.98;
          out[i + 1] = v;
          out[i + 2] = v * 0.98;
          out[i + 3] = 255;
        }
      }
      ctx.putImageData(frame, 0, 0);
      return true;
    },
    dispose() {
      gone = true;
      img.onload = null;
      frame = null;
      pixels = null;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}
