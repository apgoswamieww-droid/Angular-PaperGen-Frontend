interface Rgb {
  r: number;
  g: number;
  b: number;
}

const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

const THEME_VARIABLES = [
  '--pg-primary',
  '--pg-primary-bright',
  '--pg-primary-light',
  '--pg-primary-strong',
  '--pg-primary-deep',
  '--pg-primary-soft',
  '--pg-primary-tint',
  '--pg-primary-ring',
  '--pg-primary-shadow',
  '--pg-accent',
  '--pg-accent-strong',
  '--pg-on-primary',
] as const;

function parseHexColor(color: string): Rgb | null {
  const normalized = color.trim();

  if (!HEX_COLOR_PATTERN.test(normalized)) {
    return null;
  }

  return {
    r: Number.parseInt(normalized.slice(1, 3), 16),
    g: Number.parseInt(normalized.slice(3, 5), 16),
    b: Number.parseInt(normalized.slice(5, 7), 16),
  };
}

function clampChannel(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function mixRgb(base: Rgb, target: Rgb, ratio: number): Rgb {
  return {
    r: clampChannel(base.r + (target.r - base.r) * ratio),
    g: clampChannel(base.g + (target.g - base.g) * ratio),
    b: clampChannel(base.b + (target.b - base.b) * ratio),
  };
}

function toHex(rgb: Rgb): string {
  const part = (n: number) => clampChannel(n).toString(16).padStart(2, '0');
  return `#${part(rgb.r)}${part(rgb.g)}${part(rgb.b)}`;
}

function linearChannel(channel: number): number {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function contrastTextColor(rgb: Rgb): '#ffffff' | '#101828' {
  const luminance =
    0.2126 * linearChannel(rgb.r) + 0.7152 * linearChannel(rgb.g) + 0.0722 * linearChannel(rgb.b);

  return luminance > 0.58 ? '#101828' : '#ffffff';
}

export function applyBrandTheme(
  brandColor?: string | null,
  root: HTMLElement | null = typeof document !== 'undefined' ? document.documentElement : null,
): void {
  if (!root) {
    return;
  }

  const normalized = typeof brandColor === 'string' ? brandColor.trim().toLowerCase() : '';
  const rgb = normalized ? parseHexColor(normalized) : null;

  if (!rgb) {
    clearBrandTheme(root);
    return;
  }

  const white: Rgb = { r: 255, g: 255, b: 255 };
  const black: Rgb = { r: 0, g: 0, b: 0 };

  const primary = toHex(rgb);
  const bright = toHex(mixRgb(rgb, white, 0.08));
  const light = toHex(mixRgb(rgb, white, 0.16));
  const strong = toHex(mixRgb(rgb, black, 0.2));
  const deep = toHex(mixRgb(rgb, black, 0.38));
  const soft = toHex(mixRgb(rgb, white, 0.92));

  root.style.setProperty('--pg-primary', primary);
  root.style.setProperty('--pg-primary-bright', bright);
  root.style.setProperty('--pg-primary-light', light);
  root.style.setProperty('--pg-primary-strong', strong);
  root.style.setProperty('--pg-primary-deep', deep);
  root.style.setProperty('--pg-primary-soft', soft);
  root.style.setProperty('--pg-primary-tint', `rgb(${rgb.r} ${rgb.g} ${rgb.b} / 0.05)`);
  root.style.setProperty('--pg-primary-ring', `rgb(${rgb.r} ${rgb.g} ${rgb.b} / 0.14)`);
  root.style.setProperty('--pg-primary-shadow', `rgb(${rgb.r} ${rgb.g} ${rgb.b} / 0.55)`);
  root.style.setProperty('--pg-accent', primary);
  root.style.setProperty('--pg-accent-strong', strong);
  root.style.setProperty('--pg-on-primary', contrastTextColor(rgb));
}

export function clearBrandTheme(
  root: HTMLElement | null = typeof document !== 'undefined' ? document.documentElement : null,
): void {
  if (!root) {
    return;
  }

  for (const name of THEME_VARIABLES) {
    root.style.removeProperty(name);
  }
}
