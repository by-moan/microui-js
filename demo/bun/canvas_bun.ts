import { Canvas, requestAnimationFrame, Window } from "@buncanvas/core";
import {
	mu_create_context, mu_begin, mu_end,
	mu_rect, mu_layout_row, mu_label, mu_button, mu_checkbox,
	mu_slider, mu_number, mu_textbox,
	mu_begin_window, mu_begin_window_ex, mu_end_window,
	mu_begin_panel, mu_end_panel,
	mu_Context_t, MU_OPT,
	Ref,
} from "../../src";
import { CanvasMuDriver, FONT } from "./driver_canvas2d";

/* ------------------------------------------------------------------ canvas */
const window = new Window(800,600, "microui",{vsync:false,maxFramerate:165})
const canvas = new Canvas(1000,1000);
// canvas.style.touchAction = "none";
window.append(canvas)
const g = canvas.getContext("2d",{pipeline:"batched"})!;

const LINE_H = 10;

function resize() {
	canvas.width = window.innerWidth
	canvas.height = window.innerHeight
}
window.addEventListener("resize", resize);
resize();

const ctx = mu_create_context(new CanvasMuDriver(g as any,window));

/* mu_create_context() already ran mu_init(), so setting these afterwards is
** correct. (Calling mu_init() again would reset the style, so don't.) */
ctx.style.font = FONT;

const widthCache = new Map<string, number>();

ctx.text_width = (_font, str, len) => {
	const s = len < 0 ? str : str.substring(0, len);
	if (!s) return 0;
	let w = widthCache.get(s);
	if (w === undefined) {
		g.font = FONT;
		w = g.measureText(s).width;
		widthCache.set(s, w);
	}
	return w;
};

ctx.text_height = () => LINE_H;

/* -------------------------------------------------------------- the renderer
**
** This is the part that "makes the draw happen". Everything microui decided
** this frame is sitting in ctx.command_list; we walk it once, in order.
*/



/* --------------------------------------------------------------- demo state */

const uiState = {
	check:  { value: 1 } as Ref<number>,
	slider: { value: 50 } as Ref<number>,
	number: { value: 3 } as Ref<number>,
	name:   { value: "microui" } as Ref<string>,
};

/* ------------------------------------------------------------------ the loop */

function frame(): void {
	/* 2. clear */
	g.setTransform(1, 0, 0, 1, 0, 0);
	const w = canvas.width;
	const h = canvas.height;
	g.fillStyle = "#1a1a1a";
	g.fillRect(0, 0, w, h);

	mu_begin(ctx);
	if (mu_begin_window_ex(ctx, "Demo", mu_rect(20, 20, 320, 400), MU_OPT.MU_OPT_EXPANDED)) {
		mu_layout_row(ctx, 1, [-1], 0);
		mu_label(ctx, "Buttons:");

		mu_layout_row(ctx, 3, [80, 80, -1], 0);
		if (mu_button(ctx, "One"))   { console.log("One pressed"); }
		if (mu_button(ctx, "Two"))   { console.log("Two pressed"); }
		if (mu_button(ctx, "Three")) { console.log("Three pressed"); }

		mu_layout_row(ctx, 1, [-1], 0);
		mu_checkbox(ctx, "Check me", uiState.check);

		mu_layout_row(ctx, 2, [70, -1], 0);
		mu_label(ctx, "Slider");
		mu_slider(ctx, uiState.slider, 0, 100);

		mu_layout_row(ctx, 2, [70, -1], 0);
		mu_label(ctx, "Number");
		mu_number(ctx, uiState.number, 0.1);

		mu_layout_row(ctx, 2, [70, -1], 0);
		mu_label(ctx, "Name");
		mu_textbox(ctx, uiState.name, 64);

		mu_end_window(ctx);
	}

	if (mu_begin_window(ctx, "Scroller", mu_rect(360, 20, 220, 220))) {
		/* -1 width, -1 height: the panel fills the window body */
		mu_layout_row(ctx, 1, [-1], -1);
		mu_begin_panel(ctx, "lines");
		mu_layout_row(ctx, 1, [-1], 0);
		for (let i = 0; i < 40; i++) {
			mu_label(ctx, `Line ${i + 1}`);
		}
		mu_end_panel(ctx);
		mu_end_window(ctx);
	}
	mu_end(ctx);

	/* 3. draw the command list */
	// render(ctx, g);

	requestAnimationFrame(frame);
}



requestAnimationFrame(frame);