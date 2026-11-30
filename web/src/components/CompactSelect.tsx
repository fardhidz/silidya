import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { createPortal } from "react-dom";
import Icon from "./Icon";

export type CompactSelectOption = {
  value: string;
  label: string;
  detail?: string;
  disabled?: boolean;
};

type Props = {
  value: string;
  options: CompactSelectOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  className?: string;
  disabled?: boolean;
  align?: "start" | "end";
  menuMinWidth?: number;
};

type MenuPos = {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
};

export default function CompactSelect({
  value,
  options,
  onChange,
  ariaLabel,
  className = "",
  disabled = false,
  align = "start",
  menuMinWidth,
}: Props) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<MenuPos | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);

  const selected = options.find((o) => o.value === value) ?? options[0];

  const close = (refocus = false) => {
    setOpen(false);
    setPos(null);
    if (refocus) buttonRef.current?.focus();
  };

  const show = () => {
    if (disabled || !buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const gap = 6;
    const edge = 8;
    const width = Math.min(Math.max(rect.width, menuMinWidth ?? 0), window.innerWidth - edge * 2);
    const left = Math.max(edge, Math.min(align === "end" ? rect.right - width : rect.left, window.innerWidth - width - edge));
    const spaceBelow = window.innerHeight - rect.bottom - gap - edge;
    const spaceAbove = rect.top - gap - edge;
    const preferred = Math.min(280, window.innerHeight - edge * 2);

    if (spaceBelow >= Math.min(190, preferred) || spaceBelow >= spaceAbove) {
      setPos({ left, width, top: rect.bottom + gap, maxHeight: Math.max(96, Math.min(preferred, spaceBelow)) });
    } else {
      setPos({ left, width, bottom: window.innerHeight - rect.top + gap, maxHeight: Math.max(96, Math.min(preferred, spaceAbove)) });
    }
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      close();
    };
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") close(true);
    };
    const onScroll = (e: Event) => {
      if (menuRef.current?.contains(e.target as Node)) return;
      close();
    };
    const onResize = () => close();
    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !pos) return;
    const t = window.setTimeout(() => {
      const menu = menuRef.current;
      const target = menu?.querySelector<HTMLElement>('[aria-selected="true"]') ?? menu?.querySelector<HTMLElement>("button");
      target?.focus();
    }, 0);
    return () => window.clearTimeout(t);
  }, [open, pos]);

  const focusOption = (dir: 1 | -1) => {
    const buttons = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('button[role="option"]:not(:disabled)') ?? []);
    if (!buttons.length) return;
    const idx = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = idx < 0 ? (dir === 1 ? 0 : buttons.length - 1) : (idx + dir + buttons.length) % buttons.length;
    buttons[next]?.focus();
  };

  const onMenuKeyDown = (e: ReactKeyboardEvent<HTMLUListElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      focusOption(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      focusOption(-1);
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const buttons = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('button[role="option"]:not(:disabled)') ?? []);
      buttons[e.key === "Home" ? 0 : buttons.length - 1]?.focus();
    } else if (e.key === "Escape") {
      e.preventDefault();
      close(true);
    } else if (e.key === "Tab") {
      close();
    }
  };

  const choose = (option: CompactSelectOption) => {
    if (option.disabled) return;
    onChange(option.value);
    close(true);
  };

  return (
    <div className={`compactSelect ${className}`.trim()} ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="compactSelect__button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => (open ? close() : show())}
        onKeyDown={(e) => {
          if (disabled) return;
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            show();
          } else if (open && e.key === "Escape") {
            e.preventDefault();
            close(true);
          }
        }}
      >
        <span className="compactSelect__value">{selected?.label ?? ""}</span>
        <Icon name="down" size={16} />
      </button>

      {open && pos && createPortal(
        <ul
          ref={menuRef}
          className="compactSelect__menu"
          role="listbox"
          aria-label={ariaLabel}
          style={{ left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxHeight }}
          onKeyDown={onMenuKeyDown}
        >
          {options.map((option) => (
            <li key={option.value} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={option.value === value}
                disabled={option.disabled}
                className="compactSelect__option"
                onClick={() => choose(option)}
              >
                <span className="compactSelect__optionText">
                  <b>{option.label}</b>
                  {option.detail && <small>{option.detail}</small>}
                </span>
              </button>
            </li>
          ))}
        </ul>,
        document.body,
      )}
    </div>
  );
}
