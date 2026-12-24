import { Counter } from "../models/counter.model.js";

/**
 * Generates an atomic, zero-padded 5-digit prefixed ID: e.g. USR-00001, VND-00001, PRJ-00001.
 */
export async function getNextPrefixedId(counterKey, prefix, Model, fieldName) {
  const regex = new RegExp(`^${prefix}-(\\d+)$`);
  const exists = await Counter.exists({ _id: counterKey });
  if (!exists && Model && fieldName) {
    const all = await Model.find({ [fieldName]: regex })
      .select(fieldName)
      .lean();
    const max = all.reduce((m, doc) => {
      const match = String(doc[fieldName] || "").match(regex);
      return match ? Math.max(m, Number(match[1])) : m;
    }, 0);
    await Counter.updateOne(
      { _id: counterKey },
      { $setOnInsert: { seq: max } },
      { upsert: true }
    ).catch(() => {});
  }
  const c = await Counter.findOneAndUpdate(
    { _id: counterKey },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `${prefix}-${String(c.seq).padStart(5, "0")}`;
}
