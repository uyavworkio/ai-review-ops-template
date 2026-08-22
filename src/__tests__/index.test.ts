import { describe, expect, it } from 'vitest';
import { average } from '../index.js';

describe('average', () => {
  it('平均値を返す', () => {
    expect(average([1, 2, 3, 4])).toBe(2.5);
  });

  it('要素が1つでも計算できる', () => {
    expect(average([42])).toBe(42);
  });

  it('空配列では null を返す', () => {
    expect(average([])).toBeNull();
  });
});
