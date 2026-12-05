import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { CreateRestaurantForm } from "../../components/CreateRestaurantForm";
import { UpdateRestaurantForm } from "../../components/UpdateRestaurantForm";
import { MenuManagementPanel } from "./MenuManagementPanel";
import { StaffFulfillmentPanel } from "./StaffFulfillmentPanel";
import type { RestaurantAccount } from "../../types/account";
import * as styles from "../../styles/Dashboard.module.css";

export function RestaurantManagementPage() {
  const owner = useOutletContext<RestaurantAccount>();
  const [ownedRestaurantIds, setOwnedRestaurantIds] = useState(owner.owned_restaurant_ids);

  return (
    <main className={styles.page}>
      <header>
        <h1 className={styles.title}>Restaurant management</h1>
      </header>
      <div className={styles.grid}>
        <CreateRestaurantForm onCreated={(restaurant) => setOwnedRestaurantIds((ids) => [...ids, restaurant.id])} />
        <UpdateRestaurantForm ownedRestaurantIds={ownedRestaurantIds} />
      </div>
      <MenuManagementPanel ownedRestaurantIds={ownedRestaurantIds} />
      <StaffFulfillmentPanel />
    </main>
  );
}
