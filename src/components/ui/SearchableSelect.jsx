import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search, X } from "lucide-react";

function extractNodeText(node) {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractNodeText).join("");
  if (React.isValidElement(node)) {
    return extractNodeText(node.props?.children);
  }
  return "";
}

function parseOptionsFromChildren(children, groupLabel = "") {
  const result = [];
  React.Children.forEach(children, (child) => {
    if (!child) return;
    if (Array.isArray(child)) {
      result.push(...parseOptionsFromChildren(child, groupLabel));
      return;
    }
    if (!React.isValidElement(child)) return;

    if (child.type === React.Fragment) {
      result.push(...parseOptionsFromChildren(child.props?.children, groupLabel));
      return;
    }

    if (child.type === "optgroup") {
      const nextGroup = String(child.props?.label || "");
      result.push(...parseOptionsFromChildren(child.props?.children, nextGroup));
      return;
    }

    if (child.type === "option") {
      const label = extractNodeText(child.props?.children).trim();
      const rawVal =
        child.props?.value !== undefined ? child.props.value : label;
      result.push({
        value: String(rawVal ?? ""),
        label: label || String(rawVal ?? ""),
        disabled: Boolean(child.props?.disabled),
        group: groupLabel
      });
    }
  });
  return result;
}

function SearchableSelect({
  value,
  defaultValue,
  onChange,
  children,
  options: optionsProp,
  className = "",
  disabled = false,
  id,
  name,
  placeholder = "Select option...",
  searchPlaceholder = "Search...",
  title,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "data-testid": dataTestId,
  required: _required,
  ...restProps
}) {
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(() =>
    defaultValue !== undefined ? String(defaultValue) : ""
  );
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [menuStyle, setMenuStyle] = useState(null);

  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const searchInputRef = useRef(null);
  const listRef = useRef(null);

  const parsedOptions = useMemo(() => {
    if (Array.isArray(optionsProp) && optionsProp.length > 0) {
      return optionsProp.map((opt) =>
        typeof opt === "string" || typeof opt === "number"
          ? { value: String(opt), label: String(opt), disabled: false, group: "" }
          : {
              value: String(opt.value ?? ""),
              label: String(opt.label ?? opt.value ?? ""),
              disabled: Boolean(opt.disabled),
              group: String(opt.group || "")
            }
      );
    }
    return parseOptionsFromChildren(children);
  }, [optionsProp, children]);

  const currentValue = isControlled
    ? String(value ?? "")
    : internalValue !== ""
    ? internalValue
    : parsedOptions[0]?.value ?? "";

  const selectedOption = useMemo(
    () => parsedOptions.find((opt) => opt.value === currentValue) || null,
    [parsedOptions, currentValue]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return parsedOptions;
    return parsedOptions.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q) ||
        (opt.group && opt.group.toLowerCase().includes(q))
    );
  }, [parsedOptions, query]);

  const computePosition = () => {
    const el = triggerRef.current;
    if (!el || typeof window === "undefined") return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const desiredWidth = Math.min(Math.max(rect.width, 230), vw - 16);
    let left = rect.left;
    if (left + desiredWidth > vw - 8) {
      left = Math.max(8, vw - desiredWidth - 8);
    }
    const estimatedHeight = 290;
    const spaceBelow = vh - rect.bottom - 8;
    const spaceAbove = rect.top - 8;
    const openUpward = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const maxListHeight = Math.max(
      120,
      Math.min(230, (openUpward ? spaceAbove : spaceBelow) - 64)
    );

    setMenuStyle({
      position: "fixed",
      left: `${Math.round(left)}px`,
      width: `${Math.round(desiredWidth)}px`,
      ...(openUpward
        ? { bottom: `${Math.round(vh - rect.top + 4)}px` }
        : { top: `${Math.round(rect.bottom + 4)}px` }),
      maxListHeight
    });
  };

  useLayoutEffect(() => {
    if (!open) return;
    computePosition();
  }, [open, filteredOptions.length]);

  useEffect(() => {
    if (!open) return;
    const handleResizeOrScroll = (ev) => {
      if (popoverRef.current && popoverRef.current.contains(ev.target)) return;
      computePosition();
    };
    const handleOutsideMouseDown = (ev) => {
      if (
        triggerRef.current?.contains(ev.target) ||
        popoverRef.current?.contains(ev.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleKeyDown = (ev) => {
      if (ev.key === "Escape") {
        ev.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("resize", handleResizeOrScroll);
    window.addEventListener("scroll", handleResizeOrScroll, true);
    document.addEventListener("mousedown", handleOutsideMouseDown);
    document.addEventListener("keydown", handleKeyDown, true);

    // Focus search input right after paint
    const rafId = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResizeOrScroll);
      window.removeEventListener("scroll", handleResizeOrScroll, true);
      document.removeEventListener("mousedown", handleOutsideMouseDown);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      const idx = filteredOptions.findIndex(
        (opt) => opt.value === currentValue && !opt.disabled
      );
      setHighlightedIndex(idx >= 0 ? idx : 0);
    } else {
      setQuery("");
    }
  }, [open, query, currentValue, filteredOptions.length]);

  const handleSelectOption = (opt) => {
    if (!opt || opt.disabled) return;
    if (!isControlled) {
      setInternalValue(opt.value);
    }
    if (onChange) {
      const syntheticEvent = {
        target: { value: opt.value, name: name || "" },
        currentTarget: { value: opt.value, name: name || "" }
      };
      onChange(syntheticEvent);
    }
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleSearchKeyDown = (ev) => {
    if (ev.key === "ArrowDown") {
      ev.preventDefault();
      setHighlightedIndex((prev) =>
        filteredOptions.length === 0 ? 0 : (prev + 1) % filteredOptions.length
      );
    } else if (ev.key === "ArrowUp") {
      ev.preventDefault();
      setHighlightedIndex((prev) =>
        filteredOptions.length === 0
          ? 0
          : (prev - 1 + filteredOptions.length) % filteredOptions.length
      );
    } else if (ev.key === "Enter") {
      ev.preventDefault();
      const target = filteredOptions[highlightedIndex];
      if (target && !target.disabled) {
        handleSelectOption(target);
      }
    }
  };

  const displayLabel = selectedOption
    ? selectedOption.label
    : parsedOptions[0]?.label || placeholder;

  let lastGroup = "";

  return (
    <>
      {name && <input type="hidden" name={name} value={currentValue} />}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        data-testid={dataTestId}
        data-searchable-select="true"
        data-value={currentValue}
        title={title || displayLabel}
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          setOpen((prev) => !prev);
        }}
        className={`inline-flex items-center justify-between gap-2 text-left transition-colors focus:outline-none focus:ring-2 focus:ring-[#FDE047]/60 ${
          disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"
        } ${className}`}
        {...restProps}
      >
        <span className="truncate min-w-0 flex-1">{displayLabel}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 opacity-65 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open &&
        menuStyle &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            data-testid="searchable-select-popover"
            style={{
              position: menuStyle.position,
              left: menuStyle.left,
              width: menuStyle.width,
              top: menuStyle.top,
              bottom: menuStyle.bottom
            }}
            className="z-[95] rounded-xl border border-[#D8CFC2] bg-white shadow-2xl overflow-hidden text-xs text-[#1E1B18]"
          >
            {/* Live Search Bar Inside Every Dropdown */}
            <div className="p-2 border-b border-[#EFE9DF] bg-[#FAF8F4]">
              <div className="relative flex items-center">
                <Search
                  className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#8C8275]"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder={searchPlaceholder}
                  aria-label="Search dropdown options"
                  data-testid="searchable-select-search"
                  className="w-full rounded-lg border border-[#DDD5C7] bg-white pl-8 pr-7 py-1.5 text-xs text-[#1E1B18] placeholder:text-[#9E9589] focus:border-[#F59E0B] focus:outline-none focus:ring-2 focus:ring-[#FDE047]/60"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      setQuery("");
                      searchInputRef.current?.focus();
                    }}
                    className="absolute right-2 text-[#8C8275] hover:text-[#1E1B18] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Filtered Options List */}
            <div
              ref={listRef}
              role="listbox"
              style={{ maxHeight: `${menuStyle.maxListHeight}px` }}
              className="overflow-y-auto py-1"
            >
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-[#786F63]">
                  <p>No matching options</p>
                  {query && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery("");
                        searchInputRef.current?.focus();
                      }}
                      className="mt-1 font-bold text-[#B45309] hover:underline cursor-pointer"
                    >
                      Clear search
                    </button>
                  )}
                </div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.value === currentValue;
                  const isHighlighted = idx === highlightedIndex;
                  const showGroupHeader = opt.group && opt.group !== lastGroup;
                  if (opt.group) lastGroup = opt.group;

                  return (
                    <React.Fragment key={`${opt.value}-${idx}`}>
                      {showGroupHeader && (
                        <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#8C8275]">
                          {opt.group}
                        </div>
                      )}
                      <button
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        disabled={opt.disabled}
                        data-option-value={opt.value}
                        onMouseEnter={() => setHighlightedIndex(idx)}
                        onClick={() => handleSelectOption(opt)}
                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                          opt.disabled
                            ? "opacity-45 cursor-not-allowed"
                            : "cursor-pointer"
                        } ${
                          isSelected
                            ? "bg-[#FEF9C3]/75 text-[#1E1B18] font-bold"
                            : isHighlighted
                            ? "bg-[#FAF6EC] text-[#1E1B18]"
                            : "text-[#3D362E] hover:bg-[#FAF6EC]"
                        }`}
                      >
                        <span className="truncate">{opt.label}</span>
                        {isSelected && (
                          <Check
                            className="h-3.5 w-3.5 shrink-0 text-[#B45309]"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    </React.Fragment>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

export { SearchableSelect };
