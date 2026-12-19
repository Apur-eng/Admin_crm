import React, { useContext, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Search,
  X,
} from "lucide-react";
import { day, fmt, getStatusColor, getStatusNames, today } from "./model";

export const Context = React.createContext(null);
export const useCRM = () => useContext(Context);

export const url = (path, filters = {}) => {
  const qs = new URLSearchParams(
    Object.entries(filters).filter(
      ([, v]) => v !== undefined && v !== null && v !== "",
    ),
  ).toString();
  return "#/" + path + (qs ? "?" + qs : "");
};

export function go(path, filters = {}) {
  location.hash = url(path, filters);
}

export function Head({ title, subtitle, children, back }) {
  return (
    <div className="pageHead">
      <div className="pageHeadTitle">
        {back && (
          <a className="back" href={url(back[0], back[2] || {})}>
            <ChevronLeft size={15} />
            {back[1]}
          </a>
        )}
        <h1>{title}</h1>
        {subtitle && <p className="pageSub">{subtitle}</p>}
      </div>
      <div className="actions">{children}</div>
    </div>
  );
}

export function Panel({ title, subtitle, action, children, className = "" }) {
  return (
    <section className={"panel " + className}>
      {(title || action) && (
        <header>
          <div>
            {title && <h2>{title}</h2>}
            {subtitle && <p className="panelSub">{subtitle}</p>}
          </div>
          {action && <div className="panelAction">{action}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Avatar({ name = "User", size = "sm" }) {
  const clean = String(name || "U").trim();
  const tone = (clean.charCodeAt(0) + clean.length) % 6;
  const initials = clean
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
  return <span className={`avatar tone${tone} ${size}`}>{initials}</span>;
}

export function Person({ id, link = true }) {
  const ctx = useCRM();
  const p = ctx?.people?.[id];
  if (!p) return <span className="muted">Unassigned</span>;
  if (!link) {
    return (
      <span className="person">
        <Avatar name={p.name} />
        <span>{p.name}</span>
      </span>
    );
  }
  return (
    <a className="person" href={url("team/" + id)}>
      <Avatar name={p.name} />
      <span>{p.name}</span>
    </a>
  );
}

export function Customer({ l }) {
  return (
    <a className="strong" href={url("leads/" + l.id)}>
      {l.name}
    </a>
  );
}

export function Badge({ value }) {
  const ctx = useCRM();
  const tone = getStatusColor(value, ctx?.db);
  return (
    <span className="badge" style={{ "--tone": tone }}>
      <i className="dot" />
      {value}
    </span>
  );
}

export function Modal({ title, close, children, wide = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    if (node && !node.open) node.showModal();
    return () => {
      if (node && node.open) node.close();
    };
  }, []);

  return (
    <dialog
      className={wide ? "wide" : ""}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <header>
        <h2>{title}</h2>
        <button
          type="button"
          className="icon"
          aria-label="Close"
          onClick={close}
        >
          <X size={16} />
        </button>
      </header>
      <div className="modalBody">{children}</div>
    </dialog>
  );
}

export function Empty({ children, action }) {
  return (
    <div className="empty">
      <p>{children || "No matching records found."}</p>
      {action}
    </div>
  );
}

export function LoadingState({ label = "Loading workspace data…" }) {
  return (
    <div className="loadingState" role="status" aria-live="polite">
      <Loader2 size={20} className="spin" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="alertBanner error" role="alert">
      <AlertCircle size={16} />
      <span>{message}</span>
      {onRetry && (
        <button type="button" className="sm" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export function SearchBox({
  value = "",
  change,
  placeholder = "Search…",
  autoFocus,
}) {
  return (
    <div className="search">
      <Search size={15} className="searchIcon" />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
      {value && (
        <button
          type="button"
          className="icon clearBtn"
          aria-label="Clear search"
          onClick={() => change("")}
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}

export function Select({
  options,
  label,
  value = "",
  change,
  required = false,
  disabled = false,
}) {
  return (
    <select
      aria-label={label}
      required={required}
      disabled={disabled}
      value={value || ""}
      onChange={(e) => change(e.target.value)}
    >
      <option value="">{label}</option>
      {options.map((o) => {
        const [v, t] = typeof o === "string" ? [o, o] : [o.id, o.name];
        return (
          <option key={v} value={v}>
            {t}
          </option>
        );
      })}
    </select>
  );
}

export function Dates({ f, set, label = "Date range" }) {
  const [open, toggle] = useState(false);
  const [draft, edit] = useState({});
  const choose = (from, to, range) => {
    set({ ...f, from, to, range });
    toggle(false);
  };

  return (
    <>
      <button
        type="button"
        className="dateBtn"
        title={label}
        onClick={() => {
          edit(f);
          toggle(true);
        }}
      >
        <CalendarDays size={14} />
        <span>
          {f.range ||
            (f.from || f.to
              ? `${f.from || "Start"} – ${f.to || "Now"}`
              : label)}
        </span>
        <ChevronDown size={14} />
      </button>
      {open && (
        <Modal title={label} close={() => toggle(false)}>
          <div className="actions wrap">
            {[0, 1, 7, 30].map((n) => (
              <button
                type="button"
                key={n}
                onClick={() =>
                  choose(
                    n ? day(Date.now() - (n - 1) * 86400000) : "",
                    n ? today() : "",
                    !n ? "" : n === 1 ? "Today" : "Last " + n + " days",
                  )
                }
              >
                {!n ? "All time" : n === 1 ? "Today" : "Last " + n + " days"}
              </button>
            ))}
          </div>
          <form
            className="stack padTop"
            onSubmit={(e) => {
              e.preventDefault();
              choose(draft.from || "", draft.to || "", "");
            }}
          >
            <div className="fields">
              <label>
                From
                <input
                  type="date"
                  max={draft.to || undefined}
                  value={draft.from || ""}
                  onChange={(e) => edit({ ...draft, from: e.target.value })}
                />
              </label>
              <label>
                To
                <input
                  type="date"
                  min={draft.from || undefined}
                  value={draft.to || ""}
                  onChange={(e) => edit({ ...draft, to: e.target.value })}
                />
              </label>
            </div>
            <div className="actions end">
              <button type="button" onClick={() => choose("", "", "")}>
                Clear
              </button>
              <button type="submit" className="primary">
                Apply dates
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

export function Filters({
  f,
  set,
  search,
  status,
  owner = true,
  campaign = true,
  date = "Import date",
  children,
}) {
  const { db } = useCRM();
  const statusOptions = getStatusNames(db);
  const bind = (k) => ({
    value: f[k] || "",
    change: (v) => set({ ...f, [k]: v }),
  });
  const activeFlags = [
    "first",
    "contacted",
    "pending",
    "assigned",
    "followState",
    "batchId",
  ].filter((k) => f[k]);
  const hasFilters = Object.entries(f).some(
    ([k, v]) => k !== "page" && k !== "pageSize" && Boolean(v),
  );

  return (
    <div className="filters">
      {search && <SearchBox {...bind("q")} placeholder={search} />}
      {status && (
        <Select
          label="All statuses"
          options={statusOptions}
          {...bind("status")}
        />
      )}
      {owner && (
        <Select
          label="All telecallers"
          options={[
            ...(status ? [{ id: "none", name: "Unassigned" }] : []),
            ...db.staff,
          ]}
          {...bind("owner")}
        />
      )}
      {campaign && (
        <Select
          label="All sources / campaigns"
          options={db.campaigns}
          {...bind("campaign")}
        />
      )}
      {date && <Dates label={date} f={f} set={set} />}
      {activeFlags.map((k) => {
        const labelMap = {
          first: "Awaiting first contact",
          contacted: "Contacted",
          pending: "Pending leads",
          assigned:
            f.assigned === "assigned" ? "Assigned only" : "Unassigned only",
          followState: "Follow-up: " + f.followState,
          batchId: "Batch: " + f.batchId,
        };
        return (
          <button
            type="button"
            className="chip"
            key={k}
            onClick={() => set({ ...f, [k]: "" })}
          >
            <span>{labelMap[k]}</span>
            <X size={13} />
          </button>
        );
      })}
      {hasFilters && (
        <button type="button" className="link" onClick={() => set({})}>
          Reset filters
        </button>
      )}
      {children}
    </div>
  );
}

export function Tabs({ options, value, set }) {
  return (
    <div className="tabs" role="tablist">
      {options.map((opt) => {
        const [k, label] =
          typeof opt === "string" ? [opt, opt] : [opt.id, opt.label];
        return (
          <button
            type="button"
            role="tab"
            aria-selected={k === value}
            key={k}
            className={k === value ? "selected" : ""}
            onClick={() => set(k)}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

export function Table({
  rows,
  cols,
  size = 15,
  selection,
  setSelection,
  empty,
  server = null,
}) {
  const [sort, order] = useState({});
  const [page, goto] = useState(0);
  const [limit, resize] = useState(size);

  const isServer = !!server;
  const activeSortKey = isServer ? server.sortBy : sort.key;
  const activeSortDir = isServer ? server.sortDir : sort.dir;

  let slice = rows;
  let totalCount = rows.length;
  let current = 0;
  let pageSize = limit;
  let start = 0;

  if (isServer) {
    totalCount = server.total;
    pageSize = server.pageSize;
    current = Math.max(0, server.page - 1);
    start = current * pageSize;
    slice = rows;
  } else {
    const column = cols.find((c) => c[0] === sort.key);
    let list = rows;
    if (column) {
      const get = column[3] || ((r) => r[column[0]]);
      list = [...rows].sort((a, b) => {
        const x = get(a) ?? "";
        const y = get(b) ?? "";
        return (
          sort.dir *
          (typeof x === "number" && typeof y === "number"
            ? x - y
            : String(x).localeCompare(String(y), "en", { numeric: true }))
        );
      });
    }
    const maxPage = Math.max(0, Math.ceil(rows.length / limit) - 1);
    current = Math.min(page, maxPage);
    start = current * limit;
    slice = list.slice(start, start + limit);
  }

  function check(items, label) {
    const all = items.length > 0 && items.every((r) => selection.has(r.id));
    return (
      <input
        type="checkbox"
        aria-label={label}
        checked={all}
        disabled={!items.length}
        ref={(el) => {
          if (el)
            el.indeterminate = !all && items.some((r) => selection.has(r.id));
        }}
        onChange={() => {
          const s = new Set(selection);
          items.forEach((r) => (all ? s.delete(r.id) : s.add(r.id)));
          setSelection(s);
        }}
      />
    );
  }

  const handleSort = (key) => {
    const nextDir = activeSortKey === key ? -activeSortDir : 1;
    if (isServer) {
      server.onSortChange(key, nextDir);
    } else {
      order({ key, dir: nextDir });
      goto(0);
    }
  };

  const handlePage = (nextPageZeroBased) => {
    if (isServer) {
      server.onPageChange(nextPageZeroBased + 1);
    } else {
      goto(nextPageZeroBased);
    }
  };

  const handleResize = (nextSize) => {
    if (isServer) {
      server.onPageSizeChange(nextSize);
    } else {
      resize(nextSize);
      goto(0);
    }
  };

  const showFooter = totalCount > Math.min(size, pageSize) || totalCount > 15;

  return (
    <>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {selection && (
                <th className="checkCol">{check(slice, "Select page")}</th>
              )}
              {cols.map(([k, title, , get]) => (
                <th
                  key={k}
                  aria-sort={
                    activeSortKey === k
                      ? activeSortDir === 1
                        ? "ascending"
                        : "descending"
                      : undefined
                  }
                >
                  {get === false ? (
                    title
                  ) : (
                    <button
                      type="button"
                      className="sortBtn"
                      onClick={() => handleSort(k)}
                    >
                      <span>{title}</span>
                      {activeSortKey === k ? (
                        activeSortDir === 1 ? (
                          <ArrowUp size={13} />
                        ) : (
                          <ArrowDown size={13} />
                        )
                      ) : (
                        <ArrowUpDown size={13} className="sortMuted" />
                      )}
                    </button>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slice.map((r, i) => (
              <tr
                key={r.id ?? i}
                className={selection?.has(r.id) ? "checked" : ""}
              >
                {selection && (
                  <td className="checkCol">{check([r], "Select " + r.id)}</td>
                )}
                {cols.map(([k, , render]) => (
                  <td key={k}>{render ? render(r) : (r[k] ?? "—")}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!totalCount ? (
        <Empty>{empty}</Empty>
      ) : (
        showFooter && (
          <footer className="tableFooter">
            <span className="muted num">
              {fmt(start + 1)}–{fmt(start + slice.length)} of {fmt(totalCount)}
            </span>
            <div className="paginationControls">
              <select
                aria-label="Rows per page"
                value={pageSize}
                onChange={(e) => handleResize(+e.target.value)}
              >
                {[...new Set([size, 15, 25, 50, 100])]
                  .sort((a, b) => a - b)
                  .map((n) => (
                    <option value={n} key={n}>
                      {n} rows
                    </option>
                  ))}
              </select>
              <button
                type="button"
                aria-label="Previous page"
                disabled={current <= 0}
                onClick={() => handlePage(current - 1)}
              >
                <ChevronLeft size={15} />
              </button>
              <span className="muted num pageNum">
                Page {current + 1} /{" "}
                {Math.max(1, Math.ceil(totalCount / pageSize))}
              </span>
              <button
                type="button"
                aria-label="Next page"
                disabled={start + slice.length >= totalCount}
                onClick={() => handlePage(current + 1)}
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </footer>
        )
      )}
    </>
  );
}

export function Info({ items }) {
  return (
    <dl className="infoList">
      {Object.entries(items).map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Summary({ items }) {
  return (
    <div className="summary">
      {Object.entries(items).map(([k, v]) => (
        <div key={k}>
          <span>{k}</span>
          <strong className="num">{typeof v === "number" ? fmt(v) : v}</strong>
        </div>
      ))}
    </div>
  );
}

export function Selection({ rows, selected, set, children }) {
  return (
    <div className="filters contextual">
      <strong className="num">{fmt(selected.size)} selected</strong>
      <button
        type="button"
        className="link"
        disabled={!rows.length || rows.length === selected.size}
        onClick={() => set(new Set(rows.map((r) => r.id)))}
      >
        Select all {fmt(rows.length)} matching
      </button>
      {selected.size > 0 && (
        <button type="button" className="link" onClick={() => set(new Set())}>
          Clear
        </button>
      )}
      <div className="selectionActions">{children}</div>
    </div>
  );
}

export function KPI({ label, value, hint, href, tone = "" }) {
  const inner = (
    <>
      <span className="kpiLabel">{label}</span>
      <strong className={`kpiValue num ${tone}`}>
        {typeof value === "number" ? fmt(value) : value}
      </strong>
      {hint && <span className="kpiHint">{hint}</span>}
    </>
  );
  return href ? (
    <a className="kpiCard clickable" href={href}>
      {inner}
    </a>
  ) : (
    <div className="kpiCard">{inner}</div>
  );
}

export function Breadcrumbs({ items }) {
  if (!items?.length) return null;
  return (
    <nav aria-label="Breadcrumb" className="breadcrumbs">
      {items.map((item, idx) => (
        <React.Fragment key={idx}>
          {idx > 0 && <ChevronRight size={13} className="crumbSep" />}
          {item.href ? (
            <a href={item.href}>{item.label}</a>
          ) : (
            <span>{item.label}</span>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
}
