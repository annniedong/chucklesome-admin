import { describe, expect, it } from "vitest";
import {
  ALL_ITEMS,
  ALL_WORKFLOWS,
  SECTIONS,
  findWorkflow,
  isNavActive,
  sectionForPath,
  workflowStepIndex,
} from "./admin-nav";

// Every page the old flat sidebar linked to must still be reachable.
const PREVIOUSLY_LINKED = [
  "/users", "/users/bulk-permissions", "/clients", "/images", "/common-use/upload",
  "/external-image-replacement-jobs", "/image-categories", "/communities", "/community-contexts",
  "/community-context-tags", "/captions", "/caption-jobs", "/caption-requests", "/caption-examples",
  "/study/wizard", "/study-quick", "/experiments", "/studies", "/study-image-sets",
  "/study-caption-mappings", "/study/generate-captions", "/humor-flavors", "/humor-themes", "/humor-mix",
  "/image-humor-potential-prompts", "/llm-models", "/llm-providers", "/llm-prompt-chains", "/llm-responses",
  "/terms", "/term-types", "/allowed-domains", "/whitelist-email-addresses", "/insights", "/insights/user",
  "/insights/sharing", "/demographics", "/demographics/answers", "/demographics/mappings",
  "/demographics/responses", "/qr-generator", "/reported-captions", "/reported-images", "/bug-reports",
];

describe("admin navigation config", () => {
  it("keeps every previously linked page", () => {
    const hrefs = new Set(ALL_ITEMS.map((i) => i.href));
    expect(PREVIOUSLY_LINKED.filter((h) => !hrefs.has(h))).toEqual([]);
  });

  it("lists each page once and describes it", () => {
    const hrefs = ALL_ITEMS.map((i) => i.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(ALL_ITEMS.filter((i) => !i.description.trim())).toEqual([]);
  });

  it("exposes the unlinked image pages as views", () => {
    const views = ALL_ITEMS.filter((i) => i.view).map((i) => i.href);
    expect(views).toEqual(["/images/common-use", "/images/user-uploaded"]);
  });

  it("only points workflow steps at real pages", () => {
    const hrefs = new Set(ALL_ITEMS.map((i) => i.href));
    const steps = SECTIONS.flatMap((s) => s.workflows ?? []).flatMap((w) => w.steps);
    expect(steps.filter((s) => !hrefs.has(s.href))).toEqual([]);
  });

  it("gives every workflow a unique id, an outcome, and a sentence per step", () => {
    const ids = ALL_WORKFLOWS.map((w) => w.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ALL_WORKFLOWS.filter((w) => !w.outcome.trim())).toEqual([]);
    expect(ALL_WORKFLOWS.flatMap((w) => w.steps).filter((s) => !s.does.trim())).toEqual([]);
    expect(findWorkflow("run-study")?.section.id).toBe("studies");
    expect(findWorkflow("nope")).toBeUndefined();
  });

  it("finds the current step of a workflow, including detail pages", () => {
    const triage = findWorkflow("triage-problem")!;
    expect(workflowStepIndex(triage, "/caption-jobs")).toBe(0);
    expect(workflowStepIndex(triage, "/caption-job/abc")).toBe(0);
    expect(workflowStepIndex(triage, "/caption-request/7")).toBe(1);
    expect(workflowStepIndex(triage, "/users")).toBe(-1);
    const study = findWorkflow("run-study")!;
    expect(workflowStepIndex(study, "/study/wizard")).toBe(3);
    expect(workflowStepIndex(study, "/study-image-set/5")).toBe(0);
  });

  it("highlights the right entry on detail pages", () => {
    expect(isNavActive("/caption-job/abc", "/caption-jobs")).toBe(true);
    expect(isNavActive("/images/user-uploaded", "/images", true)).toBe(false);
    expect(sectionForPath("/images/user-uploaded")?.id).toBe("content");
    expect(sectionForPath("/study/wizard")?.id).toBe("studies");
  });
});
