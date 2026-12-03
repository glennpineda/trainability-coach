/**
 * A client's **numbers**: their bests, such as *Barbell back squat, 230 lb,
 * 1 rep* (Glenn, 3 Dec 2026: "On Studio, we are going to add a way to add
 * "numbers" (example barbel squats pr 230 lbs) and hopefully we can reuse
 * that here", entered by "Their trainer"). Studio keeps them; Coach reads
 * them for its programs and sends back the bests a logged session beats.
 * This is the one list of what a number can be and what is written for
 * each, served to Studio with the library (GET /api/library-link/exercises)
 * so its form asks the right things. Shared by the page and the server. Pure.
 *
 * Which kinds an exercise takes comes from how the library measures it
 * (its `measure`: reps, time, distance, calories) and whether it is loaded
 * (a barbell, dumbbells, kettlebells, a machine, cables or a sled).
 */

/** What can be written, each with its unit and the range Coach accepts. */
export const FIELDS = {
  weight: { label: "Weight", units: ["lb", "kg"], min: 0.5, max: 1100, step: 0.5, note: "In lb up to 1100, in kg up to 500." },
  reps: { label: "Reps", min: 1, max: 500, step: 1 },
  seconds: { label: "Time", unit: "s", min: 1, max: 14400, step: 1, note: "In seconds; show it as minutes and seconds." },
  distance: { label: "Distance", units: ["m", "km", "yd", "mi"], min: 0.01, max: 100000, step: 0.01 },
  calories: { label: "Calories", unit: "cal", min: 1, max: 2000, step: 1 },
  side: { label: "Side", options: ["left", "right"], note: "Only for an exercise done one side at a time (perSide)." },
};

/**
 * The kinds of number. `fields`: what is written, `required` or not; a
 * fixed value is said in `fixed`. `forLoaded`, `forUnloaded`: which reps
 * exercises take it; `measure`: the measure an exercise must have.
 */
export const KINDS = [
  { key: "onerm", label: "1-rep max", about: "The most they lifted once.", measure: "reps", forLoaded: true,
    fields: [{ key: "weight", required: true }], fixed: { reps: 1 } },
  { key: "repmax", label: "Rep max", about: "The most they lifted for a number of reps, such as 5 at 200 lb.", measure: "reps", forLoaded: true,
    fields: [{ key: "weight", required: true }, { key: "reps", required: true, min: 2, max: 20 }] },
  { key: "maxreps", label: "Most reps", about: "The most reps in one set, with any weight added.", measure: "reps", forUnloaded: true,
    fields: [{ key: "reps", required: true }, { key: "weight", required: false, label: "Added weight" }] },
  { key: "longest", label: "Longest time", about: "The longest they held or kept going, such as a plank.", measure: "time",
    fields: [{ key: "seconds", required: true }, { key: "weight", required: false, label: "Added weight" }] },
  { key: "farthest", label: "Farthest", about: "The farthest they went, in a time if there was one, carrying any weight.", measure: "distance",
    fields: [{ key: "distance", required: true }, { key: "seconds", required: false, label: "In a time of" }, { key: "weight", required: false }] },
  { key: "fastest", label: "Fastest", about: "The quickest time over a distance, carrying any weight.", measure: "distance", needsTime: true,
    fields: [{ key: "distance", required: true }, { key: "seconds", required: true }, { key: "weight", required: false }] },
  { key: "calories", label: "Most calories", about: "The most calories in a time, on a machine that counts them.", measure: "calories",
    fields: [{ key: "calories", required: true }, { key: "seconds", required: true, label: "In a time of" }] },
];

/** How a number was got. */
export const HOW = [
  ["tested", "Tested"],
  ["estimated", "Estimated"],
  ["session", "From a session"],
];

/** The kinds an exercise takes, from its measures and whether it is loaded. */
export function kindsFor({ measures = ["reps"], loaded = false } = {}) {
  return KINDS.filter(k => {
    if (!measures.includes(k.measure)) return false;
    if (k.forLoaded && !loaded) return false;
    if (k.forUnloaded && loaded) return false;
    if (k.needsTime && !measures.includes("time")) return false;
    return true;
  }).map(k => k.key);
}
