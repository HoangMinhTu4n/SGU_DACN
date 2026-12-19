// Giới hạn và định dạng file dùng chung giữa các luồng upload.
export const MAX_FILE_SIZE = 25 * 1024 * 1024;

export const ALLOWED_FILE_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "video/mp4",
    "video/webm",
    "video/quicktime",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export const FILE_ACCEPT =
    "image/*,video/mp4,video/webm,video/quicktime,application/pdf,.doc,.docx";

export const IMAGE_ACCEPT = "image/*";
