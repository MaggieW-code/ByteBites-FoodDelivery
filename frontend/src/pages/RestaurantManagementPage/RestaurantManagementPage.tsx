import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { CreateRestaurantForm } from "../../components/CreateRestaurantForm";
import { UpdateRestaurantForm } from "../../components/UpdateRestaurantForm";
import { StaffFulfillmentPanel } from "./StaffFulfillmentPanel";
import type { RestaurantAccount } from "../../types/account";

export function RestaurantManagementPage() {
  const owner = useOutletContext<RestaurantAccount>();
  const [ownedRestaurantIds, setOwnedRestaurantIds] = useState(owner.owned_restaurant_ids);
  return (
    <main>
      <h1>Restaurant management</h1>
      <CreateRestaurantForm onCreated={(restaurant) => setOwnedRestaurantIds((ids) => [...ids, restaurant.id])} />
      <UpdateRestaurantForm ownedRestaurantIds={ownedRestaurantIds} />
      <StaffFulfillmentPanel />
    </main>
  );
}
