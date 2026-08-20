"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  detailsSchema,
  type DetailsParsed,
  type DetailsValues,
} from "./schema";
import {
  LISTING_TYPE_LABELS,
  PROPERTY_TYPE_LABELS,
  type ListingType,
  type PropertyType,
} from "@/lib/types";

function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
}: {
  label: string;
  hint?: string;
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
      {error ? (
        <p className="text-[12px] text-danger">{error}</p>
      ) : hint ? (
        <p className="text-[12px] text-ink-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function StepDetails({
  value,
  onSubmit,
}: {
  value: DetailsParsed;
  onSubmit: (values: DetailsParsed) => void;
}) {
  const form = useForm<DetailsValues, unknown, DetailsParsed>({
    resolver: zodResolver(detailsSchema),
    defaultValues: value as DetailsValues,
    mode: "onBlur",
  });

  const listingType = form.watch("listingType") as ListingType;
  const priceLabel =
    listingType === "rent"
      ? "Rent (£ per calendar month)"
      : listingType === "short-term"
        ? "Rate (£ per week)"
        : "Price (£)";

  return (
    <form
      id="wizard-step-form"
      onSubmit={form.handleSubmit(onSubmit)}
      className="space-y-6"
    >
      <Field
        label="Property name"
        htmlFor="name"
        error={form.formState.errors.name?.message}
        hint="How you will recognise it in the dashboard, e.g. “14 Wren Street”."
      >
        <Input id="name" {...form.register("name")} className="bg-surface" />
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
              {(
                Object.keys(PROPERTY_TYPE_LABELS) as PropertyType[]
              ).map((key) => (
                <SelectItem key={key} value={key}>
                  {PROPERTY_TYPE_LABELS[key]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Field label="Listing type">
          <Select
            value={form.watch("listingType")}
            onValueChange={(v) => form.setValue("listingType", v as ListingType)}
          >
            <SelectTrigger className="w-full bg-surface">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(LISTING_TYPE_LABELS) as ListingType[]).map((key) => (
                <SelectItem key={key} value={key}>
                  {LISTING_TYPE_LABELS[key]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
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

        <Field label="Floor area (sq ft)" htmlFor="floorAreaSqFt">
          <Input
            id="floorAreaSqFt"
            type="number"
            min={0}
            {...form.register("floorAreaSqFt")}
            className="bg-surface"
          />
        </Field>
      </div>

      <Field
        label="Key features"
        htmlFor="keyFeatures"
        hint="One per line, or separated by commas."
      >
        <Textarea
          id="keyFeatures"
          rows={3}
          placeholder={"South-facing garden\nRenovated kitchen\nOriginal fireplaces"}
          {...form.register("keyFeatures")}
          className="bg-surface"
        />
      </Field>

      <Field
        label="Additional notes"
        htmlFor="notes"
        hint="Anything the team should know. Kept internal — never used in public copy."
      >
        <Textarea
          id="notes"
          rows={3}
          {...form.register("notes")}
          className="bg-surface"
        />
      </Field>

      <div className="hidden">
        <Button type="submit">Continue</Button>
      </div>
    </form>
  );
}
