/** Pure helpers for gated face changes (used by face edits, backup restore and Clear data). */
import type { FieldChange } from '@/services/updateGate/types';
import { AVATAR_SLOTS, avatarUri, type AvatarImage, type AvatarSet, type AvatarSlot } from './image';

export type AvatarChanges = Partial<Record<AvatarSlot, AvatarImage | null>>;

export const AVATAR_SLOT_LABELS: Record<AvatarSlot, string> = {
  primary: 'Main face',
  enthusiastic: 'Mood › Enthusiastic',
  playful: 'Mood › Playful',
  serious: 'Mood › Serious',
  concerned: 'Mood › Concerned',
  sad: 'Mood › Sad',
};

export function describeImage(image: AvatarImage | undefined | null) {
  return image ? `Photo ${image.width}×${image.height}, ${Math.max(1, Math.round(image.bytes / 1024))} KB` : '';
}

/** Rows with before/after thumbnails, plus only the slots that actually change. */
export function avatarChangeRows(current: AvatarSet, changes: AvatarChanges): { rows: FieldChange[]; effective: AvatarChanges } {
  const rows: FieldChange[] = [];
  const effective: AvatarChanges = {};
  for (const slot of AVATAR_SLOTS) {
    if (!(slot in changes)) continue;
    const before = current[slot];
    const after = changes[slot] ?? null;
    if ((before?.hash ?? null) === (after?.hash ?? null)) continue;
    effective[slot] = after;
    rows.push({
      path: `appearance.${slot}`,
      label: AVATAR_SLOT_LABELS[slot],
      kind: !before ? 'added' : !after ? 'removed' : 'changed',
      before: describeImage(before),
      after: describeImage(after),
      beforeMedia: before ? { kind: 'image', uri: avatarUri(before), hash: before.hash } : undefined,
      afterMedia: after ? { kind: 'image', uri: avatarUri(after), hash: after.hash } : undefined,
    });
  }
  return { rows, effective };
}

/** Make the face set exactly `target` (slots missing from target are removed). */
export function replaceAllAvatars(target: AvatarSet): AvatarChanges {
  const changes: AvatarChanges = {};
  for (const slot of AVATAR_SLOTS) changes[slot] = target[slot] ?? null;
  return changes;
}

/** Remove every face and mood photo. */
export function removeAllAvatars(): AvatarChanges {
  return replaceAllAvatars({});
}
