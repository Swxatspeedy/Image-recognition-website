(function () {
  const video = document.getElementById("cameraVideo");
  const canvas = document.getElementById("captureCanvas");
  const title = document.getElementById("scanTitle");
  const message = document.getElementById("scanMessage");
  const scanNowButton = document.getElementById("scanNowButton");
  const resetButton = document.getElementById("resetButton");
  const operatorPanel = document.getElementById("operatorPanel");

  const CAPTURE_INTERVAL_MS = 1800;
  const REDIRECT_STREAK = 2;
  const ENDPOINT = "/api/recognize-artifact";

  let stream = null;
  let scanTimer = null;
  let inFlight = false;
  let lastLabel = null;
  let labelStreak = 0;
  let active = true;

  function setStatus(nextTitle, nextMessage) {
    title.textContent = nextTitle;
    message.textContent = nextMessage;
  }

  async function getPreferredCameraStream() {
    const firstStream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: false
    });

    const devices = await navigator.mediaDevices.enumerateDevices();
    const cameras = devices.filter((device) => device.kind === "videoinput");
    const preferred = cameras.find((device) => /logitech|c270/i.test(device.label));

    if (!preferred) {
      return firstStream;
    }

    firstStream.getTracks().forEach((track) => track.stop());
    return navigator.mediaDevices.getUserMedia({
      video: {
        deviceId: { exact: preferred.deviceId },
        width: { ideal: 1280 },
        height: { ideal: 720 }
      },
      audio: false
    });
  }

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("Camera unavailable", "This browser cannot access the webcam.");
      return;
    }

    try {
      stream = await getPreferredCameraStream();
      video.srcObject = stream;
      await video.play();
      setStatus("Scanning artifact...", "Place the artifact clearly inside the marked station.");
      startLoop();
    } catch {
      setStatus("Camera permission needed", "Allow webcam access, then press Reset Scan.");
    }
  }

  function startLoop() {
    clearInterval(scanTimer);
    scanTimer = window.setInterval(captureAndRecognize, CAPTURE_INTERVAL_MS);
    captureAndRecognize();
  }

  function resetScan() {
    active = true;
    lastLabel = null;
    labelStreak = 0;
    inFlight = false;
    setStatus("Scanning artifact...", "Place the artifact clearly inside the marked station.");

    if (!stream) {
      startCamera();
      return;
    }

    startLoop();
  }

  function imageFromVideo() {
    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d", { willReadFrequently: false });
    context.drawImage(video, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", 0.82);
  }

  async function captureAndRecognize() {
    if (!active || inFlight || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      return;
    }

    inFlight = true;
    setStatus("Scanning artifact...", "Analyzing a still frame. Keep the artifact steady.");

    try {
      const image = imageFromVideo();
      const response = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image })
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Recognition service unavailable.");
      }

      handleRecognitionResult(result);
    } catch (error) {
      clearInterval(scanTimer);
      setStatus("Service unavailable", error.message || "Recognition service unavailable. Please check internet connection or use manual mode.");
    } finally {
      inFlight = false;
    }
  }

  function handleRecognitionResult(result) {
    if (!result || result.label === "unknown") {
      lastLabel = null;
      labelStreak = 0;
      setStatus("Scanning artifact...", "Please place the artifact clearly on the scan station.");
      return;
    }

    if (result.label === lastLabel) {
      labelStreak += 1;
    } else {
      lastLabel = result.label;
      labelStreak = 1;
    }

    if (labelStreak >= REDIRECT_STREAK) {
      active = false;
      clearInterval(scanTimer);
      setStatus("Recognized", "Redirecting to the artifact page.");
      window.location.assign(result.redirectUrl);
      return;
    }

    setStatus("Scanning artifact...", "Recognition is being confirmed. Keep the object steady.");
  }

  function toggleOperatorPanel() {
    operatorPanel.hidden = !operatorPanel.hidden;
  }

  scanNowButton.addEventListener("click", captureAndRecognize);
  resetButton.addEventListener("click", resetScan);

  operatorPanel.addEventListener("click", (event) => {
    const target = event.target.closest("[data-manual-url]");
    if (target) {
      window.location.assign(target.dataset.manualUrl);
    }
  });

  window.addEventListener("keydown", (event) => {
    if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === "o") {
      toggleOperatorPanel();
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearInterval(scanTimer);
    } else if (active) {
      startLoop();
    }
  });

  startCamera();
})();
