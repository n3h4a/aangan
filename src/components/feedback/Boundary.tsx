import { Component, type ReactNode } from "react";
import { Language, useCopy } from "../../app/providers";

export class Boundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  static contextType = Language;
  declare context: React.ContextType<typeof Language>;
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    const L = this.context;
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
  const L = useCopy();
  return (
    <div className="loadingCard" role="status">
      <span>{L("opening")}</span>
      <i aria-hidden="true" />
      <i aria-hidden="true" />
    </div>
  );
}
