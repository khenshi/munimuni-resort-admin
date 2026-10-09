"use client";

import { ActionButton } from "./action-button";
import { ActionPill } from "./action-pill";

export function RecordActions({
  name,
  canUpdate,
  onDetails,
  onEdit,
  onStatus,
}: {
  name: string;
  canUpdate: boolean;
  onDetails: () => void;
  onEdit: () => void;
  onStatus: () => void;
}) {
  return (
    <ActionPill name={name}>
      <ActionButton action="details" onClick={onDetails}>
        Details
      </ActionButton>
      {canUpdate && (
        <>
          <ActionButton action="edit" onClick={onEdit}>
            Edit
          </ActionButton>
          <ActionButton action="status" onClick={onStatus}>
            Change status
          </ActionButton>
        </>
      )}
    </ActionPill>
  );
}
