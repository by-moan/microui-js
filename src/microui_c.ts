/*
** Copyright (c) 2024 rxi
**
** Permission is hereby granted, free of charge, to any person obtaining a copy
** of this software and associated documentation files (the "Software"), to
** deal in the Software without restriction, including without limitation the
** rights to use, copy, modify, merge, publish, distribute, sublicense, and/or
** sell copies of the Software, and to permit persons to whom the Software is
** furnished to do so, subject to the following conditions:
**
** The above copyright notice and this permission notice shall be included in
** all copies or substantial portions of the Software.
**
** THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
** IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
** FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
** AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
** LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
** FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS
** IN THE SOFTWARE.
*/

import {
	mu_Color_t,
	mu_Font,
	mu_Rect_t,
	mu_Style_t,
	mu_Vec2_t,
	MU_COLOR,
	mu_Context_t,
	mu_Command_t,
	mu_Id,
	mu_PoolItem_t,
	MU_COMMAND,
	mu_Container_t,
	MU_CLIP,
	MU_ICON,
	MU_RES,
	MU_OPT,
	MU_MOUSE,
	MU_KEY,
	MU_MAX_WIDTHS,
	MU_CONTAINERPOOL_SIZE,
	MU_TREENODEPOOL_SIZE,
	MU_REAL_FMT,
	MU_SLIDER_FMT,
	MU_MAX_FMT,
	MU_INPUT_TEXT_SIZE,
	mu_Layout_t,
	mu_stack,
	mu_JumpCommand_t,
	mu_ClipCommand_t,
	mu_RectCommand_t,
	mu_TextCommand_t,
	mu_IconCommand_t,
	Ref,
	mu_min,
	mu_max,
	mu_clamp,
	mu_Backend_Driver,
} from "./microui_h";

/* ============================================================================
** utils
** ==========================================================================*/

function expect(cond: boolean, what?: string): void {
	if (!cond) {
		throw new Error(`microui: assertion failed${what ? `: ${what}` : ""}`);
	}
}

/* push/pop replace the C macros; the arrays own their own length so `idx` is
** always kept in sync with `items.length`. */
function push<T>(stk: mu_stack<T>, val: T): void {
	stk.items.push(val);
	stk.idx = stk.items.length;
}

function pop<T>(stk: mu_stack<T>): void {
	expect(stk.idx > 0, "pop on empty stack");
	stk.items.pop();
	stk.idx = stk.items.length;
}

export function mu_vec2(x: number, y: number): mu_Vec2_t { return { x, y }; }
export function mu_rect(x: number, y: number, w: number, h: number): mu_Rect_t {
	return { x, y, w, h };
}
export function mu_color(r: number, g: number, b: number, a: number): mu_Color_t {
	return { r, g, b, a };
}
export function mu_poolItem(id: mu_Id, last_update: number): mu_PoolItem_t {
	return { id, last_update };
}

export function mu_style(
	font: mu_Font,
	size: mu_Vec2_t,
	padding: number,
	spacing: number,
	indent: number,
	title_height: number,
	scrollbar_size: number,
	thumb_size: number,
	colors: mu_Color_t[],
): mu_Style_t {
	return {
		font, size, padding, spacing, indent,
		title_height, scrollbar_size, thumb_size, colors,
	};
}

export function mu_container(
	head: mu_Command_t | null,
	tail: mu_Command_t | null,
	rect: mu_Rect_t,
	body: mu_Rect_t,
	content_size: mu_Vec2_t,
	scroll: mu_Vec2_t,
	zindex: number,
	open: number,
): mu_Container_t {
	return { head, tail, rect, body, content_size, scroll, zindex, open };
}

export function mu_copy_rect(r: mu_Rect_t): mu_Rect_t {
	return { x: r.x, y: r.y, w: r.w, h: r.h };
}

export function mu_copy_vec2(v: mu_Vec2_t): mu_Vec2_t {
	return { x: v.x, y: v.y };
}

export const unclipped_rect: mu_Rect_t = mu_rect(0, 0, 0x1000000, 0x1000000);

export const default_style: mu_Style_t = mu_style(
	/* font | size | padding | spacing | indent */
	undefined, mu_vec2(68, 10), 5, 4, 24,
	/* title_height | scrollbar_size | thumb_size */
	24, 12, 8,
	[
		mu_color(230, 230, 230, 255), /* MU_COLOR_TEXT */
		mu_color(25,  25,  25,  255), /* MU_COLOR_BORDER */
		mu_color(50,  50,  50,  255), /* MU_COLOR_WINDOWBG */
		mu_color(25,  25,  25,  255), /* MU_COLOR_TITLEBG */
		mu_color(240, 240, 240, 255), /* MU_COLOR_TITLETEXT */
		mu_color(0,   0,   0,   0),   /* MU_COLOR_PANELBG */
		mu_color(75,  75,  75,  255), /* MU_COLOR_BUTTON */
		mu_color(95,  95,  95,  255), /* MU_COLOR_BUTTONHOVER */
		mu_color(115, 115, 115, 255), /* MU_COLOR_BUTTONFOCUS */
		mu_color(30,  30,  30,  255), /* MU_COLOR_BASE */
		mu_color(35,  35,  35,  255), /* MU_COLOR_BASEHOVER */
		mu_color(40,  40,  40,  255), /* MU_COLOR_BASEFOCUS */
		mu_color(43,  43,  43,  255), /* MU_COLOR_SCROLLBASE */
		mu_color(30,  30,  30,  255), /* MU_COLOR_SCROLLTHUMB */
	],
);

/* C copied the style struct on assignment; we deep copy so that tweaking
** `ctx.style` cannot mutate the shared `default_style`. */
export function clone_style(s: mu_Style_t): mu_Style_t {
	return mu_style(
		s.font,
		mu_copy_vec2(s.size),
		s.padding,
		s.spacing,
		s.indent,
		s.title_height,
		s.scrollbar_size,
		s.thumb_size,
		s.colors.map((c) => mu_color(c.r, c.g, c.b, c.a)),
	);
}

export function expand_rect(rect: mu_Rect_t, n: number): mu_Rect_t {
	return mu_rect(rect.x - n, rect.y - n, rect.w + n * 2, rect.h + n * 2);
}

export function intersect_rects(r1: mu_Rect_t, r2: mu_Rect_t): mu_Rect_t {
	let x1 = mu_max(r1.x, r2.x);
	let y1 = mu_max(r1.y, r2.y);
	let x2 = mu_min(r1.x + r1.w, r2.x + r2.w);
	let y2 = mu_min(r1.y + r1.h, r2.y + r2.h);
	if (x2 < x1) { x2 = x1; }
	if (y2 < y1) { y2 = y1; }
	return mu_rect(x1, y1, x2 - x1, y2 - y1);
}

export function rect_overlaps_vec2(r: mu_Rect_t, p: mu_Vec2_t): boolean {
	return p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;
}

/* ============================================================================
** printf-compatible formatting
**
** C relies on sprintf with "%.3g" / "%.2f"; JS has no %g, so it is
** reimplemented here (including the trailing-zero strip and 2-digit exponent).
** ==========================================================================*/

function format_g(value: number, prec: number): string {
	if (!isFinite(value)) { return String(value); }
	const P = prec < 1 ? 1 : prec;
	if (value === 0) { return "0"; }
	/* round to P significant digits first, as printf does, so that e.g.
	** 999.9 with %.3g flips over into exponential form */
	const rounded = Number(value.toPrecision(P));
	const X = Math.floor(Math.log10(Math.abs(rounded)));
	if (X >= -4 && X < P) {
		let s = rounded.toFixed(Math.max(0, P - 1 - X));
		if (s.indexOf(".") >= 0) {
			s = s.replace(/0+$/, "").replace(/\.$/, "");
		}
		return s;
	}
	let s = rounded.toExponential(Math.max(0, P - 1));
	s = s.replace(/(\.\d*?)0+e/, "$1e").replace(/\.e/, "e");
	/* C prints at least two exponent digits: e+03, not e+3 */
	s = s.replace(/e([+-])(\d)$/, "e$10$2");
	return s;
}

export function mu_format(fmt: string, value: number): string {
	return fmt.replace(
		/%([-+ 0#]*)(\d*)(?:\.(\d+))?([diufgGeE%])/g,
		(m, _flags: string, _width: string, precStr: string, conv: string) => {
			const prec = precStr === undefined ? undefined : parseInt(precStr, 10);
			switch (conv) {
				case "%": return "%";
				case "d": case "i": case "u":
					return Math.trunc(value).toString();
				case "f":
					return value.toFixed(prec === undefined ? 6 : prec);
				case "g": case "G":
					return format_g(value, prec === undefined ? 6 : prec);
				case "e": case "E": {
					let s = value.toExponential(prec === undefined ? 6 : prec);
					s = s.replace(/e([+-])(\d)$/, "e$10$2");
					return conv === "E" ? s.toUpperCase() : s;
				}
				default:
					return m;
			}
		},
	);
}

/* ============================================================================
** style / frame
** ==========================================================================*/

export function draw_frame(ctx: mu_Context_t, rect: mu_Rect_t, colorid: number): void {
	mu_draw_rect(ctx, rect, ctx.style.colors[colorid]);
	if (colorid === MU_COLOR.MU_COLOR_SCROLLBASE ||
		colorid === MU_COLOR.MU_COLOR_SCROLLTHUMB ||
		colorid === MU_COLOR.MU_COLOR_TITLEBG) { return; }
	/* draw border */
	if (ctx.style.colors[MU_COLOR.MU_COLOR_BORDER].a) {
		mu_draw_box(ctx, expand_rect(rect, 1), ctx.style.colors[MU_COLOR.MU_COLOR_BORDER]);
	}
}

/* ============================================================================
** init / frame
** ==========================================================================*/

/* Convenience helper: allocates a context with no-op callbacks already in
** place, since `mu_Context_t` requires them to exist. Override
** `text_width` / `text_height` (and optionally `draw_frame`) afterwards. */
export function mu_create_context(driver? : mu_Backend_Driver): mu_Context_t {
	const ctx = {} as mu_Context_t;
	ctx.text_width = () => 0;
	ctx.text_height = () => 0;
	ctx.draw_frame = () => {};
	ctx.driver = driver;
	mu_init(ctx);
	return ctx;
}

export function mu_init(ctx: mu_Context_t): void {
	/* NOTE: unlike the C version this does not clear the callbacks -- they are
	** required members of `mu_Context_t` and are supplied by the caller. */
	ctx.draw_frame = draw_frame;
	ctx._style = clone_style(default_style);
	ctx.style = ctx._style;

	ctx.hover = 0;
	ctx.focus = 0;
	ctx.last_id = 0;
	ctx.last_rect = mu_rect(0, 0, 0, 0);
	ctx.last_zindex = 0;
	ctx.updated_focus = 0;
	ctx.frame = 0;
	ctx.hover_root = null;
	ctx.next_hover_root = null;
	ctx.scroll_target = null;
	ctx.number_edit_buf = "";
	ctx.number_edit = 0;

	ctx.command_list = { idx: 0, items: [] };
	ctx.root_list = { idx: 0, items: [] };
	ctx.container_stack = { idx: 0, items: [] };
	ctx.clip_stack = { idx: 0, items: [] };
	ctx.id_stack = { idx: 0, items: [] };
	ctx.layout_stack = { idx: 0, items: [] };

	ctx.container_pool = [];
	for (let i = 0; i < MU_CONTAINERPOOL_SIZE; i++) {
		ctx.container_pool.push(mu_poolItem(0, 0));
	}
	ctx.containers = [];
	for (let i = 0; i < MU_CONTAINERPOOL_SIZE; i++) {
		ctx.containers.push(mu_container(
			null, null,
			mu_rect(0, 0, 0, 0),
			mu_rect(0, 0, 0, 0),
			mu_vec2(0, 0),
			mu_vec2(0, 0),
			0, 0,
		));
	}
	ctx.treenode_pool = [];
	for (let i = 0; i < MU_TREENODEPOOL_SIZE; i++) {
		ctx.treenode_pool.push(mu_poolItem(0, 0));
	}

	ctx.mouse_pos = mu_vec2(0, 0);
	ctx.last_mouse_pos = mu_vec2(0, 0);
	ctx.mouse_delta = mu_vec2(0, 0);
	ctx.scroll_delta = mu_vec2(0, 0);
	ctx.mouse_down = 0;
	ctx.mouse_pressed = 0;
	ctx.key_down = 0;
	ctx.key_pressed = 0;
	ctx.input_text = "";

	ctx.driver?.init(ctx)
}

export function mu_begin(ctx: mu_Context_t): void {
	expect(!!ctx.text_width && !!ctx.text_height, "text callbacks not set");
	ctx.command_list.idx = 0;
	ctx.command_list.items.length = 0;
	ctx.root_list.idx = 0;
	ctx.root_list.items.length = 0;
	ctx.scroll_target = null;
	ctx.hover_root = ctx.next_hover_root;
	ctx.next_hover_root = null;
	ctx.mouse_delta.x = ctx.mouse_pos.x - ctx.last_mouse_pos.x;
	ctx.mouse_delta.y = ctx.mouse_pos.y - ctx.last_mouse_pos.y;
	ctx.frame++;
}

export function compare_zindex(a: mu_Container_t, b: mu_Container_t): number {
	return a.zindex - b.zindex;
}

export function mu_end(ctx: mu_Context_t): void {
	/* check stacks */
	expect(ctx.container_stack.idx === 0, "container stack not empty");
	expect(ctx.clip_stack.idx === 0, "clip stack not empty");
	expect(ctx.id_stack.idx === 0, "id stack not empty");
	expect(ctx.layout_stack.idx === 0, "layout stack not empty");

	/* handle scroll input */
	if (ctx.scroll_target) {
		ctx.scroll_target.scroll.x += ctx.scroll_delta.x;
		ctx.scroll_target.scroll.y += ctx.scroll_delta.y;
	}

	/* unset focus if focus id was not touched this frame */
	if (!ctx.updated_focus) { ctx.focus = 0; }
	ctx.updated_focus = 0;

	/* bring hover root to front if mouse was pressed */
	if (ctx.mouse_pressed && ctx.next_hover_root &&
		ctx.next_hover_root.zindex < ctx.last_zindex &&
		ctx.next_hover_root.zindex >= 0
	) {
		mu_bring_to_front(ctx, ctx.next_hover_root);
	}

	/* reset input state */
	ctx.key_pressed = 0;
	ctx.input_text = "";
	ctx.mouse_pressed = 0;
	ctx.scroll_delta = mu_vec2(0, 0);
	ctx.last_mouse_pos = mu_vec2(ctx.mouse_pos.x, ctx.mouse_pos.y);

	/* sort root containers by zindex */
	const n = ctx.root_list.idx;
	ctx.root_list.items.sort(compare_zindex);

	/* set root container jump commands */
	for (let i = 0; i < n; i++) {
		const cnt = ctx.root_list.items[i];
		/* if this is the first container then make the first command jump to it.
		** otherwise set the previous container's tail to jump to this one */
		if (i === 0) {
			const cmd = ctx.command_list.items[0];
			/* the first command in the list is always a root container's head
			** jump; the guard is purely defensive */
			if (cmd && cmd.jump) { cmd.jump.dst = cnt.head!.base.index + 1; }
		} else {
			const prev = ctx.root_list.items[i - 1];
			prev.tail!.jump.dst = cnt.head!.base.index + 1;
		}
		/* make the last container's tail jump to the end of the command list */
		if (i === n - 1) {
			cnt.tail!.jump.dst = ctx.command_list.idx;
		}
	}

	ctx.driver?.render(ctx)
}

export function mu_set_focus(ctx: mu_Context_t, id: mu_Id): void {
	ctx.focus = id;
	ctx.updated_focus = 1;
}

/* ============================================================================
** ids
** ==========================================================================*/

/* 32bit fnv-1a hash */
const HASH_INITIAL = 2166136261;

/* C hashed the *address* of a variable to get a stable per-widget id. There are
** no addresses in JS, so each object reference is given a stable integer the
** first time it is hashed. */
const ref_ids = new WeakMap<object, number>();
let ref_id_counter = 1;

function ref_id(o: object): number {
	let v = ref_ids.get(o);
	if (v === undefined) {
		v = ref_id_counter++;
		ref_ids.set(o, v);
	}
	return v;
}

export function mu_hash(hash: number, data: string | number | object): number {
	if (typeof data === "string") {
		for (let i = 0; i < data.length; i++) {
			hash = Math.imul(hash ^ data.charCodeAt(i), 16777619) >>> 0;
		}
		return hash >>> 0;
	}
	/* numbers (and object identity) are hashed as 4 little-endian bytes, which
	** matches what `mu_get_id(ctx, &int, sizeof(int))` used to do */
	let v = (typeof data === "number" ? data : ref_id(data)) >>> 0;
	for (let i = 0; i < 4; i++) {
		hash = Math.imul(hash ^ (v & 0xff), 16777619) >>> 0;
		v >>>= 8;
	}
	return hash >>> 0;
}

export function mu_get_id(ctx: mu_Context_t, data: string | number | object): mu_Id {
	const idx = ctx.id_stack.idx;
	let res: number = (idx > 0) ? ctx.id_stack.items[idx - 1] : HASH_INITIAL;
	res = mu_hash(res, data);
	ctx.last_id = res;
	return res;
}

export function mu_push_id(ctx: mu_Context_t, data: string | number | object): void {
	push(ctx.id_stack, mu_get_id(ctx, data));
}

export function mu_pop_id(ctx: mu_Context_t): void {
	pop(ctx.id_stack);
}

/* ============================================================================
** clipping
** ==========================================================================*/

export function mu_push_clip_rect(ctx: mu_Context_t, rect: mu_Rect_t): void {
	const last = mu_get_clip_rect(ctx);
	push(ctx.clip_stack, intersect_rects(rect, last));
}

export function mu_pop_clip_rect(ctx: mu_Context_t): void {
	pop(ctx.clip_stack);
}

export function mu_get_clip_rect(ctx: mu_Context_t): mu_Rect_t {
	expect(ctx.clip_stack.idx > 0, "clip stack empty");
	return ctx.clip_stack.items[ctx.clip_stack.idx - 1];
}

export function mu_check_clip(ctx: mu_Context_t, r: mu_Rect_t): number {
	const cr = mu_get_clip_rect(ctx);
	if (r.x > cr.x + cr.w || r.x + r.w < cr.x ||
		r.y > cr.y + cr.h || r.y + r.h < cr.y) {
		return MU_CLIP.MU_CLIP_ALL;
	}
	if (r.x >= cr.x && r.x + r.w <= cr.x + cr.w &&
		r.y >= cr.y && r.y + r.h <= cr.y + cr.h) {
		return 0;
	}
	return MU_CLIP.MU_CLIP_PART;
}

/* ============================================================================
** layout
** ==========================================================================*/

const RELATIVE = 1;
const ABSOLUTE = 2;

function push_layout(ctx: mu_Context_t, body: mu_Rect_t, scroll: mu_Vec2_t): void {
	const layout: mu_Layout_t = {
		body: mu_rect(body.x - scroll.x, body.y - scroll.y, body.w, body.h),
		next: mu_rect(0, 0, 0, 0),
		position: mu_vec2(0, 0),
		size: mu_vec2(0, 0),
		max: mu_vec2(-0x1000000, -0x1000000),
		widths: new Array<number>(MU_MAX_WIDTHS).fill(0),
		items: 0,
		item_index: 0,
		next_row: 0,
		next_type: 0,
		indent: 0,
	};
	push(ctx.layout_stack, layout);
	mu_layout_row(ctx, 1, [0], 0);
}

function get_layout(ctx: mu_Context_t): mu_Layout_t {
	expect(ctx.layout_stack.idx > 0, "layout stack empty");
	return ctx.layout_stack.items[ctx.layout_stack.idx - 1];
}

export function mu_layout_begin_column(ctx: mu_Context_t): void {
	push_layout(ctx, mu_layout_next(ctx), mu_vec2(0, 0));
}

export function mu_layout_end_column(ctx: mu_Context_t): void {
	const b = get_layout(ctx);
	pop(ctx.layout_stack);
	/* inherit position/next_row/max from child layout if they are greater */
	const a = get_layout(ctx);
	a.position.x = mu_max(a.position.x, b.position.x + b.body.x - a.body.x);
	a.next_row = mu_max(a.next_row, b.next_row + b.body.y - a.body.y);
	a.max.x = mu_max(a.max.x, b.max.x);
	a.max.y = mu_max(a.max.y, b.max.y);
}

export function mu_layout_row(
	ctx: mu_Context_t,
	items: number,
	widths: number[] | null,
	height: number,
): void {
	const layout = get_layout(ctx);
	if (widths) {
		expect(items <= MU_MAX_WIDTHS, "too many widths");
		for (let i = 0; i < items; i++) { layout.widths[i] = widths[i]; }
	}
	layout.items = items;
	layout.position = mu_vec2(layout.indent, layout.next_row);
	layout.size.y = height;
	layout.item_index = 0;
}

export function mu_layout_width(ctx: mu_Context_t, width: number): void {
	get_layout(ctx).size.x = width;
}

export function mu_layout_height(ctx: mu_Context_t, height: number): void {
	get_layout(ctx).size.y = height;
}

export function mu_layout_set_next(ctx: mu_Context_t, r: mu_Rect_t, relative: boolean): void {
	const layout = get_layout(ctx);
	layout.next = mu_copy_rect(r);
	layout.next_type = relative ? RELATIVE : ABSOLUTE;
}

export function mu_layout_next(ctx: mu_Context_t): mu_Rect_t {
	const layout = get_layout(ctx);
	const style = ctx.style;
	const res = mu_rect(0, 0, 0, 0);

	if (layout.next_type) {
		/* handle rect set by `mu_layout_set_next` */
		const type = layout.next_type;
		layout.next_type = 0;
		res.x = layout.next.x;
		res.y = layout.next.y;
		res.w = layout.next.w;
		res.h = layout.next.h;
		if (type === ABSOLUTE) {
			ctx.last_rect = mu_copy_rect(res);
			return mu_copy_rect(res);
		}
	} else {
		/* handle next row */
		if (layout.item_index === layout.items) {
			mu_layout_row(ctx, layout.items, null, layout.size.y);
		}

		/* position */
		res.x = layout.position.x;
		res.y = layout.position.y;

		/* size */
		res.w = layout.items > 0 ? layout.widths[layout.item_index] : layout.size.x;
		res.h = layout.size.y;
		if (res.w === 0) { res.w = style.size.x + style.padding * 2; }
		if (res.h === 0) { res.h = style.size.y + style.padding * 2; }
		if (res.w < 0) { res.w += layout.body.w - res.x + 1; }
		if (res.h < 0) { res.h += layout.body.h - res.y + 1; }

		layout.item_index++;
	}

	/* update position */
	layout.position.x += res.w + style.spacing;
	layout.next_row = mu_max(layout.next_row, res.y + res.h + style.spacing);

	/* apply body offset */
	res.x += layout.body.x;
	res.y += layout.body.y;

	/* update max position */
	layout.max.x = mu_max(layout.max.x, res.x + res.w);
	layout.max.y = mu_max(layout.max.y, res.y + res.h);

	/* C returns the struct by value; returning a copy keeps `last_rect`
	** independent from whatever the caller does with the result */
	ctx.last_rect = mu_copy_rect(res);
	return mu_copy_rect(res);
}

/* ============================================================================
** pool
** ==========================================================================*/

export function mu_pool_init(
	ctx: mu_Context_t, items: mu_PoolItem_t[], len: number, id: mu_Id,
): number {
	let n = -1;
	let f = ctx.frame;
	for (let i = 0; i < len; i++) {
		if (items[i].last_update < f) {
			f = items[i].last_update;
			n = i;
		}
	}
	expect(n > -1, "pool exhausted");
	items[n].id = id;
	mu_pool_update(ctx, items, n);
	return n;
}

export function mu_pool_get(
	ctx: mu_Context_t, items: mu_PoolItem_t[], len: number, id: mu_Id,
): number {
	for (let i = 0; i < len; i++) {
		if (items[i].id === id) { return i; }
	}
	return -1;
}

export function mu_pool_update(ctx: mu_Context_t, items: mu_PoolItem_t[], idx: number): void {
	items[idx].last_update = ctx.frame;
}

/* ============================================================================
** containers
** ==========================================================================*/

function reset_container(cnt: mu_Container_t): void {
	cnt.head = null;
	cnt.tail = null;
	cnt.rect = mu_rect(0, 0, 0, 0);
	cnt.body = mu_rect(0, 0, 0, 0);
	cnt.content_size = mu_vec2(0, 0);
	cnt.scroll = mu_vec2(0, 0);
	cnt.zindex = 0;
	cnt.open = 0;
}

function pop_container(ctx: mu_Context_t): void {
	const cnt = mu_get_current_container(ctx);
	const layout = get_layout(ctx);
	cnt.content_size.x = layout.max.x - layout.body.x;
	cnt.content_size.y = layout.max.y - layout.body.y;
	/* pop container, layout and id */
	pop(ctx.container_stack);
	pop(ctx.layout_stack);
	mu_pop_id(ctx);
}

export function mu_get_current_container(ctx: mu_Context_t): mu_Container_t {
	expect(ctx.container_stack.idx > 0, "container stack empty");
	return ctx.container_stack.items[ctx.container_stack.idx - 1];
}

function get_container(ctx: mu_Context_t, id: mu_Id, opt: number): mu_Container_t | null {
	/* try to get existing container from pool */
	let idx = mu_pool_get(ctx, ctx.container_pool, ctx.container_pool.length, id);
	if (idx >= 0) {
		if (ctx.containers[idx].open || (~opt & MU_OPT.MU_OPT_CLOSED)) {
			mu_pool_update(ctx, ctx.container_pool, idx);
		}
		return ctx.containers[idx];
	}
	if (opt & MU_OPT.MU_OPT_CLOSED) { return null; }
	/* container not found in pool: init new container */
	idx = mu_pool_init(ctx, ctx.container_pool, ctx.container_pool.length, id);
	const cnt = ctx.containers[idx];
	/* reset in place so outstanding references (hover_root, scroll_target,
	** container_stack entries) keep pointing at the same object */
	reset_container(cnt);
	cnt.open = 1;
	mu_bring_to_front(ctx, cnt);
	return cnt;
}

export function mu_get_container(ctx: mu_Context_t, name: string): mu_Container_t | null {
	const id = mu_get_id(ctx, name);
	return get_container(ctx, id, 0);
}

export function mu_bring_to_front(ctx: mu_Context_t, cnt: mu_Container_t): void {
	cnt.zindex = ++ctx.last_zindex;
}

/* ============================================================================
** input handlers
** ==========================================================================*/

export function mu_input_mousemove(ctx: mu_Context_t, x: number, y: number): void {
	ctx.mouse_pos = mu_vec2(x, y);
}

export function mu_input_mousedown(ctx: mu_Context_t, x: number, y: number, btn: number): void {
	mu_input_mousemove(ctx, x, y);
	ctx.mouse_down |= btn;
	ctx.mouse_pressed |= btn;
}

export function mu_input_mouseup(ctx: mu_Context_t, x: number, y: number, btn: number): void {
	mu_input_mousemove(ctx, x, y);
	ctx.mouse_down &= ~btn;
}

export function mu_input_scroll(ctx: mu_Context_t, x: number, y: number): void {
	ctx.scroll_delta.x += x;
	ctx.scroll_delta.y += y;
}

export function mu_input_keydown(ctx: mu_Context_t, key: number): void {
	ctx.key_pressed |= key;
	ctx.key_down |= key;
}

export function mu_input_keyup(ctx: mu_Context_t, key: number): void {
	ctx.key_down &= ~key;
}

export function mu_input_text(ctx: mu_Context_t, text: string): void {
	/* C asserts `len + strlen(text) + 1 <= sizeof(input_text)`; truncating is
	** friendlier than taking the whole UI down on a long paste. */
	const room = MU_INPUT_TEXT_SIZE - 1 - ctx.input_text.length;
	if (room <= 0) { return; }
	ctx.input_text += text.length > room ? text.substring(0, room) : text;
}

/* ============================================================================
** command list
** ==========================================================================*/

export function mu_push_command(ctx: mu_Context_t, cmdType: MU_COMMAND): mu_Command_t {
	const cmd = {} as mu_Command_t;
	cmd.base = { type: cmdType, index: ctx.command_list.items.length };
	ctx.command_list.items.push(cmd);
	ctx.command_list.idx = ctx.command_list.items.length;
	return cmd;
}

/* Walks the command list, following jump commands. `cmd` is the previously
** returned command (or null to start at the beginning); returns null once the
** end of the list has been reached. */
export function mu_next_command(
	ctx: mu_Context_t, cmd: mu_Command_t | null,
): mu_Command_t | null {
	let i = cmd ? cmd.base.index + 1 : 0;
	while (i >= 0 && i < ctx.command_list.idx) {
		const c = ctx.command_list.items[i];
		if (c.base.type !== MU_COMMAND.MU_COMMAND_JUMP) { return c; }
		i = c.jump.dst;
	}
	return null;
}

function push_jump(ctx: mu_Context_t, dst: number): mu_Command_t {
	const cmd = mu_push_command(ctx, MU_COMMAND.MU_COMMAND_JUMP);
	cmd.jump = { dst };
	return cmd;
}

export function mu_set_clip(ctx: mu_Context_t, rect: mu_Rect_t): void {
	const cmd = mu_push_command(ctx, MU_COMMAND.MU_COMMAND_CLIP);
	cmd.clip = { rect: mu_copy_rect(rect) };
}

/* ============================================================================
** drawing
** ==========================================================================*/

export function mu_draw_rect(ctx: mu_Context_t, rect: mu_Rect_t, color: mu_Color_t): void {
	const r = intersect_rects(rect, mu_get_clip_rect(ctx));
	if (r.w > 0 && r.h > 0) {
		const cmd = mu_push_command(ctx, MU_COMMAND.MU_COMMAND_RECT);
		cmd.rect = { rect: r, color };
	}
}

export function mu_draw_box(ctx: mu_Context_t, rect: mu_Rect_t, color: mu_Color_t): void {
	mu_draw_rect(ctx, mu_rect(rect.x + 1, rect.y, rect.w - 2, 1), color);
	mu_draw_rect(ctx, mu_rect(rect.x + 1, rect.y + rect.h - 1, rect.w - 2, 1), color);
	mu_draw_rect(ctx, mu_rect(rect.x, rect.y, 1, rect.h), color);
	mu_draw_rect(ctx, mu_rect(rect.x + rect.w - 1, rect.y, 1, rect.h), color);
}

export function mu_draw_text(
	ctx: mu_Context_t,
	font: mu_Font,
	str: string,
	len: number,
	pos: mu_Vec2_t,
	color: mu_Color_t,
): void {
	const rect = mu_rect(
		pos.x, pos.y,
		ctx.text_width(font, str, len),
		ctx.text_height(font),
	);
	const clipped = mu_check_clip(ctx, rect);
	if (clipped === MU_CLIP.MU_CLIP_ALL) { return; }
	if (clipped === MU_CLIP.MU_CLIP_PART) { mu_set_clip(ctx, mu_get_clip_rect(ctx)); }
	/* add command */
	if (len < 0) { len = str.length; }
	const cmd = mu_push_command(ctx, MU_COMMAND.MU_COMMAND_TEXT);
	cmd.text = {
		font,
		pos: mu_copy_vec2(pos),
		color,
		str: str.substring(0, len),
	};
	/* reset clipping if it was set */
	if (clipped) { mu_set_clip(ctx, unclipped_rect); }
}

export function mu_draw_icon(
	ctx: mu_Context_t, id: number, rect: mu_Rect_t, color: mu_Color_t,
): void {
	/* do clip command if the rect isn't fully contained within the cliprect */
	const clipped = mu_check_clip(ctx, rect);
	if (clipped === MU_CLIP.MU_CLIP_ALL) { return; }
	if (clipped === MU_CLIP.MU_CLIP_PART) { mu_set_clip(ctx, mu_get_clip_rect(ctx)); }
	/* do icon command */
	const cmd = mu_push_command(ctx, MU_COMMAND.MU_COMMAND_ICON);
	cmd.icon = { id, rect: mu_copy_rect(rect), color };
	/* reset clipping if it was set */
	if (clipped) { mu_set_clip(ctx, unclipped_rect); }
}

/* ============================================================================
** controls
** ==========================================================================*/

function in_hover_root(ctx: mu_Context_t): boolean {
	let i = ctx.container_stack.idx;
	while (i--) {
		const cnt = ctx.container_stack.items[i];
		if (cnt === ctx.hover_root) { return true; }
		/* only root containers have their `head` field set; stop searching if
		** we've reached the current root container */
		if (cnt.head !== null) { break; }
	}
	return false;
}

export function mu_draw_control_frame(
	ctx: mu_Context_t, id: mu_Id, rect: mu_Rect_t, colorid: number, opt: number,
): void {
	if (opt & MU_OPT.MU_OPT_NOFRAME) { return; }
	colorid += (ctx.focus === id) ? 2 : (ctx.hover === id) ? 1 : 0;
	ctx.draw_frame(ctx, rect, colorid);
}

export function mu_draw_control_text(
	ctx: mu_Context_t, str: string, rect: mu_Rect_t, colorid: number, opt: number,
): void {
	const font = ctx.style.font;
	const tw = ctx.text_width(font, str, -1);
	mu_push_clip_rect(ctx, rect);
	const pos = mu_vec2(0, rect.y + (rect.h - ctx.text_height(font)) / 2);
	if (opt & MU_OPT.MU_OPT_ALIGNCENTER) {
		pos.x = rect.x + (rect.w - tw) / 2;
	} else if (opt & MU_OPT.MU_OPT_ALIGNRIGHT) {
		pos.x = rect.x + rect.w - tw - ctx.style.padding;
	} else {
		pos.x = rect.x + ctx.style.padding;
	}
	mu_draw_text(ctx, font, str, -1, pos, ctx.style.colors[colorid]);
	mu_pop_clip_rect(ctx);
}

export function mu_mouse_over(ctx: mu_Context_t, rect: mu_Rect_t): boolean {
	return rect_overlaps_vec2(rect, ctx.mouse_pos) &&
		rect_overlaps_vec2(mu_get_clip_rect(ctx), ctx.mouse_pos) &&
		in_hover_root(ctx);
}

export function mu_update_control(
	ctx: mu_Context_t, id: mu_Id, rect: mu_Rect_t, opt: number,
): void {
	const mouseover = mu_mouse_over(ctx, rect);

	if (ctx.focus === id) { ctx.updated_focus = 1; }
	if (opt & MU_OPT.MU_OPT_NOINTERACT) { return; }
	if (mouseover && !ctx.mouse_down) { ctx.hover = id; }

	if (ctx.focus === id) {
		if (ctx.mouse_pressed && !mouseover) { mu_set_focus(ctx, 0); }
		if (!ctx.mouse_down && !(opt & MU_OPT.MU_OPT_HOLDFOCUS)) { mu_set_focus(ctx, 0); }
	}

	if (ctx.hover === id) {
		if (ctx.mouse_pressed) {
			mu_set_focus(ctx, id);
		} else if (!mouseover) {
			ctx.hover = 0;
		}
	}
}

export function mu_text(ctx: mu_Context_t, text: string): void {
	const font = ctx.style.font;
	const color = ctx.style.colors[MU_COLOR.MU_COLOR_TEXT];
	let p = 0;
	let end = 0;
	mu_layout_begin_column(ctx);
	mu_layout_row(ctx, 1, [-1], ctx.text_height(font));
	do {
		const r = mu_layout_next(ctx);
		let w = 0;
		const start = p;
		end = p;
		do {
			const word = p;
			while (p < text.length && text[p] !== " " && text[p] !== "\n") { p++; }
			w += ctx.text_width(font, text.substring(word, p), p - word);
			if (w > r.w && end !== start) { break; }
			w += ctx.text_width(font, text.substring(p, p + 1), 1);
			end = p;
			p++;
		} while (end < text.length && text[end] !== "\n");
		mu_draw_text(ctx, font, text.substring(start, end), end - start, mu_vec2(r.x, r.y), color);
		p = end + 1;
	} while (end < text.length);
	mu_layout_end_column(ctx);
}

export function mu_label(ctx: mu_Context_t, text: string): void {
	mu_draw_control_text(ctx, text, mu_layout_next(ctx), MU_COLOR.MU_COLOR_TEXT, 0);
}

export function mu_button_ex(
	ctx: mu_Context_t, label: string | null, icon: number, opt: number,
): number {
	let res = 0;
	const id = label !== null && label !== undefined
		? mu_get_id(ctx, label)
		: mu_get_id(ctx, icon);
	const r = mu_layout_next(ctx);
	mu_update_control(ctx, id, r, opt);
	/* handle click */
	if (ctx.mouse_pressed === MU_MOUSE.MU_MOUSE_LEFT && ctx.focus === id) {
		res |= MU_RES.MU_RES_SUBMIT;
	}
	/* draw */
	mu_draw_control_frame(ctx, id, r, MU_COLOR.MU_COLOR_BUTTON, opt);
	if (label) { mu_draw_control_text(ctx, label, r, MU_COLOR.MU_COLOR_TEXT, opt); }
	if (icon) { mu_draw_icon(ctx, icon, r, ctx.style.colors[MU_COLOR.MU_COLOR_TEXT]); }
	return res;
}

export function mu_button(ctx: mu_Context_t, label: string): number {
	return mu_button_ex(ctx, label, 0, MU_OPT.MU_OPT_ALIGNCENTER);
}

export function mu_checkbox(ctx: mu_Context_t, label: string, state: Ref<number>): number {
	let res = 0;
	const id = mu_get_id(ctx, state);
	let r = mu_layout_next(ctx);
	const box = mu_rect(r.x, r.y, r.h, r.h);
	mu_update_control(ctx, id, r, 0);
	/* handle click */
	if (ctx.mouse_pressed === MU_MOUSE.MU_MOUSE_LEFT && ctx.focus === id) {
		res |= MU_RES.MU_RES_CHANGE;
		state.value = state.value ? 0 : 1;
	}
	/* draw */
	mu_draw_control_frame(ctx, id, box, MU_COLOR.MU_COLOR_BASE, 0);
	if (state.value) {
		mu_draw_icon(ctx, MU_ICON.MU_ICON_CHECK, box, ctx.style.colors[MU_COLOR.MU_COLOR_TEXT]);
	}
	r = mu_rect(r.x + box.w, r.y, r.w - box.w, r.h);
	mu_draw_control_text(ctx, label, r, MU_COLOR.MU_COLOR_TEXT, 0);
	return res;
}

export function mu_textbox_raw(
	ctx: mu_Context_t,
	buf: Ref<string>,
	bufsz: number,
	id: mu_Id,
	r: mu_Rect_t,
	opt: number,
): number {
	let res = 0;
	mu_update_control(ctx, id, r, opt | MU_OPT.MU_OPT_HOLDFOCUS);

	if (ctx.focus === id) {
		/* handle text input */
		let len = buf.value.length;
		const n = mu_min(bufsz - len - 1, ctx.input_text.length);
		if (n > 0) {
			buf.value += ctx.input_text.substring(0, n);
			len += n;
			res |= MU_RES.MU_RES_CHANGE;
		}
		/* handle backspace */
		if ((ctx.key_pressed & MU_KEY.MU_KEY_BACKSPACE) && len > 0) {
			/* skip a surrogate pair so astral characters are removed whole */
			len--;
			if (len > 0 && (buf.value.charCodeAt(len) & 0xfc00) === 0xdc00) { len--; }
			buf.value = buf.value.substring(0, len);
			res |= MU_RES.MU_RES_CHANGE;
		}
		/* handle return */
		if (ctx.key_pressed & MU_KEY.MU_KEY_RETURN) {
			mu_set_focus(ctx, 0);
			res |= MU_RES.MU_RES_SUBMIT;
		}
	}

	/* draw */
	mu_draw_control_frame(ctx, id, r, MU_COLOR.MU_COLOR_BASE, opt);
	if (ctx.focus === id) {
		const color = ctx.style.colors[MU_COLOR.MU_COLOR_TEXT];
		const font = ctx.style.font;
		const textw = ctx.text_width(font, buf.value, -1);
		const texth = ctx.text_height(font);
		const ofx = r.w - ctx.style.padding - textw - 1;
		const textx = r.x + mu_min(ofx, ctx.style.padding);
		const texty = r.y + (r.h - texth) / 2;
		mu_push_clip_rect(ctx, r);
		mu_draw_text(ctx, font, buf.value, -1, mu_vec2(textx, texty), color);
		mu_draw_rect(ctx, mu_rect(textx + textw, texty, 1, texth), color);
		mu_pop_clip_rect(ctx);
	} else {
		mu_draw_control_text(ctx, buf.value, r, MU_COLOR.MU_COLOR_TEXT, opt);
	}

	return res;
}

function number_textbox(
	ctx: mu_Context_t, value: Ref<number>, r: mu_Rect_t, id: mu_Id,
): boolean {
	if (ctx.mouse_pressed === MU_MOUSE.MU_MOUSE_LEFT &&
		(ctx.key_down & MU_KEY.MU_KEY_SHIFT) &&
		ctx.hover === id
	) {
		ctx.number_edit = id;
		ctx.number_edit_buf = mu_format(MU_REAL_FMT, value.value);
	}
	if (ctx.number_edit === id) {
		const buf: Ref<string> = { value: ctx.number_edit_buf };
		const res = mu_textbox_raw(ctx, buf, MU_MAX_FMT, id, r, 0);
		ctx.number_edit_buf = buf.value;
		if ((res & MU_RES.MU_RES_SUBMIT) || ctx.focus !== id) {
			const v = parseFloat(ctx.number_edit_buf);
			value.value = isNaN(v) ? 0 : v;
			ctx.number_edit = 0;
		} else {
			return true;
		}
	}
	return false;
}

export function mu_textbox_ex(
	ctx: mu_Context_t, buf: Ref<string>, bufsz: number, opt: number,
): number {
	const id = mu_get_id(ctx, buf);
	const r = mu_layout_next(ctx);
	return mu_textbox_raw(ctx, buf, bufsz, id, r, opt);
}

export function mu_textbox(ctx: mu_Context_t, buf: Ref<string>, bufsz: number): number {
	return mu_textbox_ex(ctx, buf, bufsz, 0);
}

export function mu_slider_ex(
	ctx: mu_Context_t,
	value: Ref<number>,
	low: number,
	high: number,
	step: number,
	fmt: string,
	opt: number,
): number {
	let res = 0;
	const last = value.value;
	let v = last;
	const id = mu_get_id(ctx, value);
	const base = mu_layout_next(ctx);

	/* handle text input mode */
	const vref: Ref<number> = { value: v };
	if (number_textbox(ctx, vref, base, id)) { return res; }
	v = vref.value;

	/* handle normal mode */
	mu_update_control(ctx, id, base, opt);

	/* handle input */
	if (ctx.focus === id &&
		(ctx.mouse_down | ctx.mouse_pressed) === MU_MOUSE.MU_MOUSE_LEFT
	) {
		v = low + (ctx.mouse_pos.x - base.x) * (high - low) / base.w;
		if (step) { v = Math.trunc((v + step / 2) / step) * step; }
	}
	/* clamp and store value, update res */
	v = mu_clamp(v, low, high);
	value.value = v;
	if (last !== v) { res |= MU_RES.MU_RES_CHANGE; }

	/* draw base */
	mu_draw_control_frame(ctx, id, base, MU_COLOR.MU_COLOR_BASE, opt);
	/* draw thumb */
	const w = ctx.style.thumb_size;
	const thumbX = (v - low) * (base.w - w) / (high - low);
	const thumb = mu_rect(base.x + thumbX, base.y, w, base.h);
	mu_draw_control_frame(ctx, id, thumb, MU_COLOR.MU_COLOR_BUTTON, opt);
	/* draw text */
	mu_draw_control_text(ctx, mu_format(fmt, v), base, MU_COLOR.MU_COLOR_TEXT, opt);

	return res;
}

export function mu_slider(
	ctx: mu_Context_t, value: Ref<number>, low: number, high: number,
): number {
	return mu_slider_ex(ctx, value, low, high, 0, MU_SLIDER_FMT, MU_OPT.MU_OPT_ALIGNCENTER);
}

export function mu_number_ex(
	ctx: mu_Context_t,
	value: Ref<number>,
	step: number,
	fmt: string,
	opt: number,
): number {
	let res = 0;
	const id = mu_get_id(ctx, value);
	const base = mu_layout_next(ctx);
	const last = value.value;

	/* handle text input mode */
	if (number_textbox(ctx, value, base, id)) { return res; }

	/* handle normal mode */
	mu_update_control(ctx, id, base, opt);

	/* handle input */
	if (ctx.focus === id && ctx.mouse_down === MU_MOUSE.MU_MOUSE_LEFT) {
		value.value += ctx.mouse_delta.x * step;
	}
	/* set flag if value changed */
	if (value.value !== last) { res |= MU_RES.MU_RES_CHANGE; }

	/* draw base */
	mu_draw_control_frame(ctx, id, base, MU_COLOR.MU_COLOR_BASE, opt);
	/* draw text */
	mu_draw_control_text(ctx, mu_format(fmt, value.value), base, MU_COLOR.MU_COLOR_TEXT, opt);

	return res;
}

export function mu_number(ctx: mu_Context_t, value: Ref<number>, step: number): number {
	return mu_number_ex(ctx, value, step, MU_SLIDER_FMT, MU_OPT.MU_OPT_ALIGNCENTER);
}

function header(
	ctx: mu_Context_t, label: string, istreenode: boolean, opt: number,
): number {
	const id = mu_get_id(ctx, label);
	const idx = mu_pool_get(ctx, ctx.treenode_pool, ctx.treenode_pool.length, id);
	mu_layout_row(ctx, 1, [-1], 0);

	let active = (idx >= 0);
	const expanded = (opt & MU_OPT.MU_OPT_EXPANDED) ? !active : active;
	const r = mu_layout_next(ctx);
	mu_update_control(ctx, id, r, 0);

	/* handle click */
	const clicked = (ctx.mouse_pressed === MU_MOUSE.MU_MOUSE_LEFT && ctx.focus === id);
	active = active !== clicked;

	/* update pool ref */
	if (idx >= 0) {
		if (active) {
			mu_pool_update(ctx, ctx.treenode_pool, idx);
		} else {
			/* memset(&ctx->treenode_pool[idx], 0, sizeof(mu_PoolItem)) */
			ctx.treenode_pool[idx] = mu_poolItem(0, 0);
		}
	} else if (active) {
		mu_pool_init(ctx, ctx.treenode_pool, ctx.treenode_pool.length, id);
	}

	/* draw */
	if (istreenode) {
		if (ctx.hover === id) { ctx.draw_frame(ctx, r, MU_COLOR.MU_COLOR_BUTTONHOVER); }
	} else {
		mu_draw_control_frame(ctx, id, r, MU_COLOR.MU_COLOR_BUTTON, 0);
	}
	mu_draw_icon(
		ctx,
		expanded ? MU_ICON.MU_ICON_EXPANDED : MU_ICON.MU_ICON_COLLAPSED,
		mu_rect(r.x, r.y, r.h, r.h),
		ctx.style.colors[MU_COLOR.MU_COLOR_TEXT],
	);
	const tr = mu_rect(
		r.x + r.h - ctx.style.padding,
		r.y,
		r.w - (r.h - ctx.style.padding),
		r.h,
	);
	mu_draw_control_text(ctx, label, tr, MU_COLOR.MU_COLOR_TEXT, 0);

	return expanded ? MU_RES.MU_RES_ACTIVE : 0;
}

export function mu_header_ex(ctx: mu_Context_t, label: string, opt: number): number {
	return header(ctx, label, false, opt);
}

export function mu_header(ctx: mu_Context_t, label: string): number {
	return mu_header_ex(ctx, label, 0);
}

export function mu_begin_treenode_ex(
	ctx: mu_Context_t, label: string, opt: number,
): number {
	const res = header(ctx, label, true, opt);
	if (res & MU_RES.MU_RES_ACTIVE) {
		get_layout(ctx).indent += ctx.style.indent;
		push(ctx.id_stack, ctx.last_id);
	}
	return res;
}

export function mu_begin_treenode(ctx: mu_Context_t, label: string): number {
	return mu_begin_treenode_ex(ctx, label, 0);
}

export function mu_end_treenode(ctx: mu_Context_t): void {
	get_layout(ctx).indent -= ctx.style.indent;
	mu_pop_id(ctx);
}

/* ============================================================================
** scrollbars
**
** Faithful to the C macro: the two "axis" invocations only differ in the id
** string they hash -- every geometric expression uses the same b->x / b->w /
** b->h fields, so both scrollbars operate on the vertical axis. That quirk is
** preserved rather than silently "fixed".
** ==========================================================================*/

function scrollbar(
	ctx: mu_Context_t,
	cnt: mu_Container_t,
	body: mu_Rect_t,
	cs: mu_Vec2_t,
	name: string,
): void {
	/* only add scrollbar if content size is larger than body */
	const maxscroll = cs.y - body.h;

	if (maxscroll > 0 && body.h > 0) {
		const id = mu_get_id(ctx, name);

		/* get sizing / positioning */
		const base = mu_rect(
			body.x + body.w,
			body.y,
			ctx.style.scrollbar_size,
			body.h,
		);

		/* handle input */
		mu_update_control(ctx, id, base, 0);
		if (ctx.focus === id && ctx.mouse_down === MU_MOUSE.MU_MOUSE_LEFT) {
			cnt.scroll.y += ctx.mouse_delta.y * cs.y / base.h;
		}
		/* clamp scroll to limits */
		cnt.scroll.y = mu_clamp(cnt.scroll.y, 0, maxscroll);

		/* draw base and thumb */
		ctx.draw_frame(ctx, base, MU_COLOR.MU_COLOR_SCROLLBASE);
		const thumb = mu_rect(
			base.x,
			base.y,
			base.w,
			mu_max(ctx.style.thumb_size, base.h * body.h / cs.y),
		);
		thumb.y += cnt.scroll.y * (base.h - thumb.h) / maxscroll;
		ctx.draw_frame(ctx, thumb, MU_COLOR.MU_COLOR_SCROLLTHUMB);

		/* set this as the scroll_target (will get scrolled on mousewheel) */
		/* if the mouse is over it */
		if (mu_mouse_over(ctx, body)) { ctx.scroll_target = cnt; }
	} else {
		cnt.scroll.y = 0;
	}
}

function scrollbars(ctx: mu_Context_t, cnt: mu_Container_t, body: mu_Rect_t): mu_Rect_t {
	const sz = ctx.style.scrollbar_size;
	const cs = mu_vec2(
		cnt.content_size.x + ctx.style.padding * 2,
		cnt.content_size.y + ctx.style.padding * 2,
	);
	mu_push_clip_rect(ctx, body);
	/* resize body to make room for scrollbars */
	if (cs.y > cnt.body.h) { body.w -= sz; }
	if (cs.x > cnt.body.w) { body.h -= sz; }
	scrollbar(ctx, cnt, body, cs, "!scrollbary");
	scrollbar(ctx, cnt, body, cs, "!scrollbarx");
	mu_pop_clip_rect(ctx);
	return body;
}

/* ============================================================================
** containers
** ==========================================================================*/

function push_container_body(
	ctx: mu_Context_t, cnt: mu_Container_t, bodyIn: mu_Rect_t, opt: number,
): void {
	const body = mu_copy_rect(bodyIn);
	if (!(opt & MU_OPT.MU_OPT_NOSCROLL)) { scrollbars(ctx, cnt, body); }
	push_layout(ctx, expand_rect(body, -ctx.style.padding), cnt.scroll);
	cnt.body = body;
}

function begin_root_container(ctx: mu_Context_t, cnt: mu_Container_t): void {
	push(ctx.container_stack, cnt);
	/* push container to roots list and push head command */
	push(ctx.root_list, cnt);
	cnt.head = push_jump(ctx, -1);
	/* set as hover root if the mouse is overlapping this container and it has a
	** higher zindex than the current hover root */
	if (rect_overlaps_vec2(cnt.rect, ctx.mouse_pos) &&
		(!ctx.next_hover_root || cnt.zindex > ctx.next_hover_root.zindex)
	) {
		ctx.next_hover_root = cnt;
	}
	/* clipping is reset here in case a root-container is made within
	** another root-container's begin/end block; this prevents the inner
	** root-container being clipped to the outer */
	push(ctx.clip_stack, mu_copy_rect(unclipped_rect));
}

function end_root_container(ctx: mu_Context_t): void {
	/* push tail 'goto' jump command and set head 'skip' command. the final steps
	** on initing these are done in mu_end() */
	const cnt = mu_get_current_container(ctx);
	cnt.tail = push_jump(ctx, -1);
	cnt.head!.jump.dst = ctx.command_list.idx;
	/* pop base clip rect and container */
	mu_pop_clip_rect(ctx);
	pop_container(ctx);
}

export function mu_begin_window_ex(
	ctx: mu_Context_t, title: string, rect: mu_Rect_t, opt: number,
): number {
	const id = mu_get_id(ctx, title);
	const cnt = get_container(ctx, id, opt);
	if (!cnt || !cnt.open) { return 0; }
	push(ctx.id_stack, id);

	if (cnt.rect.w === 0) { cnt.rect = mu_copy_rect(rect); }
	begin_root_container(ctx, cnt);
	const r = mu_copy_rect(cnt.rect);
	const body = mu_copy_rect(cnt.rect);

	/* draw frame */
	if (!(opt & MU_OPT.MU_OPT_NOFRAME)) {
		ctx.draw_frame(ctx, r, MU_COLOR.MU_COLOR_WINDOWBG);
	}

	/* do title bar */
	if (!(opt & MU_OPT.MU_OPT_NOTITLE)) {
		const tr = mu_rect(r.x, r.y, r.w, ctx.style.title_height);
		ctx.draw_frame(ctx, tr, MU_COLOR.MU_COLOR_TITLEBG);

		/* do title text */
		const titleId = mu_get_id(ctx, "!title");
		mu_update_control(ctx, titleId, tr, opt);
		mu_draw_control_text(ctx, title, tr, MU_COLOR.MU_COLOR_TITLETEXT, opt);
		if (titleId === ctx.focus && ctx.mouse_down === MU_MOUSE.MU_MOUSE_LEFT) {
			cnt.rect.x += ctx.mouse_delta.x;
			cnt.rect.y += ctx.mouse_delta.y;
		}
		body.y += tr.h;
		body.h -= tr.h;

		/* do `close` button */
		if (!(opt & MU_OPT.MU_OPT_NOCLOSE)) {
			const closeId = mu_get_id(ctx, "!close");
			const cr = mu_rect(tr.x + tr.w - tr.h, tr.y, tr.h, tr.h);
			tr.w -= cr.w;
			mu_draw_icon(ctx, MU_ICON.MU_ICON_CLOSE, cr, ctx.style.colors[MU_COLOR.MU_COLOR_TITLETEXT]);
			mu_update_control(ctx, closeId, cr, opt);
			if (ctx.mouse_pressed === MU_MOUSE.MU_MOUSE_LEFT && closeId === ctx.focus) {
				cnt.open = 0;
			}
		}
	}

	push_container_body(ctx, cnt, body, opt);

	/* do `resize` handle */
	if (!(opt & MU_OPT.MU_OPT_NORESIZE)) {
		const sz = ctx.style.title_height;
		const resizeId = mu_get_id(ctx, "!resize");
		const rr = mu_rect(r.x + r.w - sz, r.y + r.h - sz, sz, sz);
		mu_update_control(ctx, resizeId, rr, opt);
		if (resizeId === ctx.focus && ctx.mouse_down === MU_MOUSE.MU_MOUSE_LEFT) {
			cnt.rect.w = mu_max(96, cnt.rect.w + ctx.mouse_delta.x);
			cnt.rect.h = mu_max(64, cnt.rect.h + ctx.mouse_delta.y);
		}
	}

	/* resize to content size */
	if (opt & MU_OPT.MU_OPT_AUTOSIZE) {
		const lr = get_layout(ctx).body;
		cnt.rect.w = cnt.content_size.x + (cnt.rect.w - lr.w);
		cnt.rect.h = cnt.content_size.y + (cnt.rect.h - lr.h);
	}

	/* close if this is a popup window and elsewhere was clicked */
	if ((opt & MU_OPT.MU_OPT_POPUP) && ctx.mouse_pressed && ctx.hover_root !== cnt) {
		cnt.open = 0;
	}

	mu_push_clip_rect(ctx, cnt.body);
	return MU_RES.MU_RES_ACTIVE;
}

export function mu_begin_window(ctx: mu_Context_t, title: string, rect: mu_Rect_t): number {
	return mu_begin_window_ex(ctx, title, rect, 0);
}

export function mu_end_window(ctx: mu_Context_t): void {
	mu_pop_clip_rect(ctx);
	end_root_container(ctx);
}

export function mu_open_popup(ctx: mu_Context_t, name: string): void {
	const cnt = mu_get_container(ctx, name);
	expect(cnt !== null, "popup container could not be created");
	/* set as hover root so popup isn't closed in begin_window_ex() */
	ctx.hover_root = ctx.next_hover_root = cnt;
	/* position at mouse cursor, open and bring-to-front */
	cnt!.rect = mu_rect(ctx.mouse_pos.x, ctx.mouse_pos.y, 1, 1);
	cnt!.open = 1;
	mu_bring_to_front(ctx, cnt!);
}

export function mu_begin_popup(ctx: mu_Context_t, name: string): number {
	const opt = MU_OPT.MU_OPT_POPUP | MU_OPT.MU_OPT_AUTOSIZE | MU_OPT.MU_OPT_NORESIZE |
		MU_OPT.MU_OPT_NOSCROLL | MU_OPT.MU_OPT_NOTITLE | MU_OPT.MU_OPT_CLOSED;
	return mu_begin_window_ex(ctx, name, mu_rect(0, 0, 0, 0), opt);
}

export function mu_end_popup(ctx: mu_Context_t): void {
	mu_end_window(ctx);
}

export function mu_begin_panel_ex(ctx: mu_Context_t, name: string, opt: number): void {
	mu_push_id(ctx, name);
	const cnt = get_container(ctx, ctx.last_id, opt);
	expect(cnt !== null, "panel container could not be created");
	const r = mu_layout_next(ctx);
	cnt!.rect = mu_copy_rect(r);
	if (!(opt & MU_OPT.MU_OPT_NOFRAME)) {
		ctx.draw_frame(ctx, cnt!.rect, MU_COLOR.MU_COLOR_PANELBG);
	}
	push(ctx.container_stack, cnt!);
	push_container_body(ctx, cnt!, cnt!.rect, opt);
	mu_push_clip_rect(ctx, cnt!.body);
}

export function mu_begin_panel(ctx: mu_Context_t, name: string): void {
	mu_begin_panel_ex(ctx, name, 0);
}

export function mu_end_panel(ctx: mu_Context_t): void {
	mu_pop_clip_rect(ctx);
	pop_container(ctx);
}