import React, { useEffect, useRef, useState } from "react";
import { GripVertical } from "lucide-react";

/**
 * A list whose rows are dragged into a new order: Studio's DragList
 * (components/primitives.jsx), in Coach's colours (review phase 4; Glenn chose
 * "Drag to reorder" over the up and down arrows).
 *
 * As Studio's: pointer events rather than HTML5 drag-and-drop, which doesn't
 * fire on touch; only the grip starts a drag, so the row's own buttons still
 * work; the new order shows as you drag and is sent on release, so the list
 * never jumps back before the server answers. Added in Coach: the grip is a
 * button that ↑ and ↓ move by one, so the order can still be changed without
 * a pointer, as the arrows could.
 *
 * `onMove(id, to)`: the row dragged and the place it went to (0 is first).
 */
export function DragList({ items, onMove, renderItem, disabled = false, label = (item) => item.name || "", as = "div", className = "" }) {
  const [order, setOrder] = useState(items);
  const [dragging, setDragging] = useState(null);
  const rows = useRef(new Map());
  const committed = useRef(items);

  /* The server's order, but never mid-drag: that would pull the row out from
     under the finger holding it. */
  useEffect(() => {
    if (dragging) return;
    setOrder(items);
    committed.current = items;
  }, [items, dragging]);

  const start = (e, id) => {
    if (disabled) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    /* It feels picked up: a tap on the phone, and no text chosen while it moves (Glenn, 30 Dec 2026: "it kinda makes
       me feel like it's about to select text rather than moving the row"). */
    try { navigator.vibrate?.(10); } catch { /* none */ }
    document.documentElement.dataset.dragging = "";
    setDragging(id);
  };
  const move = (e) => {
    if (!dragging) return;
    const y = e.clientY;
    const at = order.findIndex(i => i.id === dragging);
    let to = at;
    for (const [i, item] of order.entries()) {
      const r = rows.current.get(item.id)?.getBoundingClientRect();
      if (!r) continue;
      const mid = r.top + r.height / 2;
      if (i < at && y < mid) { to = i; break; }
      if (i > at && y > mid) to = i;
    }
    if (to !== at) {
      const next = [...order];
      const [m] = next.splice(at, 1);
      next.splice(to, 0, m);
      setOrder(next);
    }
  };
  const end = () => {
    if (!dragging) return;
    const id = dragging;
    delete document.documentElement.dataset.dragging;
    setDragging(null);
    const to = order.findIndex(i => i.id === id);
    if (to !== committed.current.findIndex(i => i.id === id)) {
      committed.current = order;
      onMove(id, to);
    }
  };
  const byKey = (e, item) => {
    if (disabled || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
    e.preventDefault();
    const at = order.findIndex(i => i.id === item.id);
    const to = at + (e.key === "ArrowUp" ? -1 : 1);
    if (to < 0 || to >= order.length) return;
    const next = [...order];
    const [m] = next.splice(at, 1);
    next.splice(to, 0, m);
    setOrder(next);
    committed.current = next;
    onMove(item.id, to);
  };

  const Tag = as;
  const Row = as === "ol" || as === "ul" ? "li" : "div";
  return (
    <Tag onPointerMove={move} onPointerUp={end} onPointerCancel={end} className={className || undefined}>
      {order.map(item => (
        <Row key={item.id} ref={el => { if (el) rows.current.set(item.id, el); else rows.current.delete(item.id); }}
          className="flex items-stretch cx-drag-row" data-drag-row="" data-lifted={dragging === item.id ? "" : undefined}>
          {!disabled && (
            <button type="button" aria-label={`Move ${label(item)}: drag, or use the up and down arrow keys`} title="Drag to move"
              onPointerDown={e => start(e, item.id)} onKeyDown={e => byKey(e, item)}
              className="cx-grip flex-none -ml-2 mr-0.5" data-grip="">
              <GripVertical size={20} aria-hidden="true" />
            </button>
          )}
          <div className="flex-1 min-w-0">{renderItem(item, order.indexOf(item))}</div>
        </Row>
      ))}
    </Tag>
  );
}
