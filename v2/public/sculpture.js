// A swept trefoil and two satellites. All geometry is local to the homepage.
(function startSculpture() {
  const button = document.querySelector(".sculpture");
  const canvas = button.querySelector("canvas");
  const home = button.closest(".home");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  if (motion.matches) {
    button.disabled = true;
    motion.addEventListener("change", startSculpture, { once: true });
    return;
  }
  const gl = canvas.getContext("webgl", {
    antialias: true,
    alpha: true,
    powerPreference: "low-power",
  });
  const fallback = () => {
    button.disabled = true;
    button.classList.remove("live");
    button.setAttribute("aria-hidden", "true");
  };
  if (!gl) return fallback();

  const vertex = `
    attribute vec3 position, normal;
    attribute float occlusion;
    uniform mat3 rotation;
    uniform vec3 shift;
    uniform float radius;
    varying vec3 N, P;
    varying float shade;
    void main() {
      N = rotation * normal;
      P = rotation * position * radius + shift;
      shade = occlusion;
      gl_Position = vec4(P.xy / 4.86, -P.z * 0.125, 1.);
    }`;
  const fragment = `
    precision highp float;
    varying vec3 N, P;
    varying float shade;
    uniform float metal;
    // Reflections of the overhead softbox, side strips and studio floor.
    vec3 studio(vec3 r) {
      float y = r.y + r.x * .135;
      vec3 light = mix(vec3(.14,.155,.20), vec3(.91,.935,.98), smoothstep(.02,.84,y));
      light = mix(light,vec3(.81,.825,.85),1.-smoothstep(-.68,-.08,y));
      light += vec3(.16,.16,.17) * exp(-20.*abs(y+.12));
      light *= 1.-.86*smoothstep(.57,.61,-r.x)*smoothstep(.0,.25,r.z)*(1.-smoothstep(.56,.60,y));
      light += .78*smoothstep(.79,.84,-r.x)*smoothstep(-.03,.22,y);
      light += .88*smoothstep(.84,.88,r.x)*smoothstep(-.44,-.25,y);
      float band = abs(y-.62+.14*r.z);
      light += .7*(1.-smoothstep(.025,.105,band))*smoothstep(-.32,.30,r.z);
      return light;
    }
    void main() {
      vec3 n = normalize(N);
      vec3 eye = normalize(vec3(0.,0.,32.)-P);
      vec3 r = reflect(-eye,n);
      float rim = pow(1.-clamp(dot(n,eye),0.,1.),3.);
      vec3 light = studio(r);
      vec3 blue = vec3(.027,.058,.44);
      float d = dot(n, normalize(vec3(-.5,.87,.45)));
      blue += vec3(.105,.215,.49)*smoothstep(-.54,.9,d);
      blue += vec3(.018,.04,.16) * clamp(n.z,0.,1.);
      blue *= .59 + .55 * light;
      blue += vec3(.64,.72,1.)*pow(max(dot(r,normalize(vec3(-.45,.76,.44))),0.),44.)*.94;
      blue += vec3(.54,.65,1.) * smoothstep(.98,1.42,light.r)*.83;
      blue += vec3(.3,.39,.62)*rim;
      blue *= shade;
      vec3 chrome = light * vec3(.96,.975,1.);
      vec3 towardsKnot = normalize(-P);
      float reflection = smoothstep(.72,.79,dot(r,towardsKnot));
      chrome = mix(chrome,vec3(.04,.12,.76) + light*.12,reflection);
      chrome += .13*rim;
      gl_FragColor = vec4(mix(blue,chrome,metal),1.);
    }`;

  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return fallback();
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return fallback();
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const uniforms = Object.fromEntries(
    ["rotation", "shift", "radius", "metal"].map((k) => [
      k,
      gl.getUniformLocation(program, k),
    ]),
  );
  const attrs = ["position", "normal", "occlusion"].map((name) =>
    gl.getAttribLocation(program, name),
  );
  for (const loc of attrs) gl.enableVertexAttribArray(loc);

  const { sin, cos, PI } = Math;
  const tau = PI * 2;
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const unit = (a) => {
    const length = Math.hypot(...a);
    return a.map((v) => v / length);
  };
  const cross = ([x, y, z], [a, b, c]) => [
    y * c - z * b,
    z * a - x * c,
    x * b - y * a,
  ];
  function curve(t) {
    return [
      sin(t) + 2 * sin(2 * t),
      cos(t) - 2 * cos(2 * t),
      -1.08 * sin(3 * t),
    ];
  }
  // Estimate self-shadowing once from nearby sections of the tube.
  const path = Array.from({ length: 72 }, (_, i) => curve((tau * i) / 72));
  function tube(t) {
    const center = curve(t);
    const tangent = unit(sub(curve(t + 0.001), curve(t - 0.001)));
    const u = unit(cross(tangent, [0, 0, 1]));
    const v = cross(tangent, u);
    return (a) => {
      const n = u.map((x, j) => x * cos(a) + v[j] * sin(a));
      const p = center.map((x, j) => x + 0.59 * n[j]);
      let dark = 0;
      for (const q of path) {
        const x = q[0] - p[0],
          y = q[1] - p[1],
          z = q[2] - p[2];
        const d2 = x * x + y * y + z * z;
        if (d2 < 11)
          dark += Math.max(0, x * n[0] + y * n[1] + z * n[2]) / (d2 * d2);
      }
      return [...p, ...n, Math.max(0.45, 1 - dark * 0.155)];
    };
  }
  function sphere(t) {
    const phi = (t - PI) * 0.5;
    return (a) => {
      const n = [cos(phi) * cos(a), sin(phi), cos(phi) * sin(a)];
      return [...n, ...n, 1];
    };
  }
  function buffer(type, data) {
    const b = gl.createBuffer();
    gl.bindBuffer(type, b);
    gl.bufferData(type, data, gl.STATIC_DRAW);
    return b;
  }
  function mesh(surface, rows, cols) {
    const vertices = [],
      indices = [];
    for (let i = 0; i <= rows; i++) {
      const section = surface((tau * i) / rows);
      for (let j = 0; j <= cols; j++) {
        vertices.push(...section((tau * j) / cols));
        if (i && j) {
          const k = i * (cols + 1) + j,
            prev = k - cols - 1;
          indices.push(prev - 1, prev, k, prev - 1, k, k - 1);
        }
      }
    }
    return {
      vertices: buffer(gl.ARRAY_BUFFER, new Float32Array(vertices)),
      indices: buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices)),
      count: indices.length,
    };
  }
  const knot = mesh(tube, 216, 36);
  const ball = mesh(sphere, 28, 44);
  function draw(model, radius, x, y, z, metal) {
    gl.bindBuffer(gl.ARRAY_BUFFER, model.vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, model.indices);
    gl.vertexAttribPointer(attrs[0], 3, gl.FLOAT, false, 28, 0);
    gl.vertexAttribPointer(attrs[1], 3, gl.FLOAT, false, 28, 12);
    gl.vertexAttribPointer(attrs[2], 1, gl.FLOAT, false, 28, 24);
    gl.uniform3f(uniforms.shift, x, y, z);
    gl.uniform1f(uniforms.radius, radius);
    gl.uniform1f(uniforms.metal, metal);
    gl.drawElements(gl.TRIANGLES, model.count, gl.UNSIGNED_SHORT, 0);
  }
  function rotation(x, y, z) {
    const a = cos(x),
      b = sin(x),
      c = cos(y),
      d = sin(y),
      e = cos(z),
      f = sin(z);
    return [
      e * c,
      f * c,
      -d,
      e * d * b - f * a,
      f * d * b + e * a,
      c * b,
      e * d * a + f * b,
      f * d * a - e * b,
      c * a,
    ];
  }
  let raf,
    elapsed = 0,
    last = 0;
  let x = 0,
    y = 0,
    aimX = 0,
    aimY = 0,
    turn = 0,
    targetTurn = 0;
  function paint() {
    const t = elapsed;
    const lift = 0.105 * sin(t * 0.94);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix3fv(
      uniforms.rotation,
      false,
      rotation(
        -0.16 + 0.21 * sin(0.53 * t) + y * 0.22,
        0.28 * cos(0.46 * t) + x * 0.38 + turn,
        0.34 + 0.13 * t + x * 0.07,
      ),
    );
    draw(knot, 1, 0, lift, 0, 0);
    // Offset ellipses let the spheres pass both in front of and behind the knot.
    for (const [a, r, tilt] of [
      [0.12 + t * 0.28, 0.51, 0.51],
      [3.48 + t * 0.28, 0.275, 0.51],
    ]) {
      const u = 4.05 * cos(a),
        v = 2.14 * sin(a);
      draw(
        ball,
        r,
        u * cos(tilt) - v * sin(tilt),
        u * sin(tilt) + v * cos(tilt) + lift,
        3.8 * sin(a),
        1,
      );
    }
    button.style.setProperty("--shadow", String(0.94 - lift * 0.52));
    button.classList.add("live");
  }
  function resize() {
    if (home.hidden || gl.isContextLost()) return;
    const size = Math.min(
      900,
      Math.round(
        canvas.clientWidth * Math.min(2.5, Math.max(1.5, devicePixelRatio)),
      ),
    );
    if (size > 0 && canvas.width !== size) {
      canvas.width = canvas.height = size;
      gl.viewport(0, 0, size, size);
    }
    paint();
  }
  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (now - last < 31) return;
    const dt = Math.min(0.06, (now - last) / 1000);
    last = now;
    elapsed += dt;
    const follow = 1 - Math.exp(-dt * 5);
    x += (aimX - x) * follow;
    y += (aimY - y) * follow;
    turn += (targetTurn - turn) * (1 - Math.exp(-dt * 3.1));
    paint();
  }
  function sync() {
    cancelAnimationFrame(raf);
    if (document.hidden || home.hidden || gl.isContextLost()) return;
    button.disabled = motion.matches;
    if (motion.matches) elapsed = x = y = turn = targetTurn = 0;
    resize();
    last = performance.now();
    if (!motion.matches) raf = requestAnimationFrame(tick);
  }
  window.addEventListener("pointermove", (e) => {
    if (home.hidden || motion.matches || e.pointerType === "touch") return;
    aimX = (e.clientX / innerWidth) * 2 - 1;
    aimY = (e.clientY / innerHeight) * 2 - 1;
  });
  document.addEventListener("pointerleave", () => {
    aimX = aimY = 0;
  });
  button.addEventListener("click", () => {
    targetTurn += PI;
  });
  canvas.addEventListener("webglcontextlost", () => {
    cancelAnimationFrame(raf);
    fallback();
  });
  new ResizeObserver(resize).observe(button);
  new MutationObserver(sync).observe(home, {
    attributes: true,
    attributeFilter: ["hidden"],
  });
  document.addEventListener("visibilitychange", sync);
  motion.addEventListener("change", sync);
  sync();
})();
