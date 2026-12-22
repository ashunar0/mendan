// ブラウザのイベントを gesture.tsx と grid.tsx につなぐ。React には依存しない
import {
  draftOf,
  edgeSpeed,
  IDLE,
  judge,
  startDrag,
  startResize,
  type Gesture,
  type PointerKind,
} from "./gesture";
import {
  applyRect,
  cellAt,
  fromIndex,
  moveByKey,
  rectOf,
  runAt,
  toIndex,
  type Cell,
  type IsSelectable,
  type Rect,
  type Selection,
  type Shape,
} from "./grid";

export type Options = {
  shape: Shape;
  selection: Selection;
  isSelectable: IsSelectable;
} & Mode;

export type Mode =
  /** 範囲の選択。変更後の選択全体を渡す */
  | { mode: "range"; onSelect: (selection: Selection) => void }
  /** セルを1つずつ選択。押されたセルを渡し、選択をどう変えるかは利用側で決める */
  | { mode: "single"; onToggle: (cell: Cell) => void };

/** 確定した選択とは別に、操作の途中で画面に出すもの */
export type View = {
  draft: { selection: Selection; rect: Rect } | null;
  /** 最後に操作したセル。これを含む範囲につまみを出す */
  active: Cell | null;
};
export const EMPTY_VIEW: View = { draft: null, active: null };

type Elements = {
  scroller: HTMLElement;
  /** セルの領域だけを囲む要素 */
  body: HTMLElement;
  /** 上に固定した見出し。自動スクロールの範囲から除く */
  header: HTMLElement;
};

/** 自動スクロールを始める、端からの距離（px） */
const EDGE = 56;

export function attachGrid(el: Elements, getOptions: () => Options, onView: (view: View) => void) {
  const { scroller, body, header } = el;
  const abort = new AbortController();
  const { signal } = abort;

  let gesture: Gesture = IDLE;
  let view = EMPTY_VIEW;
  let lastKind: PointerKind | null = null;
  let suppressClick = false;
  let pressPoint = { x: 0, y: 0 };
  let point = { x: 0, y: 0 };
  /** つまみを押した位置と、範囲の端のセルの中心とのずれ。つまみは範囲の外側にあるので差し引く */
  let grab = { x: 0, y: 0 };
  let frame = 0;
  let keyRange: { anchor: Cell; base: Selection; value: boolean } | null = null;

  const setView = (next: Partial<View>) => {
    view = { ...view, ...next };
    onView(view);
  };

  const cellFrom = (x: number, y: number) => {
    const r = body.getBoundingClientRect();
    return cellAt(x - r.left, y - r.top, r.width, r.height, getOptions().shape);
  };

  /** 見出しに隠れていない、セルが見えている縦の範囲 */
  const visibleArea = () => {
    const { top } = scroller.getBoundingClientRect();
    return { top: top + header.offsetHeight, bottom: top + scroller.clientHeight };
  };

  const showDraft = () => {
    if (gesture.type !== "dragging") return;
    const { shape, isSelectable } = getOptions();
    setView({
      draft: {
        selection: draftOf(gesture, shape, isSelectable),
        rect: rectOf(gesture.anchor, gesture.current),
      },
    });
  };

  /** 指の位置のセルまで範囲を広げる。見えていないセルまでは広げない */
  const updateCurrent = () => {
    if (gesture.type !== "dragging") return;
    const a = visibleArea();
    const current = cellFrom(
      point.x - grab.x,
      Math.min(Math.max(point.y, a.top), a.bottom - 1) - grab.y,
    );
    if (current.col === gesture.current.col && current.row === gesture.current.row) return;
    gesture = { ...gesture, current };
    showDraft();
  };

  const autoScroll = (last: number) => {
    frame = requestAnimationFrame((now) => {
      if (gesture.type !== "dragging") return;
      const a = visibleArea();
      const elapsed = Math.min(now - last, 50);
      const top = edgeSpeed(point.y, pressPoint.y, a.top, a.bottom, EDGE) * elapsed;
      if (top) {
        scroller.scrollBy({ top, behavior: "instant" });
        updateCurrent();
      }
      autoScroll(now);
    });
  };

  const begin = (next: Gesture) => {
    if (next.type !== "dragging") return;
    gesture = next;
    suppressClick = true;
    // 指やマウスがカレンダーの外に出ても、イベントを受け取り続ける
    if (body.isConnected) body.setPointerCapture(next.pointerId);
    showDraft();
    autoScroll(performance.now());
  };

  const finish = (commit: boolean) => {
    cancelAnimationFrame(frame);
    const done = gesture;
    gesture = IDLE;
    if (done.type !== "dragging") return;
    const o = getOptions();
    if (commit && o.mode === "range") o.onSelect(draftOf(done, o.shape, o.isSelectable));
    setView({ draft: null, ...(commit && { active: done.value ? done.current : null }) });
  };

  body.addEventListener(
    "pointerdown",
    (e) => {
      // 2本目の指が触れたら、拡大などの操作とみなして取り消す
      if (gesture.type !== "idle") return finish(false);
      if (!e.isPrimary || e.button !== 0) return;
      suppressClick = false;
      keyRange = null;
      lastKind = e.pointerType === "mouse" ? "mouse" : "touch";
      pressPoint = point = { x: e.clientX, y: e.clientY };
      grab = { x: 0, y: 0 };
      if (getOptions().mode === "single") return;
      gesture = {
        type: "pressed",
        pointerId: e.pointerId,
        kind: lastKind,
        cell: cellFrom(e.clientX, e.clientY),
        x: e.clientX,
        y: e.clientY,
      };
    },
    { signal },
  );

  body.addEventListener(
    "pointermove",
    (e) => {
      if (gesture.type === "idle" || e.pointerId !== gesture.pointerId) return;
      // ボタンを離したことを受け取れなかった場合
      if (e.pointerType === "mouse" && e.buttons === 0) return finish(false);
      point = { x: e.clientX, y: e.clientY };
      if (gesture.type === "dragging") return updateCurrent();

      const o = getOptions();
      const edge = (e.target as Element).closest<HTMLElement>("[data-edge]")?.dataset.edge;
      const run = view.active && runAt(o.selection, view.active, o.shape);
      if (edge && run) {
        if (Math.hypot(point.x - gesture.x, point.y - gesture.y) < 4) return;
        const cell = edge === "start" ? run.from : run.to;
        const r = body.getBoundingClientRect();
        grab = {
          x: gesture.x - (r.left + ((cell.col + 0.5) / o.shape.cols) * r.width),
          y: gesture.y - (r.top + ((cell.row + 0.5) / o.shape.rows) * r.height),
        };
        begin(
          startResize(
            e.pointerId,
            run,
            edge as "start" | "end",
            o.selection,
            o.shape,
            o.isSelectable,
          ),
        );
        return updateCurrent();
      }
      const result = judge(gesture.kind, point.x - gesture.x, point.y - gesture.y);
      if (result === "scroll") return finish(false);
      if (result === "drag") {
        begin(startDrag(e.pointerId, gesture.cell, o.selection, o.shape));
        updateCurrent();
      }
    },
    { signal },
  );

  const isCurrent = (e: PointerEvent) =>
    gesture.type !== "idle" && gesture.pointerId === e.pointerId;
  body.addEventListener("pointerup", (e) => isCurrent(e) && finish(true), { signal });
  // ブラウザがスクロールを始めたとき、電話や通知で中断されたとき
  body.addEventListener("pointercancel", (e) => isCurrent(e) && finish(false), { signal });
  window.addEventListener("blur", () => finish(false), { signal });
  document.addEventListener("visibilitychange", () => document.hidden && finish(false), { signal });
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape") finish(false);
    },
    { signal },
  );

  // ドラッグを始めたあとに、ブラウザがスクロールを始めるのを止める
  body.addEventListener(
    "touchmove",
    (e) => {
      if (gesture.type === "dragging" && e.cancelable) e.preventDefault();
    },
    { signal, passive: false },
  );
  // Android の長押しで出るメニューを止める
  body.addEventListener("contextmenu", (e) => lastKind === "touch" && e.preventDefault(), {
    signal,
  });

  const toggle = (cell: Cell) => {
    const o = getOptions();
    if (!o.isSelectable(cell)) return;
    if (o.mode === "single") return o.onToggle(cell);
    const value = !o.selection.has(toIndex(cell, o.shape));
    const next = applyRect(o.selection, rectOf(cell, cell), value, o.shape, o.isSelectable);
    o.onSelect(next);
    setView({ active: value ? cell : null });
    keyRange = { anchor: cell, base: next, value };
  };

  // タップかどうかはブラウザに任せる。スクロールしたときは click が発生しない
  body.addEventListener(
    "click",
    (e) => {
      if (suppressClick) return;
      const o = getOptions();
      const target = (e.target as Element).closest<HTMLElement>("[data-cell]");
      const cell = target
        ? fromIndex(Number(target.dataset.cell), o.shape)
        : cellFrom(e.clientX, e.clientY);
      toggle(cell);
    },
    { signal },
  );

  body.addEventListener(
    "keydown",
    (e) => {
      const target = (e.target as Element).closest<HTMLElement>("[data-cell]");
      if (!target || e.metaKey || e.ctrlKey || e.altKey || gesture.type === "dragging") return;
      const o = getOptions();
      const cell = fromIndex(Number(target.dataset.cell), o.shape);
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (!e.repeat) toggle(cell);
        return;
      }
      const next = moveByKey(cell, e.key, o.shape);
      if (!next) return;
      e.preventDefault();
      if (e.shiftKey && o.mode === "range") {
        keyRange ??= { anchor: cell, base: o.selection, value: true };
        const rect = rectOf(keyRange.anchor, next);
        o.onSelect(applyRect(keyRange.base, rect, keyRange.value, o.shape, o.isSelectable));
      } else {
        keyRange = null;
      }
      body.querySelector<HTMLElement>(`[data-cell="${toIndex(next, o.shape)}"]`)?.focus();
    },
    { signal },
  );

  /** 途中の操作を破棄して、イベントの受け取りをやめる */
  return () => {
    finish(false);
    abort.abort();
    onView(EMPTY_VIEW);
  };
}
