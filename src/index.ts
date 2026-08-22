/**
 * 数値配列の平均値を返す。空配列の場合は null を返す。
 *
 * サンプルアプリは意図的に最小限に保つ（CLAUDE.md 参照）。
 */
export function average(values: readonly number[]): number | null {
  if (values.length === 0) {
    return null;
  }
  const total = values.reduce((acc, value) => acc + value, 0);
  return total / values.length;
}
