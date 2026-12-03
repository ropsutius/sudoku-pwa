// Haptic feedback: a short tick for every tap, a long buzz for a mistake.
//
// Android (and other browsers with the Vibration API) use navigator.vibrate. iOS has no Vibration API, but since
// iOS 17.4 Safari plays the system haptic when an <input type="checkbox" switch> is toggled, so a hidden switch is
// clicked instead. Both only work in response to a user's tap, which is the only time these are called.

const TAP_MS = 12;
const MISTAKE_MS = 300;
const IOS_TICK_GAP_MS = 120; // iOS ticks can't be lengthened, so a mistake is three ticks in a row

const canVibrate = () => typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
const hasIOSSwitch = () => typeof HTMLInputElement !== "undefined" && "switch" in HTMLInputElement.prototype;

let enabled = true;

export const isSupported = () => canVibrate() || hasIOSSwitch();

export function setEnabled(on) {
    enabled = Boolean(on);
    if (!enabled && canVibrate()) navigator.vibrate(0); // stop anything still running
}

function iosTick() {
    const label = document.createElement("label");
    label.setAttribute("aria-hidden", "true");
    label.style.display = "none";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("switch", "");
    label.append(input);
    document.head.append(label);
    label.click();
    label.remove();
}

/** Short feedback for a tap. */
export function tap() {
    if (!enabled) return;
    if (canVibrate()) navigator.vibrate(TAP_MS);
    else if (hasIOSSwitch()) iosTick();
}

/** Long feedback for a mistake. Replaces a tap that is still running. */
export function mistake() {
    if (!enabled) return;
    if (canVibrate()) {
        navigator.vibrate(MISTAKE_MS);
    } else if (hasIOSSwitch()) {
        iosTick();
        setTimeout(iosTick, IOS_TICK_GAP_MS);
        setTimeout(iosTick, IOS_TICK_GAP_MS * 2);
    }
}
