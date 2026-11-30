"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

import { unseenItems, WHATS_NEW_SEEN_KEY, type WhatsNewItem } from "@/lib/whats-new";

/** "23 Nov" from YYYY-MM-DD, in UTC like the dev log. */
function shortDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

/**
 * Dashboard card with the dev log entries the visitor has not seen. Closing it saves the newest
 * entry's id in this browser, so it comes back only when a newer entry ships.
 */
/** The id the visitor last closed the card on, or null when none is kept or storage is blocked (private mode, site data off). */
function readSeen(): string | null {
  try {
    return localStorage.getItem(WHATS_NEW_SEEN_KEY);
  } catch {
    return null;
  }
}

// The record only changes in this tab (close below) or another one; this tab re-reads it when it is told.
const subscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
};

export function WhatsNew({ items }: { items: WhatsNewItem[] }) {
  // undefined on the server and while hydrating: the record lives in localStorage, and rendering nothing
  // until it is read avoids a flash of the card for visitors who already closed it.
  const seen = useSyncExternalStore(subscribe, readSeen, () => undefined);
  const [closed, setClosed] = useState(false);
  const shown = seen === undefined || closed ? [] : unseenItems(items, seen);

  if (!shown.length) return null;

  const close = () => {
    try {
      localStorage.setItem(WHATS_NEW_SEEN_KEY, items[0].id);
    } catch {
      // Nothing to keep; the card still closes for this visit.
    }
    setClosed(true);
  };

  return (
    <section className="card whats-new" aria-labelledby="whats-new-title">
      <div className="whats-new__head">
        <h2 className="card__title" id="whats-new-title">
          <i className="ph ph-sparkle" aria-hidden="true" />
          What&apos;s new
        </h2>
        <button className="agent-panel__close" type="button" onClick={close} aria-label="Close what's new">
          <i className="ph ph-x" aria-hidden="true" />
        </button>
      </div>
      <ul className="whats-new__list">
        {shown.map((item) => (
          <li key={item.id}>
            <Link className="whats-new__item" href={item.href}>
              <span className="whats-new__title">{item.title}</span>
              <span className="whats-new__meta muted">
                {item.area} · {shortDate(item.date)}
              </span>
              <i className="ph ph-arrow-right whats-new__arrow" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
      <Link className="text-link whats-new__all" href="/devlog">
        All updates in the dev log
      </Link>
    </section>
  );
}
