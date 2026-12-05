import { useState, type FormEvent } from "react";
import { errorMessage } from "../../api/client";
import { createMenuItem, updateMenuItem } from "../../api/menus";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Field } from "../../components/Field";
import { useMenu } from "../../hooks/useMenu";
import { formatPrice } from "../../lib/formatPrice";
import * as styles from "../../styles/Dashboard.module.css";

const SAVE_FAILED = "Unable to save the menu item. Please try again.";

// Reads a form's named inputs as trimmed strings
const formValues = (event: FormEvent<HTMLFormElement>) =>
  Object.fromEntries([...new FormData(event.currentTarget)].map(([key, value]) => [key, String(value).trim()]));

export function MenuManagementPanel({ ownedRestaurantIds }: { ownedRestaurantIds: string[] }) {
  const [restaurantId, setRestaurantId] = useState("");

  return (
    <Card as="section" className={styles.card} aria-labelledby="menu-management-heading">
      <h2 id="menu-management-heading" className={styles.sectionTitle}>Menu management</h2>
      <div className={styles.form}>
        <label htmlFor="menu-restaurant">Restaurant</label>
        <select id="menu-restaurant" value={restaurantId} onChange={(event) => setRestaurantId(event.target.value)}>
          <option value="">Choose a restaurant</option>
          {ownedRestaurantIds.map((id) => <option key={id} value={id}>{id}</option>)}
        </select>
      </div>
      {restaurantId && <MenuEditor key={restaurantId} restaurantId={restaurantId} />}
    </Card>
  );
}

function MenuEditor({ restaurantId }: { restaurantId: string }) {
  const { menu, error: loadError, retry } = useMenu(restaurantId);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState("");

  async function save(write: () => Promise<unknown>, form?: HTMLFormElement) {
    setError("");
    try {
      await write();
      form?.reset();
      setEditingId("");
      retry();
    } catch (failure) {
      setError(errorMessage(failure, SAVE_FAILED));
    }
  }

  if (loadError) return <p role="alert" className={styles.alert}>{loadError}</p>;
  if (!menu) return <p role="status" className={styles.note}>Loading menu...</p>;

  return (
    <>
      <form className={styles.form} aria-label="Add menu item" onSubmit={(event) => {
        event.preventDefault();
        const { name, category, price, description } = formValues(event);
        void save(() => createMenuItem(restaurantId, { name, category, price, description, is_available: true }), event.currentTarget);
      }}>
        <Field id="new-item-name" name="name" label="Item name" required />
        <Field id="new-item-category" name="category" label="Category" required />
        <Field id="new-item-price" name="price" label="Price" type="number" min="0" step="0.01" required />
        <Field id="new-item-description" name="description" label="Description (optional)" />
        <Button type="submit">Add item</Button>
      </form>
      {error && <p role="alert" className={styles.alert}>{error}</p>}
      <ul aria-label="Menu items">
        {menu.items.map((item) => (
          <li key={item.id} className={styles.menuItem}>
            <div className={styles.menuItemHeader}>
              <strong>{item.name}</strong>
              <span>{formatPrice(item.price, menu.currency)} · {item.is_available ? "Available" : "Unavailable"}</span>
            </div>
            <div className={styles.actions}>
              <Button variant="secondary"
                onClick={() => void save(() => updateMenuItem(restaurantId, item.id, { is_available: !item.is_available }))}>
                {item.is_available ? "Mark unavailable" : "Mark available"}
              </Button>
              <Button variant="link" onClick={() => setEditingId(item.id)}>Edit {item.name}</Button>
            </div>
            {editingId === item.id && (
              <form className={styles.form} aria-label={`Edit ${item.name}`} onSubmit={(event) => {
                event.preventDefault();
                const { name, price } = formValues(event);
                void save(() => updateMenuItem(restaurantId, item.id, { name, price }));
              }}>
                <Field id={`edit-name-${item.id}`} name="name" label="Item name" defaultValue={item.name} required />
                <Field id={`edit-price-${item.id}`} name="price" label="Price" type="number" min="0" step="0.01"
                  defaultValue={item.price} required />
                <div className={styles.actions}>
                  <Button type="submit">Save</Button>
                  <Button variant="ghost" onClick={() => setEditingId("")}>Cancel</Button>
                </div>
              </form>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
