import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "success" | "warning" | "muted" | "error";
}

const variantClasses: Record<NonNullable<BadgeProps["variant"]>, string> = {
  default: "badge badge-muted",
  success: "badge badge-success",
  warning: "badge badge-warning",
  muted: "badge badge-muted",
  error: "badge badge-error",
};

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <span className={cn("badge", variantClasses[variant], className)} {...props} />
  );
}

export const Card = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("card", className)} {...props} />
));
Card.displayName = "Card";
