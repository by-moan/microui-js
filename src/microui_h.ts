/*
** Copyright (c) 2024 rxi
**
** This library is free software; you can redistribute it and/or modify it
** under the terms of the MIT license. See `microui.c` for details.
*/

export const MU_VERSION = "2.02";

/* The *_SIZE constants are kept for reference and API compatibility. With
** JavaScript arrays the fixed capacities are no longer enforced -- the stacks
** simply grow on demand. */
export const MU_COMMANDLIST_SIZE    = 256 * 1024;
export const MU_ROOTLIST_SIZE       = 32;
export const MU_CONTAINERSTACK_SIZE = 32;
export const MU_CLIPSTACK_SIZE      = 32;
export const MU_IDSTACK_SIZE        = 32;
export const MU_LAYOUTSTACK_SIZE    = 16;
export const MU_CONTAINERPOOL_SIZE  = 48;
export const MU_TREENODEPOOL_SIZE   = 48;
export const MU_MAX_WIDTHS          = 16;
export type  MU_REAL                = number;
export const MU_REAL_FMT            = "%.3g";
export const MU_SLIDER_FMT          = "%.2f";
export const MU_MAX_FMT             = 127;
/* capacity of the per-frame typed-text buffer, mirrors `char input_text[32]` */
export const MU_INPUT_TEXT_SIZE     = 32;

export type MU_COMMANDLIST_SIZE_T   = 262144;
export type MU_ROOTLIST_SIZE_T      = 32;
export type MU_CONTAINERSTACK_SIZE_T = 32;
export type MU_CLIPSTACK_SIZE_T     = 32;
export type MU_IDSTACK_SIZE_T       = 32;
export type MU_LAYOUTSTACK_SIZE_T   = 16;
export type MU_CONTAINERPOOL_SIZE_T = 48;
export type MU_TREENODEPOOL_SIZE_T  = 48;
export type MU_MAX_WIDTHS_T         = 16;
export type MU_MAX_FMT_T            = 127;

/* The port uses plain arrays everywhere, since the
** capacity checks it encoded were a C necessity rather than a design goal. */
export type FixedArray<T, N extends number, Acc extends T[] = []> =
	Acc['length'] extends N ? Acc : FixedArray<T, N, [...Acc, T]>;

export type mu_stack<T> = { idx: number; items: T[] };
export type char = string & { length: 1 };
export type StringFixedLength<n extends number> = string & { length: n };

/* A mutable box, standing in for the `T *` out-parameters of the C API. */
export type Ref<T> = { value: T };

export enum MU_CLIP {
	MU_CLIP_PART = 1,
	MU_CLIP_ALL
}

export enum MU_COMMAND {
	MU_COMMAND_JUMP = 1,
	MU_COMMAND_CLIP,
	MU_COMMAND_RECT,
	MU_COMMAND_TEXT,
	MU_COMMAND_ICON,
	MU_COMMAND_MAX
}

export enum MU_COLOR {
	MU_COLOR_TEXT,
	MU_COLOR_BORDER,
	MU_COLOR_WINDOWBG,
	MU_COLOR_TITLEBG,
	MU_COLOR_TITLETEXT,
	MU_COLOR_PANELBG,
	MU_COLOR_BUTTON,
	MU_COLOR_BUTTONHOVER,
	MU_COLOR_BUTTONFOCUS,
	MU_COLOR_BASE,
	MU_COLOR_BASEHOVER,
	MU_COLOR_BASEFOCUS,
	MU_COLOR_SCROLLBASE,
	MU_COLOR_SCROLLTHUMB,
	MU_COLOR_MAX
}

export enum MU_ICON {
	MU_ICON_CLOSE = 1,
	MU_ICON_CHECK,
	MU_ICON_COLLAPSED,
	MU_ICON_EXPANDED,
	MU_ICON_MAX
}

export enum MU_RES {
	MU_RES_ACTIVE = (1 << 0),
	MU_RES_SUBMIT = (1 << 1),
	MU_RES_CHANGE = (1 << 2)
}

export enum MU_OPT {
	MU_OPT_ALIGNCENTER = (1 << 0),
	MU_OPT_ALIGNRIGHT  = (1 << 1),
	MU_OPT_NOINTERACT  = (1 << 2),
	MU_OPT_NOFRAME     = (1 << 3),
	MU_OPT_NORESIZE    = (1 << 4),
	MU_OPT_NOSCROLL    = (1 << 5),
	MU_OPT_NOCLOSE     = (1 << 6),
	MU_OPT_NOTITLE     = (1 << 7),
	MU_OPT_HOLDFOCUS   = (1 << 8),
	MU_OPT_AUTOSIZE    = (1 << 9),
	MU_OPT_POPUP       = (1 << 10),
	MU_OPT_CLOSED      = (1 << 11),
	MU_OPT_EXPANDED    = (1 << 12)
}

export enum MU_MOUSE {
	MU_MOUSE_LEFT   = (1 << 0),
	MU_MOUSE_RIGHT  = (1 << 1),
	MU_MOUSE_MIDDLE = (1 << 2)
}

export enum MU_KEY {
	MU_KEY_SHIFT     = (1 << 0),
	MU_KEY_CTRL      = (1 << 1),
	MU_KEY_ALT       = (1 << 2),
	MU_KEY_BACKSPACE = (1 << 3),
	MU_KEY_RETURN    = (1 << 4)
}

export type unsigned = number;
export type mu_Id = unsigned;
export type mu_Real = MU_REAL;
export type mu_Font = any;

export type mu_Vec2_t  = { x: number; y: number };
export type mu_Rect_t  = { x: number; y: number; w: number; h: number };
export type mu_Color_t = { r: unsigned; g: unsigned; b: unsigned; a: unsigned };
export type mu_PoolItem_t = { id: mu_Id; last_update: number };

export type mu_BaseCommand_t = {
	type: MU_COMMAND;
	/* Position of this command within `ctx.command_list.items`. Replaces the
	** C byte-offset pointer arithmetic used by `mu_next_command`. */
	index: number;
};

export type mu_JumpCommand_t = { base: mu_BaseCommand_t; jump: { dst: number } };
export type mu_ClipCommand_t = { base: mu_BaseCommand_t; clip: { rect: mu_Rect_t } };
export type mu_RectCommand_t = {
	base: mu_BaseCommand_t;
	rect: { rect: mu_Rect_t; color: mu_Color_t };
};
export type mu_TextCommand_t = {
	base: mu_BaseCommand_t;
	text: { font: mu_Font; pos: mu_Vec2_t; color: mu_Color_t; str: string };
};
export type mu_IconCommand_t = {
	base: mu_BaseCommand_t;
	icon: { id: number; rect: mu_Rect_t; color: mu_Color_t };
};

/* The C union flattened into a single shape. Only the member matching
** `base.type` is ever written or read; the cast in `mu_push_command` makes the
** construction legal. */
export type mu_Command_t =
	mu_JumpCommand_t &
	mu_ClipCommand_t &
	mu_RectCommand_t &
	mu_TextCommand_t &
	mu_IconCommand_t;

export type mu_Layout_t = {
	body: mu_Rect_t;
	next: mu_Rect_t;
	position: mu_Vec2_t;
	size: mu_Vec2_t;
	max: mu_Vec2_t;
	widths: number[];
	items: number;
	item_index: number;
	next_row: number;
	next_type: number;
	indent: number;
};

export type mu_Container_t = {
	head: mu_Command_t | null;
	tail: mu_Command_t | null;
	rect: mu_Rect_t;
	body: mu_Rect_t;
	content_size: mu_Vec2_t;
	scroll: mu_Vec2_t;
	zindex: number;
	open: number;
};

export type mu_Style_t = {
	font: mu_Font;
	size: mu_Vec2_t;
	padding: number;
	spacing: number;
	indent: number;
	title_height: number;
	scrollbar_size: number;
	thumb_size: number;
	colors: mu_Color_t[];
};

export class mu_Backend_Driver {
	#isInit = false
	init(ctx: mu_Context_t){
		this.#isInit = true;
	}
	render(ctx: mu_Context_t) : boolean | undefined {
		return this.#isInit
	}
}

export interface mu_Context_t {
	/* callbacks */
	text_width(font: mu_Font, str: string, len: number): number;
	text_height(font: mu_Font): number;
	draw_frame(ctx: mu_Context_t, rect: mu_Rect_t, colorid: number): void;
	/* core state */
	_style: mu_Style_t;
	style: mu_Style_t;
	hover: mu_Id;
	focus: mu_Id;
	last_id: mu_Id;
	last_rect: mu_Rect_t;
	last_zindex: number;
	updated_focus: number;
	frame: number;
	hover_root: mu_Container_t | null;
	next_hover_root: mu_Container_t | null;
	scroll_target: mu_Container_t | null;
	number_edit_buf: string;
	number_edit: mu_Id;
	/* stacks */
	command_list: mu_stack<mu_Command_t>;
	root_list: mu_stack<mu_Container_t>;
	container_stack: mu_stack<mu_Container_t>;
	clip_stack: mu_stack<mu_Rect_t>;
	id_stack: mu_stack<mu_Id>;
	layout_stack: mu_stack<mu_Layout_t>;
	/* retained state pools */
	container_pool: mu_PoolItem_t[];
	containers: mu_Container_t[];
	treenode_pool: mu_PoolItem_t[];
	/* input state */
	mouse_pos: mu_Vec2_t;
	last_mouse_pos: mu_Vec2_t;
	mouse_delta: mu_Vec2_t;
	scroll_delta: mu_Vec2_t;
	mouse_down: number;
	mouse_pressed: number;
	key_down: number;
	key_pressed: number;
	input_text: string;
	driver: mu_Backend_Driver | undefined | null;
}

/* mu_min / mu_max / mu_clamp were macros in the header. */
export function mu_min(a: number, b: number): number { return a < b ? a : b; }
export function mu_max(a: number, b: number): number { return a > b ? a : b; }
export function mu_clamp(x: number, a: number, b: number): number {
	return mu_min(b, mu_max(a, x));
}