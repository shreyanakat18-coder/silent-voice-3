/**
 * Silent Voice Global App Utilities:
 * - Service Worker registration & PWA Install prompt
 * - Toast notifications
 * - Unified storage & backend sync helper (supports both authenticated SQLite & offline/guest localStorage)
 */

(function () {
  let deferredPrompt = null;

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    const btn = document.getElementById("pwaInstallBtn");
    if (btn) btn.classList.remove("d-none");
  });

  document.addEventListener("DOMContentLoaded", () => {
    const installBtn = document.getElementById("pwaInstallBtn");
    if (installBtn) {
      installBtn.addEventListener("click", async () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === "accepted") {
          window.SVToast(window.SVI18n ? window.SVI18n.t("msg_pwa_installed") : "Silent Voice installed as an app!", "success");
        }
        deferredPrompt = null;
        installBtn.classList.add("d-none");
      });
    }

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignore service worker registration errors in restricted contexts
      });
    }

    // Apply stored guest high-contrast preference if not overridden by server user
    if (!document.body.classList.contains("high-contrast")) {
      const guestSettings = window.SVStorage.getGuestSettings();
      if (guestSettings.high_contrast) {
        document.body.classList.add("high-contrast");
      }
    }
  });

  window.SVToast = function (message, variant = "info") {
    const container = document.getElementById("svToastContainer");
    if (!container) return;
    const colors = {
      success: "text-bg-success",
      danger: "text-bg-danger",
      warning: "text-bg-warning",
      info: "text-bg-primary",
    };
    const toastEl = document.createElement("div");
    toastEl.className = `toast align-items-center ${colors[variant] || colors.info} border-0`;
    toastEl.setAttribute("role", "status");
    toastEl.setAttribute("aria-live", "polite");
    toastEl.innerHTML = `
      <div class="d-flex">
        <div class="toast-body fw-medium">${escapeHtml(message)}</div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
      </div>
    `;
    container.appendChild(toastEl);
    if (window.bootstrap && window.bootstrap.Toast) {
      const t = new window.bootstrap.Toast(toastEl, { delay: 3200 });
      t.show();
      toastEl.addEventListener("hidden.bs.toast", () => toastEl.remove());
    } else {
      setTimeout(() => toastEl.remove(), 3200);
    }
  };

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  window.SVEscapeHtml = escapeHtml;

  window.SVStorage = {
    getGuestSettings() {
      try {
        return JSON.parse(localStorage.getItem("sv_guest_settings") || "{}");
      } catch {
        return {};
      }
    },
    saveGuestSettings(settings) {
      const merged = { ...this.getGuestSettings(), ...settings };
      localStorage.setItem("sv_guest_settings", JSON.stringify(merged));
      return merged;
    },
    async logHistory(direction, sourceText, translatedText, confidence = 1.0) {
      const entry = {
        id: Date.now(),
        direction,
        source_text: sourceText,
        translated_text: translatedText,
        confidence,
        created_at: new Date().toISOString(),
      };
      // Always store locally for instant offline access
      try {
        const list = JSON.parse(localStorage.getItem("sv_guest_history") || "[]");
        list.unshift(entry);
        localStorage.setItem("sv_guest_history", JSON.stringify(list.slice(0, 40)));
      } catch {}

      try {
        const res = await fetch("/api/history", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            direction,
            source_text: sourceText,
            translated_text: translatedText,
            confidence,
          }),
        });
        if (res.ok) return await res.json();
      } catch {}
      return { item: entry };
    },
    async recordLearning(signKey, category, success) {
      try {
        const progress = JSON.parse(localStorage.getItem("sv_guest_progress") || "{}");
        const prev = progress[signKey] || { sign_key: signKey, category, attempts: 0, successes: 0, mastery_score: 0, completed: 0 };
        prev.attempts += 1;
        if (success) prev.successes += 1;
        prev.mastery_score = Math.min(100, Math.round((prev.successes / prev.attempts) * 100));
        if (success) prev.completed = 1;
        prev.last_practiced = new Date().toISOString();
        progress[signKey] = prev;
        localStorage.setItem("sv_guest_progress", JSON.stringify(progress));
      } catch {}

      try {
        const res = await fetch("/api/learning/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sign_key: signKey, category, success }),
        });
        if (res.ok) return await res.json();
      } catch {}
      return null;
    },
    async toggleFavorite(signKey, category) {
      try {
        const favs = JSON.parse(localStorage.getItem("sv_guest_favorites") || "[]");
        const idx = favs.findIndex((f) => f.sign_key === signKey);
        let favorited = false;
        if (idx >= 0) {
          favs.splice(idx, 1);
        } else {
          favs.unshift({ sign_key: signKey, category });
          favorited = true;
        }
        localStorage.setItem("sv_guest_favorites", JSON.stringify(favs));

        const res = await fetch("/api/favorites/toggle", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sign_key: signKey, category }),
        });
        if (res.ok) return await res.json();
        return { sign_key: signKey, favorited };
      } catch {
        return { sign_key: signKey, favorited: false };
      }
    },
  };
})();
