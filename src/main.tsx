import { createRoot } from "react-dom/client";
import { Boundary } from "./components/feedback/Boundary";
import { App, Shared } from "./app/App";
import { connected } from "./live";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/fraunces/wght-italic.css";
import "./style.css";
import "./features/dashboard/home.css";
const root = createRoot(document.getElementById("root")!);
if (import.meta.env.DEV && location.pathname === "/handoffs") {
  void import("./handoffs").then(({ Handoffs }) => root.render(<Handoffs />));
} else if (
  !connected &&
  ["practice", "review"].includes(
    new URLSearchParams(location.search).get("pilot") ?? "",
  )
) {
  void import("./features/pilot/Pilot")
    .then(({ Pilot }) =>
      root.render(
        <Boundary>
          <Pilot />
        </Boundary>,
      ),
    )
    .catch(() =>
      root.render(
        <main className="wrap">
          <p role="alert">Reconnect and reopen the practice link.</p>
          <a href="./?start=parent">Open the demo</a>
        </main>,
      ),
    );
} else {
  root.render(<Boundary>{connected ? <Shared /> : <App />}</Boundary>);
}
