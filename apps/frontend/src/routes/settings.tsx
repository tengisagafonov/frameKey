
import { useNavigate } from "react-router";
import { Link } from "react-router";
import { toast } from "sonner";
import { AppHeader } from "@/components/framekey/app-header";
import { BillingPanel } from "@/components/framekey/billing-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useFrameKey } from "@/lib/store";

export default function SettingsPage() {
  const navigate = useNavigate();
  const brandKit = useFrameKey((s) => s.brandKit);
  const update = useFrameKey((s) => s.updateBrandKit);
  const resetDemo = useFrameKey((s) => s.resetDemo);

  return (
    <>
      <AppHeader />

      <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-[760px]">
          <h1 className="fk-page-title">Settings</h1>

          <div className="mt-8 space-y-6">
            <section className="rounded-lg border border-hairline bg-surface p-5">
              <h2 className="fk-section-title text-[20px]">Account</h2>
              <div className="mt-4 grid gap-5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-[13px]">Name</Label>
                  <Input
                    value={brandKit.agentName}
                    onChange={(e) => update({ agentName: e.target.value })}
                    className="bg-surface"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[13px]">Email</Label>
                  <Input
                    value={brandKit.email}
                    onChange={(e) => update({ email: e.target.value })}
                    className="bg-surface"
                  />
                </div>
              </div>
            </section>

            <BillingPanel />

            <section className="rounded-lg border border-hairline bg-surface p-5">
              <h2 className="fk-section-title text-[20px]">Defaults</h2>
              <div className="mt-4 space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-[13px]">Default language</Label>
                  <Select defaultValue="English (UK)">
                    <SelectTrigger className="w-full bg-surface" size="sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["English (UK)", "English (US)", "German", "French"].map(
                        (l) => (
                          <SelectItem key={l} value={l}>
                            {l}
                          </SelectItem>
                        ),
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <label className="flex items-center justify-between gap-4 border-t border-hairline pt-4">
                  <span>
                    <span className="block text-[14px]">
                      Label edited photographs
                    </span>
                    <span className="mt-0.5 block text-[12px] leading-relaxed text-ink-muted">
                      Adds “AI-edited image” or “Virtually staged” to any photo
                      where objects were removed or a room was staged. Light
                      exposure and perspective work is never labelled.
                    </span>
                  </span>
                  <Switch defaultChecked disabled />
                </label>

                <label className="flex items-center justify-between gap-4 border-t border-hairline pt-4">
                  <span>
                    <span className="block text-[14px]">Keep originals</span>
                    <span className="mt-0.5 block text-[12px] leading-relaxed text-ink-muted">
                      Every uploaded file is retained alongside its processed
                      version and can be exported at any time.
                    </span>
                  </span>
                  <Switch defaultChecked disabled />
                </label>
              </div>
            </section>

            <section className="rounded-lg border border-hairline bg-surface p-5">
              <h2 className="fk-section-title text-[20px]">Sample data</h2>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-muted">
                Your projects are stored in your account. Loading the sample
                properties replaces everything currently in it with the six
                demo listings.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    resetDemo();
                    toast.success("Sample properties loaded");
                    navigate("/projects");
                  }}
                >
                  Load the sample properties
                </Button>
                <Button variant="ghost" asChild>
                  <Link to="/kitchen-sink">Open component gallery</Link>
                </Button>
              </div>
            </section>

            {/*
              Colophon. The Jean-Luc licence asks for this credit wherever
              design is credited, so it lives in the product rather than only
              in a comment in the stylesheet.
            */}
            <section className="rounded-lg border border-hairline bg-surface p-5">
              <h2 className="fk-section-title text-[20px]">Colophon</h2>
              <dl className="mt-4 space-y-3 text-[13px]">
                <div>
                  <dt className="fk-overline">Display typeface</dt>
                  <dd className="mt-1 leading-relaxed text-ink-muted">
                    Jean-Luc by Atelier Carvalho Bernau,{" "}
                    <a
                      href="http://carvalho-bernau.com"
                      target="_blank"
                      rel="noreferrer noopener"
                      className="text-ink underline underline-offset-4"
                    >
                      carvalho-bernau.com
                    </a>
                    . A caps-only display face made for the 80th birthday of
                    Jean-Luc Godard and available free of charge. Used here for
                    headings only.
                  </dd>
                </div>
                <div>
                  <dt className="fk-overline">Interface typeface</dt>
                  <dd className="mt-1 text-ink-muted">Geist by Vercel.</dd>
                </div>
                <div>
                  <dt className="fk-overline">Photography</dt>
                  <dd className="mt-1 text-ink-muted">
                    Sample property photographs from Pexels, used for
                    demonstration only.
                  </dd>
                </div>
              </dl>
            </section>
          </div>
        </div>
      </main>
    </>
  );
}
