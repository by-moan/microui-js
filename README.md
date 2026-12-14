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
```

## Writing a driver

A driver is a single class that owns **everything platform-specific**: how a
rect becomes pixels, how text is measured, and where input events come from.
Keep it in its own file — the core has no opinion about any of it.

Subclass `mu_Backend_Driver` and override two methods:

| Method | When it runs | Responsibility |
| --- | --- | --- |
| `init(ctx)` | once, when the context is created | wire mouse/keyboard events to `mu_input_*` |
| `render(ctx)` | once per frame, after `mu_end()` | walk `ctx.command_list` and draw |

`render` should return `false` to signal "nothing to draw" (the base
implementation already bails out on an empty list); returning `true` or
`undefined` continues as normal.

```TypeScript
// driver_canvas2d.ts
import { 
  mu_Backend_Driver, MU_COMMAND, MU_ICON, mu_input_keydown, mu_input_keyup, mu_input_mousedown, mu_input_mousemove, mu_input_mouseup, mu_input_scroll, mu_input_text, MU_KEY, mu_Context_t, MU_MOUSE } from "../../src"

export const FONT = "15px GoogleSansCode Nerd Font";
const UNCLIPPED = { x: 0, y: 0, w: 0x1000000, h: 0x1000000 };

/* microui's icons are just atlas indices (1..4). Substituting primitives keeps
** the demo dependency-free;*/
function drawIcon(
    g: CanvasRenderingContext2D,
    id: number,
    r: { x: number; y: number; w: number; h: number },
): void {
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const s = Math.min(r.w, r.h) * 0.28;
    g.beginPath();
    switch (id) {
        case MU_ICON.MU_ICON_CLOSE:
            g.moveTo(cx - s, cy - s); g.lineTo(cx + s, cy + s);
            g.moveTo(cx + s, cy - s); g.lineTo(cx - s, cy + s);
            g.stroke();
            break;
        case MU_ICON.MU_ICON_CHECK:
            g.moveTo(cx - s, cy);
            g.lineTo(cx - s * 0.2, cy + s * 0.8);
            g.lineTo(cx + s, cy - s * 0.8);
            g.stroke();
            break;
        case MU_ICON.MU_ICON_COLLAPSED:
            g.moveTo(cx - s * 0.5, cy - s);
            g.lineTo(cx + s * 0.7, cy);
            g.lineTo(cx - s * 0.5, cy + s);
            g.closePath();
            g.fill();
            break;
        case MU_ICON.MU_ICON_EXPANDED:
            g.moveTo(cx - s, cy - s * 0.5);
            g.lineTo(cx + s, cy - s * 0.5);
            g.lineTo(cx, cy + s * 0.8);
            g.closePath();
            g.fill();
            break;
    }
}

function mousePos(e: MouseEvent) {
	const r = {left:0, top:0};
	return { x: e.clientX - r.left, y: e.clientY - r.top };
}

export class CanvasMuDriver extends mu_Backend_Driver {
    ctx : CanvasRenderingContext2D;
    wndTarget : any;

    init(ctx: mu_Context_t) : void {
        super.init(ctx)
        /* ------------------------------------------------------------------- input */
        this.wndTarget.addEventListener("mousemove", (e: MouseEvent) => {
            const p = mousePos(e);
            mu_input_mousemove(ctx, p.x, p.y);
        });

        this.wndTarget.addEventListener("mousedown", (e: MouseEvent) => {
            const p = mousePos(e);
            const btn =
                e.button === 0 ? MU_MOUSE.MU_MOUSE_LEFT :
                e.button === 1 ? MU_MOUSE.MU_MOUSE_MIDDLE :
                                                MU_MOUSE.MU_MOUSE_RIGHT;
            mu_input_mousedown(ctx, p.x, p.y, btn);
        });

        this.wndTarget.addEventListener("mouseup", (e: MouseEvent) => {
            const p = mousePos(e);
            const btn =
                e.button === 0 ? MU_MOUSE.MU_MOUSE_LEFT :
                e.button === 1 ? MU_MOUSE.MU_MOUSE_MIDDLE :
                                                MU_MOUSE.MU_MOUSE_RIGHT;
            mu_input_mouseup(ctx, p.x, p.y, btn);
        });

        this.wndTarget.addEventListener("wheel", (e: WheelEvent) => {
            e.preventDefault();
            mu_input_scroll(ctx, 0, Math.sign(e.deltaY) * 30);
        }, { passive: false });

        this.wndTarget.addEventListener("keydown", (e: KeyboardEvent) => {
            if (e.key === "Shift")   { mu_input_keydown(ctx, MU_KEY.MU_KEY_SHIFT); }
            if (e.key === "Control") { mu_input_keydown(ctx, MU_KEY.MU_KEY_CTRL); }
            if (e.key === "Alt")     { mu_input_keydown(ctx, MU_KEY.MU_KEY_ALT); }
            if (e.key === "Backspace") {
                e.preventDefault();
                mu_input_keydown(ctx, MU_KEY.MU_KEY_BACKSPACE);
            }
            if (e.key === "Enter") { mu_input_keydown(ctx, MU_KEY.MU_KEY_RETURN); }
            /* printable characters only: length 1, and not a shortcut */
            if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
                mu_input_text(ctx, e.key);
            }
        });

        this.wndTarget.addEventListener("keyup", (e: KeyboardEvent) => {
            if (e.key === "Shift")   { mu_input_keyup(ctx, MU_KEY.MU_KEY_SHIFT); }
            if (e.key === "Control") { mu_input_keyup(ctx, MU_KEY.MU_KEY_CTRL); }
            if (e.key === "Alt")     { mu_input_keyup(ctx, MU_KEY.MU_KEY_ALT); }
            if (e.key === "Backspace") { mu_input_keyup(ctx, MU_KEY.MU_KEY_BACKSPACE); }
            if (e.key === "Enter")     { mu_input_keyup(ctx, MU_KEY.MU_KEY_RETURN); }
        });
    }

    render(ctx: mu_Context_t): boolean | undefined {
        if (!super.render(ctx)) return false;
        let clip = UNCLIPPED;
    
        const isUnclipped =
            clip.x === UNCLIPPED.x && clip.y === UNCLIPPED.y &&
            clip.w === UNCLIPPED.w && clip.h === UNCLIPPED.h;
    
        for (
            const cmd of ctx.command_list.items
        ) {
            switch (cmd.base.type) {
                case MU_COMMAND.MU_COMMAND_CLIP:
                    clip = cmd.clip.rect;
                    break;
    
                case MU_COMMAND.MU_COMMAND_RECT: {
                    const c = cmd.rect.color;
                    const r = cmd.rect.rect;
                    this.ctx.fillStyle = `rgba(${c.r},${c.g},${c.b},${c.a / 255})`;
                    this.ctx.fillRect(r.x, r.y, r.w, r.h);
                    break;
                }
    
                case MU_COMMAND.MU_COMMAND_TEXT: {
                    const c = cmd.text.color;
                    this.ctx.fillStyle = `rgba(${c.r},${c.g},${c.b},${c.a / 255})`;
                    this.ctx.font = cmd.text.font ?? FONT;
                    this.ctx.textBaseline = "top";
                    if (isUnclipped) {
                        this.ctx.fillText(cmd.text.str, cmd.text.pos.x, cmd.text.pos.y);
                    } else {
                        /* only text and icons need real clipping; rects are pre-clipped */
                        this.ctx.save();
                        this.ctx.beginPath();
                        this.ctx.rect(clip.x, clip.y, clip.w, clip.h);
                        this.ctx.clip();
                        this.ctx.fillText(cmd.text.str, cmd.text.pos.x, cmd.text.pos.y);
                        this.ctx.restore();
                    }
                    break;
                }
    
                case MU_COMMAND.MU_COMMAND_ICON: {
                    const c = cmd.icon.color;
                    const r = cmd.icon.rect;
                    this.ctx.save();
                    if (!isUnclipped) {
                        this.ctx.beginPath();
                        this.ctx.rect(clip.x, clip.y, clip.w, clip.h);
                        this.ctx.clip();
                    }
                    this.ctx.fillStyle = `rgba(${c.r},${c.g},${c.b},${c.a / 255})`;
                    this.ctx.strokeStyle = this.ctx.fillStyle;
                    this.ctx.lineWidth = 1.5;
                    drawIcon(this.ctx, cmd.icon.id, r);
                    this.ctx.restore();
                    break;
                }
            }
        }
        return true;
    }

    constructor(ctx: CanvasRenderingContext2D, wndTarget : any){
        super()
        this.ctx = ctx
        this.wndTarget = wndTarget
    }
}
```

### The command stream

`mu_end()` leaves `ctx.command_list.items` as a flat, ordered display list for
the frame. A driver consumes it once, top to bottom:

| Command | Payload | What the driver does |
| --- | --- | --- |
| `MU_COMMAND_JUMP` | `jump.dst` | Never drawn — resolved by `mu_next_command()` |
| `MU_COMMAND_CLIP` | `clip.rect` | Replace the current clip rect |
| `MU_COMMAND_RECT` | `rect.rect`, `rect.color` | Fill a rect (already intersected with the clip) |
| `MU_COMMAND_TEXT` | `text.str`, `text.pos`, `text.font`, `text.color` | Draw a string, top-left origin |
| `MU_COMMAND_ICON` | `icon.id`, `icon.rect`, `icon.color` | Draw atlas icon `id` |

Two ways to walk it, both correct:

```ts
// canonical: skips JUMP commands for you
for (let cmd = mu_next_command(ctx, null); cmd; cmd = mu_next_command(ctx, cmd)) { … }

// simpler: iterate the array, let JUMP fall through the switch
for (const cmd of ctx.command_list.items) { … }
```

Notes for driver authors:

* `MU_COMMAND_CLIP` arrives in balanced pairs (set → reset to the unclipped
  rect), so a single "current clip" variable is enough. No stack required.
* `RECT` commands are pre-intersected at push time; only text and icons need
  real clipping at draw time.
* Colors are `{ r, g, b, a }` with `0..255` components — divide alpha by 255.
* Never mutate `ctx` or call `mu_*` mutators from `render`; the frame is closed.
* The command list is rebuilt every frame. Don't retain command references.

### Text measurement stays with you

The driver draws glyphs, but the *core* needs widths during layout, so
`text_width` and `text_height` are callbacks on the context. Cache aggressively
if you measure per character — word wrapping calls them a lot:

```ts
ctx.text_width = (_font, str, len) => {
  const s = len < 0 ? str : str.substring(0, len);
  if (!s) { return 0; }
  let w = cache.get(s);
  if (w === undefined) {
    g.font = FONT;
    w = g.measureText(s).width;
    cache.set(s, w);
  }
  return w;
};
ctx.text_height = () => 15;
```

`canvas.ts` contains no drawing code at all — it builds UI and calls
`driver.render(ctx)`. Everything that knows about pixels lives in
`driver_canvas2d.ts`, and swapping that one file for a WebGL, WebGPU, or
`skia-canvas` driver is the entire porting effort.

## Notes

The library expects the user to provide input and to handle the resultant
drawing commands. It does not do any drawing itself — that is the driver's job,
and the driver is the only part that needs to know what a canvas is.

## Contributing

The library is designed to be lightweight, providing a foundation to which you
can easily add custom controls and UI elements; pull requests adding additional
features will likely not be merged. Bug reports are welcome.

New **drivers** are the exception: a driver for a runtime that isn't covered yet
is exactly the kind of addition this port exists to make easy.

## Credits

Original C library by [rxi](https://github.com/rxi/microui). This port keeps the
same public API, layout semantics and control behaviour; all credit for the
design belongs to rxi.

## License

This library is free software; you can redistribute it and/or modify it under
the terms of the MIT license. See [LICENSE](LICENSE) for details.