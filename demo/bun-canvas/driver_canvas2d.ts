import { CanvasRenderingContext2D } from "@buncanvas/core";
import { mu_Backend_Driver, MU_COMMAND, MU_ICON, mu_input_keydown, mu_input_keyup, mu_input_mousedown, mu_input_mousemove, mu_input_mouseup, mu_input_scroll, mu_input_text, MU_KEY, mu_Context_t, MU_MOUSE } from "../../src"

export const LINE_H = 15;
export const FONT = `${LINE_H}px GoogleSansCode Nerd Font`;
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
            // canvas.setPointerCapture(e.pointerId);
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
    
        let isUnclipped =
            clip.x === UNCLIPPED.x && clip.y === UNCLIPPED.y &&
            clip.w === UNCLIPPED.w && clip.h === UNCLIPPED.h;
    
        for (
            const cmd of ctx.command_list.items
        ) {
            switch (cmd.base.type) {
                case MU_COMMAND.MU_COMMAND_CLIP:
                    clip = cmd.clip.rect;
                    isUnclipped = clip.x === UNCLIPPED.x && clip.y === UNCLIPPED.y &&
                        clip.w === UNCLIPPED.w && clip.h === UNCLIPPED.h;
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