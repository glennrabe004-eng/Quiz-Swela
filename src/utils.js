/**
 * Utility helper functions for Quiz-Swela
 */

export function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (c) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
    })[c]);
}

export function generateId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        try {
            return crypto.randomUUID();
        } catch { }
    }
    return "id_" + Date.now().toString(36) + "_" + Math.random().toString(36).substring(2, 9);
}
