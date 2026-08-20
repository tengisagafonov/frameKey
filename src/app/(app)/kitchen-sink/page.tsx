"use client";

import { useState } from "react";
import { Download, Home, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { AppHeader } from "@/components/framekey/app-header";
import { AssetCard } from "@/components/framekey/asset-card";
import { CampaignChecklist } from "@/components/framekey/campaign-checklist";
import { EmptyState } from "@/components/framekey/empty-state";
import { GenerationStatus } from "@/components/framekey/generation-status";
import { Stepper } from "@/components/framekey/stepper";
import {
  AssetStatusBadge,
  StatusBadge,
} from "@/components/framekey/status-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { computeProgress } from "@/lib/generation/stages";
import {
  PROJECT_STATUS_LABELS,
  type AssetStatus,
  type ProjectStatus,
} from "@/lib/types";

/**
 * A gallery of every component in every state.
 *
 * This is the surface to review when the design direction changes: if a token
 * or a component needs to move, it can be judged here before touching screens.
 */
export default function KitchenSinkPage() {
  const [step, setStep] = useState(1);

  // Frozen at mount so the gallery shows a stable mid-run state rather than
  // one that drifts every time the page happens to re-render.
  const [now] = useState(() => Date.now());
  const runningProgress = computeProgress(
    { id: "x", projectId: "x", startedAt: new Date(now - 22_000).toISOString() },
    now,
  );

  return (
    <>
      <AppHeader />

      <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-[1100px] space-y-12">
          <header>
            <h1 className="fk-page-title">Component gallery</h1>
            <p className="mt-1.5 text-[14px] text-ink-muted">
              Every state of every component, on the current tokens.
            </p>
          </header>

          <Section title="Typography">
            <div className="space-y-4">
              <div>
                <p className="fk-overline mb-1">Page title — Jean-Luc 36px</p>
                <p className="fk-page-title">Every property, one campaign</p>
              </div>
              <div>
                <p className="fk-overline mb-1">Section title — Jean-Luc 24px</p>
                <p className="fk-section-title">Generated assets</p>
              </div>
              <div>
                <p className="fk-overline mb-1">Card title — Jean-Luc 17px</p>
                <p className="fk-card-title">14 Wren Street</p>
              </div>
              <div>
                <p className="fk-overline mb-1">Body — Geist 15px</p>
                <p className="max-w-prose">
                  A three-bedroom Victorian townhouse arranged over four floors,
                  with a full-width renovated kitchen opening onto a
                  south-facing garden.
                </p>
              </div>
              <div>
                <p className="fk-overline mb-1">Label — Geist 13px</p>
                <p className="text-[13px]">Property details</p>
              </div>
              <Alert>
                <AlertTitle>Jean-Luc has no lowercase</AlertTitle>
                <AlertDescription>
                  Display styles uppercase their text in CSS. The face also
                  draws a dot on the capital I — that is the typeface, not a
                  bug, and it cannot be changed under its licence.
                </AlertDescription>
              </Alert>
            </div>
          </Section>

          <Section title="Colour">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {[
                ["Canvas", "bg-canvas"],
                ["Surface", "bg-surface"],
                ["Sunken", "bg-sunken"],
                ["Graphite", "bg-graphite"],
                ["Lime", "bg-lime"],
                ["Ink", "bg-ink"],
                ["Success", "bg-success"],
                ["Warning", "bg-warning"],
                ["Danger", "bg-danger"],
                ["Info", "bg-info"],
              ].map(([name, cls]) => (
                <div key={name}>
                  <div
                    className={`h-16 rounded-md border border-hairline ${cls}`}
                  />
                  <p className="mt-1.5 text-[12px] text-ink-muted">{name}</p>
                </div>
              ))}
            </div>
          </Section>

          <Section title="Buttons">
            <div className="flex flex-wrap items-center gap-3">
              <Button>Primary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">Destructive</Button>
              <Button disabled>Disabled</Button>
              <Button disabled>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Loading
              </Button>
              <Button size="sm">Small</Button>
              <Button size="icon" aria-label="Add">
                <Plus className="size-4" />
              </Button>
            </div>
          </Section>

          <Section title="Form controls">
            <div className="grid max-w-xl gap-5">
              <div className="space-y-1.5">
                <Label className="text-[13px]">Input</Label>
                <Input placeholder="14 Wren Street" className="bg-surface" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px]">Input — error</Label>
                <Input
                  aria-invalid
                  defaultValue=""
                  className="bg-surface"
                />
                <p className="text-[12px] text-danger">
                  Give the property a name
                </p>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px]">Input — disabled</Label>
                <Input disabled defaultValue="Locked" className="bg-surface" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px]">Textarea</Label>
                <Textarea rows={3} className="bg-surface" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px]">Select</Label>
                <Select defaultValue="townhouse">
                  <SelectTrigger className="w-full bg-surface">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="house">House</SelectItem>
                    <SelectItem value="townhouse">Townhouse</SelectItem>
                    <SelectItem value="flat">Flat</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-wrap items-center gap-6">
                <label className="flex items-center gap-2.5 text-[14px]">
                  <Checkbox defaultChecked /> Checked
                </label>
                <label className="flex items-center gap-2.5 text-[14px]">
                  <Checkbox /> Unchecked
                </label>
                <label className="flex items-center gap-2.5 text-[14px] opacity-50">
                  <Checkbox disabled /> Disabled
                </label>
                <label className="flex items-center gap-2.5 text-[14px]">
                  <Switch defaultChecked /> Switch
                </label>
              </div>
            </div>
          </Section>

          <Section title="Status badges">
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {(Object.keys(PROJECT_STATUS_LABELS) as ProjectStatus[]).map(
                  (s) => (
                    <StatusBadge key={s} status={s} />
                  ),
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {(
                  ["waiting", "processing", "complete", "failed"] as AssetStatus[]
                ).map((s) => (
                  <AssetStatusBadge key={s} status={s} />
                ))}
              </div>
            </div>
          </Section>

          <Section title="Progress">
            <div className="max-w-md space-y-4">
              <Progress value={0} />
              <Progress value={38} />
              <Progress value={100} />
            </div>
          </Section>

          <Section title="Stepper">
            <div className="space-y-4">
              <Stepper
                steps={[
                  { key: "a", label: "Property details" },
                  { key: "b", label: "Upload media" },
                  { key: "c", label: "Select outputs" },
                  { key: "d", label: "Style and brand" },
                ]}
                current={step}
                onStepClick={setStep}
              />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                >
                  Back
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setStep((s) => Math.min(3, s + 1))}
                >
                  Forward
                </Button>
              </div>
            </div>
          </Section>

          <Section title="Generation status">
            <GenerationStatus progress={runningProgress} />
          </Section>

          <Section title="Campaign checklist">
            <div className="max-w-md rounded-lg border border-hairline bg-surface p-4">
              <CampaignChecklist
                items={[
                  {
                    key: "1",
                    label: "Property details added",
                    status: "complete",
                  },
                  {
                    key: "2",
                    label: "Photos uploaded",
                    status: "complete",
                    detail: "10 photos",
                  },
                  {
                    key: "3",
                    label: "Copy generated",
                    status: "processing",
                  },
                  {
                    key: "4",
                    label: "Social assets generated",
                    status: "failed",
                    detail: "1 could not be generated",
                  },
                  { key: "5", label: "Brochure generated", status: "waiting" },
                ]}
              />
            </div>
          </Section>

          <Section title="Asset cards">
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <AssetCard
                title="Photos"
                icon={Home}
                count={10}
                countLabel="photos · 9 enhanced"
                status="complete"
                previewSrcs={[
                  "/mock/p106399.jpg",
                  "/mock/p1080721.jpg",
                  "/mock/p1571460.jpg",
                ]}
                href="/kitchen-sink"
              />
              <AssetCard
                title="Listing copy"
                icon={Download}
                count={7}
                countLabel="pieces of copy"
                status="processing"
                href="/kitchen-sink"
              />
              <AssetCard
                title="Social"
                icon={Download}
                count={4}
                countLabel="assets · 1 failed"
                status="failed"
                href="/kitchen-sink"
              />
              <AssetCard
                title="Brochure"
                icon={Download}
                count={0}
                countLabel="pages"
                status="waiting"
                href="/kitchen-sink"
              />
            </div>
          </Section>

          <Section title="Alerts">
            <div className="space-y-3">
              <Alert>
                <AlertTitle>
                  Add at least 5 photos to create a complete campaign.
                </AlertTitle>
                <AlertDescription>
                  You have 3. FrameKey can continue with fewer, but the carousel
                  and brochure will be thin.
                </AlertDescription>
              </Alert>
              <Alert>
                <AlertTitle>
                  This photo may be too small for high-quality output.
                </AlertTitle>
                <AlertDescription>
                  Keep it anyway, or replace it with a larger file.
                </AlertDescription>
              </Alert>
              <Alert variant="destructive">
                <AlertTitle>This asset could not be generated.</AlertTitle>
                <AlertDescription>
                  The source photo is 640 × 427, below the minimum for a 9:16
                  story.
                </AlertDescription>
              </Alert>
            </div>
          </Section>

          <Section title="Empty states">
            <div className="grid gap-5 lg:grid-cols-2">
              <EmptyState
                icon={Home}
                title="Create your first property campaign"
                description="Upload the property details and photos. FrameKey will generate the complete marketing package."
                action={<Button>Create property</Button>}
              />
              <EmptyState
                compact
                title="Nothing here"
                description="No properties match this filter."
                action={<Button variant="outline">Clear filters</Button>}
              />
            </div>
          </Section>

          <Section title="Toasts">
            <div className="flex flex-wrap gap-3">
              <Button
                variant="outline"
                onClick={() => toast.success("10 photos added")}
              >
                Success
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  toast.error("HEIC files cannot be previewed in this browser.")
                }
              >
                Error
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  toast.info("Download is simulated in this prototype.")
                }
              >
                Info
              </Button>
            </div>
          </Section>
        </div>
      </main>
    </>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="fk-section-title border-b border-hairline pb-3">
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}
