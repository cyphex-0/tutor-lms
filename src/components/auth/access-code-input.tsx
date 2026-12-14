"use client";

import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

const CODE_LENGTH = 8;

interface AccessCodeInputProps {
  value: string;
  onChange: (nextValue: string) => void;
  disabled?: boolean;
  hasError?: boolean;
  labelledBy?: string;
}

export function AccessCodeInput({
  value,
  onChange,
  disabled = false,
  hasError = false,
  labelledBy,
}: AccessCodeInputProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const normalized = value.replace(/\D/g, "").slice(0, CODE_LENGTH);
  const digits = Array.from({ length: CODE_LENGTH }, (_, idx) => {
    return normalized[idx] ?? "";
  });

  function updateDigitAt(index: number, char: string) {
    const nextDigits = [...digits];
    nextDigits[index] = char;
    onChange(nextDigits.join(""));
  }

  function focusBox(index: number) {
    const clamped = Math.max(0, Math.min(CODE_LENGTH - 1, index));
    inputRefs.current[clamped]?.focus();
    inputRefs.current[clamped]?.select();
  }

  function handleChange(index: number, raw: string) {
    const clean = raw.replace(/\D/g, "");
    if (!clean) {
      updateDigitAt(index, "");
      return;
    }

    // Handle multi-character input (e.g. mobile SMS/password autofill or paste)
    if (clean.length > 1) {
      const nextDigits = [...digits];
      const startIndex = clean.length >= CODE_LENGTH ? 0 : index;
      for (let offset = 0; offset < clean.length; offset++) {
        const targetIndex = startIndex + offset;
        if (targetIndex >= CODE_LENGTH) break;
        nextDigits[targetIndex] = clean[offset] ?? "";
      }
      onChange(nextDigits.join(""));
      const nextFocus = Math.min(CODE_LENGTH - 1, startIndex + clean.length);
      focusBox(nextFocus);
      return;
    }

    updateDigitAt(index, clean);
    if (index < CODE_LENGTH - 1) {
      focusBox(index + 1);
    }
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace") {
      if (digits[index]) {
        event.preventDefault();
        updateDigitAt(index, "");
        return;
      }
      if (index > 0) {
        event.preventDefault();
        const nextDigits = [...digits];
        nextDigits[index - 1] = "";
        onChange(nextDigits.join(""));
        focusBox(index - 1);
      }
      return;
    }

    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      focusBox(index - 1);
      return;
    }

    if (event.key === "ArrowRight" && index < CODE_LENGTH - 1) {
      event.preventDefault();
      focusBox(index + 1);
    }
  }

  function handlePaste(index: number, event: ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;
    event.preventDefault();

    const nextDigits = [...digits];
    const startIndex = pasted.length >= CODE_LENGTH ? 0 : index;
    for (let offset = 0; offset < pasted.length; offset++) {
      const targetIndex = startIndex + offset;
      if (targetIndex >= CODE_LENGTH) break;
      nextDigits[targetIndex] = pasted[offset] ?? "";
    }
    onChange(nextDigits.join(""));
    const nextFocus = Math.min(CODE_LENGTH - 1, startIndex + pasted.length - 1);
    focusBox(nextFocus);
  }

  function renderDigitInput(index: number) {
    return (
      <input
        key={index}
        ref={(el) => {
          inputRefs.current[index] = el;
        }}
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete={index === 0 ? "one-time-code" : "off"}
        spellCheck={false}
        maxLength={CODE_LENGTH}
        disabled={disabled}
        value={digits[index] ?? ""}
        aria-label={`Access code digit ${index + 1} of ${CODE_LENGTH}`}
        aria-invalid={hasError ? "true" : undefined}
        onChange={(e) => handleChange(index, e.target.value)}
        onKeyDown={(e) => handleKeyDown(index, e)}
        onPaste={(e) => handlePaste(index, e)}
        onFocus={(e) => e.currentTarget.select()}
        className={cn(
          "h-12 w-full min-w-0 touch-manipulation rounded-md border bg-card text-center font-mono text-lg font-medium text-foreground tabular-nums transition-colors outline-none",
          "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          "disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60",
          hasError ? "border-destructive" : "border-input",
        )}
      />
    );
  }

  return (
    <div
      role="group"
      aria-labelledby={labelledBy}
      className="grid grid-cols-[repeat(4,minmax(0,1fr))_auto_repeat(4,minmax(0,1fr))] items-center gap-1.5 sm:gap-2"
    >
      {[0, 1, 2, 3].map((idx) => renderDigitInput(idx))}
      <span
        aria-hidden="true"
        className="px-0.5 font-mono text-base font-medium text-muted-foreground select-none"
      >
        -
      </span>
      {[4, 5, 6, 7].map((idx) => renderDigitInput(idx))}
    </div>
  );
}
