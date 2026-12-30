// The shapes that the scripts and the page share. What each field means is in references/format.md.
export type Pic = { label: string; src: string | null; pixel?: number; back?: string; w?: number; h?: number; clear?: number; now?: number;
  /** The old and the new state of one picture: what both show ('' when there is only one), and which of the two this is. */
  pair?: string; tag?: string;
  /** The screen where the texts of a table stand. The texts are what is judged, so another picture of it is no change. */
  screen?: number;
  /** Where the person pointed on it when they wrote their comment: left and top in percent, and the number of the spot. */
  pins?: [number, number, number][] };
export type Clip = { label?: string; src: string | null; loop?: boolean;
  /** Why there is no film: the old version can't be run any more, for example. */
  why?: string;
  /** Films of the same movement, before and after, play side by side: what both show, and which of the two this is. */
  pair?: string; tag?: string; now?: number };
export type Option = { text: string; pic?: Pic; video?: Clip };
export type Way = { to: string; label?: string };
export type Said = { round: number; words: string[]; did: string; no?: number;
  /** Comments on a spot of a picture that is still here. The ring with the same number is on that picture. */
  spots?: { n: number; t: string }[];
  /** An earlier round: what the thing looked like then. The newest round has its picture beside the one of now. */
  pic?: Pic;
  /** The old words, when no picture shows the difference. */
  was?: string[] };
/** Something that texts name by its code and that is not on the page: what it was. For a thing on the page only "later" counts. */
export type Past = { id: string; name: string; answer?: string; text?: string; when?: string; later?: string; pic?: Pic };
export type Lost = { round: number;
  /** It was done as the person asked, and they never pressed Looks good for it. */
  asked?: number; gone?: number; what?: string[]; was?: string[]; why: string };

export type Item = {
  id: string; name: string; name2?: string; text?: string; text2?: string; html?: string; tag?: string; tags?: string[];
  pics?: Pic[]; videos?: Clip[]; sounds?: Clip[]; facts?: [string, unknown][]; colors?: [string, string][]; links?: { label: string; href: string }[];
  options?: Record<string, Option>; advice?: string; why?: string; tick?: boolean; about?: string[]; cells?: unknown[]; head?: string; at?: number[][];
  kind?: 'start' | 'step' | 'choice' | 'end'; next?: Way[]; from?: string[]; auto?: number; print: string; own?: number;
  // added by the rounds: what the person approved, what has changed since, what they asked for
  yes?: number; lost?: Lost; said?: Said[]; see?: string[];
  /** Fine without a yes of its own: it was done as asked, and nothing about it is left to judge. */
  settled?: number;
  /** What was asked about this is shown and answered at another thing, the one that waits: these are its ids. */
  joined?: string[];
  /** What changed this decision later, and the picture of the option that was chosen. */
  later?: string; chosen?: Pic;
};
export type Tree = { of: string; note?: string; tags?: string[] };
export type Section = {
  id: string; name: string; intro?: string; items: Item[]; cols?: string[]; colLangs?: string[]; layout?: 'grid' | 'tree'; flow?: boolean;
  gens?: string[]; trees?: Tree[]; refs?: string[]; lost?: number;
};
/** Done as asked, and nothing to judge. id: where it stands on the page, if it does. */
export type Settled = { of: string; id?: string; name: string; said: string; did: string; see?: string[] };
export type Part = { id: string; name: string; group: string; say: string; sections: Section[] };
export type PageData = {
  project: string; id: string; title: string; lang2: string; intro: string; made: string; parts: Part[]; round: number; news: string; code: string; unchecked?: string; leftOut?: [string, string][]; past?: Past[]; settled?: Settled[];
};

// What is kept in the project between two builds
export type Kept = { label: string; sha: string; file: string; pixel?: boolean };
export type Snapshot = { words: Record<string, any>; pics?: Kept[]; sounds?: Kept[]; videos?: Kept[]; own?: string };
export type Approved = Snapshot & { round: number; date: string; asked?: number };
export type Ask = {
  id: string; name: string; said: string[]; decided?: string; why?: string; advice?: string; late?: boolean; since?: number; was?: Snapshot; mark?: string; approved?: Approved;
  did?: string; done?: boolean; look?: boolean; see?: string[];
  /** Asked about first under these ids. Their rounds belong to the story of this one. */
  same?: string[]; date?: string; closed?: { how: string; round: number; date: string };
};
export type Round = { round: number; date: string; page: string; asks: Ask[]; good: string[]; also: Record<string, string>; unchecked: string; text: string };
