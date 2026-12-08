"use client";

import Link from "next/link";
import posthog from "posthog-js";
import { useEffect } from "react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/Button";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    posthog.captureException(error);
  }, [error]);

  return (
    <>
      <Header />
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">
          Something went wrong
        </h1>
        <p className="mt-3 max-w-md text-navy-600">
          We hit an unexpected error. You can try again, or go back home.
        </p>
        {error.digest ? (
          <p className="mt-2 font-mono text-xs text-navy-400">
            Ref: {error.digest}
          </p>
        ) : null}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button type="button" onClick={reset}>
            Try again
          </Button>
          <Link href="/">
            <Button variant="outline" type="button">
              Go home
            </Button>
          </Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
