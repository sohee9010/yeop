// 조리대에 맞는지 봅니다. 앞에 컵 하나 편히 놓을 10cm가 남으면 맞는 것으로 칩니다.
export const ROOM = 10;
const tidy = (v) => Math.round(v * 10) / 10;
export const roomLeft = (p, counter, gap) => tidy(counter - gap - p.d / 10);
export function fit(products, counter, gap) {
  const all = products.map((p) => ({ id: p.id, name: p.name, rest: roomLeft(p, counter, gap) })).sort((a, b) => b.rest - a.rest);
  if (!all.length) return { all, good: [], need: null };
  // 하나도 안 맞을 때 알려 줄, 가장 짧은 제품이 들어가는 최소 조리대 깊이
  return { all, good: all.filter((x) => x.rest >= ROOM), need: tidy(counter - all[0].rest + ROOM) };
}

// 지금 정수기가 안 맞을 때 권할 것: 얼음이 나오는 것은 얼음이 나오는 것끼리만 견줍니다.
export function swap(products, now, counter, gap) {
  const best = (ice) => fit(products.filter((p) => p.ice === ice && p.id !== now.id), counter, gap).good;
  if (roomLeft(now, counter, gap) >= ROOM) return { same: null, plain: 0 };
  // 맞는 얼음정수기가 없으면, 얼음을 포기했을 때 몇 개가 맞는지만 알립니다.
  const same = best(now.ice)[0] ?? null;
  return { same, plain: now.ice && !same ? best(false).length : 0 };
}

// A4 긴 쪽(29.7cm)으로 재기: 벽에서 앞 끝까지 몇 장이고 몇 cm가 남는지
export const A4 = 29.7;
export function a4(p, gap) {
  const reach = tidy(gap + p.d / 10), sheets = Math.floor(reach / A4);
  return { reach, sheets, more: tidy(reach - sheets * A4) };
}
