import { describe, expect, it } from 'vitest';
import {
  applyDiscount,
  calcShipping,
  calcSubtotal,
  calcTax,
  calcTotal,
  type OrderItem,
} from '../order.js';

describe('calcSubtotal', () => {
  it('単価 × 数量を合算する', () => {
    const items: readonly OrderItem[] = [
      { unitPrice: 1200, quantity: 3 },
      { unitPrice: 500, quantity: 1 },
    ];
    expect(calcSubtotal(items)).toBe(4100);
  });

  it('明細が空なら 0 円', () => {
    expect(calcSubtotal([])).toBe(0);
  });

  it('数量 0 の明細は小計に寄与しない', () => {
    expect(calcSubtotal([{ unitPrice: 1200, quantity: 0 }])).toBe(0);
  });

  it('単価が負なら RangeError', () => {
    expect(() => calcSubtotal([{ unitPrice: -1, quantity: 1 }])).toThrow(RangeError);
  });

  it('数量が小数なら RangeError', () => {
    expect(() => calcSubtotal([{ unitPrice: 100, quantity: 1.5 }])).toThrow(RangeError);
  });
});

describe('applyDiscount', () => {
  it('クーポン未指定なら小計をそのまま返す', () => {
    expect(applyDiscount(4100)).toBe(4100);
  });

  it('定額クーポンは小計から値引き額を引く', () => {
    expect(applyDiscount(4100, { type: 'amount', value: 500 })).toBe(3600);
  });

  it('定率の値引き額は切り捨てる（999 × 10% は 99 円引き）', () => {
    expect(applyDiscount(999, { type: 'rate', value: 0.1 })).toBe(900);
  });

  it('定額の値引き額が小計を超えても 0 円で下げ止まる', () => {
    expect(applyDiscount(1000, { type: 'amount', value: 99999 })).toBe(0);
  });

  it('定額の値引き額が小計ちょうどなら 0 円', () => {
    expect(applyDiscount(1000, { type: 'amount', value: 1000 })).toBe(0);
  });

  it('小計 0 円に定額クーポンを適用しても 0 円のまま', () => {
    expect(applyDiscount(0, { type: 'amount', value: 500 })).toBe(0);
  });

  it('割引率 1（100%）なら 0 円', () => {
    expect(applyDiscount(4100, { type: 'rate', value: 1 })).toBe(0);
  });

  it('割引率が 1 を超えると RangeError', () => {
    expect(() => applyDiscount(4100, { type: 'rate', value: 1.5 })).toThrow(RangeError);
  });
});

describe('calcShipping', () => {
  it('本州の基本送料は 500 円', () => {
    expect(calcShipping(3000, 'honshu')).toBe(500);
  });

  it('北海道の基本送料は 800 円', () => {
    expect(calcShipping(3000, 'hokkaido')).toBe(800);
  });

  it('沖縄の基本送料は 1200 円', () => {
    expect(calcShipping(3000, 'okinawa')).toBe(1200);
  });

  it('送料無料の境界ちょうど（5000 円）なら無料', () => {
    expect(calcShipping(5000, 'okinawa')).toBe(0);
  });

  it('境界の 1 円下（4999 円）なら送料がかかる', () => {
    expect(calcShipping(4999, 'okinawa')).toBe(1200);
  });

  it('0 円なら送料がかかる', () => {
    expect(calcShipping(0, 'honshu')).toBe(500);
  });
});

describe('calcTax', () => {
  it('税率 10% を掛けた額を返す', () => {
    expect(calcTax(1000, 0.1)).toBe(100);
  });

  it('端数は切り捨てる（999 × 10% は 99 円）', () => {
    expect(calcTax(999, 0.1)).toBe(99);
  });

  it('浮動小数点誤差があっても正しく切り捨てる（100 × 29%）', () => {
    expect(calcTax(100, 0.29)).toBe(29);
  });

  it('課税対象が 0 円なら税額も 0 円', () => {
    expect(calcTax(0, 0.1)).toBe(0);
  });

  it('税率が 1 を超えると RangeError', () => {
    expect(() => calcTax(1000, 1.1)).toThrow(RangeError);
  });
});

describe('calcTotal', () => {
  it('小計・割引・送料・税の内訳を返す', () => {
    expect(
      calcTotal({
        items: [{ unitPrice: 1200, quantity: 3 }],
        region: 'honshu',
        taxRate: 0.1,
        coupon: { type: 'rate', value: 0.1 },
      }),
    ).toEqual({
      subtotal: 3600,
      discount: 360,
      discountedSubtotal: 3240,
      shipping: 500,
      tax: 374,
      total: 4114,
    });
  });

  it('送料は割引後の金額で無料判定する（割引で境界を下回ると送料がかかる）', () => {
    const result = calcTotal({
      items: [{ unitPrice: 5000, quantity: 1 }],
      region: 'hokkaido',
      taxRate: 0.1,
      coupon: { type: 'amount', value: 1 },
    });
    expect(result.discountedSubtotal).toBe(4999);
    expect(result.shipping).toBe(800);
  });

  it('割引後がちょうど 5000 円なら送料無料', () => {
    const result = calcTotal({
      items: [{ unitPrice: 5500, quantity: 1 }],
      region: 'okinawa',
      taxRate: 0.1,
      coupon: { type: 'amount', value: 500 },
    });
    expect(result.discountedSubtotal).toBe(5000);
    expect(result.shipping).toBe(0);
    expect(result.total).toBe(5500);
  });

  it('送料も課税対象に含める', () => {
    const result = calcTotal({
      items: [{ unitPrice: 1000, quantity: 1 }],
      region: 'okinawa',
      taxRate: 0.1,
    });
    expect(result.tax).toBe(220);
    expect(result.total).toBe(2420);
  });

  it('明細が空でも送料と税を計算する', () => {
    expect(calcTotal({ items: [], region: 'honshu', taxRate: 0.1 })).toEqual({
      subtotal: 0,
      discount: 0,
      discountedSubtotal: 0,
      shipping: 500,
      tax: 50,
      total: 550,
    });
  });

  it('割引が小計を超えても total は送料と税のみになる', () => {
    const result = calcTotal({
      items: [{ unitPrice: 1000, quantity: 1 }],
      region: 'honshu',
      taxRate: 0.1,
      coupon: { type: 'amount', value: 99999 },
    });
    expect(result.discount).toBe(1000);
    expect(result.discountedSubtotal).toBe(0);
    expect(result.total).toBe(550);
  });
});
