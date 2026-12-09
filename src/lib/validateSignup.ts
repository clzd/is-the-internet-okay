import type { SignupErrors, SignupInput, SignupResult } from "@/data/types";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Checks a signup before anything is sent. Returns which fields are wrong, not the wording. */
export function validateSignup(input: SignupInput, knownServiceIds: string[]): SignupResult {
  const errors: SignupErrors = {};
  if (!EMAIL.test(input.email.trim())) errors.email = "email";
  if (!input.services.length || input.services.some((id) => !knownServiceIds.includes(id))) errors.services = "services";
  if (!input.consent) errors.consent = "consent";
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true };
}
