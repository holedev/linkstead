import { useState } from "react";
import { Button, ConfirmDialog, ErrorText } from "@/components/app";
import { api } from "../api";
import { text } from "../i18n";
import { messageOf } from "../messages";

const t = text().adminLink;

type Exemptable = {
  code: string;
  name: string;
  target: string;
  /** Since when the Safety Check has found the Target listed, or null. */
  unsafeSince: string | null;
  /** Whether a Safety Exemption holds for the Target now. */
  exempt: boolean;
};

/**
 * Gives a Safety Exemption, or withdraws it, after a confirmation that names the Target (ADR-0010).
 * Offered only where there is something to do: an exemption to withdraw, or a listed Target. A
 * System Administrator's control: the server refuses anyone else.
 */
const ExemptionButton = ({ link, onChanged }: { link: Exemptable; onChanged: () => void }) => {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!(link.exempt || link.unsafeSince)) {
    return null;
  }

  const confirm = async () => {
    setBusy(true);
    setError("");
    try {
      await api.adminSetExemption(link.code, !link.exempt, link.target);
      setConfirming(false);
      onChanged();
    } catch (failure) {
      setError(messageOf(failure));
      setConfirming(false);
    }
    setBusy(false);
  };

  return (
    <>
      <Button disabled={busy} onClick={() => setConfirming(true)} variant={link.exempt ? "plain" : "danger"}>
        {link.exempt ? t.unexempt : t.exempt}
      </Button>
      <ErrorText>{error}</ErrorText>
      <ConfirmDialog
        busy={busy}
        confirmLabel={link.exempt ? t.unexempt : t.exempt}
        onCancel={() => setConfirming(false)}
        onConfirm={confirm}
        open={confirming}
        title={link.exempt ? t.unexemptTitle(link.name) : t.exemptTitle(link.name)}
        tone={link.exempt ? "primary" : "danger"}
      >
        {link.exempt ? t.unexemptBody(`${window.location.origin}/${link.code}`) : t.exemptBody(link.target)}
      </ConfirmDialog>
    </>
  );
};

export { ExemptionButton };
