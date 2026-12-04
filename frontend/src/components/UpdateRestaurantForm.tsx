import { useState, type FormEvent } from "react";
import { updateRestaurant, type UpdateRestaurantRequest } from "../api/restaurants";
import type { Restaurant } from "../types/restaurant";
import { Button } from "./Button";
import { Card } from "./Card";
import { Field } from "./Field";
import { RestaurantSaveSummary } from "./RestaurantSaveSummary";
import * as styles from "../styles/Dashboard.module.css";

export function UpdateRestaurantForm({ ownedRestaurantIds }: { ownedRestaurantIds: string[] }) {
  const [restaurantId, setRestaurantId] = useState("");
  const [name, setName] = useState("");
  const [cuisine, setCuisine] = useState("");
  const [address, setAddress] = useState("");
  const [updatedRestaurant, setUpdatedRestaurant] = useState<Restaurant | null>(null);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const hasRestaurants = ownedRestaurantIds.length > 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setUpdatedRestaurant(null);

    if (!ownedRestaurantIds.includes(restaurantId)) {
      setError("Choose one of your restaurants.");
      return;
    }

    const updates: UpdateRestaurantRequest = {};
    if (name.trim()) updates.name = name.trim();
    if (cuisine.trim()) updates.cuisine = cuisine.trim();
    if (address.trim()) updates.address = address.trim();

    if (Object.keys(updates).length === 0) {
      setError("Enter at least one field to update.");
      return;
    }

    setIsSaving(true);
    try {
      setUpdatedRestaurant(await updateRestaurant(restaurantId, updates));
      setName("");
      setCuisine("");
      setAddress("");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Unable to update the restaurant.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Card as="section" className={styles.card} aria-labelledby="update-restaurant-heading">
      <h2 id="update-restaurant-heading" className={styles.sectionTitle}>Update restaurant</h2>
      {!hasRestaurants && <p className={styles.note}>Create a restaurant to start editing.</p>}
      <form className={styles.form} onSubmit={handleSubmit}>
        <div>
          <label htmlFor="update-id">Your restaurant</label>
          <select id="update-id" value={restaurantId} disabled={!hasRestaurants}
            onChange={(event) => setRestaurantId(event.target.value)} required>
            <option value="">Select a restaurant</option>
            {ownedRestaurantIds.map((id) => <option key={id} value={id}>{id}</option>)}
          </select>
        </div>
        <p className={styles.note}>Leave a field blank to keep its current value.</p>
        <Field id="update-name" label="New restaurant name" value={name} onChange={(event) => setName(event.target.value)} />
        <Field id="update-cuisine" label="New cuisine" value={cuisine} onChange={(event) => setCuisine(event.target.value)} />
        <Field id="update-address" label="New address" value={address} onChange={(event) => setAddress(event.target.value)} />
        <Button type="submit" disabled={isSaving || !hasRestaurants}>{isSaving ? "Saving..." : "Save changes"}</Button>
      </form>
      {error && <p role="alert" className={styles.alert}>{error}</p>}
      {updatedRestaurant && <RestaurantSaveSummary restaurant={updatedRestaurant} message="Changes saved." />}
    </Card>
  );
}
