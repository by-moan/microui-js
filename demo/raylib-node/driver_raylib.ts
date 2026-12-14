/* demo/driver_raylib.ts
**
** raylib-node backend for microui.
**
** Unlike the DOM driver this one has no events to wire up: raylib is polled,
** so the driver exposes `poll(ctx)` which the app calls once per frame,
** before mu_begin(). Rendering stays inside BeginDrawing()/EndDrawing().
*/

import * as rl from "raylib";
import {
	mu_Backend_Driver,
	mu_Context_t,
	MU_COMMAND,
	MU_ICON,
	MU_KEY,
	MU_MOUSE,
	mu_input_keydown,
	mu_input_keyup,
	mu_input_mousedown,
	mu_input_mousemove,
	mu_input_mouseup,
	mu_input_scroll,
	mu_input_text,
} from "../../src";

const UNCLIPPED = { x: 0, y: 0, w: 0x1000000, h: 0x1000000 };

export interface RaylibDriverOptions {
	/** Font used for both drawing and measurement. Defaults to raylib's built-in. */
	font?: rl.Font;
	/** Pixel size. The built-in font is a 10px bitmap -- larger sizes get blurry. */
	fontSize?: number;
	/** Extra pixels between glyphs. */
	spacing?: number;
}

export class RaylibMuDriver extends mu_Backend_Driver {
	font: rl.Font;
	fontSize: number;
	spacing: number;

	private widths = new Map<string, number>();
	private scissor = false;

	constructor(opts: RaylibDriverOptions = {}) {
		super();
		this.font = opts.font ?? rl.GetFontDefault();
		this.fontSize = opts.fontSize ?? 10;
		this.spacing = opts.spacing ?? 0;
	}

	init(_ctx: mu_Context_t): void {
		super.init(_ctx);
		/* nothing to wire: raylib hands us no events, only polled state */
	}

	/* ---------------------------------------------------------------- measure
	**
	** microui needs widths during layout, so the driver owns measurement too.
	** Cached because word wrapping asks for the same substrings constantly.
	*/

	textWidth(str: string, len: number): number {
		const s = len < 0 ? str : str.substring(0, len);
		if (!s) { return 0; }
		let w = this.widths.get(s);
		if (w === undefined) {
			w = rl.MeasureTextEx(this.font, s, this.fontSize, this.spacing).x;
			this.widths.set(s, w);
		}
		return w;
	}

	textHeight(): number {
		return this.fontSize + 2;
	}

	/* ----------------------------------------------------------------- input
	**
	** Call once per frame, before mu_begin(). Doing it inside render() would
	** shift every input by a frame and let typed text accumulate twice.
	*/

	poll(ctx: mu_Context_t): void {
		const m = rl.GetMousePosition();
		mu_input_mousemove(ctx, m.x, m.y);

		if (rl.IsMouseButtonPressed(rl.MOUSE_BUTTON_LEFT)) {
			mu_input_mousedown(ctx, m.x, m.y, MU_MOUSE.MU_MOUSE_LEFT);
		}
		if (rl.IsMouseButtonReleased(rl.MOUSE_BUTTON_LEFT)) {
			mu_input_mouseup(ctx, m.x, m.y, MU_MOUSE.MU_MOUSE_LEFT);
		}
		if (rl.IsMouseButtonPressed(rl.MOUSE_BUTTON_RIGHT)) {
			mu_input_mousedown(ctx, m.x, m.y, MU_MOUSE.MU_MOUSE_RIGHT);
		}
		if (rl.IsMouseButtonReleased(rl.MOUSE_BUTTON_RIGHT)) {
			mu_input_mouseup(ctx, m.x, m.y, MU_MOUSE.MU_MOUSE_RIGHT);
		}
		if (rl.IsMouseButtonPressed(rl.MOUSE_BUTTON_MIDDLE)) {
			mu_input_mousedown(ctx, m.x, m.y, MU_MOUSE.MU_MOUSE_MIDDLE);
		}
		if (rl.IsMouseButtonReleased(rl.MOUSE_BUTTON_MIDDLE)) {
			mu_input_mouseup(ctx, m.x, m.y, MU_MOUSE.MU_MOUSE_MIDDLE);
		}

		const wheel = rl.GetMouseWheelMove();
		if (wheel !== 0) { mu_input_scroll(ctx, 0, -wheel * 30); }

		this.hold(ctx, MU_KEY.MU_KEY_SHIFT, rl.KEY_LEFT_SHIFT, rl.KEY_RIGHT_SHIFT);
		this.hold(ctx, MU_KEY.MU_KEY_CTRL, rl.KEY_LEFT_CONTROL, rl.KEY_RIGHT_CONTROL);
		this.hold(ctx, MU_KEY.MU_KEY_ALT, rl.KEY_LEFT_ALT, rl.KEY_RIGHT_ALT);

		this.tap(ctx, MU_KEY.MU_KEY_BACKSPACE, rl.KEY_BACKSPACE);
		this.tap(ctx, MU_KEY.MU_KEY_RETURN, rl.KEY_ENTER);

		/* raylib exposes typed characters as codepoints, one call per char */
		for (let c = rl.GetCharPressed(); c > 0; c = rl.GetCharPressed()) {
			if (c >= 32 && c !== 127) { mu_input_text(ctx, String.fromCodePoint(c)); }
		}
	}

	private hold(ctx: mu_Context_t, key: number, a: number, b: number): void {
		if (rl.IsKeyDown(a) || rl.IsKeyDown(b)) { mu_input_keydown(ctx, key); }
		else { mu_input_keyup(ctx, key); }
	}

	private tap(ctx: mu_Context_t, key: number, code: number): void {
		if (rl.IsKeyPressed(code)) { mu_input_keydown(ctx, key); }
		if (rl.IsKeyReleased(code)) { mu_input_keyup(ctx, key); }
	}

	/* ---------------------------------------------------------------- render
	**
	** Called between BeginDrawing() and EndDrawing().
	*/

	render(ctx: mu_Context_t): boolean | undefined {
		if (!super.render(ctx)) { return false; }

		for (const cmd of ctx.command_list.items) {
			switch (cmd.base.type) {
				case MU_COMMAND.MU_COMMAND_CLIP: {
					const r = cmd.clip.rect;
					this.endScissor();
					/* microui emits balanced pairs; the reset arrives as the
					** full-screen rect, which just means "no scissor" */
					if (r.x !== UNCLIPPED.x || r.y !== UNCLIPPED.y ||
						r.w !== UNCLIPPED.w || r.h !== UNCLIPPED.h) {
						rl.BeginScissorMode(
							Math.round(r.x), Math.round(r.y),
							Math.round(r.w), Math.round(r.h),
						);
						this.scissor = true;
					}
					break;
				}

				case MU_COMMAND.MU_COMMAND_RECT: {
					const { rect, color } = cmd.rect;
					rl.DrawRectangleRec(
						{ x: rect.x, y: rect.y, width: rect.w, height: rect.h },
						{ r: color.r, g: color.g, b: color.b, a: color.a },
					);
					break;
				}

				case MU_COMMAND.MU_COMMAND_TEXT: {
					const { str, pos, color } = cmd.text;
					rl.DrawTextEx(
						this.font, str,
						{ x: pos.x, y: pos.y },
						this.fontSize, this.spacing,
						{ r: color.r, g: color.g, b: color.b, a: color.a },
					);
					break;
				}

				case MU_COMMAND.MU_COMMAND_ICON: {
					const { id, rect, color } = cmd.icon;
					this.drawIcon(id, rect, {
						r: color.r, g: color.g, b: color.b, a: color.a,
					});
					break;
				}
			}
		}

		this.endScissor();
		return true;
	}

	private endScissor(): void {
		if (this.scissor) {
			rl.EndScissorMode();
			this.scissor = false;
		}
	}

	/* Icons are atlas indices in the C version. Line primitives keep the demo
	** asset-free and sidestep raylib's counter-clockwise triangle winding. */
	private drawIcon(
		id: number,
		r: { x: number; y: number; w: number; h: number },
		color: rl.Color,
	): void {
		const cx = r.x + r.w / 2;
		const cy = r.y + r.h / 2;
		const s = Math.min(r.w, r.h) * 0.28;
		const v = (x: number, y: number): rl.Vector2 => ({ x, y });

		switch (id) {
			case MU_ICON.MU_ICON_CLOSE:
				rl.DrawLineEx(v(cx - s, cy - s), v(cx + s, cy + s), 1.5, color);
				rl.DrawLineEx(v(cx + s, cy - s), v(cx - s, cy + s), 1.5, color);
				break;
			case MU_ICON.MU_ICON_CHECK:
				rl.DrawLineEx(v(cx - s, cy), v(cx - s * 0.2, cy + s * 0.8), 1.5, color);
				rl.DrawLineEx(v(cx - s * 0.2, cy + s * 0.8), v(cx + s, cy - s * 0.8), 1.5, color);
				break;
			case MU_ICON.MU_ICON_COLLAPSED:
				rl.DrawLineEx(v(cx - s * 0.4, cy - s), v(cx + s * 0.6, cy), 1.5, color);
				rl.DrawLineEx(v(cx + s * 0.6, cy), v(cx - s * 0.4, cy + s), 1.5, color);
				break;
			case MU_ICON.MU_ICON_EXPANDED:
				rl.DrawLineEx(v(cx - s, cy - s * 0.4), v(cx, cy + s * 0.6), 1.5, color);
				rl.DrawLineEx(v(cx, cy + s * 0.6), v(cx + s, cy - s * 0.4), 1.5, color);
				break;
		}
	}
}