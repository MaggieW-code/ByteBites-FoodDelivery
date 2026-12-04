import { BrowserRouter, Link, Route, Routes, useParams } from "react-router-dom";
import { GenericLayout } from "./layouts/generic_layout/GenericLayout";
import { Discover } from "./pages/DiscoverView";
import { Landing } from "./pages/LandingView";
import { Account } from "./pages/AccountView";
import { Profile } from "./pages/ProfileView";
import { RequireRole, RequireSignIn } from "./routes/RequireSignIn";
import { ReportsPage } from "./pages/ReportsPage/ReportsPage";
import { RestaurantDetails } from "./pages/RestaurantDetailsView";
import { RestaurantManagementPage } from "./pages/RestaurantManagementPage/RestaurantManagementPage";

function RestaurantDetailsRoute() {
  const { restaurantId } = useParams();
  return <RestaurantDetails key={restaurantId} restaurantId={restaurantId!} />;
}

export default function App() {
  return (
    <BrowserRouter>
      <GenericLayout>
        <Routes>
          <Route path="/account" element={<Account />} />
          <Route element={<RequireSignIn />}>
            <Route path="/" element={<Landing />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/restaurants" element={<Discover />} />
            <Route path="/restaurants/:restaurantId" element={<RestaurantDetailsRoute />} />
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
