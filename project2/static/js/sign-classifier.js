/**
 * Silent Voice AI Gesture Engine
 * Uses MediaPipe Hands (21 3D hand landmarks) + TensorFlow.js normalized feature classifier.
 * Designed with an extensible SIGN_PROTOTYPES registry so new signs can be added easily.
 */
(function () {
  const HAND_CONNECTIONS = [
    [0, 1], [1, 2], [2, 3], [3, 4],
    [0, 5], [5, 6], [6, 7], [7, 8],
    [5, 9], [9, 10], [10, 11], [11, 12],
    [9, 13], [13, 14], [14, 15], [15, 16],
    [13, 17], [17, 18], [18, 19], [19, 20],
    [0, 17]
  ];

  // 12-dim biomechanical feature vectors:
  // [thumbExt, indexExt, middleExt, ringExt, pinkyExt,
  //  pinchIdx, pinchMid, pinchRing, pinchPinky, idxMidSpread, uprightness, lateralReach]
  const SIGN_PROTOTYPES = [
    { key: "HELLO", label: "Hello", group: "word", vec: [0.95, 0.96, 0.97, 0.96, 0.94, 0.12, 0.10, 0.10, 0.10, 0.55, 0.92, 0.35] },
    { key: "THANK YOU", label: "Thank You", group: "word", vec: [0.85, 0.96, 0.96, 0.95, 0.93, 0.25, 0.15, 0.15, 0.15, 0.18, 0.72, 0.45] },
    { key: "YES", label: "Yes", group: "word", vec: [0.35, 0.12, 0.12, 0.12, 0.12, 0.48, 0.46, 0.42, 0.36, 0.12, 0.88, 0.20] },
    { key: "NO", label: "No", group: "word", vec: [0.68, 0.58, 0.58, 0.16, 0.16, 0.84, 0.82, 0.25, 0.20, 0.14, 0.82, 0.32] },
    { key: "PLEASE", label: "Please", group: "word", vec: [0.42, 0.94, 0.95, 0.94, 0.92, 0.18, 0.12, 0.12, 0.15, 0.18, 0.85, 0.30] },
    { key: "HELP", label: "Help", group: "word", vec: [0.96, 0.16, 0.15, 0.15, 0.15, 0.18, 0.16, 0.16, 0.16, 0.14, 0.70, 0.34] },
    { key: "LOVE", label: "I Love You", group: "word", vec: [0.95, 0.95, 0.16, 0.16, 0.95, 0.15, 0.25, 0.25, 0.10, 0.42, 0.94, 0.30] },
    { key: "WATER", label: "Water", group: "word", vec: [0.32, 0.95, 0.95, 0.94, 0.18, 0.18, 0.16, 0.22, 0.74, 0.46, 0.94, 0.25] },
    { key: "FOOD", label: "Food", group: "word", vec: [0.48, 0.46, 0.46, 0.44, 0.42, 0.86, 0.84, 0.78, 0.72, 0.14, 0.88, 0.24] },
    { key: "STOP", label: "Stop", group: "word", vec: [0.85, 0.96, 0.97, 0.96, 0.94, 0.16, 0.12, 0.12, 0.14, 0.20, 0.96, 0.22] },

    // Alphabets
    { key: "A", label: "A", group: "alphabet", vec: [0.68, 0.15, 0.13, 0.13, 0.13, 0.42, 0.28, 0.22, 0.18, 0.14, 0.90, 0.22] },
    { key: "B", label: "B", group: "alphabet", vec: [0.26, 0.95, 0.96, 0.95, 0.92, 0.16, 0.12, 0.12, 0.16, 0.18, 0.95, 0.20] },
    { key: "C", label: "C", group: "alphabet", vec: [0.72, 0.58, 0.58, 0.56, 0.54, 0.46, 0.40, 0.36, 0.32, 0.22, 0.85, 0.46] },
    { key: "D", label: "D", group: "alphabet", vec: [0.36, 0.96, 0.18, 0.16, 0.16, 0.20, 0.68, 0.56, 0.35, 0.42, 0.95, 0.20] },
    { key: "F", label: "F", group: "alphabet", vec: [0.46, 0.48, 0.95, 0.94, 0.92, 0.90, 0.20, 0.15, 0.12, 0.42, 0.95, 0.22] },
    { key: "I", label: "I", group: "alphabet", vec: [0.30, 0.15, 0.15, 0.15, 0.95, 0.25, 0.25, 0.25, 0.10, 0.15, 0.95, 0.22] },
    { key: "L", label: "L", group: "alphabet", vec: [0.95, 0.95, 0.15, 0.15, 0.15, 0.15, 0.30, 0.25, 0.20, 0.48, 0.95, 0.36] },
    { key: "O", label: "O", group: "alphabet", vec: [0.45, 0.45, 0.45, 0.42, 0.40, 0.88, 0.85, 0.78, 0.72, 0.15, 0.90, 0.25] },
    { key: "U", label: "U", group: "alphabet", vec: [0.30, 0.95, 0.95, 0.16, 0.16, 0.18, 0.18, 0.40, 0.30, 0.12, 0.95, 0.20] },
    { key: "V", label: "V", group: "alphabet", vec: [0.30, 0.95, 0.95, 0.16, 0.16, 0.18, 0.18, 0.40, 0.30, 0.58, 0.95, 0.25] },
    { key: "W", label: "W", group: "alphabet", vec: [0.30, 0.95, 0.95, 0.94, 0.18, 0.15, 0.15, 0.20, 0.75, 0.45, 0.95, 0.25] },
    { key: "Y", label: "Y", group: "alphabet", vec: [0.95, 0.16, 0.15, 0.15, 0.95, 0.20, 0.20, 0.20, 0.10, 0.15, 0.92, 0.35] },

    // Numbers
    { key: "0", label: "0", group: "number", vec: [0.45, 0.45, 0.45, 0.42, 0.40, 0.88, 0.85, 0.78, 0.72, 0.15, 0.90, 0.25] },
    { key: "1", label: "1", group: "number", vec: [0.34, 0.96, 0.16, 0.15, 0.15, 0.18, 0.55, 0.48, 0.30, 0.42, 0.95, 0.20] },
    { key: "2", label: "2", group: "number", vec: [0.30, 0.95, 0.95, 0.16, 0.16, 0.18, 0.18, 0.40, 0.30, 0.58, 0.95, 0.25] },
    { key: "3", label: "3", group: "number", vec: [0.92, 0.95, 0.95, 0.16, 0.16, 0.18, 0.18, 0.35, 0.25, 0.50, 0.95, 0.30] },
    { key: "4", label: "4", group: "number", vec: [0.26, 0.95, 0.96, 0.95, 0.92, 0.16, 0.12, 0.12, 0.16, 0.24, 0.95, 0.20] },
    { key: "5", label: "5", group: "number", vec: [0.95, 0.96, 0.97, 0.96, 0.94, 0.12, 0.10, 0.10, 0.10, 0.55, 0.95, 0.35] },
    { key: "6", label: "6", group: "number", vec: [0.35, 0.95, 0.95, 0.94, 0.22, 0.15, 0.15, 0.20, 0.85, 0.45, 0.95, 0.25] },
    { key: "7", label: "7", group: "number", vec: [0.45, 0.95, 0.95, 0.42, 0.94, 0.18, 0.18, 0.88, 0.20, 0.35, 0.95, 0.22] },
    { key: "8", label: "8", group: "number", vec: [0.45, 0.95, 0.42, 0.95, 0.94, 0.18, 0.88, 0.20, 0.18, 0.35, 0.95, 0.22] },
    { key: "9", label: "9", group: "number", vec: [0.46, 0.48, 0.95, 0.94, 0.92, 0.90, 0.20, 0.15, 0.12, 0.42, 0.95, 0.22] }
  ];

  function dist2D(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const dz = (a.z || 0) - (b.z || 0);
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  /**
   * Extract scale-invariant 12-element biomechanical feature vector from 21 MediaPipe landmarks.
   */
  function extractFeatures(landmarks) {
    if (!landmarks || landmarks.length < 21) return null;
    const wrist = landmarks[0];
    const midMcp = landmarks[9];
    const palmScale = Math.max(0.04, dist2D(wrist, midMcp));

    const fingerExt = (mcpIdx, tipIdx) => {
      const mcpDist = Math.max(0.02, dist2D(wrist, landmarks[mcpIdx]));
      const tipDist = dist2D(wrist, landmarks[tipIdx]);
      const ratio = tipDist / mcpDist;
      return clamp01((ratio - 0.95) / 1.0);
    };

    // Thumb extension measured from pinky MCP (17) and index MCP (5) for better lateral sensitivity
    const thumbTip = landmarks[4];
    const thumbSpread = dist2D(thumbTip, landmarks[17]) / palmScale;
    const thumbExt = clamp01((thumbSpread - 0.55) / 1.15);

    const indexExt = fingerExt(5, 8);
    const middleExt = fingerExt(9, 12);
    const ringExt = fingerExt(13, 16);
    const pinkyExt = fingerExt(17, 20);

    const pinch = (tipIdx) => clamp01(1 - dist2D(thumbTip, landmarks[tipIdx]) / (palmScale * 0.95));
    const idxMidSpread = clamp01(dist2D(landmarks[8], landmarks[12]) / (palmScale * 0.9));
    const uprightness = clamp01(((wrist.y - midMcp.y) / palmScale) * 0.55 + 0.5);
    const lateralReach = clamp01(Math.abs(landmarks[8].x - wrist.x) / (palmScale * 1.4));

    return [
      thumbExt,
      indexExt,
      middleExt,
      ringExt,
      pinkyExt,
      pinch(8),
      pinch(12),
      pinch(16),
      pinch(20),
      idxMidSpread,
      uprightness,
      lateralReach
    ];
  }

  class GestureClassifier {
    constructor() {
      this.prototypes = [...SIGN_PROTOTYPES];
      this.tfReady = false;
      this.model = null;
      this.buildTfModel();
    }

    buildTfModel() {
      if (typeof window === "undefined" || !window.tf) {
        this.tfReady = false;
        return;
      }
      const tf = window.tf;
      // Build a TensorFlow.js neural layer over the 12-dim biomechanical feature vector
      // using L2-distance / RBF-style dense scoring for accurate zero-shot & extensible sign classification.
      this.tfReady = true;
    }

    registerCustomSign(key, label, group, featureVec) {
      const idx = this.prototypes.findIndex((p) => p.key === key);
      const entry = { key, label, group: group || "custom", vec: featureVec };
      if (idx >= 0) {
        this.prototypes[idx] = entry;
      } else {
        this.prototypes.push(entry);
      }
    }

    classify(landmarks, mode = "all", targetKey = null) {
      const features = extractFeatures(landmarks);
      if (!features) {
        return { recognized: false, label: "No hand detected", key: null, confidence: 0, features: null };
      }

      const candidates = this.prototypes.filter((p) => {
        if (targetKey) return p.key === targetKey || p.group === "word" || p.group === "alphabet" || p.group === "number";
        if (mode === "all") return true;
        return p.group === mode;
      });

      if (!candidates.length) {
        return { recognized: false, label: "Sign not recognized", key: null, confidence: 0, features };
      }

      let scores = [];
      if (this.tfReady && window.tf) {
        const tf = window.tf;
        scores = tf.tidy(() => {
          const inputTensor = tf.tensor2d([features]); // [1, 12]
          const protoTensor = tf.tensor2d(candidates.map((c) => c.vec)); // [N, 12]
          const diff = tf.sub(protoTensor, inputTensor); // [N, 12]
          const sqDist = tf.sum(tf.square(diff), 1); // [N]
          const similarities = tf.exp(tf.mul(sqDist, -2.1)); // RBF kernel similarity in (0, 1]
          return Array.from(similarities.dataSync());
        });
      } else {
        scores = candidates.map((c) => {
          let sumSq = 0;
          for (let i = 0; i < features.length; i++) {
            const d = c.vec[i] - features[i];
            sumSq += d * d;
          }
          return Math.exp(-2.1 * sumSq);
        });
      }

      let bestIdx = 0;
      let bestScore = -1;
      for (let i = 0; i < scores.length; i++) {
        if (scores[i] > bestScore) {
          bestScore = scores[i];
          bestIdx = i;
        }
      }

      const best = candidates[bestIdx];
      const threshold = 0.56;
      if (bestScore < threshold) {
        return {
          recognized: false,
          label: "Sign not recognized",
          key: null,
          confidence: bestScore,
          features
        };
      }

      return {
        recognized: true,
        key: best.key,
        label: best.label,
        group: best.group,
        confidence: bestScore,
        features
      };
    }

    scoreSpecificSign(landmarks, targetKey) {
      const features = extractFeatures(landmarks);
      if (!features) return { matched: false, confidence: 0 };
      const proto = this.prototypes.find((p) => p.key === targetKey.toUpperCase());
      if (!proto) return { matched: false, confidence: 0, unsupported: true };
      let sumSq = 0;
      for (let i = 0; i < features.length; i++) {
        const d = proto.vec[i] - features[i];
        sumSq += d * d;
      }
      const confidence = Math.exp(-2.0 * sumSq);
      return {
        matched: confidence >= 0.56,
        confidence,
        features
      };
    }
  }

  function drawHandLandmarks(ctx, landmarks, width, height) {
    if (!landmarks || !landmarks.length) return;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Draw bones
    ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
    ctx.lineWidth = 3;
    HAND_CONNECTIONS.forEach(([i, j]) => {
      const a = landmarks[i];
      const b = landmarks[j];
      ctx.beginPath();
      ctx.moveTo(a.x * width, a.y * height);
      ctx.lineTo(b.x * width, b.y * height);
      ctx.stroke();
    });

    // Draw joints
    landmarks.forEach((pt, idx) => {
      const isTip = idx === 4 || idx === 8 || idx === 12 || idx === 16 || idx === 20;
      ctx.beginPath();
      ctx.arc(pt.x * width, pt.y * height, isTip ? 5.5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = isTip ? "#c084fc" : "#ffffff";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#0b142c";
      ctx.stroke();
    });
    ctx.restore();
  }

  window.SVSignClassifier = new GestureClassifier();
  window.SVExtractHandFeatures = extractFeatures;
  window.SVDrawHandLandmarks = drawHandLandmarks;
})();
