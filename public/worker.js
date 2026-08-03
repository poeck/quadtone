import { detect } from "./analysis.js";
self.onmessage = ({ data }) => self.postMessage(detect(data));
