import type { Live } from "../live";
import type { Day } from "../family";
// Shared writes use server versions. Demo commands append a fictional event.
export type Writes = {
  live: Live | undefined;
  log: (patch: Partial<Day>, event: string, feedback: string) => void;
  finish: (pending: ReturnType<Live["save"]>) => void;
};
