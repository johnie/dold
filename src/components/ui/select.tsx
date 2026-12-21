import { IconChevronDown } from "@tabler/icons-react";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

export const Select = ({ className, ...props }: ComponentProps<"select">) => (
  <div className="relative">
    <select
      data-slot="select"
      className={cn(
        "border-input focus-visible:border-ring focus-visible:ring-ring/50 dark:bg-input/30 dark:hover:bg-input/50 h-9 w-full appearance-none rounded-md border bg-transparent pr-9 pl-3 text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50 dark:scheme-dark",
        className
      )}
      {...props}
    />
    <IconChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 opacity-50" />
  </div>
);
