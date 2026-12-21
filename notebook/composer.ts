import {
  signs,
  readings,
  decode,
  normalize,
  prefix,
  bindings,
  parseOne,
  label,
} from "./codec.ts";
import { arrange, type Option } from "./layout.ts";
type Step = {
  tokens: string[];
  active: number;
  source?: string[];
  last?: number;
  preview?: Option;
};
const empty = (): Step => ({ tokens: [], active: -1 });
export class Composer {
  step = empty();
  past: Step[] = [];
  future: Step[] = [];
  pending = "";
  error = "";
  options: Option[] = [];
  locked = false;
  explicit = false;
  readonly original: string;
  constructor(original = "") {
    this.original = original;
    if (original) {
      this.step.tokens = decode(original);
      try {
        parseOne(this.step.tokens);
        this.evaluate();
      } catch {
        this.locked = true;
        this.error = "Unrecognized block. Exact text retained. Copy or cancel.";
      }
    }
  }
  get dirty() {
    return !!(this.original || this.pending || this.step.tokens.length);
  }
  get winner() {
    return this.options[0];
  }
  get valid() {
    return !this.pending && (this.locked || !!this.winner);
  }
  get raw() {
    return this.locked ? this.original : (this.step.preview?.raw ?? "");
  }
  get notation() {
    return this.step.tokens.map(label).join(" ");
  }
  get issue() {
    if (this.pending === "@" || this.pending === "+")
      return "This font has no " + this.pending + " control. Backspace to correct.";
    if (this.pending)
      return prefix.has(normalize(this.pending))
        ? "Finish " + this.pending
        : "Unrecognized or unavailable input " + this.pending;
    return this.error;
  }
  evaluate() {
    if (this.locked) return;
    const { tokens, source, preview } = this.step;
    const result = arrange(tokens, this.explicit, preview?.tree);
    this.options = result.options;
    this.error = tokens.length ? result.error : "";
    if (this.winner) this.step.preview = this.winner;
  }
  update(tokens: string[], last?: number, source?: string[]) {
    this.past.push(this.step);
    this.future = [];
    this.step = {
      tokens,
      active: -1,
      last,
      source,
      preview: tokens.length ? this.step.preview : undefined,
    };
    this.evaluate();
  }
  select(i: number) {
    if (!this.pending && !this.locked) this.step = { ...this.step, active: i };
  }
  move(dir: number) {
    const indices = this.step.tokens.flatMap((k, i) =>
      signs.has(k) ? [i] : [],
    );
    if (!indices.length) return;
    const i = indices.indexOf(this.step.active);
    this.select(
      indices[
        i < 0
          ? dir > 0
            ? 0
            : indices.length - 1
          : (i + dir + indices.length) % indices.length
      ],
    );
  }
  get candidates() {
    const i =
      this.step.active >= 0
        ? this.step.active
        : (this.step.last ?? this.step.tokens.length - 1);
    const sign = signs.get(this.step.tokens[i]);
    return sign ? readings.get(sign.reading)! : [];
  }
  choose(id: string) {
    if (!this.candidates.includes(id)) return false;
    const i =
      this.step.active >= 0
        ? this.step.active
        : (this.step.last ?? this.step.tokens.length - 1);
    const tokens = this.step.tokens.slice();
    tokens[i] = id;
    this.update(tokens, i);
    return true;
  }
  insert(id: string) {
    if (this.locked || this.pending) return false;
    if (id.startsWith("#")) {
      const candidate = this.candidates[Number(id.slice(1)) - 1];
      return !!candidate && this.choose(candidate);
    }
    const { active } = this.step;
    const tokens = this.step.tokens.slice();
    const i = active < 0 ? tokens.length : active;
    if (id === "BS" && active >= 0 && signs.has(tokens[i])) {
      tokens.splice(i, 0, id);
      this.update(tokens);
      return true;
    }
    const replace = active >= 0 && signs.has(tokens[i]) === signs.has(id);
    if (active >= 0 && signs.has(id) && !signs.has(tokens[i])) return false;
    const at = replace ? i : active < 0 ? i : i + 1;
    tokens.splice(at, Number(replace), id);
    this.update(tokens, signs.has(id) ? at : undefined);
    return true;
  }
  remove() {
    if (this.locked) return;
    if (this.pending) {
      this.back();
      return;
    }
    const t = this.step.tokens.slice();
    if (!t.length) return;
    t.splice(this.step.active < 0 ? t.length - 1 : this.step.active, 1);
    this.update(t);
  }
  pin(i: number) {
    const choice = this.options[i];
    if (choice) this.update(choice.tokens, undefined, this.step.tokens);
  }
  recompose() {
    if (!this.locked) this.update(this.step.source ?? this.step.tokens);
  }
  back() {
    if (this.pending) {
      this.pending = Array.from(this.pending).slice(0, -1).join("");
      return;
    }
    const prev = this.past.pop();
    if (prev) {
      this.future.push(this.step);
      this.step = prev;
      this.evaluate();
    } else if (this.original && !this.locked) this.remove();
  }
  redo() {
    if (this.pending) return;
    const s = this.future.pop();
    if (s) {
      this.past.push(this.step);
      this.step = s;
      this.evaluate();
    }
  }
  type(text: string) {
    if (this.locked) return;
    for (const ch of text) {
      // Numeric 1 can become 10–19. Preserve its earlier provisional choice on undo.
      const prev = this.step.last;
      if (
        !this.pending &&
        this.step.active < 0 &&
        prev != null &&
        this.step.tokens[prev] === "num1" &&
        /^\d$/.test(ch)
      ) {
        const t = this.step.tokens.slice();
        t[prev] = "num1" + ch;
        this.update(t, prev);
        continue;
      }
      const literal = this.pending + ch,
        key = normalize(literal);
      const id = bindings.get(key) ?? readings.get(key)?.[0];
      this.pending = "";
      if (!id || !this.insert(id)) this.pending = literal;
    }
  }
}
