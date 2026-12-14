/* demo/raylib.ts
**
** Same demo UI as canvas.ts, driven by raylib-node instead.
**   npm i raylib
**   npx tsx demo/raylib.ts
*/

import * as rl from "raylib";
import {
	mu_create_context, mu_begin, mu_end,
	mu_rect, mu_layout_row, mu_label, mu_button, mu_checkbox,
	mu_slider, mu_number, mu_textbox,
	mu_begin_window, mu_begin_window_ex, mu_end_window,
	mu_begin_panel, mu_end_panel,
	mu_Context_t, MU_OPT, Ref,
} from "../../src";
import { RaylibMuDriver } from "./driver_raylib";

/* ------------------------------------------------------------------ window */

rl.InitWindow(800, 450, "microui - raylib-node");
rl.SetTargetFPS(165);

/* ----------------------------------------------------------------- microui */

const driver = new RaylibMuDriver({ fontSize: 10 });
const ctx = mu_create_context(driver);

/* the driver owns the font, so let it own measurement too */
ctx.text_width = (_font, str, len) => driver.textWidth(str, len);
ctx.text_height = () => driver.textHeight();

const uiState = {
	check:  { value: 1 } as Ref<number>,
	slider: { value: 50 } as Ref<number>,
	number: { value: 3 } as Ref<number>,
	name:   { value: "microui" } as Ref<string>,
};

function buildUI(ctx: mu_Context_t): void {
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
		mu_layout_row(ctx, 1, [-1], -1);
		mu_begin_panel(ctx, "lines");
		mu_layout_row(ctx, 1, [-1], 0);
		for (let i = 0; i < 40; i++) {
			mu_label(ctx, `Line ${i + 1}`);
		}
		mu_end_panel(ctx);
		mu_end_window(ctx);
	}
}

/* -------------------------------------------------------------------- loop */

const BG: rl.Color = { r: 26, g: 26, b: 26, a: 255 };

let itv = setInterval(()=>{
    if (!rl.WindowShouldClose()){
        driver.poll(ctx);

        /* 2. build */
        mu_begin(ctx);
        buildUI(ctx);
        mu_end(ctx);

        /* 3. draw */
        rl.BeginDrawing();
        rl.ClearBackground(BG);
        driver.render(ctx);
        rl.EndDrawing();
    }else {
        clearInterval(itv)
        rl.CloseWindow();
    }
})
