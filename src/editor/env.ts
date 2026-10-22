// Shared ActionScript scopes for the editor port.
//
// `R` is _root/_level0 (timeline variables and functions defined in frame scripts live on it),
// `G` is _global. Unqualified variables in the original scripts resolve to one of these.

export const G: any = {};
export const env: { R: any } = { R: undefined };

export function root(): any {
  return env.R;
}
