import { Link, useOutletContext } from "react-router-dom";
import type { Account } from "../types/account";

export function Landing() {
  const { role } = useOutletContext<Account>();
  return (
    <main>
      <h2>Welcome to ByteBites</h2>
      <p>What would you like to do?</p>
      <section aria-label="Discover restaurants">
        <h3>Discover restaurants</h3>
        <Link to="/restaurants">Discover restaurants</Link>
      </section>
      {role === "restaurant_owner" && <Link to="/manage/restaurants">Manage restaurants</Link>}
      {role === "reporting" && <Link to="/reports">Order reports</Link>}
    </main>
  );
}
