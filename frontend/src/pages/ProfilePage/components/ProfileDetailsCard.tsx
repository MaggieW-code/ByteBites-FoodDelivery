import { useState, type FormEvent } from "react";
import { updateMyProfile } from "../../../api/accounts";
import { Button } from "../../../components/Button";
import { Card } from "../../../components/Card";
import { Field } from "../../../components/Field";
import type { CustomerAccount, UpdateCustomerRequest } from "../../../types/account";
import { NO_FEEDBACK, toFeedback, type Feedback } from "../profileFeedback";
import * as styles from "../ProfilePage.module.css";

type ProfileDetailsCardProps = {
  profile: CustomerAccount;
  onSaved: (profile: CustomerAccount) => void;
};

const toForm = (profile: CustomerAccount) => ({ full_name: profile.full_name, email: profile.email, phone: profile.phone });

/** The customer's name, email and phone: read-only until Edit, then a form that saves only what changed. */
export function ProfileDetailsCard({ profile, onSaved }: ProfileDetailsCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState(toForm(profile));
  const [feedback, setFeedback] = useState<Feedback>(NO_FEEDBACK);
  const [isSaved, setIsSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // PATCH only what changed: the backend rejects an empty body
  const changes = Object.fromEntries(
    Object.entries(form).filter(([key, value]) => value !== profile[key as keyof typeof form]),
  ) as UpdateCustomerRequest;
  const hasChanges = Object.keys(changes).length > 0;

  const startEditing = () => {
    setForm(toForm(profile));
    setFeedback(NO_FEEDBACK);
    setIsSaved(false);
    setIsEditing(true);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    setFeedback(NO_FEEDBACK);
    try {
      const saved = await updateMyProfile(changes);
      onSaved(saved);
      setIsEditing(false);
      setIsSaved(true);
    } catch (caught) {
      setFeedback(toFeedback(caught));
    } finally {
      setIsSaving(false);
    }
  };

  const field = (name: keyof typeof form, label: string, type: string, autoComplete: string) => (
    <Field
      id={`profile-${name}`}
      label={label}
      type={type}
      autoComplete={autoComplete}
      value={form[name]}
      onChange={(event) => setForm({ ...form, [name]: event.target.value })}
      error={feedback.fieldErrors[name]}
    />
  );

  return (
    <Card as="section" aria-labelledby="profile-details-heading" className={styles.card}>
      <div className={styles.cardHeader}>
        <h2 id="profile-details-heading" className={styles.cardTitle}>Profile</h2>
        {!isEditing && (
          <Button variant="link" aria-label="Edit profile" onClick={startEditing}>Edit</Button>
        )}
      </div>

      {isEditing ? (
        <form onSubmit={handleSubmit} noValidate className={styles.form}>
          {field("full_name", "Full name", "text", "name")}
          {field("email", "Email", "email", "email")}
          {field("phone", "Phone", "tel", "tel")}
          {feedback.error && <p role="alert" className={styles.alert}>{feedback.error}</p>}
          <div className={styles.actions}>
            <Button type="submit" disabled={!hasChanges || isSaving}>
              {isSaving ? "Saving…" : "Save details"}
            </Button>
            <Button variant="ghost" onClick={() => setIsEditing(false)}>Cancel</Button>
          </div>
        </form>
      ) : (
        <>
          <dl className={styles.details}>
            <dt>Name</dt>
            <dd>{profile.full_name}</dd>
            <dt>Email</dt>
            <dd>{profile.email}</dd>
            <dt>Phone</dt>
            <dd>{profile.phone}</dd>
            <dt>Role</dt>
            <dd>Customer</dd>
          </dl>
          {isSaved && <p role="status" className={styles.saved}>Saved.</p>}
        </>
      )}
    </Card>
  );
}
