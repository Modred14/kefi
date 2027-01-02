"use client";

import { useEffect } from "react";
import { Button } from "./ui";

export default function ErrorScreen({ error, retry }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="mx-auto w-full max-w-xl space-y-4 p-4">
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="text-sm text-muted">Kefi could not load this screen. Check your connection and try again.</p>
      <Button variant="primary" onClick={retry}>
        Try again
      </Button>
    </main>
  );
}
