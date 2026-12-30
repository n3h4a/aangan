import { useState, useEffect } from "react";
import { initial, expire, read, write } from "../family";

// A signed-in session must never read, write or fall back to a demo snapshot.
export function useDemoDay(shared: boolean) {
  const [day, setDay] = useState(() => (shared ? initial : read()));
  const [warn, setWarn] = useState(false);
  const [, refreshDate] = useState(0);
  useEffect(() => {
    if (shared) return;
    const timer = setInterval(() => {
      setDay(expire);
      refreshDate(Math.floor(Date.now() / 60000));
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
