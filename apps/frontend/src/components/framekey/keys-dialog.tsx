import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveKeys, type KeysStatus } from "@/lib/keys";

interface KeysDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  keys: KeysStatus | null;
  onKeysChange: (keys: KeysStatus) => void;
}

/** The bring-your-own-API-keys dialog shared by the flow pages. */
export function KeysDialog({ open, onOpenChange, keys, onKeysChange }: KeysDialogProps) {
  const [openrouterDraft, setOpenrouterDraft] = useState("");
  const [falDraft, setFalDraft] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit() {
    setSaving(true);
    try {
      const next = await saveKeys({
        ...(openrouterDraft.trim() !== "" ? { openrouterKey: openrouterDraft.trim() } : {}),
        ...(falDraft.trim() !== "" ? { falKey: falDraft.trim() } : {}),
      });
      onKeysChange(next);
      setOpenrouterDraft("");
      setFalDraft("");
      onOpenChange(false);
      toast.success("API keys saved");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function clearKey(kind: "openrouterKey" | "falKey") {
    setSaving(true);
    try {
      onKeysChange(await saveKeys({ [kind]: "" }));
      toast.success("Back to the app default key");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>Your API keys</DialogTitle>
          <DialogDescription>
            Generation runs on the app's built-in keys by default. Add your
            own to bill usage to your accounts instead. Keys are stored on
            your FrameKey server and never shown again in full.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-[13px]">OpenRouter key (copywriting)</Label>
              {keys?.openrouter.custom && (
                <button
                  type="button"
                  className="text-[12px] text-ink-muted underline-offset-2 hover:underline"
                  onClick={() => clearKey("openrouterKey")}
                  disabled={saving}
                >
                  use app default
                </button>
              )}
            </div>
            <Input
              type="password"
              value={openrouterDraft}
              onChange={(e) => setOpenrouterDraft(e.target.value)}
              placeholder={
                keys?.openrouter.custom
                  ? `current ····${keys.openrouter.last4} — type to replace`
                  : "sk-or-…"
              }
              className="bg-surface"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-[13px]">fal key (photo editing)</Label>
              {keys?.fal.custom && (
                <button
                  type="button"
                  className="text-[12px] text-ink-muted underline-offset-2 hover:underline"
                  onClick={() => clearKey("falKey")}
                  disabled={saving}
                >
                  use app default
                </button>
              )}
            </div>
            <Input
              type="password"
              value={falDraft}
              onChange={(e) => setFalDraft(e.target.value)}
              placeholder={
                keys?.fal.custom
                  ? `current ····${keys.fal.last4} — type to replace`
                  : "key id:secret"
              }
              className="bg-surface"
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            onClick={submit}
            disabled={
              saving ||
              (openrouterDraft.trim() === "" && falDraft.trim() === "")
            }
          >
            {saving ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : null}
            Save keys
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
