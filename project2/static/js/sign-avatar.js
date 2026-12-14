/**
 * Futuristic 3D Virtual Human Sign Language Avatar Engine (Three.js + Graceful 2D Fallback)
 * - Articulated 3D human upper-body model with sculpted head, expressive face/brows/mouth/blinking,
 *   natural breathing & body sway, 2 articulated arms, wrists, palms, and 5 multi-jointed 3D fingers per hand.
 * - Interactive 360-degree rotatable camera (drag/touch) + camera angle presets (front, left, right, side, hands).
 * - Slow-motion mode, variable speed (0.25x - 1.5x), play, pause, replay, and jump-to-token.
 * - Supports English, Hindi, and Marathi words + A-Z alphabets + 0-9 numbers.
 */
(function () {
  const DEFAULT_POSE = {
    label: "Ready",
    // Right signing hand target in avatar-local coordinates (meters-ish, shoulder center ~ y=1.35)
    rHand: [0.24, 1.06, 0.22],
    rElbowHint: [0.34, 1.12, 0.02],
    rWristRot: [0.0, 0.0, 0.0], // [pitch, yaw, roll]
    // Left support hand
    lHand: [-0.26, 0.96, 0.14],
    lElbowHint: [-0.34, 1.10, -0.02],
    lWristRot: [0.0, 0.0, 0.0],
    // 5 finger extensions [thumb, index, middle, ring, pinky] in [0..1]
    rFingers: [0.85, 0.85, 0.85, 0.85, 0.85],
    lFingers: [0.75, 0.75, 0.75, 0.75, 0.75],
    rSpread: 0.25,
    rThumbOpp: 0.25,
    headTilt: 0,
    headYaw: 0,
    headNod: 0,
    torsoLean: 0,
    smile: 0.35,
    browLift: 0.0,
    mouthOpen: 0.0,
    motion: "idle"
  };

  // Expressive word poses in 3D space (avatar faces +Z)
  const WORD_POSES = {
    "HELLO": {
      rHand: [0.34, 1.58, 0.28], rElbowHint: [0.42, 1.24, 0.06], rWristRot: [0.1, -0.2, -0.25],
      rFingers: [1, 1, 1, 1, 1], rSpread: 0.55, smile: 0.85, browLift: 0.35, headTilt: 0.06, motion: "wave"
    },
    "HI": {
      rHand: [0.34, 1.58, 0.28], rElbowHint: [0.42, 1.24, 0.06], rWristRot: [0.1, -0.2, -0.25],
      rFingers: [1, 1, 1, 1, 1], rSpread: 0.55, smile: 0.85, browLift: 0.35, headTilt: 0.06, motion: "wave"
    },
    "THANK YOU": {
      rHand: [0.06, 1.44, 0.34], rElbowHint: [0.30, 1.18, 0.10], rWristRot: [-0.45, 0.2, 0.1],
      rFingers: [1, 1, 1, 1, 1], rSpread: 0.15, smile: 0.8, headNod: 0.08, motion: "chin_out"
    },
    "THANKS": {
      rHand: [0.06, 1.44, 0.34], rElbowHint: [0.30, 1.18, 0.10], rWristRot: [-0.45, 0.2, 0.1],
      rFingers: [1, 1, 1, 1, 1], rSpread: 0.15, smile: 0.8, headNod: 0.08, motion: "chin_out"
    },
    "YES": {
      rHand: [0.22, 1.32, 0.32], rElbowHint: [0.32, 1.12, 0.06], rWristRot: [0.25, 0.0, 0.0],
      rFingers: [0.2, 0, 0, 0, 0], rSpread: 0.05, rThumbOpp: 0.7, smile: 0.6, headNod: 0.12, motion: "nod"
    },
    "NO": {
      rHand: [0.22, 1.36, 0.32], rElbowHint: [0.32, 1.14, 0.08], rWristRot: [0.15, -0.35, 0.1],
      rFingers: [0.7, 0.8, 0.8, 0, 0], rSpread: 0.15, rThumbOpp: 0.85, smile: -0.1, browLift: -0.2, headYaw: 0.15, motion: "shake_no"
    },
    "PLEASE": {
      rHand: [0.04, 1.20, 0.24], rElbowHint: [0.30, 1.08, 0.05], rWristRot: [-0.3, 0.85, 0.1],
      rFingers: [0.85, 1, 1, 1, 1], rSpread: 0.12, smile: 0.65, browLift: 0.2, motion: "circle"
    },
    "HELP": {
      rHand: [0.04, 1.20, 0.30], rElbowHint: [0.30, 1.04, 0.08], rWristRot: [0.1, 0.3, 0.0],
      lHand: [-0.02, 1.12, 0.30], lElbowHint: [-0.28, 1.02, 0.08], lWristRot: [-1.1, 0.2, 0.0],
      rFingers: [1, 0, 0, 0, 0], lFingers: [1, 1, 1, 1, 1], browLift: 0.35, smile: 0.2, torsoLean: 0.05, motion: "lift"
    },
    "LOVE": {
      rHand: [0.26, 1.38, 0.32], rElbowHint: [0.34, 1.14, 0.06], rWristRot: [0.05, 0.15, -0.1],
      rFingers: [1, 1, 0, 0, 1], rSpread: 0.45, smile: 0.95, browLift: 0.25, headTilt: -0.08, motion: "pulse"
    },
    "I LOVE YOU": {
      rHand: [0.26, 1.38, 0.32], rElbowHint: [0.34, 1.14, 0.06], rWristRot: [0.05, 0.15, -0.1],
      rFingers: [1, 1, 0, 0, 1], rSpread: 0.45, smile: 0.95, browLift: 0.25, headTilt: -0.08, motion: "pulse"
    },
    "SORRY": {
      rHand: [0.04, 1.20, 0.24], rElbowHint: [0.30, 1.08, 0.05], rWristRot: [-0.2, 0.75, 0.0],
      rFingers: [0.25, 0, 0, 0, 0], rThumbOpp: 0.7, smile: -0.15, browLift: 0.3, headTilt: 0.09, motion: "circle"
    },
    "WATER": {
      rHand: [0.10, 1.48, 0.28], rElbowHint: [0.32, 1.18, 0.08], rWristRot: [0.0, 0.35, 0.0],
      rFingers: [0.2, 1, 1, 1, 0], rSpread: 0.45, rThumbOpp: 0.7, smile: 0.4, motion: "tap"
    },
    "FOOD": {
      rHand: [0.06, 1.46, 0.29], rElbowHint: [0.30, 1.18, 0.08], rWristRot: [-0.35, 0.4, 0.0],
      rFingers: [0.55, 0.52, 0.52, 0.50, 0.48], rThumbOpp: 0.9, smile: 0.5, mouthOpen: 0.2, motion: "tap"
    },
    "GOOD": {
      rHand: [0.16, 1.40, 0.34], rElbowHint: [0.30, 1.16, 0.08], rWristRot: [-0.25, 0.2, 0.0],
      rFingers: [1, 0, 0, 0, 0], smile: 0.9, headNod: 0.1, motion: "chin_out"
    },
    "STOP": {
      rHand: [0.18, 1.28, 0.38], rElbowHint: [0.32, 1.10, 0.08], rWristRot: [0.0, 0.0, 0.0],
      lHand: [-0.14, 1.14, 0.30], lElbowHint: [-0.28, 1.04, 0.08], lWristRot: [-1.1, 0.0, 0.0],
      rFingers: [1, 1, 1, 1, 1], rSpread: 0.15, smile: -0.1, browLift: -0.25, motion: "hold"
    },
    "HOSPITAL": {
      rHand: [-0.16, 1.32, 0.16], rElbowHint: [0.18, 1.16, 0.22], rWristRot: [0.2, 0.8, -0.3],
      lHand: [-0.24, 1.14, 0.10], lElbowHint: [-0.30, 1.12, 0.0],
      rFingers: [0.2, 1, 1, 0, 0], rSpread: 0.08, browLift: 0.2, smile: 0.15, motion: "cross"
    },
    "EMERGENCY": {
      rHand: [0.30, 1.56, 0.32], rElbowHint: [0.40, 1.24, 0.08], rWristRot: [0.15, -0.15, -0.2],
      lHand: [-0.28, 1.48, 0.28], lElbowHint: [-0.38, 1.22, 0.06],
      rFingers: [1, 1, 1, 1, 1], lFingers: [1, 1, 1, 1, 1], rSpread: 0.6,
      browLift: 0.55, smile: -0.2, mouthOpen: 0.3, torsoLean: 0.08, motion: "urgent_wave"
    },
    "SCHOOL": {
      rHand: [0.06, 1.22, 0.32], rElbowHint: [0.30, 1.06, 0.08], rWristRot: [-0.9, 0.2, 0.0],
      lHand: [-0.06, 1.16, 0.32], lElbowHint: [-0.30, 1.04, 0.08], lWristRot: [-1.1, -0.2, 0.0],
      rFingers: [1, 1, 1, 1, 1], lFingers: [1, 1, 1, 1, 1], smile: 0.65, motion: "tap"
    },
    "EDUCATION": {
      rHand: [0.16, 1.54, 0.28], rElbowHint: [0.34, 1.20, 0.08], rWristRot: [-0.25, 0.4, 0.0],
      rFingers: [1, 1, 1, 1, 1], rSpread: 0.25, smile: 0.7, browLift: 0.25, motion: "lift"
    },
    "FRIEND": {
      rHand: [0.08, 1.26, 0.34], rElbowHint: [0.30, 1.10, 0.08], rWristRot: [0.1, 0.4, 0.0],
      lHand: [-0.08, 1.24, 0.34], lElbowHint: [-0.30, 1.08, 0.08], lWristRot: [0.1, -0.4, 0.0],
      rFingers: [0.2, 0.55, 0, 0, 0], lFingers: [0.2, 0.55, 0, 0, 0], smile: 0.9, motion: "tap"
    },
    "WELCOME": {
      rHand: [0.22, 1.24, 0.36], rElbowHint: [0.34, 1.10, 0.06], rWristRot: [-0.85, 0.2, 0.0],
      rFingers: [1, 1, 1, 1, 1], smile: 0.9, headNod: 0.07, motion: "chin_out"
    }
  };

  // Explicit 3D handshape adjustments for alphabets & numbers
  const LETTER_POSE_OVERRIDES = {
    "A": { rFingers: [0.85, 0, 0, 0, 0], rThumbOpp: 0.1, rSpread: 0.05 },
    "B": { rFingers: [0.1, 1, 1, 1, 1], rThumbOpp: 0.85, rSpread: 0.06 },
    "C": { rFingers: [0.65, 0.55, 0.55, 0.52, 0.50], rThumbOpp: 0.55, rWristRot: [0.1, -0.85, 0.0], rSpread: 0.15 },
    "D": { rFingers: [0.4, 1, 0.35, 0.32, 0.30], rThumbOpp: 0.85, rSpread: 0.12 },
    "E": { rFingers: [0.15, 0.25, 0.25, 0.25, 0.22], rThumbOpp: 0.85, rSpread: 0.08 },
    "F": { rFingers: [0.45, 0.45, 1, 1, 1], rThumbOpp: 0.85, rSpread: 0.35 },
    "G": { rFingers: [0.75, 1, 0, 0, 0], rWristRot: [0.0, -0.6, 1.35], rSpread: 0.1 },
    "H": { rFingers: [0.35, 1, 1, 0, 0], rWristRot: [0.0, -0.5, 1.35], rSpread: 0.08 },
    "I": { rFingers: [0.2, 0, 0, 0, 1], rThumbOpp: 0.75, rSpread: 0.1 },
    "J": { rFingers: [0.2, 0, 0, 0, 1], rThumbOpp: 0.75, motion: "circle" },
    "K": { rFingers: [0.6, 1, 1, 0, 0], rThumbOpp: 0.65, rSpread: 0.42 },
    "L": { rFingers: [1, 1, 0, 0, 0], rThumbOpp: 0.05, rSpread: 0.5 },
    "M": { rFingers: [0.25, 0.3, 0.3, 0.3, 0], rThumbOpp: 0.9, rSpread: 0.05 },
    "N": { rFingers: [0.25, 0.3, 0.3, 0, 0], rThumbOpp: 0.9, rSpread: 0.05 },
    "O": { rFingers: [0.55, 0.52, 0.50, 0.48, 0.45], rThumbOpp: 0.9, rWristRot: [0.1, -0.55, 0.0], rSpread: 0.06 },
    "P": { rFingers: [0.6, 1, 0.6, 0, 0], rWristRot: [0.85, 0.0, 0.0], rSpread: 0.3 },
    "Q": { rFingers: [0.75, 1, 0, 0, 0], rWristRot: [1.1, 0.0, 0.0], rSpread: 0.25 },
    "R": { rFingers: [0.2, 1, 0.95, 0, 0], rThumbOpp: 0.75, rSpread: 0.02 },
    "S": { rFingers: [0.2, 0, 0, 0, 0], rThumbOpp: 0.85, rSpread: 0.05 },
    "T": { rFingers: [0.45, 0.25, 0, 0, 0], rThumbOpp: 0.8, rSpread: 0.05 },
    "U": { rFingers: [0.2, 1, 1, 0, 0], rThumbOpp: 0.75, rSpread: 0.05 },
    "V": { rFingers: [0.2, 1, 1, 0, 0], rThumbOpp: 0.75, rSpread: 0.65 },
    "W": { rFingers: [0.2, 1, 1, 1, 0], rThumbOpp: 0.8, rSpread: 0.48 },
    "X": { rFingers: [0.25, 0.55, 0, 0, 0], rThumbOpp: 0.7, rSpread: 0.05 },
    "Y": { rFingers: [1, 0, 0, 0, 1], rThumbOpp: 0.1, rSpread: 0.35 },
    "Z": { rFingers: [0.2, 1, 0, 0, 0], rThumbOpp: 0.7, motion: "wave" },
    "0": { rFingers: [0.55, 0.52, 0.50, 0.48, 0.45], rThumbOpp: 0.9, rWristRot: [0.1, -0.55, 0.0], rSpread: 0.06 },
    "1": { rFingers: [0.25, 1, 0, 0, 0], rThumbOpp: 0.7, rSpread: 0.1 },
    "2": { rFingers: [0.2, 1, 1, 0, 0], rThumbOpp: 0.75, rSpread: 0.6 },
    "3": { rFingers: [1, 1, 1, 0, 0], rThumbOpp: 0.15, rSpread: 0.45 },
    "4": { rFingers: [0.1, 1, 1, 1, 1], rThumbOpp: 0.85, rSpread: 0.35 },
    "5": { rFingers: [1, 1, 1, 1, 1], rThumbOpp: 0.1, rSpread: 0.6 },
    "6": { rFingers: [0.35, 1, 1, 1, 0.35], rThumbOpp: 0.9, rSpread: 0.35 },
    "7": { rFingers: [0.35, 1, 1, 0.35, 1], rThumbOpp: 0.9, rSpread: 0.35 },
    "8": { rFingers: [0.35, 1, 0.35, 1, 1], rThumbOpp: 0.9, rSpread: 0.35 },
    "9": { rFingers: [0.45, 0.45, 1, 1, 1], rThumbOpp: 0.85, rSpread: 0.35 }
  };

  // Multilingual spoken/typed aliases -> canonical sign keys (English, Hindi, Marathi)
  const MULTILINGUAL_ALIASES = {
    // Hindi
    "नमस्ते": "HELLO",
    "नमस्कार": "HELLO",
    "धन्यवाद": "THANK YOU",
    "शुक्रिया": "THANK YOU",
    "आभार": "THANK YOU",
    "हाँ": "YES",
    "हां": "YES",
    "नहीं": "NO",
    "कृपया": "PLEASE",
    "मदद": "HELP",
    "सहायता": "HELP",
    "प्यार": "LOVE",
    "प्रेम": "LOVE",
    "माफ": "SORRY",
    "माफ़": "SORRY",
    "क्षमा": "SORRY",
    "पानी": "WATER",
    "जल": "WATER",
    "भोजन": "FOOD",
    "खाना": "FOOD",
    "अच्छा": "GOOD",
    "बढ़िया": "GOOD",
    "रुकें": "STOP",
    "रुको": "STOP",
    "अस्पताल": "HOSPITAL",
    "डॉक्टर": "HOSPITAL",
    "आपातकाल": "EMERGENCY",
    "स्कूल": "SCHOOL",
    "शिक्षा": "EDUCATION",
    "दोस्त": "FRIEND",
    "मित्र": "FRIEND",
    "स्वागत": "WELCOME",
    // Marathi
    "होय": "YES",
    "हो": "YES",
    "नाही": "NO",
    "मदत": "HELP",
    "माफ करा": "SORRY",
    "पाणी": "WATER",
    "अन्न": "FOOD",
    "जेवण": "FOOD",
    "चांगले": "GOOD",
    "छान": "GOOD",
    "थांबा": "STOP",
    "थांब": "STOP",
    "रुग्णालय": "HOSPITAL",
    "आणीबाणी": "EMERGENCY",
    "शाळा": "SCHOOL",
    "शिक्षण": "EDUCATION",
    // Common romanized
    "NAMASTE": "HELLO",
    "NAMASKAR": "HELLO",
    "DHANYAWAD": "THANK YOU",
    "MADAT": "HELP",
    "MADAD": "HELP",
    "PAANI": "WATER",
    "PANI": "WATER",
    "HOY": "YES",
    "NAHI": "NO"
  };

  const VIEW_PRESETS = {
    front: { theta: 0.0, phi: 1.42, radius: 2.35, targetY: 1.24, label: "Front" },
    left: { theta: -0.68, phi: 1.38, radius: 2.35, targetY: 1.24, label: "Left 3/4" },
    right: { theta: 0.68, phi: 1.38, radius: 2.35, targetY: 1.24, label: "Right 3/4" },
    side: { theta: 1.42, phi: 1.42, radius: 2.30, targetY: 1.24, label: "Side" },
    hands: { theta: 0.16, phi: 1.40, radius: 1.42, targetY: 1.22, label: "Hands Focus" }
  };

  function clonePose(pose) {
    return {
      ...pose,
      rHand: [...pose.rHand],
      rElbowHint: [...pose.rElbowHint],
      rWristRot: [...pose.rWristRot],
      lHand: [...pose.lHand],
      lElbowHint: [...pose.lElbowHint],
      lWristRot: [...pose.lWristRot],
      rFingers: [...pose.rFingers],
      lFingers: [...pose.lFingers]
    };
  }

  class SignAvatarPlayer {
    constructor(element, signCatalog = [], options = {}) {
      this.catalogMap = new Map();
      (signCatalog || []).forEach((s) => this.catalogMap.set(String(s.key).toUpperCase(), s));

      this.options = options || {};
      this.sequence = [];
      this.currentIndex = 0;
      this.playing = false;
      this.speed = 1.0;
      this.slowMotion = false;
      this.prevSpeedBeforeSlowMo = 1.0;
      this.stepProgress = 0;
      this.lastTime = 0;
      this.onTokenChange = null;
      this.onFinish = null;
      this.onStateChange = null;

      this.currentPose = clonePose(DEFAULT_POSE);
      this.targetPose = clonePose(DEFAULT_POSE);

      // Camera spherical coordinates
      this.cam = { ...VIEW_PRESETS.front };
      this.camTarget = { ...VIEW_PRESETS.front };
      this.autoRotate = Boolean(options.autoRotate);
      this.isDragging = false;
      this.dragLast = { x: 0, y: 0 };

      this._setupHostContainer(element);
      this._initRenderer();

      if (options.initialSign) {
        const tokens = this.buildSequenceFromText(options.initialSign, true);
        this.loadSequence(tokens, { loop: Boolean(options.loopDemo) });
      }
      this.loopDemo = Boolean(options.loopDemo);

      this.rafId = requestAnimationFrame((ts) => this.loop(ts));
    }

    _setupHostContainer(element) {
      if (!element) {
        throw new Error("SignAvatarPlayer requires a valid canvas or container element.");
      }
      if (element.tagName && element.tagName.toLowerCase() === "canvas") {
        this.fallbackCanvas = element;
        this.host = element.parentElement || element;
      } else {
        this.host = element;
        this.fallbackCanvas = null;
      }

      if (getComputedStyle(this.host).position === "static") {
        this.host.style.position = "relative";
      }

      // Create HUD overlay inside the stage
      this.hudEl = document.createElement("div");
      this.hudEl.className = "sv-avatar-hud";
      this.hudEl.innerHTML = `
        <div class="sv-avatar-hud-pill" data-avatar-pill>
          <span class="sv-avatar-dot"></span>
          <span data-avatar-label>Ready</span>
        </div>
        <div class="sv-avatar-hud-meta">
          <span class="sv-avatar-badge" data-avatar-speed-badge>1.0x</span>
          <span class="sv-avatar-badge sv-avatar-drag-hint" data-avatar-hint>
            <i class="bi bi-arrows-move me-1"></i>360° Drag
          </span>
        </div>
      `;
      this.host.appendChild(this.hudEl);
      this.hudPillEl = this.hudEl.querySelector("[data-avatar-pill]");
      this.hudLabelEl = this.hudEl.querySelector("[data-avatar-label]");
      this.hudSpeedEl = this.hudEl.querySelector("[data-avatar-speed-badge]");
    }

    _initRenderer() {
      const THREE = typeof window !== "undefined" ? window.THREE : null;
      if (!THREE) {
        this.mode = "2d";
        this._ensure2dCanvas();
        return;
      }

      try {
        const width = Math.max(300, this.host.clientWidth || 640);
        const height = Math.max(240, this.host.clientHeight || 480);

        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.setSize(width, height);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputEncoding = THREE.sRGBEncoding;

        if (this.fallbackCanvas) {
          this.fallbackCanvas.style.display = "none";
        }
        this.webglDom = this.renderer.domElement;
        this.webglDom.className = "sv-avatar-webgl";
        this.webglDom.style.width = "100%";
        this.webglDom.style.height = "100%";
        this.webglDom.style.display = "block";
        this.webglDom.style.touchAction = "pan-y";
        this.host.insertBefore(this.webglDom, this.hudEl);

        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
        this._updateCameraPosition();

        this._buildStudioEnvironment(THREE);
        this._buildHumanoidAvatar(THREE);
        this._bindPointerOrbit(this.webglDom);
        this._observeResize();

        this.mode = "3d";
      } catch (err) {
        // WebGL unavailable (e.g. headless browser) -> graceful shaded 2D canvas
        this.mode = "2d";
        if (this.webglDom && this.webglDom.parentElement) {
          this.webglDom.remove();
        }
        if (this.fallbackCanvas) {
          this.fallbackCanvas.style.display = "block";
        }
        this._ensure2dCanvas();
      }
    }

    _ensure2dCanvas() {
      if (!this.fallbackCanvas) {
        this.fallbackCanvas = document.createElement("canvas");
        this.fallbackCanvas.width = 640;
        this.fallbackCanvas.height = 480;
        this.fallbackCanvas.style.width = "100%";
        this.fallbackCanvas.style.height = "100%";
        this.host.insertBefore(this.fallbackCanvas, this.hudEl);
      }
      this.ctx2d = this.fallbackCanvas.getContext("2d");
      this._bindPointerOrbit(this.fallbackCanvas);
    }

    _observeResize() {
      if (!("ResizeObserver" in window) || !this.renderer) return;
      this._ro = new ResizeObserver(() => {
        if (!this.host || !this.renderer || !this.camera) return;
        const w = Math.max(240, this.host.clientWidth);
        const h = Math.max(200, this.host.clientHeight);
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h);
      });
      this._ro.observe(this.host);
    }

    _bindPointerOrbit(dom) {
      if (!dom) return;
      dom.style.cursor = "grab";
      dom.addEventListener("pointerdown", (e) => {
        this.isDragging = true;
        this.dragLast = { x: e.clientX, y: e.clientY };
        dom.style.cursor = "grabbing";
        try { dom.setPointerCapture(e.pointerId); } catch {}
      });
      dom.addEventListener("pointermove", (e) => {
        if (!this.isDragging) return;
        const dx = e.clientX - this.dragLast.x;
        const dy = e.clientY - this.dragLast.y;
        this.dragLast = { x: e.clientX, y: e.clientY };
        this.camTarget.theta -= dx * 0.01;
        this.camTarget.phi = Math.max(0.75, Math.min(1.95, this.camTarget.phi - dy * 0.007));
      });
      const endDrag = (e) => {
        if (!this.isDragging) return;
        this.isDragging = false;
        dom.style.cursor = "grab";
        try { dom.releasePointerCapture(e.pointerId); } catch {}
      };
      dom.addEventListener("pointerup", endDrag);
      dom.addEventListener("pointercancel", endDrag);
    }

    _buildStudioEnvironment(THREE) {
      // Lighting rig for realistic 3D sculpting + futuristic rim highlights
      const hemi = new THREE.HemisphereLight(0xcbe8ff, 0x101836, 0.85);
      this.scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfff5eb, 1.05);
      keyLight.position.set(1.8, 3.0, 2.8);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      this.scene.add(keyLight);

      const rimCyan = new THREE.PointLight(0x38bdf8, 1.5, 8);
      rimCyan.position.set(-1.9, 1.8, -1.3);
      this.scene.add(rimCyan);

      const rimPurple = new THREE.PointLight(0xa855f7, 1.4, 8);
      rimPurple.position.set(1.9, 1.6, -1.2);
      this.scene.add(rimPurple);

      // Holographic Floor Platform
      const baseGroup = new THREE.Group();
      const discGeo = new THREE.CylinderGeometry(0.95, 1.02, 0.05, 48);
      const discMat = new THREE.MeshStandardMaterial({
        color: 0x0b1633,
        metalness: 0.65,
        roughness: 0.3,
        emissive: 0x0a1c42,
        emissiveIntensity: 0.45
      });
      const disc = new THREE.Mesh(discGeo, discMat);
      disc.position.y = 0.025;
      disc.receiveShadow = true;
      baseGroup.add(disc);

      const ringMat1 = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 });
      this.holoRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.011, 12, 64), ringMat1);
      this.holoRing1.rotation.x = Math.PI / 2;
      this.holoRing1.position.y = 0.055;
      baseGroup.add(this.holoRing1);

      const ringMat2 = new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.65 });
      this.holoRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.008, 12, 48, Math.PI * 1.4), ringMat2);
      this.holoRing2.rotation.x = Math.PI / 2;
      this.holoRing2.position.y = 0.06;
      baseGroup.add(this.holoRing2);

      // Subtle holographic grid
      const grid = new THREE.GridHelper(6, 16, 0x38bdf8, 0x172554);
      grid.position.y = 0.0;
      grid.material.transparent = true;
      grid.material.opacity = 0.22;
      this.scene.add(grid);
      this.scene.add(baseGroup);

      // Floating ambient light motes
      const particleCount = 48;
      const positions = new Float32Array(particleCount * 3);
      for (let i = 0; i < particleCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const rad = 0.7 + Math.random() * 1.4;
        positions[i * 3] = Math.cos(angle) * rad;
        positions[i * 3 + 1] = 0.25 + Math.random() * 1.85;
        positions[i * 3 + 2] = Math.sin(angle) * rad - 0.3;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const pMat = new THREE.PointsMaterial({ color: 0x7dd3fc, size: 0.024, transparent: true, opacity: 0.6 });
      this.ambientParticles = new THREE.Points(pGeo, pMat);
      this.scene.add(this.ambientParticles);
    }

    _buildHumanoidAvatar(THREE) {
      this.avatarRoot = new THREE.Group();
      this.scene.add(this.avatarRoot);

      // Materials
      const skinMat = new THREE.MeshStandardMaterial({ color: 0xf2bf99, roughness: 0.56, metalness: 0.04 });
      const skinShadowMat = new THREE.MeshStandardMaterial({ color: 0xdf9f74, roughness: 0.62, metalness: 0.04 });
      const jacketMat = new THREE.MeshStandardMaterial({ color: 0x162957, roughness: 0.42, metalness: 0.25 });
      const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x254896, roughness: 0.45, metalness: 0.2 });
      const accentMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x2563eb,
        emissiveIntensity: 0.55,
        roughness: 0.25,
        metalness: 0.4
      });
      const purpleTrimMat = new THREE.MeshStandardMaterial({
        color: 0xa855f7,
        emissive: 0x7c3aed,
        emissiveIntensity: 0.45,
        roughness: 0.3
      });
      const pantsMat = new THREE.MeshStandardMaterial({ color: 0x0b1329, roughness: 0.65, metalness: 0.1 });
      const hairMat = new THREE.MeshStandardMaterial({ color: 0x182138, roughness: 0.72, metalness: 0.08 });
      const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const irisMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
      const browMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
      const lipMat = new THREE.MeshStandardMaterial({ color: 0xb45348, roughness: 0.55 });

      // Lower stand / hips so avatar stands grounded on hologram stage
      const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.15, 0.26, 20), pantsMat);
      hips.position.y = 0.72;
      this.avatarRoot.add(hips);

      const legGeo = new THREE.CylinderGeometry(0.068, 0.056, 0.62, 16);
      [-0.09, 0.09].forEach((lx) => {
        const leg = new THREE.Mesh(legGeo, pantsMat);
        leg.position.set(lx, 0.34, 0);
        leg.castShadow = true;
        this.avatarRoot.add(leg);
      });

      // Upper torso group (breathes & leans)
      this.torsoGroup = new THREE.Group();
      this.torsoGroup.position.set(0, 0.84, 0);
      this.avatarRoot.add(this.torsoGroup);

      // Sculpted Jacket Torso
      const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.16, 0.50, 24), jacketMat);
      chest.position.y = 0.25;
      chest.scale.set(1.06, 1.0, 0.68);
      chest.castShadow = true;
      this.torsoGroup.add(chest);

      // Glowing cyber-seam down center & collar
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.44, 0.02), accentMat);
      seam.position.set(0, 0.24, 0.138);
      this.torsoGroup.add(seam);

      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.022, 12, 24), purpleTrimMat);
      collar.rotation.x = Math.PI / 2 - 0.18;
      collar.position.set(0, 0.50, 0.01);
      this.torsoGroup.add(collar);

      // Shoulder pads
      [-0.215, 0.215].forEach((sx) => {
        const sh = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 16), sleeveMat);
        sh.position.set(sx, 0.47, 0);
        this.torsoGroup.add(sh);
      });

      // Neck
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.12, 16), skinShadowMat);
      neck.position.set(0, 0.55, 0);
      this.torsoGroup.add(neck);

      // Head Group (pivots at base of skull)
      this.headGroup = new THREE.Group();
      this.headGroup.position.set(0, 0.64, 0.01);
      this.torsoGroup.add(this.headGroup);

      const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.145, 28, 28), skinMat);
      cranium.scale.set(0.92, 1.08, 0.96);
      cranium.position.y = 0.09;
      cranium.castShadow = true;
      this.headGroup.add(cranium);

      // Ears
      [-0.132, 0.132].forEach((ex) => {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 12), skinShadowMat);
        ear.scale.set(0.55, 1.0, 0.8);
        ear.position.set(ex, 0.085, 0.0);
        this.headGroup.add(ear);
      });

      // Stylized Hair Cap
      const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.152, 24, 24, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
      hairTop.scale.set(0.94, 1.05, 1.0);
      hairTop.position.set(0, 0.105, -0.01);
      hairTop.rotation.x = -0.22;
      this.headGroup.add(hairTop);

      // Nose bridge
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.048, 10), skinShadowMat);
      nose.rotation.x = 0.35;
      nose.position.set(0, 0.078, 0.14);
      this.headGroup.add(nose);

      // Eyes & Blinking Eyelids
      this.eyeLids = [];
      [-0.048, 0.048].forEach((ex) => {
        const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 12), eyeWhiteMat);
        sclera.scale.set(1.0, 0.85, 0.55);
        sclera.position.set(ex, 0.105, 0.125);
        this.headGroup.add(sclera);

        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.010, 10, 10), irisMat);
        pupil.position.set(ex, 0.105, 0.136);
        this.headGroup.add(pupil);

        const lid = new THREE.Mesh(new THREE.SphereGeometry(0.020, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), skinMat);
        lid.position.set(ex, 0.107, 0.126);
        lid.scale.set(1.05, 0.12, 0.65);
        this.headGroup.add(lid);
        this.eyeLids.push(lid);
      });

      // Expressive Eyebrows
      this.leftBrow = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.009, 0.012), browMat);
      this.leftBrow.position.set(-0.048, 0.136, 0.132);
      this.headGroup.add(this.leftBrow);

      this.rightBrow = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.009, 0.012), browMat);
      this.rightBrow.position.set(0.048, 0.136, 0.132);
      this.headGroup.add(this.rightBrow);

      // Expressive Mouth
      this.mouthGroup = new THREE.Group();
      this.mouthGroup.position.set(0, 0.032, 0.132);
      this.mouthMesh = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0065, 10, 20, Math.PI), lipMat);
      this.mouthMesh.rotation.z = Math.PI;
      this.mouthGroup.add(this.mouthMesh);
      this.headGroup.add(this.mouthGroup);

      // Build Articulated Right & Left Arms + 5-Finger Hands
      this.rightArmRig = this._createArmRig(THREE, true, { sleeveMat, skinMat, accentMat });
      this.leftArmRig = this._createArmRig(THREE, false, { sleeveMat, skinMat, accentMat });
      this.avatarRoot.add(this.rightArmRig.group);
      this.avatarRoot.add(this.leftArmRig.group);
    }

    _createArmRig(THREE, isRight, mats) {
      const group = new THREE.Group();

      // Upper arm (length 0.27)
      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.038, 1, 14), mats.sleeveMat);
      upperArm.castShadow = true;
      group.add(upperArm);

      // Elbow joint
      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.040, 14, 14), mats.sleeveMat);
      group.add(elbow);

      // Forearm
      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 1, 14), mats.skinMat);
      forearm.castShadow = true;
      group.add(forearm);

      // Tech wristband cuff
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.032, 16), mats.accentMat);
      group.add(cuff);

      // Hand & 5 Multi-Jointed Fingers
      const handGroup = new THREE.Group();
      group.add(handGroup);

      // Palm
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.082, 0.026), mats.skinMat);
      palm.position.set(0, 0.042, 0);
      palm.castShadow = true;
      handGroup.add(palm);

      // Finger definitions: [xOffset, yBase, proxLen, midLen, distLen, radius]
      const signX = isRight ? 1 : -1;
      const fingerSpecs = [
        { name: "thumb", x: -0.040 * signX, y: 0.022, pLen: 0.030, mLen: 0.024, dLen: 0.018, r: 0.0095, isThumb: true },
        { name: "index", x: -0.026 * signX, y: 0.083, pLen: 0.034, mLen: 0.024, dLen: 0.018, r: 0.0080 },
        { name: "middle", x: -0.008 * signX, y: 0.086, pLen: 0.038, mLen: 0.026, dLen: 0.019, r: 0.0082 },
        { name: "ring", x: 0.010 * signX, y: 0.084, pLen: 0.035, mLen: 0.024, dLen: 0.018, r: 0.0078 },
        { name: "pinky", x: 0.027 * signX, y: 0.079, pLen: 0.027, mLen: 0.019, dLen: 0.015, r: 0.0068 }
      ];

      const fingers = fingerSpecs.map((spec) => {
        const basePivot = new THREE.Group();
        basePivot.position.set(spec.x, spec.y, 0);
        handGroup.add(basePivot);

        const proxMesh = new THREE.Mesh(new THREE.CylinderGeometry(spec.r * 0.92, spec.r, spec.pLen, 10), mats.skinMat);
        proxMesh.position.y = spec.pLen / 2;
        basePivot.add(proxMesh);

        const midPivot = new THREE.Group();
        midPivot.position.y = spec.pLen;
        basePivot.add(midPivot);

        const midMesh = new THREE.Mesh(new THREE.CylinderGeometry(spec.r * 0.85, spec.r * 0.92, spec.mLen, 10), mats.skinMat);
        midMesh.position.y = spec.mLen / 2;
        midPivot.add(midMesh);

        const distPivot = new THREE.Group();
        distPivot.position.y = spec.mLen;
        midPivot.add(distPivot);

        const distMesh = new THREE.Mesh(new THREE.CylinderGeometry(spec.r * 0.72, spec.r * 0.85, spec.dLen, 10), mats.skinMat);
        distMesh.position.y = spec.dLen / 2;
        distPivot.add(distMesh);

        const tip = new THREE.Mesh(new THREE.SphereGeometry(spec.r * 0.78, 8, 8), mats.skinMat);
        tip.position.y = spec.dLen;
        distPivot.add(tip);

        return { spec, basePivot, midPivot, distPivot };
      });

      return { group, upperArm, elbow, forearm, cuff, handGroup, fingers, isRight };
    }

    _orientLimbMesh(THREE, mesh, pA, pB) {
      const dir = new THREE.Vector3().subVectors(pB, pA);
      const len = Math.max(0.001, dir.length());
      mesh.position.copy(pA).addScaledVector(dir, 0.5);
      mesh.scale.set(1, len, 1);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    }

    _updateArmRig(THREE, rig, shoulderPos, elbowTarget, wristPos, wristRot, fingerExts, spread, thumbOpp) {
      // Constrain elbow naturally along shoulder->wrist plane
      const sVec = new THREE.Vector3(...shoulderPos);
      const wVec = new THREE.Vector3(...wristPos);
      const eHint = new THREE.Vector3(...elbowTarget);

      // Keep realistic total arm reach (~0.56m)
      const reachVec = new THREE.Vector3().subVectors(wVec, sVec);
      const maxReach = 0.55;
      if (reachVec.length() > maxReach) {
        reachVec.setLength(maxReach);
        wVec.copy(sVec).add(reachVec);
      }

      // Compute anatomically natural midpoint elbow biased toward eHint
      const mid = new THREE.Vector3().addVectors(sVec, wVec).multiplyScalar(0.5);
      const eDir = new THREE.Vector3().subVectors(eHint, mid);
      const chord = reachVec.length();
      const upperLen = 0.285;
      const bendAmount = Math.sqrt(Math.max(0.002, upperLen * upperLen - (chord * 0.5) * (chord * 0.5)));
      if (eDir.lengthSq() < 0.0001) eDir.set(rig.isRight ? 0.5 : -0.5, -0.5, -0.2);
      // Orthogonalize eDir against reachVec
      const rNorm = reachVec.clone().normalize();
      eDir.addScaledVector(rNorm, -eDir.dot(rNorm)).normalize();
      const elbowPos = mid.clone().addScaledVector(eDir, bendAmount);

      this._orientLimbMesh(THREE, rig.upperArm, sVec, elbowPos);
      rig.elbow.position.copy(elbowPos);
      this._orientLimbMesh(THREE, rig.forearm, elbowPos, wVec);

      // Wrist cuff near wrist
      const wristDir = new THREE.Vector3().subVectors(wVec, elbowPos).normalize();
      rig.cuff.position.copy(wVec).addScaledVector(wristDir, -0.028);
      rig.cuff.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), wristDir);

      // Hand orientation: align base up with forearm direction, then apply sign wrist rotation
      rig.handGroup.position.copy(wVec);
      const baseQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), wristDir);
      const localEuler = new THREE.Euler(wristRot[0] || 0, wristRot[1] || 0, wristRot[2] || 0, "XYZ");
      const localQuat = new THREE.Quaternion().setFromEuler(localEuler);
      rig.handGroup.quaternion.copy(baseQuat).multiply(localQuat);

      // Articulate each 3D finger
      const signX = rig.isRight ? 1 : -1;
      const spreadAngles = [-0.45, -0.18, -0.02, 0.14, 0.30];

      rig.fingers.forEach((f, idx) => {
        const ext = Math.max(0, Math.min(1, fingerExts[idx] !== undefined ? fingerExts[idx] : 1));
        const curl = 1.0 - ext; // 0 = straight, 1 = curled into palm

        if (f.spec.isThumb) {
          const opp = Math.max(0, Math.min(1, thumbOpp !== undefined ? thumbOpp : 0.25));
          f.basePivot.rotation.z = (0.55 - opp * 0.85) * signX;
          f.basePivot.rotation.x = 0.25 + opp * 0.55 + curl * 0.55;
          f.midPivot.rotation.x = curl * 0.75;
          f.distPivot.rotation.x = curl * 0.65;
        } else {
          f.basePivot.rotation.z = spreadAngles[idx] * (0.35 + spread * 0.9) * signX;
          f.basePivot.rotation.x = curl * 1.38;
          f.midPivot.rotation.x = curl * 1.48;
          f.distPivot.rotation.x = curl * 0.95;
        }
      });
    }

    _updateCameraPosition() {
      if (!this.camera) return;
      const { theta, phi, radius, targetY } = this.cam;
      const x = radius * Math.sin(phi) * Math.sin(theta);
      const y = targetY + radius * Math.cos(phi);
      const z = radius * Math.sin(phi) * Math.cos(theta);
      this.camera.position.set(x, y, z);
      this.camera.lookAt(0, targetY, 0.08);
    }

    setViewAngle(presetName) {
      const preset = VIEW_PRESETS[presetName] || VIEW_PRESETS.front;
      this.camTarget = { ...preset };
      if (presetName === "front") this.autoRotate = false;
    }

    zoom(delta) {
      this.camTarget.radius = Math.max(1.15, Math.min(3.6, this.camTarget.radius + delta));
    }

    setAutoRotate(enabled) {
      this.autoRotate = Boolean(enabled);
    }

    setSpeed(rate) {
      const val = Number(rate) || 1.0;
      this.speed = val;
      this.slowMotion = val <= 0.55;
      this._updateHud();
    }

    setSlowMotion(enabled) {
      if (enabled) {
        if (!this.slowMotion) this.prevSpeedBeforeSlowMo = this.speed || 1.0;
        this.slowMotion = true;
        this.speed = 0.4;
      } else {
        this.slowMotion = false;
        this.speed = this.prevSpeedBeforeSlowMo > 0.55 ? this.prevSpeedBeforeSlowMo : 1.0;
      }
      this._updateHud();
      return this.slowMotion;
    }

    toggleSlowMotion() {
      return this.setSlowMotion(!this.slowMotion);
    }

    buildSequenceFromText(text, allowFingerspell = true) {
      const cleaned = (text || "").trim();
      if (!cleaned) return [];

      const rawWords = cleaned.split(/\s+/);
      const tokens = [];

      for (let i = 0; i < rawWords.length; i++) {
        // Check 3-word phrase ("I LOVE YOU")
        if (i + 2 < rawWords.length) {
          const three = `${rawWords[i]} ${rawWords[i + 1]} ${rawWords[i + 2]}`
            .replace(/[.,!?।]/g, "")
            .toUpperCase();
          if (WORD_POSES[three]) {
            tokens.push({ display: three, key: three, type: "word", supported: true });
            i += 2;
            continue;
          }
        }

        // Check 2-word phrase ("THANK YOU", "माफ करा")
        if (i + 1 < rawWords.length) {
          const twoRaw = `${rawWords[i]} ${rawWords[i + 1]}`.replace(/[.,!?।]/g, "");
          const twoUpper = twoRaw.toUpperCase();
          const twoAlias = MULTILINGUAL_ALIASES[twoRaw] || MULTILINGUAL_ALIASES[twoUpper];
          if (WORD_POSES[twoUpper] || twoAlias) {
            const key = twoAlias || twoUpper;
            tokens.push({ display: twoRaw, key, type: "word", supported: true });
            i++;
            continue;
          }
        }

        const rawClean = rawWords[i].replace(/[.,!?।"'()]/g, "");
        const upper = rawClean.toUpperCase();
        const aliasKey = MULTILINGUAL_ALIASES[rawClean] || MULTILINGUAL_ALIASES[upper];

        if (!rawClean) continue;

        if (aliasKey && WORD_POSES[aliasKey]) {
          tokens.push({ display: rawClean, key: aliasKey, type: "word", supported: true });
        } else if (WORD_POSES[upper]) {
          tokens.push({ display: upper, key: upper, type: "word", supported: true });
        } else if (this.catalogMap.has(upper)) {
          tokens.push({ display: upper, key: upper, type: "sign", supported: true });
        } else if (allowFingerspell && /^[A-Z0-9]+$/.test(upper)) {
          for (const ch of upper) {
            if (this.catalogMap.has(ch) || /[A-Z0-9]/.test(ch)) {
              tokens.push({ display: ch, key: ch, type: "char", supported: true });
            }
          }
        } else {
          tokens.push({ display: rawWords[i], key: null, type: "unsupported", supported: false });
        }
      }

      return tokens;
    }

    poseForToken(token) {
      if (!token || !token.supported) {
        return { ...clonePose(DEFAULT_POSE), label: "Translation unavailable", unsupported: true, smile: -0.2, headYaw: 0.1 };
      }
      const key = String(token.key).toUpperCase();
      if (WORD_POSES[key]) {
        return { ...clonePose(DEFAULT_POSE), ...WORD_POSES[key], label: token.display };
      }
      const cat = this.catalogMap.get(key);
      const override = LETTER_POSE_OVERRIDES[key] || {};
      return {
        ...clonePose(DEFAULT_POSE),
        rHand: [0.24, 1.36, 0.34],
        rElbowHint: [0.34, 1.14, 0.06],
        rWristRot: [0.05, -0.1, 0.0],
        rFingers: cat && cat.fingers ? [...cat.fingers] : [1, 1, 1, 1, 1],
        motion: cat && cat.motion ? cat.motion : "hold",
        smile: 0.5,
        ...override,
        label: token.display
      };
    }

    loadSequence(tokens, opts = {}) {
      this.sequence = tokens || [];
      this.currentIndex = 0;
      this.stepProgress = 0;
      if (opts.loop !== undefined) this.loopDemo = Boolean(opts.loop);

      if (this.sequence.length > 0) {
        this.targetPose = this.poseForToken(this.sequence[0]);
        this.playing = true;
        this.onTokenChange && this.onTokenChange(0, this.sequence[0]);
      } else {
        this.targetPose = clonePose(DEFAULT_POSE);
        this.playing = false;
      }
      this._updateHud();
    }

    demonstrateSign(text, opts = {}) {
      const tokens = this.buildSequenceFromText(text, true);
      this.loadSequence(tokens, opts);
      return tokens;
    }

    jumpToIndex(idx) {
      if (!this.sequence.length || idx < 0 || idx >= this.sequence.length) return;
      this.currentIndex = idx;
      this.stepProgress = 0;
      this.targetPose = this.poseForToken(this.sequence[idx]);
      this.playing = true;
      this.onTokenChange && this.onTokenChange(idx, this.sequence[idx]);
      this._updateHud();
    }

    play() {
      if (!this.sequence.length) return;
      if (this.currentIndex >= this.sequence.length) {
        this.currentIndex = 0;
        this.stepProgress = 0;
      }
      this.targetPose = this.poseForToken(this.sequence[this.currentIndex]);
      this.playing = true;
      this.onTokenChange && this.onTokenChange(this.currentIndex, this.sequence[this.currentIndex]);
      this._updateHud();
    }

    pause() {
      this.playing = false;
      this._updateHud();
    }

    replay() {
      if (!this.sequence.length) return;
      this.currentIndex = 0;
      this.stepProgress = 0;
      this.targetPose = this.poseForToken(this.sequence[0]);
      this.playing = true;
      this.onTokenChange && this.onTokenChange(0, this.sequence[0]);
      this._updateHud();
    }

    _updateHud() {
      if (this.hudLabelEl) {
        const lbl = this.targetPose?.unsupported
          ? (window.SVI18n ? window.SVI18n.t("trans_unavail_badge") : "Translation unavailable")
          : `${this.targetPose?.label || "Ready"}`;
        this.hudLabelEl.textContent = lbl;
      }
      if (this.hudPillEl) {
        this.hudPillEl.classList.toggle("is-unsupported", Boolean(this.targetPose?.unsupported));
        this.hudPillEl.classList.toggle("is-playing", Boolean(this.playing));
      }
      if (this.hudSpeedEl) {
        this.hudSpeedEl.textContent = this.slowMotion ? `${this.speed}x Slow-Mo` : `${this.speed}x`;
        this.hudSpeedEl.classList.toggle("is-slowmo", this.slowMotion);
      }
    }

    lerp(a, b, t) {
      return a + (b - a) * t;
    }

    loop(ts) {
      const dt = Math.min(0.05, (ts - (this.lastTime || ts)) / 1000);
      this.lastTime = ts;
      const timeSec = ts / 1000;

      if (this.playing && this.sequence.length > 0) {
        const currentToken = this.sequence[this.currentIndex];
        const duration = currentToken && currentToken.type === "char" ? 1.1 : 1.55;
        this.stepProgress += (dt * this.speed) / duration;
        if (this.stepProgress >= 1) {
          this.stepProgress = 0;
          this.currentIndex += 1;
          if (this.currentIndex >= this.sequence.length) {
            if (this.loopDemo) {
              this.currentIndex = 0;
              this.targetPose = this.poseForToken(this.sequence[0]);
              this.onTokenChange && this.onTokenChange(0, this.sequence[0]);
            } else {
              this.playing = false;
              this.targetPose = clonePose(DEFAULT_POSE);
              this.onFinish && this.onFinish();
            }
          } else {
            this.targetPose = this.poseForToken(this.sequence[this.currentIndex]);
            this.onTokenChange && this.onTokenChange(this.currentIndex, this.sequence[this.currentIndex]);
          }
          this._updateHud();
        }
      }

      // Smooth pose interpolation
      const smooth = Math.min(1, dt * (7.5 * Math.max(0.45, this.speed)));
      for (let i = 0; i < 3; i++) {
        this.currentPose.rHand[i] = this.lerp(this.currentPose.rHand[i], this.targetPose.rHand[i], smooth);
        this.currentPose.rElbowHint[i] = this.lerp(this.currentPose.rElbowHint[i], this.targetPose.rElbowHint[i], smooth);
        this.currentPose.rWristRot[i] = this.lerp(this.currentPose.rWristRot[i], this.targetPose.rWristRot[i], smooth);
        this.currentPose.lHand[i] = this.lerp(this.currentPose.lHand[i], this.targetPose.lHand[i], smooth);
        this.currentPose.lElbowHint[i] = this.lerp(this.currentPose.lElbowHint[i], this.targetPose.lElbowHint[i], smooth);
        this.currentPose.lWristRot[i] = this.lerp(this.currentPose.lWristRot[i], this.targetPose.lWristRot[i], smooth);
      }
      for (let i = 0; i < 5; i++) {
        this.currentPose.rFingers[i] = this.lerp(this.currentPose.rFingers[i], this.targetPose.rFingers[i], smooth);
        this.currentPose.lFingers[i] = this.lerp(this.currentPose.lFingers[i], this.targetPose.lFingers[i], smooth);
      }
      ["rSpread", "rThumbOpp", "headTilt", "headYaw", "headNod", "torsoLean", "smile", "browLift", "mouthOpen"].forEach((k) => {
        this.currentPose[k] = this.lerp(this.currentPose[k], this.targetPose[k] ?? DEFAULT_POSE[k], smooth);
      });
      this.currentPose.motion = this.targetPose.motion;
      this.currentPose.label = this.targetPose.label;
      this.currentPose.unsupported = this.targetPose.unsupported;

      // Update camera orbit smoothing
      if (this.autoRotate && !this.isDragging) {
        this.camTarget.theta += dt * 0.28;
      }
      const camSmooth = Math.min(1, dt * 8);
      ["theta", "phi", "radius", "targetY"].forEach((k) => {
        this.cam[k] = this.lerp(this.cam[k], this.camTarget[k], camSmooth);
      });

      if (this.mode === "3d") {
        this._render3D(timeSec, dt);
      } else {
        this._render2DFallback(timeSec);
      }

      this.rafId = requestAnimationFrame((t) => this.loop(t));
    }

    _computeDynamicOffsets(timeSec) {
      const p = this.currentPose;
      const spd = Math.max(0.35, this.speed);
      const t = timeSec * spd;
      let rx = 0, ry = 0, rz = 0, wristRoll = 0, nodExtra = 0, yawExtra = 0;

      if (p.motion === "wave") {
        rx = Math.sin(t * 5.2) * 0.065;
        wristRoll = Math.sin(t * 5.2) * 0.35;
      } else if (p.motion === "urgent_wave") {
        rx = Math.sin(t * 9.5) * 0.085;
        wristRoll = Math.sin(t * 9.5) * 0.45;
        ry = Math.cos(t * 9.5) * 0.03;
      } else if (p.motion === "chin_out") {
        const wave = (Math.sin(t * 3.8) + 1) * 0.5;
        rz = wave * 0.14;
        ry = -wave * 0.06;
        nodExtra = wave * 0.08;
      } else if (p.motion === "nod") {
        const wave = Math.sin(t * 6.0);
        ry = wave * 0.045;
        nodExtra = wave * 0.10;
      } else if (p.motion === "shake_no") {
        yawExtra = Math.sin(t * 6.2) * 0.14;
        rx = Math.sin(t * 6.2) * 0.02;
      } else if (p.motion === "circle") {
        rx = Math.cos(t * 4.5) * 0.05;
        ry = Math.sin(t * 4.5) * 0.05;
      } else if (p.motion === "lift") {
        const lift = (Math.sin(t * 3.6) + 1) * 0.5;
        ry = lift * 0.10;
      } else if (p.motion === "tap") {
        ry = Math.sin(t * 6.0) * 0.035;
        rz = Math.sin(t * 6.0) * 0.025;
      } else if (p.motion === "cross") {
        const ph = (t * 2.2) % 2;
        if (ph < 1) {
          ry = (0.5 - ph) * 0.07;
        } else {
          rz = (ph - 1.5) * 0.07;
        }
      } else if (p.motion === "pulse") {
        rz = Math.sin(t * 3.5) * 0.045;
      } else {
        ry = Math.sin(timeSec * 1.6) * 0.012;
      }

      return { rx, ry, rz, wristRoll, nodExtra, yawExtra };
    }

    _render3D(timeSec, dt) {
      const THREE = window.THREE;
      if (!THREE || !this.renderer) return;

      const p = this.currentPose;
      const off = this._computeDynamicOffsets(timeSec);

      // Subtle breathing & torso posture
      const breathe = Math.sin(timeSec * 1.9) * 0.008;
      this.torsoGroup.position.y = 0.84 + breathe;
      this.torsoGroup.rotation.x = p.torsoLean;
      this.torsoGroup.rotation.y = Math.sin(timeSec * 0.9) * 0.03;

      // Head expression & movement
      this.headGroup.rotation.z = p.headTilt;
      this.headGroup.rotation.y = p.headYaw + off.yawExtra;
      this.headGroup.rotation.x = p.headNod + off.nodExtra;

      // Natural blinking every ~4 seconds
      const blinkCycle = timeSec % 4.2;
      const blinkScale = blinkCycle > 4.05 ? Math.sin(((blinkCycle - 4.05) / 0.15) * Math.PI) * 0.95 : 0.12;
      this.eyeLids.forEach((lid) => {
        lid.scale.y = Math.max(0.12, blinkScale);
      });

      // Eyebrow raise / furrow
      const browY = 0.136 + p.browLift * 0.014;
      this.leftBrow.position.y = browY;
      this.rightBrow.position.y = browY;
      this.leftBrow.rotation.z = p.browLift * 0.2;
      this.rightBrow.rotation.z = -p.browLift * 0.2;

      // Mouth smile / concern / open
      const s = p.smile;
      this.mouthMesh.rotation.z = s >= 0 ? Math.PI : 0;
      this.mouthMesh.scale.set(1, Math.max(0.25, Math.abs(s) + p.mouthOpen * 0.6), 1);

      // Update Arm Rigs
      const rightShoulder = [0.215, 1.31 + breathe, 0.0];
      const leftShoulder = [-0.215, 1.31 + breathe, 0.0];

      const rHandPos = [p.rHand[0] + off.rx, p.rHand[1] + off.ry, p.rHand[2] + off.rz];
      const rWristRot = [p.rWristRot[0], p.rWristRot[1], p.rWristRot[2] + off.wristRoll];

      this._updateArmRig(
        THREE,
        this.rightArmRig,
        rightShoulder,
        p.rElbowHint,
        rHandPos,
        rWristRot,
        p.rFingers,
        p.rSpread,
        p.rThumbOpp
      );

      this._updateArmRig(
        THREE,
        this.leftArmRig,
        leftShoulder,
        p.lElbowHint,
        p.lHand,
        p.lWristRot,
        p.lFingers,
        0.2,
        0.25
      );

      // Rotate holographic stage rings & particles
      if (this.holoRing1) this.holoRing1.rotation.z += dt * 0.35;
      if (this.holoRing2) this.holoRing2.rotation.z -= dt * 0.55;
      if (this.ambientParticles) this.ambientParticles.rotation.y += dt * 0.08;

      this._updateCameraPosition();
      this.renderer.render(this.scene, this.camera);
    }

    _render2DFallback(timeSec) {
      const ctx = this.ctx2d;
      if (!ctx || !this.fallbackCanvas) return;
      const w = this.fallbackCanvas.width;
      const h = this.fallbackCanvas.height;
      ctx.clearRect(0, 0, w, h);

      const p = this.currentPose;
      const off = this._computeDynamicOffsets(timeSec);

      // Holographic gradient backdrop
      const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.36, 20, w * 0.5, h * 0.5, w * 0.55);
      bgGrad.addColorStop(0, "rgba(56, 189, 248, 0.25)");
      bgGrad.addColorStop(0.55, "rgba(124, 58, 237, 0.16)");
      bgGrad.addColorStop(1, "rgba(6, 11, 25, 0)");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Hologram platform ellipse
      ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.90, w * 0.26, 22, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Rotate yaw illusion based on camera theta
      const yawFactor = Math.cos(this.cam.theta);
      const cx = w * 0.5;
      const shoulderY = h * 0.48;
      const shoulderSpan = w * 0.16 * Math.max(0.45, Math.abs(yawFactor));

      const torsoGrad = ctx.createLinearGradient(cx - shoulderSpan, shoulderY, cx + shoulderSpan, h * 0.9);
      torsoGrad.addColorStop(0, "#1d4ed8");
      torsoGrad.addColorStop(1, "#4c1d95");
      ctx.fillStyle = torsoGrad;
      ctx.beginPath();
      ctx.moveTo(cx - shoulderSpan, shoulderY);
      ctx.quadraticCurveTo(cx, shoulderY - 14, cx + shoulderSpan, shoulderY);
      ctx.lineTo(cx + shoulderSpan * 1.1, h * 0.88);
      ctx.lineTo(cx - shoulderSpan * 1.1, h * 0.88);
      ctx.closePath();
      ctx.fill();

      // Head
      ctx.fillStyle = "#f1c29b";
      ctx.fillRect(cx - 14, shoulderY - 34, 28, 36);
      ctx.save();
      ctx.translate(cx, shoulderY - 72 + p.headNod * 60);
      ctx.rotate(p.headTilt);
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.arc(0, -8, 42, Math.PI, 0);
      ctx.fill();

      const faceGrad = ctx.createRadialGradient(-10, -10, 6, 0, 0, 44);
      faceGrad.addColorStop(0, "#ffd8b8");
      faceGrad.addColorStop(1, "#e5a97e");
      ctx.fillStyle = faceGrad;
      ctx.beginPath();
      ctx.ellipse(0, 4, 35, 42, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(-13, -2, 4, 0, Math.PI * 2);
      ctx.arc(13, -2, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#9a3412";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 11, 12, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.restore();

      const mapX = (x3) => cx - x3 * w * 0.62 * yawFactor;
      const mapY = (y3) => h * (1.18 - y3 * 0.56);

      this._draw2DArm(ctx, cx + shoulderSpan - 6, shoulderY + 8, mapX(p.lElbowHint[0]), mapY(p.lElbowHint[1]), mapX(p.lHand[0]), mapY(p.lHand[1]), p.lFingers, false);
      this._draw2DArm(ctx, cx - shoulderSpan + 6, shoulderY + 8, mapX(p.rElbowHint[0]), mapY(p.rElbowHint[1]), mapX(p.rHand[0] + off.rx), mapY(p.rHand[1] + off.ry), p.rFingers, true);
    }

    _draw2DArm(ctx, sx, sy, ex, ey, hx, hy, fingers, isPrimary) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.strokeStyle = "#2563eb";
      ctx.lineWidth = 20;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      ctx.strokeStyle = "#f1c29b";
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(hx, hy);
      ctx.stroke();

      ctx.fillStyle = "#ffd5b4";
      ctx.strokeStyle = isPrimary ? "#38bdf8" : "rgba(255,255,255,0.25)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hx, hy, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const offsets = [-12, -7, -1, 5, 11];
      const baseAngles = [-0.85, -0.25, -0.05, 0.15, 0.35];
      const lengths = [17, 24, 27, 25, 20];
      fingers.forEach((ext, i) => {
        const len = 7 + ext * (lengths[i] - 7);
        const angle = baseAngles[i] - Math.PI / 2;
        const fx = hx + offsets[i];
        const fy = hy - 6;
        ctx.strokeStyle = ext > 0.5 ? "#ffe2c9" : "#dfb18e";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + Math.cos(angle) * len, fy + Math.sin(angle) * len);
        ctx.stroke();
      });
      ctx.restore();
    }

    destroy() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      if (this._ro) this._ro.disconnect();
      if (this.renderer) {
        this.renderer.dispose();
      }
    }
  }

  window.SignAvatarPlayer = SignAvatarPlayer;
})();
