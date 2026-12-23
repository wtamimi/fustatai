import { Suspense } from "react";
import { AuthForm } from "@/shared/auth/auth-form";

export default function SignupPage() {
  return (
    <Suspense>
      <AuthForm mode="signup" />
    </Suspense>
  );
}
