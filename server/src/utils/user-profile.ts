import { addressSelect } from '../validators/address.validator';

// Keep every profile response consistent, and never return password hashes.
export const userProfileSelect = {
  id: true, name: true, email: true, phone: true, birthdate: true,
  gender: true, zone: true, street: true, barangay: true, building: true,
  ...addressSelect, isShopOwner: true, isAdmin: true, isRider: true, createdAt: true, updatedAt: true,
  photo: { select: { updatedAt: true } },
  customerReference: true, adminReference: true,
  riderProfile: { select: { applicationStatus: true, reviewReason: true, riderReference: true } },
} as const;

export function withUserPhoto<T extends { id: number; photo?: { updatedAt: Date } | null; riderProfile?: { applicationStatus?: string; reviewReason?: string | null; riderReference?: string } | null }>(user: T) {
  const { photo, riderProfile, ...details } = user;
  return { ...details, riderApplicationStatus: riderProfile?.applicationStatus, riderReviewReason: riderProfile?.reviewReason, riderReference: riderProfile?.riderReference, photoUrl: photo ? `/api/users/${user.id}/photo?v=${photo.updatedAt.getTime()}` : null };
}
