/**
 * Migration dữ liệu sau các fix review.
 *
 *   node scripts/migrate.js            # dry-run, chỉ báo cáo
 *   node scripts/migrate.js --apply    # ghi dữ liệu
 *
 * Cần MONGODB_CONNECTION_STRING trong .env hoặc env của process.
 */
import "dotenv/config";
import mongoose from "mongoose";

import Conversation from "../src/models/Conversation.js";
import Participant from "../src/models/Participant.js";
import Message from "../src/models/Message.js";
import User from "../src/models/User.js";
import FriendRequest from "../src/models/FriendRequest.js";
import { pairKey } from "../src/utils/validate.js";

const apply = process.argv.includes("--apply");

const backfillConversationKeys = async () => {
    const conversations = await Conversation.find({ key: { $exists: false } }).select("_id type");

    let updated = 0;
    let skipped = 0;

    for (const conversation of conversations) {
        if (conversation.type !== "private") {
            skipped += 1;
            continue;
        }

        const members = await Participant.find({ conversation: conversation._id })
            .select("user")
            .lean();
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

        if (apply) {
            await Conversation.updateOne({ _id: conversation._id }, { $set: { key } });
        }
        updated += 1;
    }

    console.log(`Conversation.key: ${updated} cần cập nhật, ${skipped} bỏ qua`);
};

const extractPublicId = (url) => {
    if (typeof url !== "string") {
        return null;
    }

    const marker = "/upload/";
    const index = url.indexOf(marker);
    if (index === -1) {
        return null;
    }

    let path = url.slice(index + marker.length).split("?")[0].split("#")[0];
    const parts = path.split("/");
    if (/^v\d+$/.test(parts[0])) {
        parts.shift();
    }

    path = parts.join("/").replace(/\.[^/.]+$/, "");
    return path || null;
};

const backfillMessageFileIds = async () => {
    const messages = await Message.find({
        fileUrl: { $nin: [null, ""] },
        $or: [{ fileId: null }, { fileId: { $exists: false } }],
    }).select("fileUrl");

    let updated = 0;
    let skipped = 0;

    for (const message of messages) {
        const fileId = extractPublicId(message.fileUrl);
        if (!fileId) {
            skipped += 1;
            continue;
        }

        if (apply) {
            await Message.updateOne({ _id: message._id }, { $set: { fileId } });
        }
        updated += 1;
    }

    console.log(`Message.fileId: ${updated} cần cập nhật, ${skipped} bỏ qua`);
};

const backfillFriendRequestKeys = async () => {
    const requests = await FriendRequest.find({ key: { $exists: false } }).select("from to");

    let updated = 0;
    let skipped = 0;
    const seen = new Set();

    for (const request of requests) {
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

        if (apply) {
            await FriendRequest.updateOne({ _id: request._id }, { $set: { key } });
        }
        seen.add(key);
        updated += 1;
    }

    console.log(`FriendRequest.key: ${updated} cần cập nhật, ${skipped} bỏ qua`);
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
        console.log(apply ? "MODE: APPLY" : "MODE: DRY-RUN (thêm --apply để ghi)");
        await backfillConversationKeys();
        await backfillMessageFileIds();
        await backfillFriendRequestKeys();
        await checkPhoneDuplicates();
    } finally {
        await mongoose.disconnect();
    }
};

main().catch((error) => {
    console.error("Migration thất bại:", error);
    process.exit(1);
});
