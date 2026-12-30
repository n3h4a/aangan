import en from "./en.json" with { type: "json" };
import hi from "./hi.json" with { type: "json" };

type Message = keyof typeof en;
export type Translate = (
  key: Message,
  variables?: Record<string, string>,
) => string;
function catalog(copy: Record<Message, string>): Translate {
  return (key, variables = {}) =>
    copy[key].replace(
      /\{(\w+)\}/g,
      (match, name: string) => variables[name] ?? match,
    );
}
const english = catalog(en);
const hindi = catalog(hi);
export const translator = (inHindi: boolean) => (inHindi ? hindi : english);
