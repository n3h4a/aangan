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
} else {
  root.render(<Boundary>{connected ? <Shared /> : <App />}</Boundary>);
}
