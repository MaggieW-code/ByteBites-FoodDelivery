import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { deactivateMyAccount } from "../../../api/accounts";
import { Button } from "../../../components/Button";
import { Card } from "../../../components/Card";
import { errorMessage } from "../profileFeedback";
import * as styles from "../ProfilePage.module.css";

/** Deactivate the account, after a confirm; then back to sign-in. */
export function DangerZoneCard() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  const handleDeactivate = async () => {
    if (!window.confirm("Deactivate your account? You will be signed out everywhere and can't sign in again.")) return;
    try {
      await deactivateMyAccount();
      navigate("/account", { replace: true });
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  return (
    <Card as="section" aria-labelledby="profile-danger-heading" className={`${styles.card} ${styles.danger}`}>
      <h2 id="profile-danger-heading" className={styles.cardTitle}>Danger zone</h2>
      <div>
        <Button variant="linkDanger" className={styles.dangerAction} onClick={handleDeactivate}>
          Deactivate my account
        </Button>
      </div>
      {error && <p role="alert" className={styles.alert}>{error}</p>}
    </Card>
  );
}
