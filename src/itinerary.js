// Daily courses use the player's calendar day. Keep only this day's results,
// separately for each district, speed rule and play/test profile.
export function calendar(date = new Date()) {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}
export function itinerary(zone, limited, day = 0) {
  return { zone, limited, day, seed: day ? Math.imul(day, 31) + zone : Date.now() };
}
export function daybook(test, store) {
  const key = test ? 'ottoman:daybook:test' : 'ottoman:daybook';
  const index = (course) => course.zone + 10 * Number(course.limited);
  function load(day) {
    try {
      const item = JSON.parse((store ?? globalThis.localStorage).getItem(key));
      if (item?.day === day && Array.isArray(item.marks))
        return Array.from({ length: 20 }, (_, i) =>
          Number.isSafeInteger(item.marks[i]) && item.marks[i] > 0 ? item.marks[i] : 0,
        );
    } catch {}
    return [];
  }
  function best(course) {
    return load(course.day)[index(course)] || 0;
  }
  function save(course, score) {
    if (!course?.day || course.day !== calendar() || !Number.isSafeInteger(score) || score <= 0) return;
    const marks = load(course.day),
      slot = index(course);
    if (marks[slot] >= score) return;
    marks[slot] = score;
    try {
      (store ?? globalThis.localStorage).setItem(key, JSON.stringify({ day: course.day, marks }));
    } catch {}
  }
  return { best, save };
}
