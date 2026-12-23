import React from "react";
import { createRoot } from "react-dom/client";
import { Bench } from "./Bench";
import "../styles/app.css";
import "./bench.css";

createRoot(document.getElementById("root")!).render(<React.StrictMode><Bench /></React.StrictMode>);
