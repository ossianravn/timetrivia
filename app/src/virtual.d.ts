declare module "virtual:cards" {
  export const CARDS: import("@timetrivia/shared").Card[];
}

/** True in a build made to be tried as a single page, away from its own address. */
declare const __PREVIEW__: boolean;
