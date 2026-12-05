import { CustomerOrderPage } from "./pages/CustomerOrderPage";
import { CustomerOrdersPage } from "./pages/CustomerOrdersPage";
import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import { GenericLayout } from "./layouts/generic_layout/GenericLayout";
import { DiscoverPage } from "./pages/DiscoverPage/DiscoverPage";
import { AccountPage } from "./pages/AccountPage/AccountPage";
import { ProfilePage } from "./pages/ProfilePage/ProfilePage";
import { RequireRole, RequireSignIn } from "./routes/RequireSignIn";
import { ReportsPage } from "./pages/ReportsPage/ReportsPage";
import { RestaurantPage } from "./pages/RestaurantPage/RestaurantPage";
import { RestaurantManagementPage } from "./pages/RestaurantManagementPage/RestaurantManagementPage";
import { CartPage } from "./pages/CartPage";
import { CheckoutPage } from "./pages/CheckoutPage";

export default function App() {
  return (
    <BrowserRouter>
      <GenericLayout>
        <Routes>
          <Route path="/account" element={<AccountPage />} />
          <Route element={<RequireSignIn />}>
            <Route path="/" element={<Navigate to="/restaurants" replace />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/restaurants" element={<DiscoverPage />} />
            <Route path="/restaurants/:restaurantId" element={<RestaurantPage />} />
            <Route element={<RequireRole role="customer" />}>
              <Route path="/cart" element={<CartPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/orders" element={<CustomerOrdersPage />} />
              <Route path="/orders/:orderId" element={<CustomerOrderPage />} />
              <Route path="/orders/:orderId/confirmation" element={<CustomerOrderPage isConfirmation />} />
            </Route>
            <Route element={<RequireRole role="admin" />}>
              <Route path="/reports" element={<ReportsPage />} />
            </Route>
            <Route element={<RequireRole role="restaurant_owner" />}>
              <Route path="/manage/restaurants" element={<RestaurantManagementPage />} />
            </Route>
            <Route path="*" element={
              <main><h2>Page not found</h2><Link to="/">Back to home</Link></main>
            } />
          </Route>
        </Routes>
      </GenericLayout>
    </BrowserRouter>
  );
}
