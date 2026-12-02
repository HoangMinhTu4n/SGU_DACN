import mongoose from "mongoose";

export const isObjectId = (value) => mongoose.isValidObjectId(value);

// isObjectId chấp nhận cả chuỗi 12 byte bất kỳ; dùng strict khi giá trị đi từ
// params/body và cần đúng dạng hex 24 ký tự.
export const isStrictObjectId = (value) => typeof value === "string" && /^[0-9a-fA-F]{24}$/.test(value);

export const idToString = (value) => (value == null ? null : value.toString());

// Khóa deterministic cho cặp user, dùng chung cho conversation và friend request.
export const pairKey = (a, b) => [a.toString(), b.toString()].sort().join(":");

// Clamp limit từ query string để client không ép DB trả quá nhiều document.
export const parseLimit = (value, fallback = 20, { min = 1, max = 100 } = {}) => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || value === undefined || value === null || value === "") {
        return fallback;
    }

    return Math.min(Math.max(Math.trunc(parsed), min), max);
};

export const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Cursor dạng `<ISO date>|<ObjectId>` — gom về một chỗ để REST không copy.
export const parseCursor = (cursor) => {
    if (!cursor || typeof cursor !== "string") {
        return null;
    }

    const separator = cursor.indexOf("|");
    if (separator < 0) {
        return null;
    }

    const date = new Date(cursor.slice(0, separator));
    const id = cursor.slice(separator + 1);
    if (Number.isNaN(date.getTime()) || !isStrictObjectId(id)) {
        return null;
    }

    return { date, id };
};

export const buildCursor = (document) => `${document.createdAt.toISOString()}|${document._id.toString()}`;
