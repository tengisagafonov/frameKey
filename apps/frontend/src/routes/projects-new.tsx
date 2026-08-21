import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ChevronDown, Sparkles } from "lucide-react";
import { AppHeader } from "@/components/framekey/app-header";
import { StepMedia } from "@/components/framekey/wizard/step-media";
import {
  detailsSchema,
  parseFeatures,
  type DetailsParsed,
  type DetailsValues,
} from "@/components/framekey/wizard/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { packageByKey } from "@/lib/packages";
import { useFrameKey, type DraftPhotoInput } from "@/lib/store";
import {
  LISTING_TYPE_LABELS,
  PROPERTY_TYPE_LABELS,
  type ListingType,
  type PropertyType,
} from "@/lib/types";

const EMPTY_DETAILS: DetailsValues = {
  name: "",
  address: "",
  propertyType: "house",
  listingType: "sale",
  price: 0,
  bedrooms: 0,
  bathrooms: 0,
  floorAreaSqFt: 0,
  keyFeatures: "",
  notes: "",
};

function Field({
  label,
  error,
  children,
  htmlFor,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor} className="text-[13px]">
        {label}
      </Label>
      {children}
      {error && <p className="text-[12px] text-danger">{error}</p>}
    </div>
  );
}

export default function NewPropertyPage() {
  const navigate = useNavigate();
  const createProject = useFrameKey((s) => s.createProject);
  const startGeneration = useFrameKey((s) => s.startGeneration);

  const [photos, setPhotos] = useState<DraftPhotoInput[]>([]);
  const [coverIndex, setCoverIndex] = useState(0);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const form = useForm<DetailsValues, unknown, DetailsParsed>({
    resolver: zodResolver(detailsSchema),
    defaultValues: EMPTY_DETAILS,
    mode: "onBlur",
  });

  const listingType = form.watch("listingType") as ListingType;
  const priceLabel =
    listingType === "rent"
      ? "Rent (£ per calendar month)"
      : listingType === "short-term"
        ? "Rate (£ per week)"
        : "Price (£)";

  async function generate(details: DetailsParsed) {
    // The cover the user picked has to come first, because the store treats
    // the first photo of a new project as its cover.
    const ordered = [
      ...photos.slice(coverIndex, coverIndex + 1),
      ...photos.filter((_, i) => i !== coverIndex),
    ];

    const id = await createProject(
      {
        name: details.name,
        address: details.address,
        propertyType: details.propertyType,
        listingType: details.listingType,
        price: details.price,
        bedrooms: details.bedrooms,
        bathrooms: details.bathrooms,
        floorAreaSqFt: details.floorAreaSqFt,
        keyFeatures: parseFeatures(details.keyFeatures),
        notes: details.notes,
        package: "recommended",
        outputs: packageByKey("recommended").outputs,
        settings: {},
      },
      ordered,
    );

    startGeneration(id);
    navigate(`/projects/${id}`);
  }

  return (
    <>
      <AppHeader />

      <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-4xl">
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 text-[13px] text-ink-muted hover:text-ink"
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            Properties
          </Link>

          <h1 className="fk-page-title mt-3">New property</h1>

          <form
            onSubmit={form.handleSubmit(generate)}
            className="mt-8 space-y-6"
          >
            <Field
              label="Property name"
              htmlFor="name"
              error={form.formState.errors.name?.message}
            >
              <Input
                id="name"
                placeholder="14 Wren Street"
                {...form.register("name")}
                className="bg-surface"
              />
            </Field>

            <Field
              label="Address or area"
              htmlFor="address"
              error={form.formState.errors.address?.message}
            >
              <Input
                id="address"
                placeholder="Wren Street, Bloomsbury, London WC1X"
                {...form.register("address")}
                className="bg-surface"
              />
            </Field>

            <button
              type="button"
              onClick={() => setDetailsOpen((o) => !o)}
              aria-expanded={detailsOpen}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-muted hover:text-ink"
            >
              <ChevronDown
                className={`size-4 transition-transform ${detailsOpen ? "rotate-180" : ""}`}
                aria-hidden
              />
              More details
              <span className="font-normal">(optional)</span>
            </button>

            {detailsOpen && (
              <>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Property type">
                <Select
                  value={form.watch("propertyType")}
                  onValueChange={(v) =>
                    form.setValue("propertyType", v as PropertyType)
                  }
                >
                  <SelectTrigger className="w-full bg-surface">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(PROPERTY_TYPE_LABELS) as PropertyType[]).map(
                      (key) => (
                        <SelectItem key={key} value={key}>
                          {PROPERTY_TYPE_LABELS[key]}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
              </Field>

              <Field label="Listing type">
                <Select
                  value={form.watch("listingType")}
                  onValueChange={(v) =>
                    form.setValue("listingType", v as ListingType)
                  }
                >
                  <SelectTrigger className="w-full bg-surface">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(LISTING_TYPE_LABELS) as ListingType[]).map(
                      (key) => (
                        <SelectItem key={key} value={key}>
                          {LISTING_TYPE_LABELS[key]}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <div className="grid gap-5 sm:grid-cols-3">
              <Field
                label={priceLabel}
                htmlFor="price"
                error={form.formState.errors.price?.message}
              >
                <Input
                  id="price"
                  type="number"
                  min={0}
                  {...form.register("price")}
                  className="bg-surface"
                />
              </Field>

              <Field label="Bedrooms" htmlFor="bedrooms">
                <Input
                  id="bedrooms"
                  type="number"
                  min={0}
                  {...form.register("bedrooms")}
                  className="bg-surface"
                />
              </Field>

              <Field label="Bathrooms" htmlFor="bathrooms">
                <Input
                  id="bathrooms"
                  type="number"
                  min={0}
                  {...form.register("bathrooms")}
                  className="bg-surface"
                />
              </Field>
            </div>
              </>
            )}

            <div className="border-t border-hairline pt-6">
              <div className="mb-4 flex items-baseline justify-between">
                <h2 className="fk-section-title text-[20px]">Photos</h2>
                <p className="text-[12px] text-ink-muted">
                  You can add photos later.
                </p>
              </div>
              <StepMedia
                photos={photos}
                coverIndex={coverIndex}
                onChange={setPhotos}
                onCoverChange={setCoverIndex}
              />
            </div>

            <div className="flex justify-end border-t border-hairline pt-5">
              <Button
                type="submit"
                className="h-10"
                disabled={form.formState.isSubmitting}
              >
                <Sparkles className="size-4" aria-hidden />
                {form.formState.isSubmitting
                  ? "Creating…"
                  : "Generate campaign"}
              </Button>
            </div>
          </form>
        </div>
      </main>
    </>
  );
}
