import { useMyProfile } from "../../hooks/useMyProfile";
import { AddressesCard } from "./components/AddressesCard";
import { DangerZoneCard } from "./components/DangerZoneCard";
import { ProfileDetailsCard } from "./components/ProfileDetailsCard";
import * as styles from "./ProfilePage.module.css";

export function ProfilePage() {
  const { state, setProfile } = useMyProfile();

  return (
    <main className={styles.page}>
      <h1 className={styles.title}>My account</h1>
      {state.status === "loading" && <p role="status">Loading your profile…</p>}
      {state.status === "not-a-customer" && <p role="alert" className={styles.alert}>Profiles are for customer accounts.</p>}
      {state.status === "error" && (
        <p role="alert" className={styles.alert}>Can't load your profile. Please refresh to try again.</p>
      )}
      {state.status === "loaded" && (
        <div className={styles.cards}>
          <ProfileDetailsCard profile={state.profile} onSaved={setProfile} />
          <AddressesCard
            addresses={state.profile.delivery_addresses}
            onChange={(delivery_addresses) => setProfile({ ...state.profile, delivery_addresses })}
          />
          <DangerZoneCard />
        </div>
      )}
    </main>
  );
}
