import { profileGenders, validBirthdate } from "../design/form-values";

type OnboardingProfile = {
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  birthdate?: string | null;
  gender?: string | null;
  isAdmin?: boolean;
  isRider?: boolean;
  riderApplicationStatus?: string;
};

export function needsProfileOnboarding(user: OnboardingProfile | null | undefined) {
  // Administrators and riders use their own account/application flows.
  if (!user || user.isAdmin || user.isRider || user.riderApplicationStatus) return false;
  return !(
    (user.name?.trim().length || 0) >= 2 &&
    /^\S+@\S+\.\S+$/.test(user.email?.trim() || "") &&
    /^\+?[0-9][0-9\s()-]{8,19}$/.test(user.phone?.trim() || "") &&
    validBirthdate(user.birthdate?.slice(0, 10) || "") &&
    profileGenders.some(gender => gender === user.gender)
  );
}
