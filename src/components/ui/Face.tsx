import { family, type Person } from "../../family";
export function Face({ name }: { name: Person }) {
  return Object.hasOwn(family, name) ? (
    <span className={"face " + name} aria-hidden="true" />
  ) : (
    <span className="face initials" aria-hidden="true">
      {Array.from(name)[0]}
    </span>
  );
}
export const hindiName = (name: string) => family[name]?.hi ?? name;
