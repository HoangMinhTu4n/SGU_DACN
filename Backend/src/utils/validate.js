import mongoose from "mongoose";

export const isObjectId = (value) => mongoose.isValidObjectId(value);

export const idToString = (value) => (value == null ? null : value.toString());

// Clamp limit từ query string để client không ép DB trả quá nhiều document.
export const parseLimit = (value, fallback = 20, { min = 1, max = 100 } = {}) => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || value === undefined || value === null || value === "") {
        return fallback;
    }

    return Math.min(Math.max(Math.trunc(parsed), min), max);
};

export const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
