"use client";

import { toast } from "sonner";
import { AppHeader } from "@/components/framekey/app-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { coverPhoto, useFrameKey } from "@/lib/store";
import { useHydrated } from "@/lib/store/hooks";
import { formatProjectPrice } from "@/lib/format";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[13px]">{label}</Label>
      {children}
    </div>
  );
}

export default function BrandKitPage() {
  const hydrated = useHydrated();
  const state = useFrameKey();
  const brandKit = state.brandKit;
  const update = useFrameKey((s) => s.updateBrandKit);

  // Previews are shown against a real property rather than a placeholder, so
  // the effect of a brand change is visible in context.
  const sample = state.projects.find((p) => p.status !== "archived");
  const cover = sample ? coverPhoto(state, sample.id) : undefined;

  return (
    <>
      <AppHeader />

      <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-[1100px]">
          <h1 className="fk-page-title">Brand Kit</h1>
          <p className="mt-1.5 text-[14px] text-ink-muted">
            Applied to every asset FrameKey generates.
          </p>

          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="space-y-6">
              <section className="rounded-lg border border-hairline bg-surface p-5">
                <h2 className="fk-section-title text-[20px]">Company</h2>
                <div className="mt-4 grid gap-5 sm:grid-cols-2">
                  <Field label="Company name">
                    <Input
                      value={brandKit.companyName}
                      onChange={(e) =>
                        update({ companyName: e.target.value })
                      }
                      className="bg-surface"
                    />
                  </Field>
                  <Field label="Logo (text mark)">
                    <Input
                      value={brandKit.logoText}
                      onChange={(e) => update({ logoText: e.target.value })}
                      className="bg-surface"
                    />
                  </Field>
                  <Field label="Website">
                    <Input
                      value={brandKit.website}
                      onChange={(e) => update({ website: e.target.value })}
                      className="bg-surface"
                    />
                  </Field>
                  <Field label="Phone">
                    <Input
                      value={brandKit.phone}
                      onChange={(e) => update({ phone: e.target.value })}
                      className="bg-surface"
                    />
                  </Field>
                  <Field label="Email">
                    <Input
                      value={brandKit.email}
                      onChange={(e) => update({ email: e.target.value })}
                      className="bg-surface"
                    />
                  </Field>
                  <Field label="Font preference">
                    <Input
                      value={brandKit.fontPreference}
                      onChange={(e) =>
                        update({ fontPreference: e.target.value })
                      }
                      className="bg-surface"
                    />
                  </Field>
                </div>
              </section>

              <section className="rounded-lg border border-hairline bg-surface p-5">
                <h2 className="fk-section-title text-[20px]">Colours</h2>
                <div className="mt-4 grid gap-5 sm:grid-cols-2">
                  <Field label="Primary colour">
                    <div className="flex gap-2">
                      <input
                        type="color"
                        value={brandKit.primaryColor}
                        onChange={(e) =>
                          update({ primaryColor: e.target.value })
                        }
                        className="h-9 w-12 cursor-pointer rounded-md border border-hairline bg-surface"
                        aria-label="Primary colour"
                      />
                      <Input
                        value={brandKit.primaryColor}
                        onChange={(e) =>
                          update({ primaryColor: e.target.value })
                        }
                        className="bg-surface"
                      />
                    </div>
                  </Field>
                  <Field label="Secondary colour">
                    <div className="flex gap-2">
                      <input
                        type="color"
                        value={brandKit.secondaryColor}
                        onChange={(e) =>
                          update({ secondaryColor: e.target.value })
                        }
                        className="h-9 w-12 cursor-pointer rounded-md border border-hairline bg-surface"
                        aria-label="Secondary colour"
                      />
                      <Input
                        value={brandKit.secondaryColor}
                        onChange={(e) =>
                          update({ secondaryColor: e.target.value })
                        }
                        className="bg-surface"
                      />
                    </div>
                  </Field>
                </div>
              </section>

              <section className="rounded-lg border border-hairline bg-surface p-5">
                <h2 className="fk-section-title text-[20px]">Agent</h2>
                <div className="mt-4 grid gap-5 sm:grid-cols-2">
                  <Field label="Agent name">
                    <Input
                      value={brandKit.agentName}
                      onChange={(e) => update({ agentName: e.target.value })}
                      className="bg-surface"
                    />
                  </Field>
                  <Field label="Agent initials">
                    <Input
                      value={brandKit.agentInitials}
                      onChange={(e) =>
                        update({ agentInitials: e.target.value })
                      }
                      className="bg-surface"
                    />
                  </Field>
                </div>

                <div className="mt-5">
                  <Field label="Legal disclaimer">
                    <Textarea
                      rows={4}
                      value={brandKit.legalDisclaimer}
                      onChange={(e) =>
                        update({ legalDisclaimer: e.target.value })
                      }
                      className="bg-surface text-[13px]"
                    />
                  </Field>
                </div>
              </section>

              <Button onClick={() => toast.success("Brand Kit saved")}>
                Save Brand Kit
              </Button>
            </div>

            <aside className="space-y-5">
              <h2 className="fk-section-title text-[20px]">Preview</h2>

              {!hydrated || !sample ? (
                <p className="text-[14px] text-ink-muted">
                  Previews appear once you have a property.
                </p>
              ) : (
                <>
                  {/* Social post */}
                  <div className="overflow-hidden rounded-lg border border-hairline bg-surface">
                    <div className="relative aspect-4/5 bg-sunken">
                      {cover && (
                        <img
                          src={cover.enhancedUrl ?? cover.originalUrl}
                          alt=""
                          className="fk-enhanced size-full object-cover"
                        />
                      )}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-graphite/90 to-transparent p-4">
                        <span className="fk-display block text-[17px] leading-tight text-white">
                          {sample.name}
                        </span>
                        <span className="mt-1 block text-[12px] text-white/80">
                          {formatProjectPrice(sample)}
                        </span>
                      </div>
                      <span
                        className="absolute top-3 right-3 flex size-8 items-center justify-center rounded-sm text-[11px] font-medium text-white"
                        style={{ background: brandKit.primaryColor }}
                      >
                        {brandKit.logoText}
                      </span>
                    </div>
                    <p className="px-3 py-2 text-[12px] text-ink-muted">
                      Social post
                    </p>
                  </div>

                  {/* Brochure cover */}
                  <div className="overflow-hidden rounded-lg border border-hairline bg-surface">
                    <div className="aspect-[210/297]">
                      <div className="flex size-full flex-col">
                        <div className="flex-1 bg-sunken">
                          {cover && (
                            <img
                              src={cover.enhancedUrl ?? cover.originalUrl}
                              alt=""
                              className="fk-enhanced size-full object-cover"
                            />
                          )}
                        </div>
                        <div className="p-4">
                          <span className="fk-display block text-[15px] leading-tight">
                            {sample.name}
                          </span>
                          <span className="mt-1 block text-[11px] text-ink-muted">
                            {brandKit.companyName} · {brandKit.phone}
                          </span>
                        </div>
                      </div>
                    </div>
                    <p className="px-3 py-2 text-[12px] text-ink-muted">
                      Brochure cover
                    </p>
                  </div>

                  {/* Listing card */}
                  <div className="overflow-hidden rounded-lg border border-hairline bg-surface">
                    <div className="flex gap-3 p-3">
                      <div className="size-16 shrink-0 overflow-hidden rounded-sm bg-sunken">
                        {cover && (
                          <img
                            src={cover.enhancedUrl ?? cover.originalUrl}
                            alt=""
                            className="fk-enhanced size-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="fk-card-title block truncate">
                          {sample.name}
                        </span>
                        <span className="mt-0.5 block truncate text-[12px] text-ink-muted">
                          {sample.address}
                        </span>
                        <span
                          className="mt-1.5 inline-block rounded-sm px-1.5 py-0.5 text-[11px] font-medium"
                          style={{
                            background: brandKit.secondaryColor,
                            color: brandKit.primaryColor,
                          }}
                        >
                          {formatProjectPrice(sample)}
                        </span>
                      </div>
                    </div>
                    <p className="px-3 pb-2 text-[12px] text-ink-muted">
                      Listing card
                    </p>
                  </div>
                </>
              )}
            </aside>
          </div>
        </div>
      </main>
    </>
  );
}
