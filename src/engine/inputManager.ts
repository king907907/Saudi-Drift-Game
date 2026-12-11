export interface InputSnapshot {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (right) .. +1 (left) in car yaw space
  handbrake: boolean;
  clutchKick: boolean;
  justPressedCamera: boolean;
  justPressedReset: boolean;
  justPressedAssist: boolean;
  justPressedMute: boolean;
  justPressedPause: boolean;
  justPressedHeadlights: boolean;
  justPressedLeftSignal: boolean;
  justPressedRightSignal: boolean;
  justPressedInteract: boolean;
  justPressedRefuel: boolean;
  hornHeld: boolean;
}

export class InputManager {
  private held = new Set<string>();
  private justPressed = new Set<string>();
  private prevPadButtons: boolean[] = [];
  private active = true;

  constructor() {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.clearAll);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  public setActive(enabled: boolean): void {
    this.active = enabled;
    if (!enabled) {
      this.clearAll();
    }
  }

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearAll();
    }
  };

  public clearAll = (): void => {
    this.held.clear();
    this.justPressed.clear();
  };

  private normalizeCode(e: KeyboardEvent): string {
    return e.code;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    // Allow text inputs if ever focused, otherwise prevent scroll on game keys
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' && (e.target as HTMLInputElement).type === 'text') return;

    const code = this.normalizeCode(e);
    const gameCodes = [
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Space',
      'ShiftLeft',
      'ShiftRight',
    ];
    if (this.active && gameCodes.includes(code)) {
      e.preventDefault();
    }

    if (!this.held.has(code)) {
      this.justPressed.add(code);
    }
    this.held.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    const code = this.normalizeCode(e);
    this.held.delete(code);
  };

  public sample(steeringSensitivity: number, gamepadDeadzone: number): InputSnapshot {
    const isHeld = (c: string) => this.active && this.held.has(c);
    const consumePress = (c: string) => {
      if (!this.active) return false;
      const had = this.justPressed.has(c);
      this.justPressed.delete(c);
      return had;
    };

    let throttle = isHeld('KeyW') || isHeld('ArrowUp') ? 1 : 0;
    let brake = isHeld('KeyS') || isHeld('ArrowDown') ? 1 : 0;
    let steerLeft = isHeld('KeyA') || isHeld('ArrowLeft') ? 1 : 0;
    let steerRight = isHeld('KeyD') || isHeld('ArrowRight') ? 1 : 0;
    let steer = (steerLeft - steerRight) * steeringSensitivity;
    let handbrake = isHeld('Space');
    let clutchKick = isHeld('ShiftLeft') || isHeld('ShiftRight');

    let padCam = false;
    let padReset = false;

    // Poll Gamepad API safely
    if (this.active && typeof navigator !== 'undefined' && navigator.getGamepads) {
      const pads = navigator.getGamepads();
      const pad = pads?.[0];
      if (pad && pad.connected) {
        // Left stick X (axis 0): negative = left, positive = right
        const rawX = pad.axes[0] ?? 0;
        if (Math.abs(rawX) > gamepadDeadzone) {
          const norm =
            (Math.abs(rawX) - gamepadDeadzone) / (1 - gamepadDeadzone);
          const signed = Math.sign(rawX) * Math.min(1, norm);
          // Positive steer in our car coordinate = +Y rotation = left turn
          steer = -signed * steeringSensitivity;
        }
        // RT (button 7) & LT (button 6)
        const rt = pad.buttons[7]?.value ?? 0;
        const lt = pad.buttons[6]?.value ?? 0;
        if (rt > 0.05) throttle = Math.max(throttle, rt);
        if (lt > 0.05) brake = Math.max(brake, lt);
        // A (button 0) = Handbrake
        if (pad.buttons[0]?.pressed) handbrake = true;
        // X (button 2) = Clutch Kick
        if (pad.buttons[2]?.pressed) clutchKick = true;
        // Y (button 3) = Change camera (edge-triggered)
        const yPressed = Boolean(pad.buttons[3]?.pressed);
        if (yPressed && !this.prevPadButtons[3]) padCam = true;
        this.prevPadButtons[3] = yPressed;
        // B (button 1) = Reset
        const bPressed = Boolean(pad.buttons[1]?.pressed);
        if (bPressed && !this.prevPadButtons[1]) padReset = true;
        this.prevPadButtons[1] = bPressed;
      }
    }

    const snap: InputSnapshot = {
      throttle: Math.max(0, Math.min(1, throttle)),
      brake: Math.max(0, Math.min(1, brake)),
      steer: Math.max(-1.3, Math.min(1.3, steer)),
      handbrake,
      clutchKick,
      justPressedCamera: consumePress('KeyC') || padCam,
      justPressedReset: consumePress('KeyR') || padReset,
      justPressedAssist: consumePress('KeyT'),
      justPressedMute: consumePress('KeyM'),
      justPressedPause: this.justPressed.delete('Escape'),
      justPressedHeadlights: consumePress('KeyL'),
      justPressedLeftSignal: consumePress('KeyQ'),
      justPressedRightSignal: consumePress('KeyE'),
      justPressedInteract: consumePress('KeyG'),
      justPressedRefuel: consumePress('KeyF'),
      hornHeld: isHeld('KeyH'),
    };

    // Clear leftover unconsumed edge presses each frame so none linger across modes
    this.justPressed.clear();
    return snap;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.clearAll);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
  }
}
