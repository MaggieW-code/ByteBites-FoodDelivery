import { useState, type FormEvent } from "react";
import { addMyAddress } from "../../../api/accounts";
import { Button } from "../../../components/Button";
import { Card } from "../../../components/Card";
import { Field } from "../../../components/Field";
import type { DeliveryAddress } from "../../../types/account";
import { composeAddress } from "../composeAddress";
import { NO_FEEDBACK, toFeedback, type Feedback } from "../profileFeedback";
import { AddressRow } from "./AddressRow";
import * as styles from "../ProfilePage.module.css";

type AddressesCardProps = {
  addresses: DeliveryAddress[];
  onChange: (addresses: DeliveryAddress[]) => void;
};

const EMPTY_ADDRESS = { street: "", city: "", postalCode: "", label: "Home" };

/** Fields the customer must fill before we send anything; message per field. */
function findMissingFields(form: typeof EMPTY_ADDRESS): Record<string, string> {
  const missing: Record<string, string> = {};
  if (!form.street.trim()) missing.street = "Enter a street address.";
  if (!form.city.trim()) missing.city = "Enter a city.";
  if (!form.label.trim()) missing.label = "Enter a label, like Home or Work.";
  return missing;
}

/** Saved delivery addresses, each editable, plus an add form that opens from "+ Add". */
export function AddressesCard({ addresses, onChange }: AddressesCardProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [form, setForm] = useState(EMPTY_ADDRESS);
  const [feedback, setFeedback] = useState<Feedback>(NO_FEEDBACK);

  const closeAddForm = () => {
    setIsAdding(false);
    setForm(EMPTY_ADDRESS);
    setFeedback(NO_FEEDBACK);
  };

  const handleAdd = async (event: FormEvent) => {
    event.preventDefault();
    const missing = findMissingFields(form);
    if (Object.keys(missing).length > 0) {
      setFeedback({ error: null, fieldErrors: missing });
      return;
    }
    setFeedback(NO_FEEDBACK);
    try {
      const added = await addMyAddress({ label: form.label.trim(), address: composeAddress(form) });
      onChange([...addresses, added]);
      closeAddForm();
    } catch (caught) {
      const feedback = toFeedback(caught);
      // The backend checks one combined `address`; show its message under Street
      const { address: addressError, ...otherErrors } = feedback.fieldErrors;
      setFeedback({ ...feedback, fieldErrors: addressError ? { ...otherErrors, street: addressError } : otherErrors });
    }
  };

  const updateForm = (name: keyof typeof EMPTY_ADDRESS) => (event: { target: { value: string } }) =>
    setForm({ ...form, [name]: event.target.value });

  return (
    <Card as="section" aria-labelledby="profile-addresses-heading" className={styles.card}>
      <div className={styles.cardHeader}>
        <h2 id="profile-addresses-heading" className={styles.cardTitle}>Delivery addresses</h2>
        {!isAdding && (
          <Button variant="link" aria-label="Add an address" onClick={() => setIsAdding(true)}>+ Add</Button>
        )}
      </div>

      {addresses.length === 0 && !isAdding && <p className={styles.empty}>No delivery addresses yet.</p>}

      {addresses.length > 0 && (
        <ul className={styles.addressList}>
          {addresses.map((address) => (
            <AddressRow
              key={address.id}
              address={address}
              onChanged={(changed) => onChange(addresses.map((each) => (each.id === changed.id ? changed : each)))}
              onRemoved={(removedId) => onChange(addresses.filter((each) => each.id !== removedId))}
            />
          ))}
        </ul>
      )}

      {isAdding && (
        <form onSubmit={handleAdd} aria-label="New address" noValidate className={styles.addForm}>
          <Field
            id="new-address-street"
            label="Street"
            placeholder="123 Main St"
            autoComplete="address-line1"
            value={form.street}
            onChange={updateForm("street")}
            error={feedback.fieldErrors.street}
            className={styles.fullWidth}
          />
          <Field
            id="new-address-city"
            label="City"
            autoComplete="address-level2"
            value={form.city}
            onChange={updateForm("city")}
            error={feedback.fieldErrors.city}
          />
          <Field
            id="new-address-postal-code"
            label="Postal code"
            autoComplete="postal-code"
            value={form.postalCode}
            onChange={updateForm("postalCode")}
            error={feedback.fieldErrors.postalCode}
          />
          <Field
            id="new-address-label"
            label="Label"
            value={form.label}
            onChange={updateForm("label")}
            error={feedback.fieldErrors.label}
          />
          {feedback.error && <p role="alert" className={`${styles.alert} ${styles.fullWidth}`}>{feedback.error}</p>}
          <div className={`${styles.actions} ${styles.fullWidth}`}>
            <Button type="submit">Save</Button>
            <Button variant="ghost" onClick={closeAddForm}>Cancel</Button>
          </div>
        </form>
      )}
    </Card>
  );
}
