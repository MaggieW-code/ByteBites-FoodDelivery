import { useState, type FormEvent } from "react";
import { removeMyAddress, updateMyAddress } from "../../../api/accounts";
import { Button } from "../../../components/Button";
import { Field } from "../../../components/Field";
import type { DeliveryAddress } from "../../../types/account";
import { NO_FEEDBACK, toFeedback, type Feedback } from "../profileFeedback";
import * as styles from "../ProfilePage.module.css";

type AddressRowProps = {
  address: DeliveryAddress;
  onChanged: (address: DeliveryAddress) => void;
  onRemoved: (addressId: string) => void;
};

/** One saved address: label and address with Edit and Remove, or an inline edit form. */
export function AddressRow({ address, onChanged, onRemoved }: AddressRowProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState({ label: address.label, address: address.address });
  const [feedback, setFeedback] = useState<Feedback>(NO_FEEDBACK);

  const run = async (action: () => Promise<void>) => {
    setFeedback(NO_FEEDBACK);
    try {
      await action();
    } catch (caught) {
      setFeedback(toFeedback(caught));
    }
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    return run(async () => {
      onChanged(await updateMyAddress(address.id, form));
      setIsEditing(false);
    });
  };

  const remove = () =>
    run(async () => {
      await removeMyAddress(address.id);
      onRemoved(address.id);
    });

  return (
    <li className={styles.addressRow}>
      {isEditing ? (
        <form onSubmit={save} aria-label={`Edit ${address.label}`} className={styles.form}>
          <Field
            id={`label-${address.id}`}
            label="Label"
            value={form.label}
            onChange={(event) => setForm({ ...form, label: event.target.value })}
            error={feedback.fieldErrors.label}
          />
          <Field
            id={`address-${address.id}`}
            label="Address"
            value={form.address}
            onChange={(event) => setForm({ ...form, address: event.target.value })}
            error={feedback.fieldErrors.address}
          />
          <div className={styles.actions}>
            <Button type="submit">Save address</Button>
            <Button variant="ghost" onClick={() => setIsEditing(false)}>Cancel</Button>
          </div>
        </form>
      ) : (
        <div className={styles.addressView}>
          <div className={styles.addressText}>
            <span className={styles.addressLabel}>{address.label}</span>
            <span className={styles.addressLine}>{address.address}</span>
          </div>
          <div className={styles.rowActions}>
            <Button variant="linkMuted" aria-label={`Edit ${address.label}`} onClick={() => setIsEditing(true)}>
              Edit
            </Button>
            <Button variant="linkDanger" aria-label={`Remove ${address.label}`} onClick={remove}>
              Remove
            </Button>
          </div>
        </div>
      )}
      {feedback.error && <p role="alert" className={styles.alert}>{feedback.error}</p>}
    </li>
  );
}
