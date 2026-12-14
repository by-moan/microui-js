# ![microui](./.github/microui_js_banner.png)
A *tiny*, portable, immediate-mode UI library — a **TypeScript port of microui**, runtime-agnostic by design

`microui-js` is an API-faithful port of [rxi/microui](https://github.com/rxi/microui) to
TypeScript. The layout engine, the control set, the immediate-mode API and the
command-stream model are unchanged. What changed is the substrate:

* The C byte-buffer arena is gone. Commands, containers, layouts and pools are
  plain JavaScript arrays and objects, and they grow on demand instead of
  living inside a fixed-size memory region.
* Rendering and input are a pluggable **driver**, so the core never touches a
  `window`, a `document`, a canvas, or any graphics API.

The result is a library that runs anywhere JavaScript runs:

| Runtime | Typical backend |
| --- | --- |
| Browser | Canvas2D, WebGL, WebGPU, OffscreenCanvas |
| Deno / Bun / Node | `node-canvas`, `skia-canvas`, headless (tests) |
| Workers / edge | offscreen canvas, server-side UI trees |
| Desktop shells | `@buncanvas/core`, WebView bridges, Tauri |
| Mobile | React Native, Expo GL |
| Embedded | QuickJS, other small JS engines |

Because the public API keeps the original `mu_*` names, the upstream
documentation and examples still apply — `mu_begin_window`, `mu_layout_row`,
`mu_button` and friends behave exactly as they do in C.

## Features
* Tiny: around `1400 sloc` of TypeScript, zero runtime dependencies
* No DOM, no globals, no platform APIs in the core — only arrays and math
* **Pluggable driver**: write your renderer and input handling in a separate
  file and hand it to `mu_create_context()`
* Built-in controls: window, scrollable panel, button, slider, textbox, label,
  checkbox, wordwrapped text, tree nodes, popups
* Works with any rendering system that can draw rectangles and text
* Designed to allow the user to easily add custom controls
* Simple layout system, identical to the C original
* Runs on every JS runtime; no build step required to consume the source

## What's different from the C version

The port is deliberately faithful, but a few things had to change because
JavaScript has no pointers and no `sprintf`:

| C | TypeScript |
| --- | --- |
| `char *buf`, `int *state`, `mu_Real *value` out-params | `Ref<string>`, `Ref<number>` — a `{ value: T }` box |
| Byte-offset `mu_Command` buffer + `mu_Command *` pointers | Array of command objects; `jump.dst` is an array index |
| `mu_next_command(ctx, &cmd)` | `mu_next_command(ctx, cmd)` returns the next command or `null` |
| Fixed-size pools and stacks (`MU_CONTAINERPOOL_SIZE`, …) | Plain arrays that grow |
| `sprintf("%.3g")` | `mu_format()`, a small `%d`/`%f`/`%g` implementation |
| Rendering left entirely to the user | Rendering delegated to a `mu_Backend_Driver` |

Struct semantics are preserved: functions that return a rect in C return a fresh
object here, so mutating a returned rect can't corrupt internal state.

## Quick start

```ts
import {
  mu_create_context, mu_begin, mu_end,
  mu_begin_window, mu_end_window,
  mu_rect, mu_layout_row, mu_label, mu_button,
} from "microui-js";
import { CanvasMuDriver } from "./driver_canvas2d";

const ctx = mu_create_context(new CanvasMuDriver(canvas2d, window));

/* mu_create_context() already ran mu_init(); configure the context after it.
** Calling mu_init() again would reset the style, so don't. */
ctx.style.font = FONT;
ctx.text_width  = (_font, str, len) => measure(str, len);
ctx.text_height = () => 15;

function frame() {
  mu_begin(ctx);

  if (mu_begin_window(ctx, "My Window", mu_rect(10, 10, 140, 86))) {
    mu_layout_row(ctx, 2, [60, -1], 0);

    mu_label(ctx, "First:");
    if (mu_button(ctx, "Button1")) { console.log("Button1 pressed"); }

    mu_label(ctx, "Second:");
    if (mu_button(ctx, "Button2")) { console.log("Button2 pressed"); }

    mu_end_window(ctx);
  }

  // finalize the command list and hand it to the backend
  // The driver is inside context, so mu_end will render it only if the driver is present!
  mu_end(ctx);

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);