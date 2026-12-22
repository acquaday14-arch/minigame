(function () {
  const BACKUP_KEY = "miniGameTeacherRecordsBackupV1";

  function cfg() {
    return window.TEACHER_RECORDS_CONFIG || { enabled: false, endpoint: "" };
  }

  function makeAttemptId() {
    try {
      if (crypto && typeof crypto.randomUUID === "function") return crypto.randomUUID();
    } catch (_) {}
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
  }

  function backup(payload) {
    try {
      const rows = JSON.parse(localStorage.getItem(BACKUP_KEY) || "[]");
      if (!Array.isArray(rows)) return false;
      const existing = rows.findIndex(row => row && row.attemptId === payload.attemptId);
      if (existing >= 0) {
        if (payload.checklist) { rows[existing] = payload; localStorage.setItem(BACKUP_KEY, JSON.stringify(rows)); }
        return true;
      }
      rows.unshift(payload);
      localStorage.setItem(BACKUP_KEY, JSON.stringify(rows.slice(0, 100)));
      return true;
    } catch (_) { return false; }
  }

  async function submit(input) {
    const payload = {
      studentName: String(input.studentName || "").trim(),
      classCode: String(input.classCode || "").trim(),
      gameTitle: String(input.gameTitle || document.title || "Mini Game").trim(),
      score: Number(input.score || 0),
      total: Number(input.total || 0),
      durationSeconds: Number(input.durationSeconds || 0),
      completedAt: input.completedAt || new Date().toISOString(),
      attemptId: input.attemptId || makeAttemptId(),
      gameUrl: input.gameUrl || location.href
    };

    if (input.checklist !== undefined) payload.checklist = input.checklist;

    const backedUp = backup(payload);

    const c = cfg();
    if (!c.enabled || !c.endpoint) return { sent: false, reason: "not_configured", payload, backedUp };

    try {
      const response = await fetch(c.endpoint, {
        method: "POST",
        mode: "cors",
        credentials: "omit",
        cache: "no-store",
        keepalive: true,
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        body: JSON.stringify(payload)
      });
      // Apps Script can return HTTP 200 even when the Sheet write failed.
      if (!response.ok) return { sent: false, reason: "http_error", payload, backedUp };
      const result = await response.json();
      if (result?.ok !== true || result.error || (result.attemptId && result.attemptId !== payload.attemptId)) {
        return { sent: false, reason: "not_confirmed", payload, backedUp };
      }
      if (payload.checklist && result.checklistSaved !== true) return { sent: false, reason: "checklist_not_confirmed", payload, backedUp };
      return { sent: true, payload, backedUp };
    } catch (error) {
      return { sent: false, reason: "network_error", error, payload, backedUp };
    }
  }

  window.TeacherRecords = { submit };
})();
