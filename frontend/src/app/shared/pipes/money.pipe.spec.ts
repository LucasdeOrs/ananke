import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { MoneyPipe } from './money.pipe';

// Specs don't bootstrap app.config.ts, so the pt locale data this pipe
// depends on (see money.pipe.ts) has to be registered here too.
registerLocaleData(localePt);

describe('MoneyPipe', () => {
  let pipe: MoneyPipe;

  beforeEach(() => {
    pipe = new MoneyPipe();
  });

  it('formats a positive amount in cents as BRL, pt-BR grouping/decimal', () => {
    const result = pipe.transform(444440);
    expect(result).toContain('R$');
    expect(result).toContain('4.444,40');
  });

  it('formats zero', () => {
    const result = pipe.transform(0);
    expect(result).toContain('0,00');
  });

  it('formats a negative amount', () => {
    const result = pipe.transform(-500);
    expect(result).toContain('5,00');
    expect(result).toContain('-');
  });

  it('converts cents to the major currency unit (not a 1:1 passthrough)', () => {
    const result = pipe.transform(150);
    expect(result).toContain('1,50');
  });

  it('returns an empty string for null/undefined', () => {
    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform(undefined)).toBe('');
  });
});
