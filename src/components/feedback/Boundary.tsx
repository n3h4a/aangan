import { Component, type ReactNode } from "react";
import { translator } from "../../locales";

export class Boundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    const L = translator(document.documentElement.lang === "hi");
    return (
      <section role="alert" className="wrap page">
        <h2>{L("viewUnavailable")}</h2>
        <p>{L("reloadWarning")}</p>
        <button className="primary" onClick={() => location.reload()}>
          {L("reload")}
        </button>
      </section>
    );
  }
}
export function Loading() {
  const L = translator(document.documentElement.lang === "hi");
  return (
    <div className="loadingCard" role="status">
      <span>{L("opening")}</span>
      <i aria-hidden="true" />
      <i aria-hidden="true" />
    </div>
  );
}
