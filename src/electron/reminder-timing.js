
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.reminderTiming = factory();
})(globalThis, function () {
  const t = globalThis.MomentLanguage?.t || ((key,minutes)=>key.replace('{}',minutes));
  function snoozePlan(start, end, now, preferredMinutes = 5) {
    if (!Number.isFinite(start) || !Number.isFinite(now)) return null;
    const beforeStart = now < start;
    const boundary = beforeStart ? start : end;
    if (!Number.isFinite(boundary) || boundary <= now) return null;
    const remaining = boundary - now;
    const configured = Number.isInteger(preferredMinutes) && preferredMinutes >= 1 && preferredMinutes <= 60 ? preferredMinutes : 5;
    const minutes = Math.min(configured, Math.floor(remaining / 60000));
    if (minutes >= 1) return { delay: minutes * 60000, label: t("{}분 후 다시 알림", minutes) };
    return { delay: remaining, label: beforeStart ? t("시작 시 다시 알림") : t("종료 시 다시 알림") };
  }
  return { snoozePlan };
});
