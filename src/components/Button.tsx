import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "mapLink";

interface SharedButtonProps {
  variant?: ButtonVariant;
  fullWidth?: boolean;
  className?: string;
  children: ReactNode;
}

type ActionButtonProps = SharedButtonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & {
    href?: undefined;
  };

type LinkButtonProps = SharedButtonProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "className" | "children"> & {
    href: string;
  };

export type ButtonProps = ActionButtonProps | LinkButtonProps;

function DirectionsArrowIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M5.5 14.5L14.5 5.5M14.5 5.5H7.5M14.5 5.5V12.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "min-h-[52px] rounded-[6px] bg-primary text-on-primary hover:bg-primary-hover font-medium text-base px-5 gap-2.5",
  secondary:
    "min-h-[48px] rounded-[6px] border border-border-strong bg-transparent text-ink hover:bg-surface/60 font-medium text-base px-5 gap-2.5",
  mapLink:
    "min-h-[48px] rounded-[6px] border border-border-strong bg-transparent text-ink hover:bg-surface/60 font-medium text-[14px] sm:text-[15px] leading-5 px-3 sm:px-4 gap-2 whitespace-nowrap text-center",
};

export function Button(props: ButtonProps) {
  const { variant = "primary", fullWidth = false, className = "", children } = props;

  const baseClasses = [
    "inline-flex items-center justify-center transition-colors cursor-pointer select-none",
    "disabled:opacity-50 disabled:cursor-not-allowed",
    fullWidth ? "w-full" : "",
    VARIANT_CLASSES[variant],
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const content = (
    <>
      {variant === "mapLink" && <DirectionsArrowIcon />}
      <span>{children}</span>
    </>
  );

  if (typeof props.href === "string") {
    const {
      href,
      target,
      rel,
      variant: _variant,
      fullWidth: _fullWidth,
      className: _className,
      children: _children,
      ...anchorRest
    } = props;
    void _variant;
    void _fullWidth;
    void _className;
    void _children;

    const isExternal = href.startsWith("http://") || href.startsWith("https://");
    return (
      <a
        href={href}
        target={target ?? (isExternal ? "_blank" : undefined)}
        rel={rel ?? (isExternal ? "noopener noreferrer" : undefined)}
        className={baseClasses}
        {...anchorRest}
      >
        {content}
      </a>
    );
  }

  const {
    type = "button",
    variant: _variant,
    fullWidth: _fullWidth,
    className: _className,
    children: _children,
    ...buttonRest
  } = props;
  void _variant;
  void _fullWidth;
  void _className;
  void _children;

  return (
    <button type={type} className={baseClasses} {...buttonRest}>
      {content}
    </button>
  );
}
