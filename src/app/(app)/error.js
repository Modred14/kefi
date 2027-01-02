"use client";

import ErrorScreen from "@/components/ErrorScreen";

export default function Error({ error, retry, reset }) {
  return <ErrorScreen error={error} retry={retry ?? reset} />;
}
