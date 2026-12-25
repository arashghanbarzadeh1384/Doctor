import { forwardRef, type ButtonHTMLAttributes } from "react";
import clsx from "clsx";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md";
};

const variants = {
  primary: "bg-app-primary text-white hover:bg-[#0b4a5a]",
  secondary:
    "border border-app-border bg-white text-slate-800 hover:bg-slate-50",
  danger: "bg-app-danger text-white hover:bg-[#8e1b13]",
  ghost: "text-slate-700 hover:bg-slate-100",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    { className, variant = "primary", size = "md", type = "button", ...props },
    ref,
  ) {
    return (
      <button
        ref={ref}
        type={type}
        className={clsx(
          "inline-flex items-center justify-center gap-2 rounded-app font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
          variants[variant],
          size === "sm" ? "min-h-9 px-3 text-sm" : "min-h-11 px-4 text-sm",
          className,
        )}
        {...props}
      />
    );
  },
);
