import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import ChevronDownIcon from '@/shared/assets/icons/ic_chevron_down.svg?react';

import * as styles from './select.css';

interface SelectOption<T> {
  value: T;
  label: string;
  icon?: ReactNode;
}

interface SelectProps<T> {
  label: string;
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  triggerLabel?: string;
  hideTriggerLabelOnMobile?: boolean;
  placement?: 'filter' | 'below';
}

const Select = <T,>({
  label,
  value,
  options,
  onChange,
  triggerLabel,
  hideTriggerLabelOnMobile = false,
  placement = 'filter',
}: SelectProps<T>) => {
  const id = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const selectedIndex = options.findIndex((option) => Object.is(option.value, value));
  const selected = options[selectedIndex];
  const currentIndex = Math.min(activeIndex, options.length - 1);
  const displayedLabel = triggerLabel ?? selected?.label ?? label;

  const close = (restoreFocus = false) => {
    setIsOpen(false);
    if (restoreFocus) {
      triggerRef.current?.focus({ preventScroll: true });
    }
  };

  const open = () => {
    if (options.length === 0) {
      return;
    }
    setActiveIndex(Math.max(0, selectedIndex));
    setIsOpen(true);
  };

  useLayoutEffect(() => {
    if (!isOpen) {
      return;
    }
    const option = optionRefs.current[currentIndex];
    const list = listRef.current;
    if (!option || !list) {
      return;
    }
    option.focus({ preventScroll: true });
    const top = option.offsetTop;
    const bottom = top + option.offsetHeight;
    if (top < list.scrollTop) {
      list.scrollTop = top;
    } else if (bottom > list.scrollTop + list.clientHeight) {
      list.scrollTop = bottom - list.clientHeight;
    }
  }, [isOpen, currentIndex, options.length]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isOpen]);

  const select = (index: number) => {
    const option = options[index];
    if (!option) {
      return;
    }
    onChange(option.value);
    close(true);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!isOpen) {
      return;
    }
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        setActiveIndex(Math.min(currentIndex + 1, options.length - 1));
        break;
      case 'ArrowUp':
        event.preventDefault();
        setActiveIndex(Math.max(currentIndex - 1, 0));
        break;
      case 'Home':
        event.preventDefault();
        setActiveIndex(0);
        break;
      case 'End':
        event.preventDefault();
        setActiveIndex(options.length - 1);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        select(currentIndex);
        break;
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        close(true);
        break;
      case 'Tab':
        if (event.shiftKey ? currentIndex > 0 : currentIndex < options.length - 1) {
          event.preventDefault();
          setActiveIndex(currentIndex + (event.shiftKey ? -1 : 1));
        } else {
          // 목록 끝에서는 버튼 위치에서 기본 Tab 이동을 이어 간다.
          close(true);
        }
        break;
    }
  };

  return (
    <>
      {isOpen && <div className={styles.backdrop} onClick={() => close(true)} />}
      <div
        className={styles.container}
        ref={containerRef}
        onKeyDown={handleKeyDown}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            close();
          }
        }}
      >
        <button
          ref={triggerRef}
          id={`${id}-trigger`}
          type="button"
          className={styles.trigger}
          aria-label={`${label} ${selected?.label ?? displayedLabel}`}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          aria-controls={isOpen ? `${id}-list` : undefined}
          disabled={options.length === 0}
          onClick={() => (isOpen ? close(true) : open())}
          onKeyDown={(event) => {
            if (!isOpen && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
              event.preventDefault();
              event.stopPropagation();
              open();
            }
          }}
        >
          {selected?.icon}
          <span className={hideTriggerLabelOnMobile ? styles.mobileHiddenLabel : undefined}>
            {displayedLabel}
          </span>
          <ChevronDownIcon className={styles.chevronIcon} aria-hidden="true" />
        </button>
        {isOpen && (
          <div
            ref={listRef}
            id={`${id}-list`}
            role="listbox"
            aria-label={label}
            className={styles.overlay[placement]}
          >
            {options.map((option, index) => (
              <div
                key={`${typeof option.value}-${String(option.value)}`}
                ref={(element) => {
                  optionRefs.current[index] = element;
                }}
                role="option"
                aria-selected={index === selectedIndex}
                tabIndex={index === currentIndex ? 0 : -1}
                data-active={index === currentIndex}
                className={styles.option}
                onPointerMove={(event) => {
                  if (event.pointerType !== 'touch') {
                    setActiveIndex(index);
                  }
                }}
                onFocus={() => setActiveIndex(index)}
                onClick={() => select(index)}
              >
                {option.icon}
                <span>{option.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
};

export default Select;
