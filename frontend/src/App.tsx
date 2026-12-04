import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import { GenericLayout } from "./layouts/generic_layout/GenericLayout";
import { DiscoverPage } from "./pages/DiscoverPage/DiscoverPage";
import { AccountPage } from "./pages/AccountPage/AccountPage";
import { ProfilePage } from "./pages/ProfilePage/ProfilePage";
import { RequireSignIn } from "./routes/RequireSignIn";
import { RestaurantPage } from "./pages/RestaurantPage/RestaurantPage";
import { CreateRestaurantForm } from "./components/CreateRestaurantForm";
import { UpdateRestaurantForm } from "./components/UpdateRestaurantForm";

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
            <Route path="/manage/restaurants" element={
              <main style={{ maxWidth: "700px", margin: "40px auto", padding: "20px" }}>
                <h1>Restaurant Management</h1>

                <div style={{ marginBottom: "40px" }}>
                  <CreateRestaurantForm />
                </div>

                <div>
                  <UpdateRestaurantForm />
                </div>
              </main>
            } />
            <Route path="*" element={
              <main><h2>Page not found</h2><Link to="/">Back to home</Link></main>
            } />
          </Route>
        </Routes>
      </GenericLayout>
    </BrowserRouter>
  );
}