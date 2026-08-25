/**
 * 注文金額計算モジュール。
 *
 * 金額はすべて「円単位の非負整数」として扱う（内部で小数を持ち回らない）。
 * 税は外税方式とし、割引後の商品代金と送料の合計に対して課税する。
 */

/** 注文明細の1行。 */
export interface OrderItem {
  /** 単価（円、非負整数）。 */
  readonly unitPrice: number;
  /** 数量（非負整数）。 */
  readonly quantity: number;
}

/** クーポン。定額値引き（amount）と定率値引き（rate）の2種。 */
export type Coupon =
  | { readonly type: 'amount'; readonly value: number }
  | { readonly type: 'rate'; readonly value: number };

/** 配送先の地域区分。 */
export type Region = 'honshu' | 'hokkaido' | 'okinawa';

/** 地域ごとの基本送料（円）。 */
const SHIPPING_FEE: Readonly<Record<Region, number>> = {
  honshu: 500,
  hokkaido: 800,
  okinawa: 1200,
};

/** この金額以上（割引後の商品代金）で送料無料。 */
const FREE_SHIPPING_THRESHOLD = 5000;

/** 計算結果の内訳。 */
export interface OrderTotal {
  /** 商品小計。 */
  readonly subtotal: number;
  /** 値引き額（subtotal から差し引いた額）。 */
  readonly discount: number;
  /** 割引後の商品代金。 */
  readonly discountedSubtotal: number;
  /** 送料。 */
  readonly shipping: number;
  /** 消費税額。 */
  readonly tax: number;
  /** 支払総額。 */
  readonly total: number;
}

/** calcTotal への入力。 */
export interface CalcTotalInput {
  readonly items: readonly OrderItem[];
  readonly region: Region;
  /** 消費税率（0以上1以下の小数。例: 0.1）。 */
  readonly taxRate: number;
  /** クーポン。未指定なら値引きなし。 */
  readonly coupon?: Coupon;
}

/** 円単位の非負整数であることを検証する。 */
function assertMoney(value: number, label: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${label} は0以上の整数である必要があります: ${value}`);
  }
}

/**
 * 浮動小数点誤差を丸めてから切り捨てる。
 * 例: 100 * 0.29 は 28.999999999999996 になるため、そのまま floor すると 28 になってしまう。
 */
function floorWithEpsilon(value: number): number {
  return Math.floor(Number(value.toFixed(10)));
}

function roundWithEpsilon(value: number): number {
  return Math.round(Number(value.toFixed(10)));
}

/**
 * 明細の小計を計算する。
 *
 * @throws {RangeError} 単価・数量が非負整数でない場合。
 */
export function calcSubtotal(items: readonly OrderItem[]): number {
  let subtotal = 0;
  for (const [index, item] of items.entries()) {
    assertMoney(item.unitPrice, `items[${index}].unitPrice`);
    assertMoney(item.quantity, `items[${index}].quantity`);
    subtotal += item.unitPrice * item.quantity;
  }
  return subtotal;
}

/**
 * クーポン割引を適用し、割引後の金額を返す。
 * 値引き額が小計を上回る場合は 0 で下げ止まる（マイナスにはしない）。
 * 定率の場合、値引き額は切り捨て。
 *
 * @throws {RangeError} 小計が非負整数でない場合、または割引値が範囲外の場合。
 */
export function applyDiscount(subtotal: number, coupon?: Coupon): number {
  assertMoney(subtotal, 'subtotal');
  if (coupon === undefined) {
    return subtotal;
  }

  if (coupon.type === 'amount') {
    assertMoney(coupon.value, 'coupon.value');
    return Math.max(0, subtotal - coupon.value);
  }

  if (!Number.isFinite(coupon.value) || coupon.value < 0 || coupon.value > 1) {
    throw new RangeError(`coupon.value は0以上1以下である必要があります: ${coupon.value}`);
  }
  const discount = floorWithEpsilon(subtotal * coupon.value);
  return Math.max(0, subtotal - discount);
}

/**
 * 送料を計算する。一定額以上で無料。
 *
 * @param subtotal 送料判定の対象となる金額（割引後の商品代金を渡す想定）。
 * @throws {RangeError} 金額が非負整数でない場合。
 */
export function calcShipping(subtotal: number, region: Region): number {
  assertMoney(subtotal, 'subtotal');
  if (subtotal >= FREE_SHIPPING_THRESHOLD) {
    return 0;
  }
  return SHIPPING_FEE[region];
}

/**
 * 消費税額を計算する。端数は四捨五入。
 *
 * @param rate 税率（0以上1以下の小数。例: 0.1）。
 * @throws {RangeError} 金額が非負整数でない場合、または税率が範囲外の場合。
 */
export function calcTax(amount: number, rate: number): number {
  assertMoney(amount, 'amount');
  if (!Number.isFinite(rate) || rate < 0 || rate > 1) {
    throw new RangeError(`rate は0以上1以下である必要があります: ${rate}`);
  }
  return roundWithEpsilon(amount * rate);
}

/**
 * 小計・割引・送料・消費税を組み合わせて支払総額を計算する。
 *
 * 計算順序: 小計 → 割引 → 送料判定（割引後の金額で判定）→ 課税（割引後 + 送料）。
 */
export function calcTotal(input: CalcTotalInput): OrderTotal {
  const subtotal = calcSubtotal(input.items);
  const discountedSubtotal = applyDiscount(subtotal, input.coupon);
  const shipping = calcShipping(discountedSubtotal, input.region);
  const taxableAmount = discountedSubtotal + shipping;
  const tax = calcTax(taxableAmount, input.taxRate);

  return {
    subtotal,
    discount: subtotal - discountedSubtotal,
    discountedSubtotal,
    shipping,
    tax,
    total: taxableAmount + tax,
  };
}
