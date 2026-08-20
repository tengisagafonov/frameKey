
import { useRef, useState } from "react";
import { Link } from "react-router";
import { useNavigate } from "react-router";
import { ArrowLeft, ArrowRight, Info, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { AppHeader } from "@/components/framekey/app-header";
import { Stepper } from "@/components/framekey/stepper";
import { StepDetails } from "@/components/framekey/wizard/step-details";
import { StepMedia } from "@/components/framekey/wizard/step-media";
import { StepOutputs } from "@/components/framekey/wizard/step-outputs";
import { StepStyle } from "@/components/framekey/wizard/step-style";
import {
  missingDetailFields,
  parseFeatures,
  type DetailsParsed,
  type WizardDraft,
} from "@/components/framekey/wizard/schema";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { packageByKey } from "@/lib/packages";
import { useFrameKey } from "@/lib/store";
import type { Tone, VisualStyle } from "@/lib/types";

const STEPS = [
  { key: "details", label: "Property details" },
  { key: "media", label: "Upload media" },
  { key: "outputs", label: "Select outputs" },
  { key: "style", label: "Style and brand" },
];

const EMPTY_DETAILS: DetailsParsed = {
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

export default function NewPropertyPage() {
  const navigate = useNavigate();
  const createProject = useFrameKey((s) => s.createProject);
  const startGeneration = useFrameKey((s) => s.startGeneration);

  const [step, setStep] = useState(0);
  const [coverIndex, setCoverIndex] = useState(0);
  const [draft, setDraft] = useState<WizardDraft>({
    details: EMPTY_DETAILS,
    photos: [],
    package: "recommended",
    outputs: packageByKey("recommended").outputs,
    style: {
      language: "English (UK)",
      tone: "professional",
      visualStyle: "minimal",
      imageRatio: "4:5",
      includeLogo: true,
      includeAgentDetails: true,
    },
  });

  // Step 1 lives inside react-hook-form, so advancing past it means asking the
  // form to validate and hand its values back.
  const submitRef = useRef<HTMLButtonElement>(null);

  function handleDetails(values: DetailsParsed) {
    setDraft((d) => ({ ...d, details: values }));
    setStep(1);
  }

  function next() {
    if (step === 0) {
      submitRef.current?.click();
      return;
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  }

  async function generate() {
    if (draft.outputs.length === 0) {
      toast.error("Choose at least one format to generate.");
      setStep(2);
      return;
    }

    // The cover the user picked has to come first, because the store treats
    // the first photo of a new project as its cover.
    const ordered = [
      ...draft.photos.slice(coverIndex, coverIndex + 1),
      ...draft.photos.filter((_, i) => i !== coverIndex),
    ];

    const id = await createProject(
      {
        name: draft.details.name,
        address: draft.details.address,
        propertyType: draft.details.propertyType,
        listingType: draft.details.listingType,
        price: draft.details.price,
        bedrooms: draft.details.bedrooms,
        bathrooms: draft.details.bathrooms,
        floorAreaSqFt: draft.details.floorAreaSqFt,
        keyFeatures: parseFeatures(draft.details.keyFeatures),
        notes: draft.details.notes,
        package: draft.package,
        outputs: draft.outputs,
        settings: {
          language: draft.style.language,
          tone: draft.style.tone as Tone,
          visualStyle: draft.style.visualStyle as VisualStyle,
          imageRatio: draft.style.imageRatio,
          includeLogo: draft.style.includeLogo,
          includeAgentDetails: draft.style.includeAgentDetails,
        },
      },
      ordered,
    );

    startGeneration(id);
    navigate(`/projects/${id}`);
  }

  const missing = missingDetailFields(draft.details);
  const isLast = step === STEPS.length - 1;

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

          <Stepper
            className="mt-6"
            steps={STEPS}
            current={step}
            onStepClick={setStep}
          />

          <div className="mt-8">
            {step === 0 && (
              <StepDetails value={draft.details} onSubmit={handleDetails} />
            )}

            {step === 1 && (
              <StepMedia
                photos={draft.photos}
                coverIndex={coverIndex}
                onChange={(photos) => setDraft((d) => ({ ...d, photos }))}
                onCoverChange={setCoverIndex}
              />
            )}

            {step === 2 && (
              <StepOutputs
                selectedPackage={draft.package}
                outputs={draft.outputs}
                onChange={(next) =>
                  setDraft((d) => ({
                    ...d,
                    package: next.package,
                    outputs: next.outputs,
                  }))
                }
              />
            )}

            {step === 3 && (
              <>
                <StepStyle
                  style={draft.style}
                  onChange={(style) => setDraft((d) => ({ ...d, style }))}
                />

                {missing.length > 0 && (
                  <Alert className="mt-8">
                    <Info className="size-4 text-ink-muted" />
                    <AlertTitle>
                      Some property details are missing.
                    </AlertTitle>
                    <AlertDescription>
                      FrameKey can continue, but the generated copy may be less
                      specific without {missing.join(", ")}.
                    </AlertDescription>
                  </Alert>
                )}
              </>
            )}
          </div>

          <div className="mt-10 flex items-center justify-between gap-3 border-t border-hairline pt-5">
            <Button
              variant="ghost"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              <ArrowLeft className="size-4" aria-hidden />
              Back
            </Button>

            <div className="flex items-center gap-2">
              {step === 1 && draft.photos.length === 0 && (
                <span className="text-[13px] text-ink-muted">
                  You can add photos later
                </span>
              )}

              {isLast ? (
                <Button onClick={generate} className="h-10">
                  <Sparkles className="size-4" aria-hidden />
                  Generate campaign
                </Button>
              ) : (
                <Button onClick={next} className="h-10">
                  Continue
                  <ArrowRight className="size-4" aria-hidden />
                </Button>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Submits the details form from outside it. */}
      <button
        ref={submitRef}
        type="submit"
        form="wizard-step-form"
        className="hidden"
        aria-hidden
      />
    </>
  );
}
