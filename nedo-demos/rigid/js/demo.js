// The interactive demo: NeIO rigid bodies and articulations that fall, and that the pointer can pull.
//
//   import { mountDemo } from "./js/demo.js";
//   const demo = await mountDemo(document.querySelector("#demo"));
//
// The simulation and the drawing are two loops on one clock. A frame of the browser sends the simulation steps
// that are due to the GPU and does not wait for them. If the GPU has two batches of steps in work, the frame sends
// no more: the simulation then runs slower than real time, and the page stays responsive.

import { loadPack } from "./assets.js";
import { GpuSolver, GpuTimer } from "./gpu/solver.js";
import { castRay } from "./pick.js";
import { OrbitCamera } from "./render/camera.js";
import { Renderer } from "./render/renderer.js";

const TEMPLATE = `
<div class="neio-stage">
  <canvas class="neio-canvas" aria-label="Simulation of rigid bodies. Drag a body to pull it."></canvas>
  <div class="neio-readout" aria-hidden="true"></div>
  <div class="neio-hint">Drag a body to pull it. Drag the background to turn the view. Ctrl + scroll to zoom.</div>
  <div class="neio-message" role="status"></div>
</div>
<div class="neio-controls">
  <button type="button" data-action="pause">Pause</button>
  <button type="button" data-action="step" title="Advance one frame">Step</button>
  <button type="button" data-action="drop">Drop again</button>
  <label>Iterations
    <select data-action="iterations">
      <option value="5">5</option>
      <option value="10" selected>10</option>
      <option value="20">20</option>
    </select>
  </label>
  <span class="neio-spacer"></span>
  <button type="button" data-action="zoom-in" title="Zoom in" aria-label="Zoom in">+</button>
  <button type="button" data-action="zoom-out" title="Zoom out" aria-label="Zoom out">&minus;</button>
  <button type="button" data-action="view">Reset view</button>
</div>`;

const PULL_SPEED = 5.0; // largest speed of the pull target [m/s]
const READOUT_INTERVAL = 250; // [ms]

/**
 * Build the demo in the element `root`.
 * @param options {assets: URL of the folder with the two .bin files, theme: "auto" | "light" | "dark"}
 * @returns a handle {setTheme(dark), destroy(), solver, renderer, camera}, or null when the browser has no WebGPU
 */
export async function mountDemo(root, options = {}) {
  const assets = options.assets ?? new URL("../assets/", import.meta.url);
  root.classList.add("neio-demo");
  root.innerHTML = TEMPLATE;
  const canvas = root.querySelector(".neio-canvas");
  const readout = root.querySelector(".neio-readout");
  const message = root.querySelector(".neio-message");
  const say = (text) => {
    message.textContent = text;
    message.hidden = !text;
  };
  const fail = (text) => {
    say(text);
    root.classList.add("neio-failed");
    return null;
  };

  if (!navigator.gpu) return fail("This demo needs WebGPU. Use a current version of Chrome, Edge, Safari, or Firefox.");
  say("Loading the demo…");
  let adapter, device, scene, weights;
  try {
    adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
    if (!adapter) return fail("WebGPU found no graphics adapter on this device.");
    const features = adapter.features.has("timestamp-query") ? ["timestamp-query"] : [];
    device = await adapter.requestDevice({ requiredFeatures: features });
    [scene, weights] = await Promise.all([loadPack(new URL("rigid_shapes.scene.bin", assets)), loadPack(new URL("neio_rigid.weights.bin", assets))]);
  } catch (error) {
    return fail(`The demo did not start: ${error.message}`);
  }
  let solver, renderer;
  try {
    solver = await GpuSolver.create(device, scene, weights);
    renderer = await Renderer.create(device, canvas, scene, solver);
  } catch (error) {
    console.error(error);
    return fail("The demo did not start: this GPU did not accept the shaders.");
  }
  // The view of the Python example, with the target at the height of the pile and the camera a little nearer.
  const view = scene.meta.camera;
  const target = [view.target[0], view.target[1], 0.08];
  const camera = new OrbitCamera({ target, position: target.map((t, i) => t + 0.86 * (view.position[i] - view.target[i])) });
  const timer = GpuTimer.supported(device) ? new GpuTimer(device) : null;
  const info = adapter.info ?? {};
  const deviceName = info.description || [info.vendor, info.architecture].filter(Boolean).join(" ") || "WebGPU";

  const frameDt = scene.meta.frame_dt;
  const substeps = scene.meta.substeps;
  const dt = solver.dt;
  const state = {
    running: true,
    active: false, // the demo is on the screen and the page is visible
    dirty: true, // the picture is not up to date
    inFlight: 0, // batches of steps that the GPU has not completed
    accumulator: 0, // simulation time that is due [s]
    last: 0,
    raf: 0,
    stepMs: null, // GPU time of one step
    reading: false, // a readback for the readout is in work
    timing: false, // a readback of the GPU time is in work
    cameraVersion: -1,
    lastReadout: 0,
    lastSimTime: 0,
    rate: 1,
    contacts: 0,
    destroyed: false,
  };
  const pick = { body: -1, point: [0, 0, 0], target: [0, 0, 0], goal: [0, 0, 0] };
  let drag = null; // {id, x, y, mode: "wait" | "orbit" | "pull", depth}
  const pointers = new Map(); // pointers that are down: id -> {x, y}
  let pinch = 0; // distance of two pointers at the last event [px]

  device.lost.then((lost) => {
    if (state.destroyed) return;
    state.destroyed = true;
    cancelAnimationFrame(state.raf);
    say(`The browser stopped the GPU device (${lost.reason || "unknown reason"}). Load the page again.`);
  });

  // ------------------------------------------------------------------------------------------- simulation
  function submitSteps(count) {
    const sent = performance.now();
    const idle = state.inFlight === 0;
    solver.step(count, timer);
    state.inFlight++;
    device.queue.onSubmittedWorkDone().then(() => {
      state.inFlight--;
      // with no timestamp query: the time from the submit to the end, when the GPU had no other work
      if (!timer && idle) smooth((performance.now() - sent) / count);
    });
    if (timer?.busy && !state.timing) {
      state.timing = true;
      timer.read().then((ms) => {
        state.timing = false;
        if (ms !== null) smooth(ms);
      });
    }
    state.dirty = true;
  }

  function smooth(ms) {
    state.stepMs = state.stepMs === null ? ms : 0.85 * state.stepMs + 0.15 * ms;
  }

  // Move the target of the pull to the pointer, at a limited speed: a jump of the pointer does not throw the body.
  function movePull(elapsed) {
    if (pick.body < 0) return;
    const d = [pick.goal[0] - pick.target[0], pick.goal[1] - pick.target[1], pick.goal[2] - pick.target[2]];
    const distance = Math.hypot(...d);
    if (distance < 1.0e-6) return;
    const part = Math.min(1, (PULL_SPEED * elapsed) / distance);
    pick.target = pick.target.map((x, i) => x + d[i] * part);
    solver.movePick(pick.target);
    state.dirty = true;
  }

  function endPull() {
    if (pick.body < 0) return;
    pick.body = -1;
    solver.clearPick();
    state.dirty = true;
  }

  async function updateReadout(now) {
    const seconds = (now - state.lastReadout) / 1000;
    state.rate = seconds > 0 ? (solver.time - state.lastSimTime) / seconds : 0;
    state.lastReadout = now;
    state.lastSimTime = solver.time;
    if (!state.reading) {
      state.reading = true;
      try {
        const read = await solver.readState();
        state.contacts = Math.round(read.contacts);
      } finally {
        state.reading = false;
      }
    }
    if (state.destroyed) return;
    const lines = [`time ${solver.time.toFixed(1)} s`, `${solver.bodyCount} bodies, ${state.contacts} contacts`];
    if (state.stepMs !== null) lines.push(`${(state.stepMs * substeps).toFixed(1)} ms GPU per frame (${substeps} steps of ${solver.iterations} iterations)`);
    if (state.running && state.rate < 0.9) lines.push(`${state.rate.toFixed(2)} x real time`);
    lines.push(deviceName);
    readout.textContent = lines.join("\n");
  }

  // ------------------------------------------------------------------------------------------------ frame
  function frame(now) {
    if (state.destroyed || !state.active) return;
    state.raf = requestAnimationFrame(frame);
    const elapsed = Math.min((now - state.last) / 1000, 0.05);
    state.last = now;
    if (renderer.resize()) state.dirty = true;
    movePull(elapsed);
    if (state.running) {
      state.accumulator += elapsed;
      const due = Math.floor(state.accumulator / dt + 1.0e-6);
      if (due > 0 && state.inFlight < 2) {
        const count = Math.min(due, 2 * substeps);
        submitSteps(count);
        state.accumulator -= count * dt;
      }
      state.accumulator = Math.min(state.accumulator, frameDt); // time that the GPU cannot follow is dropped
    }
    if (state.dirty || camera.version !== state.cameraVersion) {
      renderer.render(camera, pick);
      state.dirty = false;
      state.cameraVersion = camera.version;
    }
    if (now - state.lastReadout > READOUT_INTERVAL) updateReadout(now);
  }

  function setActive(active) {
    if (active === state.active || state.destroyed) return;
    state.active = active;
    cancelAnimationFrame(state.raf);
    if (active) {
      state.last = performance.now();
      state.lastReadout = state.last;
      state.lastSimTime = solver.time;
      state.dirty = true;
      state.raf = requestAnimationFrame(frame);
    }
  }

  // ---------------------------------------------------------------------------------------------- pointer
  function rayAt(event) {
    const box = canvas.getBoundingClientRect();
    return camera.ray((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height, renderer.aspect);
  }

  // The point of the pointer ray on the plane through the pulled point that faces the camera.
  function pullGoal(event) {
    const ray = rayAt(event);
    const t = drag.depth / (ray.direction[0] * ray.forward[0] + ray.direction[1] * ray.forward[1] + ray.direction[2] * ray.forward[2]);
    const p = ray.origin.map((x, i) => x + ray.direction[i] * t);
    p[2] = Math.max(p[2], 0.03); // the target stays above the ground
    return p;
  }

  canvas.addEventListener("pointerdown", async (event) => {
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) {
      // two fingers: zoom
      endPull();
      drag = null;
      const [a, b] = [...pointers.values()];
      pinch = Math.hypot(a.x - b.x, a.y - b.y);
      return;
    }
    const current = { id: event.pointerId, x: event.clientX, y: event.clientY, mode: "wait", depth: 0 };
    drag = current;
    if (event.button !== 0) {
      drag.mode = "orbit";
      return;
    }
    const ray = rayAt(event);
    let poses;
    try {
      poses = (await solver.readState()).poses;
    } catch {
      return;
    }
    if (drag !== current || current.mode !== "wait") return; // the pointer went up before the poses came
    const hit = castRay(ray, poses, solver.shapes, scene.arrays.body_shape);
    if (!hit) {
      current.mode = "orbit";
      return;
    }
    current.mode = "pull";
    current.depth = (hit.world[0] - ray.origin[0]) * ray.forward[0] + (hit.world[1] - ray.origin[1]) * ray.forward[1] + (hit.world[2] - ray.origin[2]) * ray.forward[2];
    pick.body = hit.body;
    pick.point = hit.local;
    pick.target = [...hit.world];
    pick.goal = [...hit.world];
    solver.setPick(hit.body, hit.local, hit.world);
    canvas.classList.add("neio-pulling");
    state.dirty = true;
  });

  canvas.addEventListener("pointermove", (event) => {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    if (pointers.size === 2) {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      const [a, b] = [...pointers.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0 && distance > 0) camera.zoom(pinch / distance);
      pinch = distance;
      return;
    }
    if (!drag || drag.id !== event.pointerId) return;
    if (drag.mode === "orbit") camera.orbit(event.clientX - drag.x, event.clientY - drag.y);
    if (drag.mode === "pull") pick.goal = pullGoal(event);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });

  const release = (event) => {
    pointers.delete(event.pointerId);
    pinch = 0;
    if (drag && drag.id === event.pointerId) {
      drag = null;
      endPull();
      canvas.classList.remove("neio-pulling");
    }
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  // The wheel scrolls the page. With Ctrl (or a pinch on a touchpad, which the browser sends as Ctrl + wheel) it zooms.
  canvas.addEventListener(
    "wheel",
    (event) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      camera.zoom(Math.exp(event.deltaY * 0.004));
    },
    { passive: false },
  );

  // --------------------------------------------------------------------------------------------- controls
  const pauseButton = root.querySelector('[data-action="pause"]');
  const setRunning = (running) => {
    state.running = running;
    state.accumulator = 0;
    pauseButton.textContent = running ? "Pause" : "Play";
  };
  const actions = {
    pause: () => setRunning(!state.running),
    step: () => {
      setRunning(false);
      if (state.inFlight < 2) submitSteps(substeps);
    },
    drop: () => {
      endPull();
      drag = null;
      solver.reset();
      state.lastSimTime = 0;
      state.dirty = true;
    },
    view: () => camera.reset(),
    "zoom-in": () => camera.zoom(0.85),
    "zoom-out": () => camera.zoom(1 / 0.85),
  };
  root.querySelector(".neio-controls").addEventListener("click", (event) => {
    const action = event.target.closest("button")?.dataset.action;
    if (action) actions[action]();
  });
  root.querySelector('[data-action="iterations"]').addEventListener("change", (event) => {
    solver.iterations = Number(event.target.value);
    state.stepMs = null;
  });

  // ------------------------------------------------------------------------------------- theme, visibility
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  let theme = options.theme ?? "auto";
  const applyTheme = () => {
    const dark = theme === "dark" || (theme === "auto" && media.matches);
    root.dataset.theme = dark ? "dark" : "light";
    canvas.style.background = renderer.setTheme(dark);
    state.dirty = true;
  };
  media.addEventListener("change", applyTheme);
  applyTheme();

  let onScreen = true;
  const updateActive = () => setActive(onScreen && document.visibilityState === "visible");
  const observer = new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting;
    updateActive();
  });
  observer.observe(root);
  document.addEventListener("visibilitychange", updateActive);

  say("");
  updateActive();

  return {
    solver,
    renderer,
    camera,
    state,
    /** `dark`: true, false, or "auto" for the setting of the system. */
    setTheme(dark) {
      theme = dark === "auto" ? "auto" : dark ? "dark" : "light";
      applyTheme();
    },
    destroy() {
      state.destroyed = true;
      cancelAnimationFrame(state.raf);
      observer.disconnect();
      document.removeEventListener("visibilitychange", updateActive);
      media.removeEventListener("change", applyTheme);
      device.destroy();
      root.innerHTML = "";
    },
  };
}
