import { z } from "zod";
import type { Schema } from "@tiptap/pm/model";
import { profile, scan } from "./parser";
export const families = [
  "Georgia",
  "Times New Roman",
  "Arial",
  "Helvetica",
  "Palatino",
  "Verdana",
  "Courier New",
];
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const pt = z.number().min(1).max(300);
const scale = z.number().min(0.25).max(10);
const rise = z.number().min(-2).max(2);
const margin = z.number().min(0.1).max(3);
const font = z.strictObject({
  name: z.string().min(1).max(255),
  digest: z.string().regex(/^[0-9a-f]{64}$/),
});
export const settings = z.strictObject({
  bodyPt: z.union([z.literal(30), z.literal(40), z.literal(50)]).optional(),
  paper: z.enum(["Letter", "A4"]),
  margin,
  scale,
  fixed: pt.nullable(),
  ink: color,
  rise,
  blockGap: z.number().min(0).max(1).optional(),
});
export const fileSchema = z.strictObject({
  version: z.literal(1),
  profile: z.literal(profile),
  name: z.string().max(200),
  font: font.nullable(),
  settings,
  content: z.unknown(),
});
const nullable = (v: z.ZodType) => v.nullish();
const span = z.number().int().positive().max(100);
const validators: Record<string, z.ZodType> = {
  raw: z
    .string()
    .min(1)
    .refine((raw) => {
      const p = scan(raw);
      return p.length === 1 && p[0].maya;
    }),
  contextPt: pt,
  sizePt: nullable(pt),
  scale: nullable(scale),
  baselineEm: nullable(rise),
  color: nullable(color),
  fontSize: nullable(
    z
      .string()
      .regex(/^\d+(\.\d+)?pt$/)
      .refine((s) => pt.safeParse(parseFloat(s)).success),
  ),
  fontFamily: nullable(z.enum(families)),
  backgroundColor: nullable(color),
  lineHeight: z.null(),
  level: z.union([z.literal(1), z.literal(2)]),
  textAlign: nullable(z.enum(["left", "center", "right"])),
  leading: nullable(z.number().min(1).max(4)),
  gap: nullable(z.number().min(0).max(100)),
  narrow: z.boolean(),
  colspan: span,
  rowspan: span,
  colwidth: nullable(z.array(z.number().int().positive().max(2000)).max(100)),
  align: nullable(z.enum(["left", "center", "right"])),
};
// Validate before ProseMirror can discard unknown properties or write attributes to DOM.
export function checked(schema: Schema, value: unknown) {
  function visit(n: any, mark = false) {
    if (
      typeof n?.type !== "string" ||
      (n.attrs !== undefined &&
        (!n.attrs || typeof n.attrs !== "object" || Array.isArray(n.attrs)))
    )
      throw Error("Invalid node");
    if (
      (n.type === "text") !== (typeof n.text === "string") ||
      (n.type === "text" && n.content !== undefined)
    )
      throw Error("Invalid text");
    if (
      (n.content !== undefined && !Array.isArray(n.content)) ||
      (n.marks !== undefined && !Array.isArray(n.marks))
    )
      throw Error("Invalid children");
    if (mark && (n.content || n.marks)) throw Error("Invalid mark");
    const type =
      Object.hasOwn(mark ? schema.marks : schema.nodes, n.type) &&
      (mark ? schema.marks : schema.nodes)[n.type];
    if (
      !type ||
      Object.keys(n).some(
        (k) => !["type", "attrs", "text", "marks", "content"].includes(k),
      )
    )
      throw Error("Unknown node");
    if (n.type === "mayaBlock" && !n.attrs?.raw) throw Error("Missing block");
    for (const [k, v] of Object.entries(n.attrs ?? {})) {
      if (
        !Object.hasOwn(type.spec.attrs ?? {}, k) ||
        !Object.hasOwn(validators, k)
      )
        throw Error("Unknown attribute " + k);
      validators[k].parse(v);
    }
    for (const child of n.content ?? []) visit(child);
    for (const m of n.marks ?? []) visit(m, true);
  }
  visit(value);
  const doc = schema.nodeFromJSON(value as object);
  doc.check();
  if (doc.type !== schema.topNodeType) throw Error("Expected document");
  return doc;
}
