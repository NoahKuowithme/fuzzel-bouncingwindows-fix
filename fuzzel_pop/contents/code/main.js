// Fuzzel Pop: fade + slight scale for the fuzzel layer-shell surface.
// fuzzel's layer namespace defaults to "launcher", which KWin exposes
// as the window class. Only that surface is animated; normal windows,
// panels, popups and notifications are left to their own effects.
"use strict";

const OPEN_MS = 160;
const CLOSE_MS = 120;
const OPEN_SCALE = 0.96;
const CLOSE_SCALE = 0.97;
const RISE_PX = 8;

function isFuzzel(window) {
    const cls = (window.windowClass || "").toLowerCase();
    const caption = (window.caption || "").toLowerCase();
    return cls.indexOf("launcher") !== -1
        || cls.indexOf("fuzzel") !== -1
        || caption.indexOf("fuzzel") !== -1;
}

class FuzzelPopEffect {
    constructor() {
        effects.windowAdded.connect(this.slotWindowAdded.bind(this));
        effects.windowClosed.connect(this.slotWindowClosed.bind(this));
    }

    slotWindowAdded(window) {
        if (effects.hasActiveFullScreenEffect || !window.visible) {
            return;
        }
        if (!isFuzzel(window)) {
            return;
        }
        if (effect.isGrabbed(window, Effect.WindowAddedGrabRole)) {
            return;
        }
        window.setData(Effect.WindowAddedGrabRole, true);
        animate({
            window: window,
            duration: animationTime(OPEN_MS),
            curve: QEasingCurve.OutCubic,
            animations: [
                {
                    type: Effect.Opacity,
                    from: 0.0,
                    to: 1.0
                },
                {
                    type: Effect.Scale,
                    from: { value1: OPEN_SCALE, value2: OPEN_SCALE },
                    to: { value1: 1.0, value2: 1.0 }
                },
                {
                    type: Effect.Translation,
                    from: { value1: 0, value2: RISE_PX },
                    to: { value1: 0, value2: 0 }
                }
            ]
        });
    }

    slotWindowClosed(window) {
        if (effects.hasActiveFullScreenEffect || !window.visible) {
            return;
        }
        if (!isFuzzel(window)) {
            return;
        }
        if (effect.isGrabbed(window, Effect.WindowClosedGrabRole)) {
            return;
        }
        window.setData(Effect.WindowClosedGrabRole, true);
        animate({
            window: window,
            duration: animationTime(CLOSE_MS),
            curve: QEasingCurve.InCubic,
            animations: [
                {
                    type: Effect.Opacity,
                    from: 1.0,
                    to: 0.0
                },
                {
                    type: Effect.Scale,
                    from: { value1: 1.0, value2: 1.0 },
                    to: { value1: CLOSE_SCALE, value2: CLOSE_SCALE }
                }
            ]
        });
    }
}

new FuzzelPopEffect();
