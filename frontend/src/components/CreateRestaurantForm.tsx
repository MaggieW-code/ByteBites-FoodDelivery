import { useState, type FormEvent } from "react";
import { createRestaurant } from "../api/restaurants";
import type { Restaurant } from "../types/restaurant";
import { Button } from "./Button";
import { Card } from "./Card";
import { Field } from "./Field";
import { RestaurantSaveSummary } from "./RestaurantSaveSummary";
import * as styles from "../styles/Dashboard.module.css";

export function CreateRestaurantForm({ onCreated }: { onCreated: (restaurant: Restaurant) => void }) {
  const [name, setName] = useState("");
  const [cuisine, setCuisine] = useState("");
  const [address, setAddress] = useState("");
  const [createdRestaurant, setCreatedRestaurant] = useState<Restaurant | null>(null);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setCreatedRestaurant(null);

    if (!name.trim() || !cuisine.trim() || !address.trim()) {
      setError("All fields are required.");
      return;
    }

    setIsSaving(true);
    try {
      const restaurant = await createRestaurant({
        name: name.trim(),
        cuisine: cuisine.trim(),
        address: address.trim(),
      });
      onCreated(restaurant);
      setCreatedRestaurant(restaurant);
      setName("");
      setCuisine("");
      setAddress("");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Unable to create the restaurant.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Card as="section" className={styles.card} aria-labelledby="create-restaurant-heading">
      <h2 id="create-restaurant-heading" className={styles.sectionTitle}>Create restaurant</h2>
      <form className={styles.form} onSubmit={handleSubmit}>
        <Field id="create-name" label="Restaurant name" value={name} onChange={(event) => setName(event.target.value)} required />
        <Field id="create-cuisine" label="Cuisine" value={cuisine} onChange={(event) => setCuisine(event.target.value)} required />
        <Field id="create-address" label="Address" value={address} onChange={(event) => setAddress(event.target.value)} required />
        <Button type="submit" disabled={isSaving}>{isSaving ? "Creating..." : "Create restaurant"}</Button>
      </form>
      {error && <p role="alert" className={styles.alert}>{error}</p>}
      {createdRestaurant && (
        <RestaurantSaveSummary restaurant={createdRestaurant} message="Restaurant created." />
      )}
    </Card>
  );
}
