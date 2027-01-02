"use client";

import "./globals.css";
import ErrorScreen from "@/components/ErrorScreen";

// Replaces the root layout, so it has to bring its own html and body.
export default function GlobalError({ error, retry, reset }) {
  return (
    <html lang="en">
      <body>
        <ErrorScreen error={error} retry={retry ?? reset} />
      </body>
    </html>
  );
}
