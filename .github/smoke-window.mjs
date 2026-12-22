// Pictures the freshly installed app, so a build that opens to a blank window is caught.
import * as NodeFS from "node:fs";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const targets = await (await fetch("http://127.0.0.1:9333/json/list")).json();
const page = targets.find((target) => target.type === "page" && target.url.startsWith("t3code:"));
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.onopen = resolve;
  socket.onerror = reject;
});
let id = 0;
const waiting = new Map();
socket.onmessage = ({ data }) => {
  const message = JSON.parse(data);
  waiting.get(message.id)?.(message.result);
};
const send = (method, params = {}) =>
  new Promise((resolve) => {
    waiting.set(++id, resolve);
    socket.send(JSON.stringify({ id, method, params }));
  });
let text = "";
for (let attempt = 0; attempt < 40 && text.trim().length < 20; attempt++) {
  await sleep(1500);
  const { result } = await send("Runtime.evaluate", { expression: "document.body.innerText" });
  text = result.value ?? "";
}
const { data } = await send("Page.captureScreenshot", { format: "png" });
NodeFS.writeFileSync(process.argv[2], Buffer.from(data, "base64"));
console.log(text.slice(0, 600));
if (text.trim().length < 20) {
  console.error("The window stayed empty.");
  process.exit(1);
}
process.exit(0);
