import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
  variant?: "default" | "outline" | "ghost" | "secondary";
  size?: "sm" | "default" | "lg" | "icon";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "default",
      size = "default",
      asChild = false,
      children,
      type = "button",
      ...props
    },
    ref
  ) => {
    const Component = asChild ? Slot : "button";

    const variantStyles: Record<NonNullable<ButtonProps["variant"]>, string> = {
      default: "btn btn-primary",
      outline: "btn btn-outline",
      ghost: "btn btn-ghost",
      secondary: "btn btn-secondary",
    };

    const sizeStyles: Record<NonNullable<ButtonProps["size"]>, string> = {
      sm: "h-9 px-3.5 text-xs rounded-lg",
      default: "h-10 px-4 text-sm rounded-[10px]",
      lg: "h-12 px-6 text-sm sm:text-base rounded-[10px]",
      icon: "h-9 w-9 p-0 shrink-0 rounded-lg",
    };

    return (
      <Component
        ref={ref}
        type={asChild ? undefined : type}
        className={cn(variantStyles[variant], sizeStyles[size], className)}
        {...props}
      >
        {children}
      </Component>
    );
  }
);
Button.displayName = "Button";
