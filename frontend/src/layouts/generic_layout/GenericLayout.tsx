import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useEffect, type ReactNode } from "react";
import { signOut } from "../../api/accounts";
import { getAccessToken, SESSION_EXPIRED_EVENT } from "../../api/client";
import { useCurrentAccount } from "../../hooks/useCurrentAccount";
import { joinClassNames } from "../../lib/joinClassNames";
import * as styles from "./GenericLayout.module.css";

type GenericLayoutProps = {
    children: ReactNode;
};

export function GenericLayout({children}: GenericLayoutProps) {
    const location = useLocation(); // re-render on navigation so the sign-out button follows the saved token
    const navigate = useNavigate();
    const isSignedIn = getAccessToken() !== null;
    const current = useCurrentAccount();
    const isRestaurantOwner = current.status === "signed-in" && current.account.role === "restaurant_owner";
    const isAdmin = current.status === "signed-in" && current.account.role === "admin";

    // api/client.ts fires this when a signed-in request gets 401 (token expired or revoked)
    useEffect(() => {
        const backToSignIn = () => navigate("/account", { replace: true, state: { from: location.pathname } });
        window.addEventListener(SESSION_EXPIRED_EVENT, backToSignIn);
        return () => window.removeEventListener(SESSION_EXPIRED_EVENT, backToSignIn);
    }, [navigate, location.pathname]);

    const handleSignOut = async () => {
        await signOut();
        navigate("/account", { replace: true });
    };

    const navLinkClass = ({ isActive }: { isActive: boolean }) =>
        joinClassNames(styles.navLink, isActive && styles.active);

    return(
        <div>
            <header className={styles.header}>
                <div className={styles.bar}>
                    <span className={styles.logo}>
                        Byte<span className={styles.logoAccent}>Bites</span>
                    </span>
                    {isSignedIn && (
                        <nav aria-label="Main navigation" className={styles.nav}>
                            <NavLink to="/restaurants" className={navLinkClass}>Discover</NavLink>
                            <NavLink to="/profile" className={navLinkClass}>Account</NavLink>
                            {isRestaurantOwner && (
                                <NavLink to="/manage/restaurants" className={navLinkClass}>Manage</NavLink>
                            )}
                            {isAdmin && (
                                <NavLink to="/reports" className={navLinkClass}>Reports</NavLink>
                            )}
                        </nav>
                    )}
                    {isSignedIn && (
                        <div className={styles.user}>
                            {current.status === "signed-in" && (
                                <span className={styles.userName}>{current.account.full_name}</span>
                            )}
                            <button type="button" className={styles.signOut} onClick={handleSignOut}>Sign out</button>
                        </div>
                    )}
                </div>
            </header>
            {children}
        </div>
    );
}