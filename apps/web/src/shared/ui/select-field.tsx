import { useEffect, useRef, useState } from 'react';
import type { FocusEvent, KeyboardEvent } from 'react';

export type SelectOption = { value: string; label: string };

type SelectFieldProps = {
  id: string;
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  className?: string;
  labelClassName?: string;
  required?: boolean;
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
};

export function SelectField({
  id,
  label,
  value,
  options,
  onChange,
  className = '',
  labelClassName = '',
  required = false,
  invalid = false,
  describedBy,
  disabled = false,
}: SelectFieldProps) {
  const [open, setOpen] = useState(false);
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value));
  const [activeIndex, setActiveIndex] = useState(selectedIndex);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedOption = options[selectedIndex];

  useEffect(() => setActiveIndex(selectedIndex), [selectedIndex]);

  useEffect(() => {
    if (!open) return;
    optionRefs.current[activeIndex]?.focus();
  }, [open, activeIndex]);

  useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    };
    window.addEventListener('pointerdown', closeOnOutsideClick);
    return () => window.removeEventListener('pointerdown', closeOnOutsideClick);
  }, [open]);

  function choose(option: SelectOption): void {
    onChange(option.value);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function openAt(index: number): void {
    setActiveIndex(Math.min(Math.max(index, 0), options.length - 1));
    setOpen(true);
  }

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>): void {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      openAt(selectedIndex);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      openAt(selectedIndex);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openAt(selectedIndex);
    }
  }

  function handleOptionKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    let nextIndex = activeIndex;
    if (event.key === 'ArrowDown') nextIndex = Math.min(activeIndex + 1, options.length - 1);
    else if (event.key === 'ArrowUp') nextIndex = Math.max(activeIndex - 1, 0);
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = options.length - 1;
    else if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    } else {
      return;
    }
    event.preventDefault();
    setActiveIndex(nextIndex);
  }

  return (
    <div
      className={`select-field ${className}`.trim()}
      ref={rootRef}
      onBlur={(event: FocusEvent<HTMLDivElement>) => {
        if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <label className={labelClassName} htmlFor={id} id={`${id}-label`}>
        {label}{required && <> <span aria-hidden="true">*</span></>}
      </label>
      <button
        aria-controls={`${id}-listbox`}
        aria-describedby={describedBy}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-invalid={invalid || undefined}
        aria-labelledby={`${id}-label ${id}-value`}
        aria-required={required || undefined}
        className={`select-field__trigger${open ? ' select-field__trigger--open' : ''}`}
        disabled={disabled}
        id={id}
        onClick={() => open ? setOpen(false) : openAt(selectedIndex)}
        onKeyDown={handleTriggerKeyDown}
        ref={triggerRef}
        type="button"
      >
        <span className="select-field__value" id={`${id}-value`}>{selectedOption?.label ?? 'Choisir'}</span>
        <svg className="select-field__chevron" aria-hidden="true" viewBox="0 0 20 20"><path d="m5 7.5 5 5 5-5" /></svg>
      </button>
      {open && (
        <div className="select-field__popover" id={`${id}-listbox`} role="listbox" aria-labelledby={`${id}-label`} onKeyDown={handleOptionKeyDown}>
          {options.map((option, index) => (
            <button
              aria-selected={option.value === value}
              className={`select-field__option${index === activeIndex ? ' select-field__option--active' : ''}${option.value === value ? ' select-field__option--selected' : ''}`}
              key={option.value || '__all'}
              onClick={() => choose(option)}
              onFocus={() => setActiveIndex(index)}
              ref={(element) => { optionRefs.current[index] = element; }}
              role="option"
              tabIndex={index === activeIndex ? 0 : -1}
              type="button"
            >
              <span>{option.label}</span>
              {option.value === value && <span className="select-field__check" aria-hidden="true">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
