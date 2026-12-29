/* When to stop, for How to do it on /me (src/me/HowTo.jsx): the joints the library says an exercise loads. */
const JOINT_WORDS = { "upper-back": "upper back", "lower-back": "lower back" };
const SINGLE = new Set(["neck", "upper back", "lower back"]);
const orList = (list) => (list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} or ${list.at(-1)}`);
export const stopWords = (joints) => {
  const j = (joints || []).map(x => JOINT_WORDS[x] || x);
  return j.length ? `Your ${orList(j)} ${j.length === 1 && SINGLE.has(j[0]) ? "hurts" : "hurt"} (a sharp pain, not just effort).` : "Anything hurts (a sharp pain, not just effort).";
};
