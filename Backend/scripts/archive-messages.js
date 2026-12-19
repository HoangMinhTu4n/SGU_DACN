/**
 * B2.5: archive Message theo partition tháng — chạy được Atlas M0 (không transaction).
 *
 *   node scripts/archive-messages.js                                  # dry-run
 *   node scripts/archive-messages.js --apply --older-than-days=365
 *   node scripts/archive-messages.js --apply --ttl-days=180           # tự xóa archive sau 180 ngày
 *   node scripts/archive-messages.js --apply --limit=200 --from-id=<id>
 *
 * Mỗi batch: upsert vào MessageArchive (giữ _id gốc) rồi mới xóa bản gốc.
 * Nếu upsert lỗi thì không xóa — an toàn khi chạy lại.
 */
import "dotenv/config";
import mongoose from "mongoose";

import Message from "../src/models/Message.js";
import MessageArchive from "../src/models/MessageArchive.js";

const apply = process.argv.includes("--apply");
const argValue = (name) => {
    const prefix = `--${name}=`;
    const hit = process.argv.find((item) => item.startsWith(prefix));
    return hit ? hit.slice(prefix.length) : null;
};
const positive = (value, fallback) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
};

const BATCH_SIZE = positive(argValue("batch-size"), 200);
const LIMIT = argValue("limit") ? positive(argValue("limit"), BATCH_SIZE) : null;
const FROM_ID = argValue("from-id");
const OLDER_THAN_DAYS = positive(argValue("older-than-days"), 365);
const TTL_DAYS = argValue("ttl-days") ? positive(argValue("ttl-days"), 180) : null;

const cutoff = new Date(Date.now() - OLDER_THAN_DAYS * 24 * 60 * 60 * 1000);
const expiresAt = TTL_DAYS ? new Date(Date.now() + TTL_DAYS * 24 * 60 * 60 * 1000) : null;

const archive = async () => {
    let lastId = FROM_ID && mongoose.isValidObjectId(FROM_ID)
        ? new mongoose.Types.ObjectId(FROM_ID)
        : null;
    let seen = 0;
    let archived = 0;
    let deleted = 0;

    while (true) {
        const filter = { createdAt: { $lt: cutoff } };
        if (lastId) filter._id = { $gt: lastId };
        const remaining = LIMIT === null ? BATCH_SIZE : Math.min(BATCH_SIZE, LIMIT - seen);
        if (remaining <= 0) break;

        const docs = await Message.find(filter)
            .sort({ _id: 1 })
            .limit(remaining)
            .lean();
        if (docs.length === 0) break;

        seen += docs.length;

        const ops = docs.map((doc) => {
            const { _id, ...rest } = doc;
            return {
                updateOne: {
                    filter: { _id },
                    update: {
                        $setOnInsert: {
                            ...rest,
                            partition: doc.createdAt.toISOString().slice(0, 7),
                            archivedAt: new Date(),
                            ...(expiresAt ? { expiresAt } : {}),
                        },
                    },
                    upsert: true,
                },
            };
        });

        if (apply) {
            // ordered:false: một doc lỗi (đã archive ở lần trước) không chặn batch.
            await MessageArchive.bulkWrite(ops, { ordered: false });
            archived += ops.length;

            const result = await Message.deleteMany({
                _id: { $in: docs.map((doc) => doc._id) },
                createdAt: { $lt: cutoff },
            });
            deleted += result.deletedCount || 0;
        } else {
            archived += ops.length;
            deleted += docs.length;
        }

        lastId = docs[docs.length - 1]._id;
        console.log(
            `${apply ? "APPLY" : "DRY-RUN"} batch: seen=${seen} archived=${archived} deleted=${deleted} lastId=${lastId}`,
        );
        if (LIMIT !== null && seen >= LIMIT) break;
    }

    console.log(
        `Tổng: ${archived} tin archive (partition YYYY-MM), ${deleted} tin xóa khỏi Message. ` +
        `cutoff=${cutoff.toISOString()}${TTL_DAYS ? ` ttl=${TTL_DAYS} ngày` : ""}`,
    );
};

const main = async () => {
    if (!process.env.MONGODB_CONNECTION_STRING) {
        throw new Error("Thiếu MONGODB_CONNECTION_STRING");
    }
    await mongoose.connect(process.env.MONGODB_CONNECTION_STRING);
    try {
        console.log(`older-than=${OLDER_THAN_DAYS} ngày | batch=${BATCH_SIZE}${LIMIT ? ` limit=${LIMIT}` : ""}${FROM_ID ? ` from=${FROM_ID}` : ""}`);
        await archive();
    } finally {
        await mongoose.disconnect();
    }
};

main().catch((error) => {
    console.error("Archive thất bại:", error);
    process.exit(1);
});
