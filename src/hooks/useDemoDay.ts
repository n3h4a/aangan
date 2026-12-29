import { useState, useEffect } from "react";
import { initial, taskDay, expire, read, write } from "../family";

// A signed-in session must never read, write or fall back to a demo snapshot.
export function useDemoDay(shared: boolean) {
  const [day, setDay] = useState(() => (shared ? initial : read()));
  const [warn, setWarn] = useState(false);
  const [, refreshDate] = useState(taskDay());
  useEffect(() => {
    if (shared) return;
    const timer = setInterval(() => {
      setDay(expire);
      refreshDate(taskDay());
    }, 10000);
    return () => clearInterval(timer);
  }, [shared]);
  useEffect(() => {
    if (shared) return;
    try {
      write(day);
      setWarn(false);
    } catch {
      setWarn(true);
    }
  }, [day, shared]);
  return { day, setDay, warn };
}
