import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useEffect, type ReactNode } from "react";
import { signOut } from "../../api/accounts";
import { SESSION_EXPIRED_EVENT } from "../../api/client";
import { Badge } from "../../components/Badge";
import { CartProvider, useCart } from "../../hooks/useCart";
import { useAccessToken, useCurrentAccount } from "../../hooks/useCurrentAccount";
import { joinClassNames } from "../../lib/joinClassNames";
import * as styles from "./GenericLayout.module.css";

type GenericLayoutProps = {
    children: ReactNode;
};

function CartLink({ className }: { className: (state: { isActive: boolean }) => string }) {
    const { hasLoadedCart, itemCount } = useCart();
    return (
        <NavLink to="/cart" className={className}>
            <svg className={styles.cartIcon} aria-hidden="true" viewBox="0 0 24 24">
                <path d="M2 3h3l3 13h11l3-9H6" />
                <circle cx="9" cy="21" r="1" />
                <circle cx="18" cy="21" r="1" />
            </svg>
            {hasLoadedCart ? <Badge tone="primary">Cart ({itemCount})</Badge> : "Cart"}
        </NavLink>
    );
}

export function GenericLayout({children}: GenericLayoutProps) {
    const location = useLocation();
    const navigate = useNavigate();
    const token = useAccessToken();
    const isSignedIn = token !== null;
    const current = useCurrentAccount();
    const isRestaurantOwner = current.status === "signed-in" && current.account.role === "restaurant_owner";
    const isAdmin = current.status === "signed-in" && current.account.role === "admin";
    const isCustomer = current.status === "signed-in" && current.account.role === "customer";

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
        <CartProvider token={isCustomer ? token : null}>
            <div>
                <header className={styles.header}>
                    <div className={styles.bar}>
                        <span className={styles.logo}>
                            Byte<span className={styles.logoAccent}>Bites</span>
                        </span>
                        {isSignedIn && (
                            <nav aria-label="Main navigation" className={styles.nav}>
                                <NavLink to="/restaurants" className={navLinkClass}>Discover</NavLink>
                                {isCustomer && <NavLink to="/orders" className={navLinkClass}>My Orders</NavLink>}
                                <NavLink to="/profile" className={navLinkClass}>Account</NavLink>
                                {isCustomer && <CartLink className={navLinkClass} />}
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
        </CartProvider>
    );
}
