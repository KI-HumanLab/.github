"use strict";

const video = document.getElementById("orbit");
const tools = document.getElementById("rotation-tools");
const playButton = document.getElementById("rotation-play");
const angle = document.getElementById("rotation-angle");
const degrees = document.getElementById("rotation-degrees");
const caption = document.getElementById("rotation-caption");
const message = document.getElementById("rotation-message");
const viewPicker = document.querySelector(".view-picker");
const rotationChoice = document.getElementById("view-rotation");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// The video contains 48 equally spaced azimuths, starting at the anterior view.
const viewCount = Number(angle.max) + 1;
let drag = null;
let allowInitialPlay = true;

function showAngle(index) {
  const azimuth = index * 360 / viewCount;
  angle.value = String(index);
  angle.setAttribute("aria-valuetext", azimuth + " degrees");
  degrees.textContent = azimuth + "°";
}

function seekView(index) {
  video.pause();
  showAngle(index);
  // Seek inside the selected view to avoid rounding onto the preceding frame.
  video.currentTime = (index + 0.1) * video.duration / viewCount;
}

function syncAngle() {
  if (tools.hidden || video.seeking) return;
  const index = Math.min(viewCount - 1, Math.floor(video.currentTime * viewCount / video.duration));
  showAngle(index);
}

function enableRotation() {
  if (!Number.isFinite(video.duration) || video.duration <= 0) return;
  video.controls = false;
  tools.hidden = false;
  caption.textContent = "Drag the image or use the angle slider. The rotation starts at the anterior view and turns toward the subject’s left.";
  syncAngle();
  if (allowInitialPlay) {
    allowInitialPlay = false;
    const saveData = navigator.connection?.saveData || window.matchMedia("(prefers-reduced-data: reduce)").matches;
    if (!document.hidden && rotationChoice.checked && !reducedMotion.matches && !saveData && !video.played.length) {
      // Playback policy may require a user gesture. The Play button remains available.
      video.play().catch(() => {});
    }
  }
}

function showFallback() {
  tools.hidden = true;
  video.hidden = true;
  document.getElementById("rotation-fallback").hidden = false;
  caption.textContent = "Anterior view";
  message.textContent = "The rotation video could not be loaded. The five fixed views remain available above.";
}

video.addEventListener("loadedmetadata", enableRotation);
video.addEventListener("error", showFallback);
video.addEventListener("seeked", syncAngle);
video.addEventListener("timeupdate", syncAngle);
video.addEventListener("play", () => { playButton.textContent = "Pause rotation"; });
video.addEventListener("pause", () => { playButton.textContent = "Play rotation"; });

playButton.addEventListener("click", async () => {
  if (!video.paused) {
    video.pause();
    return;
  }
  try {
    await video.play();
    message.textContent = "";
  } catch (error) {
    if (error.name === "AbortError" || video.error) return;
    video.controls = true;
    message.textContent = "Use the video player to play the rotation, or choose a fixed view above.";
  }
});

angle.addEventListener("input", () => { seekView(Number(angle.value)); });
viewPicker.addEventListener("change", () => {
  allowInitialPlay = false;
  video.pause();
});
reducedMotion.addEventListener("change", event => {
  if (event.matches) video.pause();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) video.pause();
});

video.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0 || video.controls) return;
  drag = { id: event.pointerId, startX: event.clientX, startIndex: Number(angle.value) };
  video.setPointerCapture(event.pointerId);
});
video.addEventListener("pointermove", event => {
  if (!drag || event.pointerId !== drag.id) return;
  const shift = Math.round((event.clientX - drag.startX) * viewCount / video.clientWidth);
  const index = ((drag.startIndex + shift) % viewCount + viewCount) % viewCount;
  if (index !== Number(angle.value)) seekView(index);
});
video.addEventListener("lostpointercapture", () => { drag = null; });

if (video.error) showFallback();
else if (video.readyState >= HTMLMediaElement.HAVE_METADATA) enableRotation();
