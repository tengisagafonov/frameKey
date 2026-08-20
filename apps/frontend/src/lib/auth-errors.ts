import type { AuthError } from "@supabase/supabase-js";

const MESSAGES: Record<string, string> = {
  invalid_credentials: "Incorrect email or password.",
  email_exists: "An account with this email already exists.",
  user_already_exists: "An account with this email already exists.",
  weak_password: "Password is too weak — use at least 8 characters.",
  over_request_rate_limit: "Too many attempts. Try again in a minute.",
};

export function authErrorMessage(error: AuthError): string {
  return (error.code && MESSAGES[error.code]) || error.message;
}
