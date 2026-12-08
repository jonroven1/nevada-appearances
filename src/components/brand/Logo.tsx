import Image from "next/image";
import { APP_NAME } from "@/lib/constants";

type LogoProps = {
  className?: string;
  priority?: boolean;
};

/** Trimmed wordmark asset is 1485×160. */
const LOGO_WIDTH = 1485;
const LOGO_HEIGHT = 160;

export function Logo({
  className = "h-8 w-auto sm:h-9",
  priority = false,
}: LogoProps) {
  return (
    <Image
      src="/logo.png"
      alt={APP_NAME}
      width={LOGO_WIDTH}
      height={LOGO_HEIGHT}
      className={className}
      priority={priority}
    />
  );
}
