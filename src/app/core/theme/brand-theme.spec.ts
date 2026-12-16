import { applyBrandTheme, clearBrandTheme } from './brand-theme';

describe('brand-theme', () => {
  afterEach(() => {
    clearBrandTheme();
  });

  it('applies primary and derived CSS variables for a valid hex brand color', () => {
    applyBrandTheme('#1d4ed8');

    const style = document.documentElement.style;
    expect(style.getPropertyValue('--pg-primary')).toBe('#1d4ed8');
    expect(style.getPropertyValue('--pg-accent')).toBe('#1d4ed8');
    expect(style.getPropertyValue('--pg-primary-strong')).toBe('#173ead');
    expect(style.getPropertyValue('--pg-primary-ring')).toBe('rgb(29 78 216 / 0.14)');
    expect(style.getPropertyValue('--pg-on-primary')).toBe('#ffffff');
  });

  it('picks dark contrast text for very bright brand colors', () => {
    applyBrandTheme('#facc15');

    expect(document.documentElement.style.getPropertyValue('--pg-on-primary')).toBe('#101828');
  });

  it('clears overrides when brand color is invalid or cleared', () => {
    applyBrandTheme('#047857');
    expect(document.documentElement.style.getPropertyValue('--pg-primary')).toBe('#047857');

    applyBrandTheme('not-a-color');
    expect(document.documentElement.style.getPropertyValue('--pg-primary')).toBe('');
  });
});
