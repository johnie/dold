import { IconFingerprint } from "@tabler/icons-react";

import { APP_NAME } from "@/constants";

export const DoldLogo = () => (
  <a href="/" className="flex items-center justify-center gap-3 py-4">
    <IconFingerprint className="text-primary h-8 w-8" stroke={1.5} />
    <span className="text-foreground font-mono text-2xl font-bold tracking-wide">
      {APP_NAME}
    </span>
  </a>
);
