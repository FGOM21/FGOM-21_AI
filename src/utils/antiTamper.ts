// Production Anti-Tamper Shield (blocks DevTools inspection shortcuts in production only)
export function initAntiTamper() {
  if (typeof window === "undefined" || import.meta.env.DEV) return;
  document.addEventListener("keydown", (e) => {
    const key = (e.key || "").toUpperCase();
    if (
      key === "F12" ||
      (e.ctrlKey && e.shiftKey && (key === "I" || key === "J" || key === "C")) ||
      (e.ctrlKey && key === "U")
    ) {
      e.preventDefault();
    }
  });
}
