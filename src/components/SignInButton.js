"use client";

import { useFormStatus } from "react-dom";
import { Button } from "./ui";

export default function SignInButton({ disabled }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" disabled={disabled || pending}>
      {pending ? "Opening Google..." : "Continue with Google"}
    </Button>
  );
}
