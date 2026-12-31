import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from "@nestjs/common";
import {
  IsInt,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  ArrayMaxSize,
  IsArray,
  Min,
  Max,
  Length,
} from "class-validator";
import { sky, evaluate, infer, Report, model } from "./sky";
export class Command {
  @Matches(/^[A-Za-z0-9_-]{1,80}$/) key!: string;
  @IsInt() @Min(0) version!: number;
  @IsIn(["plan", "lock", "report", "seal"]) action!: string;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  sites?: string[];
  @IsOptional() @IsString() station?: string;
  @IsOptional() @IsIn(["HIT", "MISS", "CLOUD"]) kind?: Report["kind"];
  @IsOptional() @IsInt() @Min(1) revision?: number;
  @IsOptional() @IsInt() @Min(-60000) @Max(60000) start?: number;
  @IsOptional() @IsInt() @Min(-60000) @Max(60000) end?: number;
}
export class Login {
  @IsIn(["director", "observer", "analyst"]) name!: string;
  @IsString() @Length(8, 120) password!: string;
}
export type State = {
  phase: string;
  version: number;
  sites: string[];
  reports: Report[];
  catalogue: string;
  model: string;
};
export const opening = (): State => ({
  phase: "Draft",
  version: 0,
  sites: [],
  reports: [],
  catalogue: "sky.json",
  model: model.version,
});
export function decide(before: State, c: Command, actor: string): State {
  if (actor !== (c.action === "report" ? "observer" : "director"))
    throw new ForbiddenException();
  if (c.version !== before.version)
    throw new ConflictException("Campaign changed");
  const state = structuredClone(before);
  if (c.action === "plan") {
    if (state.phase !== "Draft")
      throw new ConflictException("Action unavailable");
    if (!c.sites)
      throw new BadRequestException("plan requires a saved site selection");
    if (
      c.station !== undefined ||
      c.kind !== undefined ||
      c.revision !== undefined ||
      c.start !== undefined ||
      c.end !== undefined
    )
      throw new BadRequestException(
        "plan data contains fields from another action",
      );
    state.sites = evaluate(sky, c.sites).sites;
  } else if (c.action === "lock") {
    if (state.phase !== "Draft")
      throw new ConflictException("Action unavailable");
    if (!state.sites.length)
      throw new BadRequestException("Lock requires a valid saved selection");
    if (
      c.sites !== undefined ||
      c.station !== undefined ||
      c.kind !== undefined ||
      c.revision !== undefined ||
      c.start !== undefined ||
      c.end !== undefined
    )
      throw new BadRequestException("lock accepts no additional fields");
    state.phase = "Live";
  } else if (c.action === "report") {
    if (state.phase !== "Live")
      throw new ConflictException("Action unavailable");
    if (!c.station || !state.sites.includes(c.station) || !c.kind)
      throw new BadRequestException("Invalid observation");
    if (c.sites !== undefined)
      throw new BadRequestException("report cannot include a plan");
    if (
      c.kind === "HIT" &&
      (c.start == null || c.end == null || c.end <= c.start)
    )
      throw new BadRequestException(
        "A HIT requires an ordered integer contact interval",
      );
    if (c.kind !== "HIT" && (c.start !== undefined || c.end !== undefined))
      throw new BadRequestException("MISS and CLOUD carry no contact readings");
    const prior = state.reports.find((r) => r.station === c.station);
    const requiredRevision = prior ? prior.revision + 1 : 1;
    if (c.revision !== requiredRevision)
      throw new ConflictException(
        "Revision conflict: next revision is " + requiredRevision,
      );
    state.reports = state.reports.filter((r) => r.station !== c.station);
    state.reports.push({
      station: c.station,
      kind: c.kind,
      revision: c.revision,
      ...(c.kind === "HIT" ? { start: c.start, end: c.end } : {}),
    });
  } else if (c.action === "seal") {
    if (state.phase !== "Live")
      throw new ConflictException("Action unavailable");
    if (
      c.sites !== undefined ||
      c.station !== undefined ||
      c.kind !== undefined ||
      c.revision !== undefined ||
      c.start !== undefined ||
      c.end !== undefined
    )
      throw new BadRequestException("seal accepts no additional fields");
    const reported = new Set(state.reports.map((r) => r.station));
    if (!state.sites.length || state.sites.some((site) => !reported.has(site)))
      throw new ConflictException(
        "Every deployed station must report before sealing",
      );
    state.phase = "Sealed";
  } else throw new ConflictException("Action unavailable");
  state.version++;
  return state;
}
export function view(s: State) {
  return {
    ...s,
    plan: s.sites.length ? evaluate(sky, s.sites) : null,
    posterior: infer(sky, s.reports),
  };
}
