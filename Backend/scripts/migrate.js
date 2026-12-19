/**
 * Migration dữ liệu sau các fix review — chạy được trên Atlas M0 (không transaction).
 *
 *   node scripts/migrate.js                          # dry-run, chỉ báo cáo
 *   node scripts/migrate.js --apply                 # ghi dữ liệu
 *   node scripts/migrate.js --apply --limit=200     # canary 200 doc đầu
 *   node scripts/migrate.js --apply --batch-size=100 --from-id=<objectId>  # resume
 *
 * M0 không có multi-document transaction / change stream / backup tự động:
 * - mọi update là idempotent, chạy lại lần 2 phải báo "0 cần cập nhật";
 * - checkpoint lưu ở temp để resume, chỉ ghi khi --apply không dùng --limit;
 * - backup tay trước khi apply: mongodump --uri "$MONGODB_CONNECTION_STRING" --out ./backup/<date>
 */
import "dotenv/config";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import mongoose from "mongoose";

import Conversation from "../src/models/Conversation.js";
import ConversationMember from "../src/models/ConversationMember.js";
import Participant from "../src/models/Participant.js";
import Message from "../src/models/Message.js";
import User from "../src/models/User.js";
import FriendRequest from "../src/models/FriendRequest.js";
import { isStrictObjectId, pairKey } from "../src/utils/validate.js";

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
const CHECKPOINT_FILE = path.join(os.tmpdir(), "sgu-dacn-migrate-checkpoint.json");
const recordCheckpoint = apply && LIMIT === null;

const readCheckpoint = (name) => {
    try {
        const data = JSON.parse(fs.readFileSync(CHECKPOINT_FILE, "utf8"));
        return data[name] || null;
    } catch {
        return null;
    }
};

const writeCheckpoint = (name, id) => {
    if (!recordCheckpoint) return;
    let data = {};
    try {
        data = JSON.parse(fs.readFileSync(CHECKPOINT_FILE, "utf8"));
    } catch {
        // file chưa tồn tại
    }
    data[name] = String(id);
    fs.writeFileSync(CHECKPOINT_FILE, JSON.stringify(data), "utf8");
    console.log(`  checkpoint ${name} = ${id}`);
};

// Duyệt theo _id tăng dần: không dùng skip() (chậm và lệch khi có ghi mới).
const batches = async function* (name, Model, filter, select) {
    const startId = FROM_ID || readCheckpoint(name);
    let lastId = startId && mongoose.isValidObjectId(startId)
        ? new mongoose.Types.ObjectId(startId)
        : null;
    let seen = 0;

    while (true) {
        const query = { ...filter };
        if (lastId) query._id = { $gt: lastId };
        const remaining = LIMIT === null ? BATCH_SIZE : Math.min(BATCH_SIZE, LIMIT - seen);
        if (remaining <= 0) break;

        const docs = await Model.find(query).sort({ _id: 1 }).limit(remaining).select(select).lean();
        if (docs.length === 0) break;

        seen += docs.length;
        yield docs;

        lastId = docs[docs.length - 1]._id;
        writeCheckpoint(name, lastId);
        if (LIMIT !== null && seen >= LIMIT) break;
    }
};

// ordered:false để một doc lỗi (trùng key) không chặn cả batch.
const bulkApply = async (Model, ops) => {
    if (ops.length === 0) return { applied: 0, conflicts: 0 };
    if (!apply) return { applied: ops.length, conflicts: 0 };

    try {
        await Model.bulkWrite(ops, { ordered: false });
        return { applied: ops.length, conflicts: 0 };
    } catch (error) {
        if (error.code === 11000) {
            const conflicts = error.writeErrors?.length || 0;
            return { applied: ops.length - conflicts, conflicts };
        }
        throw error;
    }
};

const backfillConversationKeys = async () => {
    let updated = 0;
    let skipped = 0;

    for await (const docs of batches("conversationKey", Conversation, { key: { $exists: false } }, "_id type")) {
        const ops = [];
        for (const conversation of docs) {
            if (conversation.type !== "private") {
                skipped += 1;
                continue;
            }

            const members = await Participant.find({ conversation: conversation._id })
                .select("user").lean();
            if (members.length !== 2) {
                skipped += 1;
                continue;
            }

            const key = pairKey(members[0].user, members[1].user);
            const duplicate = await Conversation.findOne({ key }).select("_id");
            if (duplicate) {
                console.warn(`Conv ${conversation._id} trùng key ${key} với ${duplicate._id} — bỏ qua, cần merge tay`);
                skipped += 1;
                continue;
            }

            ops.push({
                updateOne: { filter: { _id: conversation._id }, update: { $set: { key } } },
            });
        }

        const result = await bulkApply(Conversation, ops);
        updated += result.applied;
        skipped += result.conflicts;
    }

    console.log(`Conversation.key: ${updated} cần cập nhật, ${skipped} bỏ qua`);
};

const extractPublicId = (url) => {
    if (typeof url !== "string") return null;

    const marker = "/upload/";
    const index = url.indexOf(marker);
    if (index === -1) return null;

    let pathValue = url.slice(index + marker.length).split("?")[0].split("#")[0];
    const parts = pathValue.split("/");
    if (/^v\d+$/.test(parts[0])) parts.shift();

    pathValue = parts.join("/").replace(/\.[^/.]+$/, "");
    return pathValue || null;
};

const backfillMessageFileIds = async () => {
    let updated = 0;
    let skipped = 0;
    const filter = {
        fileUrl: { $nin: [null, ""] },
        $or: [{ fileId: null }, { fileId: { $exists: false } }],
    };

    for await (const docs of batches("messageFileId", Message, filter, "_id fileUrl")) {
        const ops = [];
        for (const message of docs) {
            const fileId = extractPublicId(message.fileUrl);
            if (!fileId) {
                skipped += 1;
                continue;
            }
            ops.push({
                updateOne: { filter: { _id: message._id }, update: { $set: { fileId } } },
            });
        }

        const result = await bulkApply(Message, ops);
        updated += result.applied;
        skipped += result.conflicts;
    }

    console.log(`Message.fileId: ${updated} cần cập nhật, ${skipped} bỏ qua`);
};

const backfillFriendRequestKeys = async () => {
    let updated = 0;
    let skipped = 0;
    const seen = new Set();

    for await (const docs of batches("friendRequestKey", FriendRequest, { key: { $exists: false } }, "_id from to")) {
        const ops = [];
        for (const request of docs) {
            const key = pairKey(request.from, request.to);
            if (seen.has(key)) {
                console.warn(`FriendRequest ${request._id} trùng key ${key} với request cũ — bỏ qua, cần merge tay`);
                skipped += 1;
                continue;
            }

            const duplicate = await FriendRequest.findOne({ key }).select("_id");
            if (duplicate) {
                console.warn(`FriendRequest ${request._id} trùng key ${key} với ${duplicate._id} — bỏ qua`);
                skipped += 1;
                continue;
            }

            seen.add(key);
            ops.push({
                updateOne: { filter: { _id: request._id }, update: { $set: { key } } },
            });
        }

        const result = await bulkApply(FriendRequest, ops);
        updated += result.applied;
        skipped += result.conflicts;
    }

    console.log(`FriendRequest.key: ${updated} cần cập nhật, ${skipped} bỏ qua`);
};

// Key legacy của Map unreadCount không phải ObjectId 24 hex (ví dụ key có dấu chấm).
// Dùng aggregation pipeline update: atomic từng doc, idempotent, không transaction.
const cleanupUnreadCountLiteralKeys = async () => {
    let updated = 0;
    let skipped = 0;

    for await (const docs of batches("unreadCountLiteralKeys", Conversation, {}, "_id unreadCount")) {
        const ops = [];
        for (const doc of docs) {
            const map = doc.unreadCount instanceof Map
                ? doc.unreadCount
                : (doc.unreadCount && typeof doc.unreadCount === "object"
                    ? new Map(Object.entries(doc.unreadCount))
                    : null);
            if (!map || map.size === 0) continue;

            const hasBadKey = [...map.keys()].some((key) => !isStrictObjectId(String(key)));
            if (!hasBadKey) continue;

            ops.push({
                updateOne: {
                    filter: { _id: doc._id },
                    update: [{
                        $set: {
                            unreadCount: {
                                $arrayToObject: {
                                    $filter: {
                                        input: { $objectToArray: { $ifNull: ["$unreadCount", {}] } },
                                        as: "kv",
                                        cond: { $regexMatch: { input: "$$kv.k", regex: /^[a-fA-F0-9]{24}$/ } },
                                    },
                                },
                            },
                        },
                    }],
                },
            });
        }

        const result = await bulkApply(Conversation, ops);
        updated += result.applied;
        skipped += result.conflicts;
    }

    console.log(`Conversation.unreadCount key literal: ${updated} cần dọn, ${skipped} bỏ qua`);
};

// B2.5: backfill ConversationMember từ Participant + Conversation.unreadCount.
// $setOnInsert → chạy lại lần 2 không ghi đè state đã tách.
const backfillConversationMembers = async () => {
    let updated = 0;
    let skipped = 0;

    for await (const docs of batches("conversationMember", Participant, {}, "_id user conversation")) {
        const conversationIds = docs.map((doc) => doc.conversation).filter(Boolean);
        const conversations = conversationIds.length > 0
            ? await Conversation.find({ _id: { $in: conversationIds } })
                .select("unreadCount seenby updatedAt").lean()
            : [];
        const conversationById = new Map(conversations.map((item) => [item._id.toString(), item]));

        const ops = [];
        for (const doc of docs) {
            const conversation = conversationById.get(doc.conversation?.toString());
            if (!conversation) {
                skipped += 1;
                continue;
            }

            const map = conversation.unreadCount instanceof Map
                ? conversation.unreadCount
                : (conversation.unreadCount && typeof conversation.unreadCount === "object"
                    ? new Map(Object.entries(conversation.unreadCount))
                    : new Map());
            const userKey = doc.user.toString();
            const unreadCount = Number(map.get(userKey) || 0);
            const hasSeen = (conversation.seenby || []).some((id) => id.toString() === userKey);

            ops.push({
                updateOne: {
                    filter: { conversation: doc.conversation, user: doc.user },
                    update: {
                        $setOnInsert: {
                            conversation: doc.conversation,
                            user: doc.user,
                            unreadCount,
                            lastReadAt: hasSeen ? (conversation.updatedAt || null) : null,
                        },
                    },
                    upsert: true,
                },
            });
        }

        const result = await bulkApply(ConversationMember, ops);
        updated += result.applied;
        skipped += result.conflicts;
    }

    console.log(`ConversationMember: ${updated} cần backfill, ${skipped} bỏ qua`);
};

const checkPhoneDuplicates = async () => {
    const duplicates = await User.aggregate([
        { $match: { phone: { $exists: true, $nin: [null, ""] } } },
        { $group: { _id: "$phone", count: { $sum: 1 } } },
        { $match: { count: { $gt: 1 } } },
    ]);

    if (duplicates.length > 0) {
        console.warn(`User.phone có ${duplicates.length} số bị trùng — unique index sẽ không build được:`);
        duplicates.forEach((item) => console.warn(`  ${item._id}: ${item.count}`));
    } else {
        console.log("User.phone: không có số trùng, unique index an toàn");
    }
};

const main = async () => {
    if (!process.env.MONGODB_CONNECTION_STRING) {
        throw new Error("Thiếu MONGODB_CONNECTION_STRING");
    }

    await mongoose.connect(process.env.MONGODB_CONNECTION_STRING);

    try {
        console.log(
            apply ? "MODE: APPLY" : "MODE: DRY-RUN (thêm --apply để ghi)",
            `| batch=${BATCH_SIZE}${LIMIT ? ` limit=${LIMIT}` : ""}${FROM_ID ? ` from=${FROM_ID}` : ""}`,
        );
        await backfillConversationKeys();
        await backfillMessageFileIds();
        await backfillFriendRequestKeys();
        await cleanupUnreadCountLiteralKeys();
        await backfillConversationMembers();
        await checkPhoneDuplicates();
    } finally {
        await mongoose.disconnect();
    }
};

main().catch((error) => {
    console.error("Migration thất bại:", error);
    process.exit(1);
});
