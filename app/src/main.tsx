import { createRoot } from "react-dom/client";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { App } from "./App.tsx";
import "./styles/base.css";
import "./styles/views.css";

// A preview runs inside another page, whose address is not ours to change.
const preview = __PREVIEW__ ? memoryLocation({ path: "/" }) : undefined;

createRoot(document.getElementById("root")!).render(
  <Router hook={preview?.hook}>
    <App />
  </Router>,
);
