import {
  type KeyboardEvent,
  type ReactNode,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import ChevronDownIcon from '@/shared/assets/icons/ic_chevron_down.svg?react';

import * as styles from './select.css';

type SelectValue = string | number | undefined;

const focusOption = (option: HTMLDivElement | null | undefined, list: HTMLDivElement | null) => {
  if (!option || !list) {
    return;
  }
  option.focus({ preventScroll: true });
  const top =
    option.getBoundingClientRect().top -
    list.getBoundingClientRect().top +
    list.scrollTop -
    list.clientTop;
  const bottom = top + option.offsetHeight;
  if (top < list.scrollTop) {
    list.scrollTop = top;
  } else if (bottom > list.scrollTop + list.clientHeight) {
    list.scrollTop = bottom - list.clientHeight;
  }
};

interface SelectOption<T extends SelectValue> {
  value: T;
  label: string;
  icon?: ReactNode;
}

interface SelectProps<T extends SelectValue> {
  label: string;
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  triggerLabel?: string;
  hideTriggerLabelOnMobile?: boolean;
  placement?: 'filter' | 'below';
  /** field: 입력 폼에서 쓰는 밑줄형. 값이 없으면 label을 안내 문구로 보여 준다. */
  variant?: 'filter' | 'field';
  /** 오류 문구 요소의 id. 주면 오류 모양으로 바꾸고 화면 낭독기가 문구를 함께 읽게 한다. */
  errorId?: string;
}

const Select = <T extends SelectValue>({
  label,
  value,
  options,
  onChange,
  triggerLabel,
  hideTriggerLabelOnMobile = false,
  placement = 'filter',
  variant = 'filter',
  errorId,
}: SelectProps<T>) => {
  const id = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<(HTMLDivElement | null)[]>([]);
  const interactionRef = useRef<'keyboard' | 'pointer'>('keyboard');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const selectedIndex = options.findIndex((option) => Object.is(option.value, value));
  const selected = options[selectedIndex];
  const currentIndex = Math.min(activeIndex, options.length - 1);
  const displayedLabel = triggerLabel ?? selected?.label ?? label;
  const accessibleLabel =
    triggerLabel && triggerLabel !== label
      ? triggerLabel
      : selected
        ? `${label} ${selected.label}`
        : label;
  const isField = variant === 'field';

  if (isOpen && options.length === 0) {
    setIsOpen(false);
  }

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
    interactionRef.current = 'keyboard';
    setIsOpen(true);
  };

  useLayoutEffect(() => {
    if (!isOpen || interactionRef.current === 'pointer') {
      return;
    }
    focusOption(optionRefs.current[currentIndex], listRef.current);
  }, [isOpen, currentIndex, options.length]);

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
    interactionRef.current = 'keyboard';
    const move = (index: number) => {
      setActiveIndex(index);
      focusOption(optionRefs.current[index], listRef.current);
    };
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        move(Math.min(currentIndex + 1, options.length - 1));
        break;
      case 'ArrowUp':
        event.preventDefault();
        move(Math.max(currentIndex - 1, 0));
        break;
      case 'Home':
        event.preventDefault();
        move(0);
        break;
      case 'End':
        event.preventDefault();
        move(options.length - 1);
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
        // 버튼 위치에서 브라우저의 다음·이전 Tab 이동을 이어 간다.
        close(true);
        break;
    }
  };

  return (
    <>
      {isOpen && (
        <div
          className={isField ? styles.fieldBackdrop : styles.backdrop}
          // 누를 때 포커스가 빠지면 목록이 먼저 닫혀 이어지는 click이 아래 요소로 간다. 닫기는 click에서 한다.
          // pointerdown을 막으면 모바일 WebKit에서 click이 오지 않으므로 mousedown을 막는다.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => close(true)}
        />
      )}
      <div
        className={isField ? styles.fieldContainer : styles.container}
        data-open={isOpen}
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
          className={isField ? styles.fieldTrigger : styles.trigger}
          data-empty={!selected}
          data-error={!!errorId}
          aria-describedby={errorId}
          aria-invalid={errorId ? true : undefined}
          aria-label={accessibleLabel}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          aria-controls={isOpen ? `${id}-list` : undefined}
          disabled={options.length === 0}
          // Safari는 누른 버튼에 포커스를 주지 않아 목록이 blur로 닫힌 뒤 click이 다시 연다. 열려 있을 때는 포커스를 유지한다.
          onMouseDown={(event) => isOpen && event.preventDefault()}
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
          {!isField && <ChevronDownIcon className={styles.chevronIcon} aria-hidden="true" />}
        </button>
        {isOpen && (
          <div
            ref={listRef}
            id={`${id}-list`}
            role="listbox"
            aria-label={label}
            className={isField ? styles.fieldOverlay : styles.overlay[placement]}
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
                className={isField ? styles.fieldOption : styles.option}
                onPointerMove={(event) => {
                  if (event.pointerType !== 'touch') {
                    interactionRef.current = 'pointer';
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
