import { formatCurrency, getCurrencySymbol, registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { Pipe, PipeTransform } from '@angular/core';

const LOCALE = 'pt-BR';
const CURRENCY_CODE = 'BRL';
const DIGITS_INFO = '1.2-2';

// `pt` (not `pt-BR`) is the actual CLDR locale-data file for Brazilian
// Portuguese formatting rules — verified in @angular/common/locales: there
// is no separate `pt-BR.mjs`, only `pt.mjs` (Brazilian, the base/majority
// variant) and `pt-PT.mjs` (Portugal). Locale string `'pt-BR'` below
// resolves to this registered `pt` data via Angular's parent-locale
// fallback (core `findLocaleData` strips the region subtag when no exact
// match is registered).
//
// Registered here, at this module's top level, rather than in
// app.config.ts: this pipe is only ever imported by Dashboard's card
// components, all behind the lazy `/dashboard` route — keeping the
// registration here (instead of an eagerly-bootstrapped file) keeps the
// ~8kB of CLDR data it pulls in out of the initial bundle, in the
// lazy-loaded chunk instead.
registerLocaleData(localePt);

// Thin wrapper over Angular's own formatCurrency — the only job here is
// converting the integer-minor-unit amounts the backend returns (cents)
// into the major unit formatCurrency expects, then formatting for BRL/
// pt-BR. No rounding or other business logic.
@Pipe({ name: 'money', standalone: true })
export class MoneyPipe implements PipeTransform {
  transform(valueInCents: number | null | undefined): string {
    if (valueInCents === null || valueInCents === undefined) {
      return '';
    }
    const symbol = getCurrencySymbol(CURRENCY_CODE, 'wide', LOCALE);
    return formatCurrency(valueInCents / 100, LOCALE, symbol, CURRENCY_CODE, DIGITS_INFO);
  }
}
