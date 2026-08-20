import type {
  AssetStatus,
  GenerationJob,
  GenerationStage,
  GenerationStageKey,
} from "@/lib/types";

/**
 * The seven stages the user is shown during a run (brief §16).
 *
 * Durations are deliberately uneven — a progress bar that moves at a constant
 * rate reads as fake, and the photo stage genuinely is the long one.
 */
export const STAGES: GenerationStage[] = [
  { key: "analyse", label: "Analysing property details", duration: 4 },
  { key: "review-images", label: "Reviewing uploaded images", duration: 6 },
  { key: "improve-photos", label: "Improving photos", duration: 14 },
  { key: "write-copy", label: "Writing property copy", duration: 9 },
  { key: "social-assets", label: "Creating social assets", duration: 8 },
  { key: "brochure", label: "Building brochure", duration: 6 },
  { key: "final-review", label: "Final review", duration: 3 },
];

export const TOTAL_DURATION = STAGES.reduce((sum, s) => sum + s.duration, 0);

export interface StageProgress {
  key: GenerationStageKey;
  label: string;
  status: AssetStatus;
  /** 0–1 within this stage. */
  progress: number;
}

export interface RunProgress {
  stages: StageProgress[];
  /** 0–1 across the whole run. */
  overall: number;
  elapsed: number;
  /** True once every stage has resolved, one way or the other. */
  done: boolean;
  /** The stage currently running, if any. */
  current?: StageProgress;
}

/**
 * Works out where a run has got to purely from its start time.
 *
 * This is the reason the user can leave the generation screen and come back:
 * nothing is being counted in a component, so there is no state to lose.
 */
export function computeProgress(
  job: GenerationJob,
  now: number = Date.now(),
): RunProgress {
  const elapsed = Math.max(0, (now - new Date(job.startedAt).getTime()) / 1000);

  let consumed = 0;
  const stages: StageProgress[] = STAGES.map((stage) => {
    const start = consumed;
    consumed += stage.duration;

    const failed = job.failStage === stage.key;
    let status: AssetStatus;
    let progress: number;

    if (elapsed <= start) {
      status = "waiting";
      progress = 0;
    } else if (elapsed >= consumed) {
      status = failed ? "failed" : "complete";
      progress = 1;
    } else {
      status = "processing";
      progress = (elapsed - start) / stage.duration;
    }

    return { key: stage.key, label: stage.label, status, progress };
  });

  return {
    stages,
    overall: Math.min(1, elapsed / TOTAL_DURATION),
    elapsed,
    done: elapsed >= TOTAL_DURATION,
    current: stages.find((s) => s.status === "processing"),
  };
}

/**
 * Rough time remaining, rounded to something a person would actually say.
 * Returns null once the run is finished.
 */
export function remainingLabel(progress: RunProgress): string | null {
  if (progress.done) return null;
  const secondsLeft = Math.max(1, Math.ceil(TOTAL_DURATION - progress.elapsed));
  if (secondsLeft < 60) return `About ${secondsLeft} seconds remaining`;
  const minutes = Math.ceil(secondsLeft / 60);
  return `About ${minutes} minute${minutes === 1 ? "" : "s"} remaining`;
}
