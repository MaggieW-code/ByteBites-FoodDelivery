import { Link, Navigate, Outlet, useLocation, useOutletContext } from "react-router-dom";
import { useCurrentAccount } from "../hooks/useCurrentAccount";
import type { Account } from "../types/account";

// Guard route: child routes render only for a signed-in account; everyone else goes to /account
export function RequireSignIn() {
  const location = useLocation();
  const current = useCurrentAccount();

  if (current.status === "loading") return <p role="status">Checking your sign-in…</p>;
  if (current.status === "error") return <p role="alert">Can't reach ByteBites right now. Please refresh to try again.</p>;
  if (current.status === "signed-out") return <Navigate to="/account" replace state={{ from: location.pathname }} />;
  return <Outlet context={current.account} />;
}

export function RequireRole({ role }: { role: Account["role"] }) {
  const account = useOutletContext<Account>();
  if (account.role === role) return <Outlet context={account} />;
  return (
    <main>
      <p role="alert">Your account does not have access to this page.</p>
      <Link to="/">Back to home</Link>
    </main>
  );
}
