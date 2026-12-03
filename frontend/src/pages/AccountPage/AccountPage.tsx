import { useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { registerCustomer, signIn } from "../../api/accounts";
import { ApiError } from "../../api/client";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Field } from "../../components/Field";
import * as styles from "./AccountPage.module.css";

type Mode = "sign-in" | "register";

const EMPTY_FORM = { full_name: "", email: "", phone: "", password: "" };

// The UI picks the words; api/ only reports the status (F30)
function errorMessage(error: unknown, mode: Mode): string {
  if (!(error instanceof ApiError)) return "Can't reach ByteBites right now. Please try again.";
  if (error.status === 401) return "Email or password is incorrect.";
  if (error.status === 403) return "This account is deactivated.";
  if (error.status === 409) return "That email is already registered. Sign in instead.";
  if (error.status === 422) return "Please fix the highlighted fields.";
  return mode === "register" ? "Couldn't create your account. Please try again." : "Couldn't sign you in. Please try again.";
}

const MODES: { value: Mode; label: string }[] = [
  { value: "sign-in", label: "Sign in" },
  { value: "register", label: "Create account" },
];

export function AccountPage() {
  const navigate = useNavigate();
  // RequireSignIn sends people here with the page they wanted; go back there after signing in
  const returnTo = (useLocation().state as { from?: string } | null)?.from ?? "/restaurants";
  const [mode, setMode] = useState<Mode>("sign-in");
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isRegistering = mode === "register";

  const updateField = (field: keyof typeof EMPTY_FORM) => (event: { target: { value: string } }) =>
    setForm({ ...form, [field]: event.target.value });

  const changeMode = (nextMode: Mode) => {
    setMode(nextMode);
    setError(null);
    setFieldErrors({});
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);
    setFieldErrors({});
    try {
      if (isRegistering) await registerCustomer(form);
      await signIn({ email: form.email, password: form.password });
      navigate(returnTo, { replace: true });
    } catch (caught) {
      setError(errorMessage(caught, mode));
      if (caught instanceof ApiError) setFieldErrors(caught.fieldErrors);
    } finally {
      setIsSubmitting(false);
    }
  };

  const field = (name: keyof typeof EMPTY_FORM, label: string, type = "text", autoComplete?: string) => (
    <Field
      id={`account-${name}`}
      label={label}
      type={type}
      value={form[name]}
      onChange={updateField(name)}
      autoComplete={autoComplete}
      error={fieldErrors[name]}
      required
    />
  );

  return (
    <main className={styles.page}>
      <Card as="section" aria-labelledby="account-heading" className={styles.card}>
        <fieldset className={styles.modes}>
          <legend className={styles.visuallyHidden}>Sign in or create an account</legend>
          {MODES.map(({ value, label }) => (
            <label key={value} className={styles.mode}>
              <input
                type="radio"
                name="account-mode"
                value={value}
                checked={mode === value}
                onChange={() => changeMode(value)}
                className={styles.modeInput}
              />
              <span className={styles.modeLabel}>{label}</span>
            </label>
          ))}
        </fieldset>

        <header>
          <h1 id="account-heading" className={styles.title}>
            {isRegistering ? "Create your account" : "Welcome back"}
          </h1>
          <p className={styles.subtitle}>
            {isRegistering ? "Takes under a minute." : "Sign in to order from your favourite local spots."}
          </p>
        </header>

        <form onSubmit={handleSubmit} noValidate className={styles.form}>
          {isRegistering && field("full_name", "Full name", "text", "name")}
          {field("email", "Email", "email", "email")}
          {isRegistering && field("phone", "Phone", "tel", "tel")}
          {field("password", "Password", "password", isRegistering ? "new-password" : "current-password")}
          {error && <p role="alert" className={styles.alert}>{error}</p>}
          <Button type="submit" disabled={isSubmitting} className={styles.submit}>
            {isSubmitting ? "Please wait…" : isRegistering ? "Create account" : "Sign in"}
          </Button>
        </form>
      </Card>
    </main>
  );
}
