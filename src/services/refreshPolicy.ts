// Polling stays fast while someone is responding. No household data is stored here.
export function refreshPolicy() {
  let quiet = 0;
  let failures = 0;
  return {
    wake() {
      quiet = 0;
    },
    received(changed: boolean, urgent: boolean) {
      failures = 0;
      quiet = changed || urgent ? 0 : quiet + 1;
    },
    failed() {
      failures = Math.min(failures + 1, 5);
      quiet = 0;
    },
    delay(hidden: boolean, pending: boolean) {
      if (hidden && !pending) return 30000;
      if (failures > 0) return Math.min(30000, 2000 * 2 ** (failures - 1));
      if (pending || quiet < 5) return 2000;
      if (quiet < 8) return 4000;
      return 12000;
    },
  };
}
